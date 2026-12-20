/**
 * Server-side AI Client
 * Uses Zo Computer's built-in AI endpoint.
 */

export interface AIResponse {
  text: string;
  error: string | null;
}

/**
 * Extract final answer from reasoning-capable model output.
 * Removes chain-of-thought/reasoning markers and returns the user-facing response.
 */
function extractFinalResponse(content: string): string {
  if (!content) return '';

  const trimmed = content.trim();

  // Some reasoning models emit a </think> marker before the final answer.
  const thinkPatterns = ['</think>', '&lt;/think&gt;'];
  for (const pattern of thinkPatterns) {
    if (trimmed.includes(pattern)) {
      const parts = trimmed.split(pattern);
      const finalAnswer = parts[parts.length - 1]?.trim();
      if (finalAnswer) return finalAnswer;
    }
  }

  // Some outputs use a standalone ``` line to separate reasoning from the final answer.
  if (trimmed.includes('```')) {
    const lines = trimmed.split('\n');
    let foundMarker = false;
    let result: string[] = [];

    for (const line of lines) {
      if (line.trim() === '```') {
        foundMarker = true;
        result = [];
        continue;
      }
      if (foundMarker) {
        result.push(line);
      }
    }

    if (foundMarker && result.length > 0) {
      return result.join('\n').trim();
    }
  }

  // Alternative markers
  if (content.includes('### Response') || content.includes('### Answer') || content.includes('### Final')) {
    const markers = ['### Response', '### Answer', '### Final'];
    for (const marker of markers) {
      if (content.includes(marker)) {
        const idx = content.indexOf(marker);
        return content.substring(idx + marker.length).trim();
      }
    }
  }

  return trimmed;
}

/**
 * Local AI (Ollama GGUF) — primary when configured, zero API keys needed.
 * Set LOCAL_MODEL (e.g. dolphin3, qwen3:4b) in .env to enable.
 *
 * Uses the native /api/chat endpoint so we can pass:
 *   - keep_alive: prevents model eviction between requests (avoids ~9 s cold load)
 *   - options.num_ctx: respects this server's hardware instead of the default 2048/32k context wall
 *   - num_predict (via keep_alive semantics): output stays short for quick replies
 */
const OLLAMA_BASE_URL = process.env.OLLAMA_BASE_URL || 'http://localhost:11434';
const OLLAMA_MODEL = (process.env.LOCAL_MODEL || '').trim();
// Context window — kept reasonable so KV cache fits in RAM (default for many 4B models ≈ 4 GB).
// 16 KB is plenty for screenplay prompts (a few KB at most).
const OLLAMA_NUM_CTX = parseInt(process.env.OLLAMA_NUM_CTX || '16384', 10);

async function promptOllama(
  systemPrompt: string,
  userPrompt: string,
  temperature: number
): Promise<{ text: string; error: string | null }> {
  if (!OLLAMA_MODEL) return { text: '', error: 'NO_LOCAL_MODEL' };

  try {
    const payload = JSON.stringify({
      model: OLLAMA_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      stream: false,
      keep_alive: 3600, // hold model in memory for an hour between calls (~9 s saving per first call)
      options: { num_ctx: OLLAMA_NUM_CTX },
    });
    const res = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      signal: AbortSignal.timeout(90_000), // hard cap (generous for slow CPU inference)
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => 'Unknown error');
      console.error(`[aiPrompt] Ollama error (${res.status}):`, errText);
      return { text: '', error: `Ollama error: ${res.status} — ${errText.slice(0, 500)}` };
    }

    const data = await res.json();
    const text = data?.message?.content?.trim() || '';
    if (!text) return { text: '', error: 'Ollama returned empty response' };
    return { text, error: null };
  } catch (err: any) {
    console.error('[aiPrompt] Ollama unreachable:', err.message || err);
    return { text: '', error: err.message || 'Ollama request failed' };
  }
}

/**
 * Send a prompt to the AI and get a response.
 * Local Ollama GGUF first (if LOCAL_MODEL set), then Zo Computer's built-in AI endpoint.
 */
export async function aiPrompt(
  systemPrompt: string,
  userPrompt: string,
  temperature = 0.7
): Promise<AIResponse> {
  const local = await promptOllama(systemPrompt, userPrompt, temperature);
  if (!local.error) return local;
  console.warn('[aiPrompt] Falling back to Zo AI:', local.error);

  // ZO_CLIENT_IDENTITY_TOKEN is automatically available in Zo environment
  const zoApiKey = process.env.ZO_CLIENT_IDENTITY_TOKEN || process.env.ZO_API_KEY || '';
  const zoApiUrl = process.env.ZO_API_URL || 'https://api.zo.computer/zo/ask';
  const modelName = process.env.ZO_AI_MODEL || 'byok:6b7b161a-22cc-5856-a76c-7300610524c1';

  if (!zoApiKey) {
    return { text: '', error: 'NO_ZO_API_KEY' };
  }

  try {
    const res = await fetch(zoApiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${zoApiKey}`,
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        input: `${systemPrompt}\n\n${userPrompt}`,
        model_name: modelName,
        max_tokens: 4096,
        temperature,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => 'Unknown error');
      console.error(`[aiPrompt] Zo AI error (${res.status}):`, errText);
      return { text: '', error: `Zo AI error: ${res.status}` };
    }

    const data = await res.json();
    const content = data.output || '';

    // Extract final user-facing response from reasoning-capable output
    const text = extractFinalResponse(content);
    return { text, error: null };
  } catch (err: any) {
    console.error('[aiPrompt] Error:', err);
    return { text: '', error: err.message || 'Request failed' };
  }
}
