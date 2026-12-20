import { aiChat, aiPrompt } from './ai-client';
import { loadAIConfig } from './ai-providers';
import { extractJSONFromResponse } from './json-extract';

/**
 * Check if user has an AI provider configured.
 * Returns true if using server provider (no key needed) or if a key is set.
 */
export const hasGeminiKey = (): boolean => {
  const config = loadAIConfig();
  if (config.provider === 'server') return true;
  if (config.provider === 'custom') return !!config.baseUrl;
  return !!config.apiKey;
};

/**
 * Invoke an AI function by name, routing through the unified AI client
 * instead of Supabase edge functions.
 */
export const callAIFunction = async <T = any>(
  functionName: string,
  body: Record<string, any>
): Promise<{ data: T | null; error: string | null }> => {
  try {
    switch (functionName) {
      case 'ai-autocomplete': {
        const { blocks, currentBlockIndex } = body;
        const context = (blocks || [])
          .slice(Math.max(0, currentBlockIndex - 5), currentBlockIndex + 1)
          .map((b: any) => `[${b.type}] ${b.content}`)
          .join('\\n');

        const { text, error } = await aiPrompt(
          `You are a screenplay writing assistant. Continue the screenplay from where the writer left off. Write 1-2 lines of natural continuation that matches the tone, style, and formatting. Return ONLY the continuation text, no labels or explanations.`,
          `Here is the screenplay context:\\n${context}\\n\\nContinue from the last line:`,
          0.7
        );

        if (error) return { data: null, error };
        return { data: { suggestion: text.trim() } as T, error: null };
      }

      case 'ai-character-chat': {
        const { characterName, characterDialogue, userMessage, conversationHistory, characterProfile } = body;
        const dialogueContext = (characterDialogue || [])
          .slice(0, 10)
          .map((d: any) => (typeof d === 'string' ? d : `${d?.scene ? `[${d.scene}] ` : ''}${d?.line || ''}`))
          .join('\n');

        // Enhanced character context with profile data
        const profileContext = characterProfile
          ? `\n\nCHARACTER DETAILS:\n- Role: ${characterProfile.role || 'Unknown'}\n- Age: ${characterProfile.age || 'Unknown'}\n- Setting: ${characterProfile.setting || 'Various'}\n- Scenes: ${characterProfile.scenes?.length || 0} scenes\n- Dialogue blocks: ${characterProfile.dialogues?.length || 0} lines\n- Interacts with: ${characterProfile.interactions?.join(', ') || 'Various characters'}`
          : '';

        const history = (conversationHistory || [])
          .filter((m: any) => m?.content && m?.id !== '1')
          .map((m: any) => ({
            role: m.role === 'user' ? 'user' : 'assistant',
            content: m.content,
          })) as Array<{ role: 'user' | 'assistant'; content: string }>;

        const { text, error } = await aiChat({
          messages: [
            {
              role: 'system',
              content: `You are roleplaying as ${characterName}.

IMPORTANT: You ARE this person. Not an AI pretending. You simply ARE them.

Your personality, memories, and way of speaking from the screenplay:
${dialogueContext || '(No lines yet - create your own personality)'}
${profileContext}

RULES:
- Stay in character always
- Speak naturally, like a real person
- Use "I" and "me" - you are this person
- React emotionally - have feelings
- Never mention being an AI, a character, or the script
- Answer as if you're really having this conversation
- If asked about changing your dialogue, you can suggest alternatives that fit your personality
- You know which scenes you appear in and what happens in them

Be ${characterName}. Respond as yourself.`,
            },
            ...history,
            { role: 'user' as const, content: userMessage },
          ],
          temperature: 0.8,
        });

        if (error) return { data: null, error };
        return { data: { response: text.trim() } as T, error: null };
      }

      case 'ai-dialogue-feedback': {
        const { dialogue, characterName, surroundingBlocks } = body;
        const context = (surroundingBlocks || [])
          .map((b: any) => `[${b.type}] ${b.content}`)
          .join('\\n');

        const { text, error } = await aiPrompt(
          `You are an expert screenplay dialogue coach. Analyze the following dialogue and provide constructive feedback.

Return a JSON object with:
- "overall_score": number 1-10
- "feedback": array of objects with "category" (string), "score" (number 1-10), "comment" (string)

Categories to evaluate: "Authenticity", "Subtext", "Character Voice", "Pacing", "Conflict"

Return ONLY valid JSON, no markdown fences.`,
          `Character: ${characterName}\\nDialogue: "${dialogue}"\\n\\nScene context:\\n${context}`,
          0.3
        );

        if (error) return { data: null, error };

        const parsed = extractJSONFromResponse(text);
        if (parsed) {
          return { data: parsed as T, error: null };
        }
        return { data: null, error: 'Failed to parse feedback response' };
      }

      case 'ai-script-analysis': {
        const { blocks: scriptBlocks } = body;
        const rawBlocks = (scriptBlocks || []) as Array<{ type?: string; content?: string }>;

        const normalizeName = (raw: string) => {
          let name = String(raw || '').replace(/\s+/g, ' ').trim();
          if (!name) return '';
          name = name.replace(/\s*\((?:V\.?O\.?|O\.?S\.?|CONT'?D|CONTINUED|VOICEOVER|OFFSCREEN|ON\s*SCREEN)\)\s*$/i, '').trim();
          name = name.replace(/:$/, '').trim();
          return name;
        };

        const isLikelyCharacter = (name: string) => {
          const normalized = normalizeName(name);
          if (!normalized) return false;
          const upper = normalized.toUpperCase();
          const blocked = new Set(['FADE IN', 'FADE OUT', 'FADE TO BLACK', 'CUT TO', 'SMASH CUT TO', 'DISSOLVE TO', 'THE END', 'END', 'CONTINUED', 'MORE', 'BACK TO SCENE']);
          if (blocked.has(upper)) return false;
          if (normalized.length > 40 || normalized.split(/\s+/).length > 6) return false;
          return /[A-Za-z]/.test(normalized);
        };

        const detectedCharacterNames = (): string[] => {
          const seen = new Set<string>();
          const out: string[] = [];
          for (const b of rawBlocks) {
            if (!b || b.type !== 'character') continue;
            const name = normalizeName(b.content || '');
            if (!isLikelyCharacter(name)) continue;
            const key = name.toUpperCase();
            if (seen.has(key)) continue;
            seen.add(key);
            out.push(name);
          }
          if (out.length === 0) {
            for (let i = 0; i < rawBlocks.length - 1; i++) {
              const cur = rawBlocks[i];
              const nxt = rawBlocks[i + 1];
              if (!cur || !nxt) continue;
              if (!['dialogue', 'parenthetical'].includes(nxt.type || '')) continue;
              if (['character', 'slugline', 'transition'].includes(cur.type || '')) continue;
              const raw = String(cur.content || '').trim();
              const letters = raw.replace(/[^A-Za-z]/g, '');
              if (!letters) continue;
              const upperRatio = letters.replace(/[^A-Z]/g, '').length / letters.length;
              if (upperRatio < 0.8) continue;
              const name = normalizeName(raw);
              if (!isLikelyCharacter(name)) continue;
              const key = name.toUpperCase();
              if (seen.has(key)) continue;
              seen.add(key);
              out.push(name);
            }
          }
          return out;
        };

        const fallbackCharacters = detectedCharacterNames();
        const fallbackCharacterObjects = fallbackCharacters.map((name) => ({
          name,
          score: 55,
          status: 'Detected',
          trend: 'steady',
          note: 'Detected from script blocks. Run Analyze again for deeper insights.',
        }));

        const scriptText = rawBlocks
          .map((b: any, i: number) => {
            const type = String(b?.type || 'action');
            let content = String(b?.content || '').replace(/\s+/g, ' ').trim();
            if (type === 'character') content = normalizeName(content).toUpperCase();
            return `[${i}:${type}] ${content}`;
          })
          .join('\n');

        const { text, error } = await aiPrompt(
          `You are a professional screenplay analyst. Analyze the screenplay and provide actionable insights.

IMPORTANT:
- Identify ALL speaking characters, even if formatting is imperfect (mis-typed blocks, missing labels, trailing spaces, V.O./O.S. extensions, or title text mistakenly tagged as character).
- Do NOT include the script title, scene headings, transitions, or generic labels (e.g. FADE IN, CUT TO, THE END) as characters.
- If the script clearly has dialogue, "characters" must not be empty.
- Base your analysis on the actual script content provided.

Return a JSON object with this EXACT structure:
{
  "characters": [{ "name": "CHARACTER NAME", "score": 75, "status": "Well-developed", "trend": "up", "note": "Brief note about character arc/presence" }],
  "pacing": { "tension": 70, "emotionalPayoff": 60, "subplotConvergence": 50, "overallRhythm": "Building momentum" },
  "observations": [{ "type": "strength", "text": "Strong dialogue" }, { "type": "warning", "text": "Slow pacing in act 2" }, { "type": "suggestion", "text": "Clarify motivation" }],
  "requirements": [{ "text": "Inciting incident", "completed": true }, { "text": "Midpoint twist", "completed": false }]
}

CRITICAL: Return ONLY valid JSON. No explanation, no markdown fences, just the JSON object.`,
          scriptText.substring(0, 12000),
          0.2
        );

        if (error) return { data: null, error };

        console.log('[ai-script-analysis] Response length:', text?.length);

        const parsed = extractJSONFromResponse(text);
        if (parsed) {
          let characters = Array.isArray(parsed.characters) ? parsed.characters : [];
          if ((!characters || characters.length === 0) && fallbackCharacterObjects.length > 0) {
            characters = fallbackCharacterObjects;
          } else if (Array.isArray(characters)) {
            characters = characters
              .map((c: any) => ({
                name: normalizeName(c?.name || '').toUpperCase() || String(c?.name || '').trim(),
                score: typeof c?.score === 'number' ? c.score : 55,
                status: c?.status || 'Detected',
                trend: c?.trend || 'steady',
                note: c?.note || '',
              }))
              .filter((c: any) => c.name && isLikelyCharacter(c.name));
            if (characters.length === 0 && fallbackCharacterObjects.length > 0) {
              characters = fallbackCharacterObjects;
            }
          }

          const result = {
            characters,
            pacing: {
              tension: typeof parsed.pacing?.tension === 'number' ? parsed.pacing.tension : 50,
              emotionalPayoff: typeof parsed.pacing?.emotionalPayoff === 'number' ? parsed.pacing.emotionalPayoff : 50,
              subplotConvergence: typeof parsed.pacing?.subplotConvergence === 'number' ? parsed.pacing.subplotConvergence : 50,
              overallRhythm: parsed.pacing?.overallRhythm || 'Unknown',
            },
            observations: Array.isArray(parsed.observations) ? parsed.observations : [],
            requirements: Array.isArray(parsed.requirements) ? parsed.requirements : [],
          };
          return { data: result as T, error: null };
        }

        console.error('[ai-script-analysis] JSON parse failed, raw:', text?.substring(0, 300));
        return {
          data: {
            characters: fallbackCharacterObjects,
            pacing: { tension: 50, emotionalPayoff: 50, subplotConvergence: 50, overallRhythm: fallbackCharacterObjects.length ? 'Analysis pending' : 'Unknown' },
            observations: fallbackCharacterObjects.length
              ? [{ type: 'info', text: `Detected ${fallbackCharacterObjects.length} character(s) from script blocks. AI returned an unreadable response; try Analyze again.` }]
              : [{ type: 'warning', text: 'Analysis could not be completed. Please try again.' }],
            requirements: []
          } as T,
          error: null
        };
      }

      default:
        return { data: null, error: `Unknown AI function: ${functionName}` };
    }
  } catch (err: any) {
    console.error('[callAIFunction] Error:', err);
    return { data: null, error: err.message || 'AI request failed' };
  }
};
