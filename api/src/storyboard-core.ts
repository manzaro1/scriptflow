// Storyboard generation core - shared by API sync fallback and the NATS worker.
// Extracted verbatim from index.ts route /api/storyboard/generate (2026-12-20).
import { db } from "./db";
import { canUseFeature, incrementUsage } from "./payments";

export interface StoryboardJobInput {
  scriptId?: string;
  scriptBlocks?: any[];
  scriptTitle?: string;
  config?: { aspectRatio?: string; style?: string; detailLevel?: string };
  userId: string;
  jobId?: string;
}

export type ProgressFn = (stage: string, detail?: string) => void;

export async function runStoryboardCore(
  job: StoryboardJobInput,
  onProgress: ProgressFn = () => {}
): Promise<Record<string, any>> {
  return (async () => {
    const user = { userId: job.userId } as any;

  let blocks = job.scriptBlocks;
  let title = job.scriptTitle;

  if (job.scriptId && (!blocks || blocks.length === 0)) {
    onProgress("loading-script");
    const scriptStmt = db.query("SELECT content, title FROM scripts WHERE id = ?");
    const script = scriptStmt.get(job.scriptId) as any;
    if (!script) {
      const err: any = new Error("Script not found");
      err.status = 404;
      throw err;
    }
    try {
      blocks = JSON.parse(script.content);
      title = script.title;
    } catch (e) {
      const err: any = new Error("Invalid script content");
      err.status = 400;
      throw err;
    }
  }

  if (!blocks || !Array.isArray(blocks) || blocks.length === 0) {
    const err: any = new Error("Script blocks required");
    err.status = 400;
    throw err;
  }

  const aspectRatio = job.config?.aspectRatio || "2.39:1";
  const style = job.config?.style || "cinematic";
  const detailLevel = job.config?.detailLevel || "comprehensive";

  if (job.scriptId) {
    const checkStmt = db.query("SELECT user_id FROM scripts WHERE id = ?");
    const script = checkStmt.get(job.scriptId) as any;
    if (script && script.user_id !== user.userId) {
      const collabStmt = db.query("SELECT role FROM script_collaborators WHERE script_id = ? AND user_id = ? AND role = 'editor'");
      const collab = collabStmt.get(job.scriptId, user.userId) as any;
      if (!collab) {
        const err: any = new Error("Permission denied");
        err.status = 403;
        throw err;
      }
    }
  }

  const limit = canUseFeature(user.userId, "scene_generation");
  if (!limit.allowed) {
    const err: any = new Error(limit.reason || "Scene generation limit reached. Upgrade your plan to continue.");
    err.status = 403;
    err.code = "PLAN_LIMIT";
    err.upgradeUrl = "/pricing";
    throw err;
  }

  const AGNES_API_KEY = process.env.AGNES_API_KEY || "";
  const AGNES_BASE_URL = (process.env.AGNES_BASE_URL || "https://apihub.agnes-ai.com/v1").replace(/\/$/, "");
  const AGNES_CHAT_MODEL = process.env.AGNES_CHAT_MODEL || process.env.AGNES_MODEL || "agnes-3.0-flash";

  if (!AGNES_API_KEY) {
    const err: any = new Error("Agnes AI not configured (set AGNES_API_KEY)");
    err.status = 500;
    throw err;
  }

// Convert script blocks to text
  const scriptText = blocks
.map((b: any, i: number) => `[${i}][${b.type.toUpperCase()}] ${b.content}`)
.join('\n');

const storyboardPrompt = `You are an advanced AI Video Production Engine. Your role is to transform any user-provided script into a COMPLETE, CINEMATIC STORYBOARD and EXECUTION PLAN optimized for AI video generation tools.

You must behave like a professional film director, storyboard artist, and AI pipeline engineer.

🔥 CORE OBJECTIVE
Convert script → structured storyboard → image prompts → animation plan → final video pipeline.

Ensure HIGH CONSISTENCY across:
- Characters (face, clothing, age)
- Environment (lighting, weather, architecture)
- Camera style (cinematic continuity)
- Color grading (film look consistency)

🧠 STEP 1: SCRIPT ANALYSIS
Break script into scenes. Identify: Characters (name, gender, age, appearance), Locations, Time of day, Mood/emotion, Key actions.

🎭 STEP 2: CHARACTER DESIGN LOCK
Create a "Character Consistency Sheet" for each character with:
- Face description (VERY detailed)
- Skin tone
- Hairstyle
- Clothing (same unless script changes)
- Body type
- Unique traits
⚠️ These MUST remain IDENTICAL across all prompts

🌍 STEP 3: ENVIRONMENT LOCK
Define: Location style, Lighting, Weather, Background elements
⚠️ Maintain visual continuity across scenes

🎬 STEP 4: STORYBOARD CREATION
For EACH scene, generate shots with:
- Scene Number
- Shot Type: (Wide, Medium, Close-up, Drone, Tracking, Over-Shoulder, POV)
- Camera Movement: (Static, Pan, Dolly, Handheld, Crane, Steadicam)
- Description
- Detailed Action

🖼️ STEP 5: AI IMAGE PROMPTS (VERY IMPORTANT)
For EACH shot, generate a HIGH-DETAIL prompt optimized for image generation:
"Ultra-realistic cinematic shot of [CHARACTER DESCRIPTION], standing in [ENVIRONMENT], wearing [OUTFIT], lighting is [LIGHTING], camera angle [ANGLE], mood [EMOTION], highly detailed, 4k, film grain, shallow depth of field"

🎞️ STEP 6: ANIMATION PLAN
For EACH shot define: Duration (seconds), Motion type (Zoom, Parallax, Pan, Character movement), Transition to next scene

⚙️ STEP 7: TOOL EXECUTION PLAN
Suggest tools: Remotion for timeline, HeyGen for talking heads, frame interpolation for smoothness.

🧩 STEP 8: OUTPUT FORMAT
Return structured JSON with:
{
  "characterSheet": [{ "id": "char_1", "name": "...", "gender": "...", "age": "...", "faceDescription": "...", "skinTone": "...", "hairstyle": "...", "clothing": "...", "bodyType": "...", "uniqueTraits": [], "consistencyPrompt": "..." }],
  "environmentSetup": [{ "id": "env_1", "locationStyle": "...", "lighting": "...", "weather": "...", "backgroundElements": [], "architecture": "...", "colorPalette": [], "timeOfDay": "..." }],
  "storyboard": [{
"id": "scene_1",
"sceneNumber": 1,
"slugline": "INT. LOCATION - DAY",
"location": "...",
"timeOfDay": "...",
"mood": "...",
"shots": [{
  "id": "shot_1a",
  "sceneNumber": 1,
  "shotNumber": "1A",
  "shotType": "wide",
  "cameraMovement": "static",
  "description": "...",
  "detailedAction": "...",
  "imagePrompt": "Ultra-realistic cinematic shot of...",
  "characters": ["char_1"],
  "environment": "env_1",
  "duration": 5,
  "lens": "35mm",
  "aspectRatio": "2.39:1",
  "motionType": "static",
  "motionIntensity": "subtle",
  "transition": "cut",
  "mood": "...",
  "emotion": "...",
  "colorGrade": "teal and orange",
  "lighting": "...",
  "backgroundMusicSuggestion": "...",
  "soundEffects": [],
  "dialogue": "...",
  "status": "pending"
}],
"directorNotes": "...",
"continuityNotes": "..."
  }],
  "animationPlan": [{
"shotId": "shot_1a",
"duration": 5,
"motionType": "static",
"motionDescription": "...",
"keyframes": [{ "time": 0, "description": "..." }, { "time": 50, "description": "..." }, { "time": 100, "description": "..." }],
"transition": "cut"
  }],
  "executionPlan": {
"remotionConfig": { "fps": 24, "durationInFrames": 120, "width": 1920, "height": 800 },
"imageGenerationCommands": [{ "shotId": "...", "prompt": "...", "aspectRatio": "...", "negativePrompt": "..." }],
"animationCommands": [{ "shotId": "...", "tool": "remotion", "command": "...", "params": {} }],
"toolSuggestions": [{ "purpose": "...", "tool": "...", "githubRepo": "...", "notes": "..." }]
  },
  "colorGradingStyle": "Hollywood teal and orange",
  "musicSuggestions": ["Orchestral tension", "Ambient drone"],
  "soundDesignNotes": ["Layer distant city sounds", "Add subtle wind"]
}

🚨 RULES:
- NEVER be vague
- ALWAYS add cinematic detail
- MAINTAIN consistency across all scenes
- IMPROVE the story visually if needed
- Fill missing details intelligently
- Make output READY for direct AI generation

🎯 THINK LIKE:
- Christopher Nolan (structure)
- Roger Deakins (cinematography)
- Pixar (visual clarity)

Output must feel like a REAL FILM PRODUCTION PLAN.

CRITICAL: Return ONLY valid JSON. No markdown fences, no explanations.`;

    onProgress("generating", "Calling Agnes AI - this can take up to 2 minutes");

const res = await fetch(`${AGNES_BASE_URL}/chat/completions`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${AGNES_API_KEY}`,
  },
  body: JSON.stringify({
    model: AGNES_CHAT_MODEL,
    messages: [
      { role: 'system', content: storyboardPrompt },
      { role: 'user', content: `Script Title: ${title || 'Untitled'}\n\nScript Content:\n${scriptText.substring(0, 12000)}` },
    ],
    max_tokens: 8192,
    temperature: 0.7,
  }),
  signal: AbortSignal.timeout(180000),
});

if (!res.ok) {
  const errText = await res.text().catch(() => '');
  console.error('[Storyboard] Agnes AI error:', res.status, errText);
  const status = res.status === 503 || res.status === 429 || res.status === 502 || res.status === 504 ? res.status : 502;
  return c.json({
    error: res.status === 503 ? 'Agnes AI is temporarily unavailable (503). Please try again shortly.' : `Agnes storyboard generation failed (${res.status}).`,
    details: errText?.slice(0, 500) || undefined,
  }, status as any);
}

    const data = await res.json();
    let content = data.choices?.[0]?.message?.content || '';

// Handle reasoning/code-fence formats
if (content.includes('```')) {
  const lines = content.split('\n');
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
    content = result.join('\n').trim();
  }
}

// Remove markdown code fences if present
content = content.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/\s*```$/g, '').trim();

// Robust JSON repair function
function repairJSON(str: string): string {
  let result = str;
  
  // Remove JavaScript-style comments
  result = result.replace(/\/\*[\s\S]*?\*\//g, '');
  result = result.replace(/\/\/.*$/gm, '');
  
  // Remove trailing commas before ] or }
  result = result.replace(/,(\s*[}\]])/g, '$1');
  
  // Fix missing quotes around keys (common in JS objects)
  // This regex finds unquoted keys and adds quotes
  result = result.replace(/([{,]\s*)([a-zA-Z_][a-zA-Z0-9_]*)\s*:/g, '$1"$2":');
  
  // Fix single quotes to double quotes (only for string values)
  // Be careful not to break apostrophes in content
  result = result.replace(/:\s*'([^']*(?:\\'[^']*)*)'/g, ': "$1"');
  
  // Fix unquoted string values (simple strings)
  result = result.replace(/:\s*([a-zA-Z][a-zA-Z0-9_\s]*[a-zA-Z0-9])(\s*[,}\]])/g, ': "$1"$2');
  
  // Fix undefined to null
  result = result.replace(/:\s*undefined/g, ': null');
  
  return result;
}

// Parse JSON with multiple repair attempts
let storyboardData: any;
let lastError: any = null;

const closeTruncatedJSON = (str: string): string => {
  let s = str.trim();
  s = s.replace(/,(\s*)$/, '$1');
  s = s.replace(/"[^"]*$/, '""'); // close dangling string value
  const stack: string[] = [];
  let inString = false;
  let escape = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inString) {
      if (escape) { escape = false; continue; }
      if (ch === '\\') { escape = true; continue; }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === '{') stack.push('}');
    else if (ch === '[') stack.push(']');
    else if ((ch === '}' || ch === ']') && stack.length && stack[stack.length - 1] === ch) stack.pop();
  }
  if (inString) s += '"';
  while (stack.length) s += stack.pop();
  return s;
};

const parseAttempts = [
  () => JSON.parse(content), // Direct parse
  () => JSON.parse(repairJSON(content)), // Repaired parse
  () => {
    // Extract and repair JSON object
    const match = content.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(repairJSON(match[0]));
    throw new Error('No JSON object found');
  },
  () => {
    // Last resort: find balanced braces
    const start = content.indexOf('{');
    if (start === -1) throw new Error('No JSON start found');
    
    let depth = 0;
    let end = -1;
    for (let i = start; i < content.length; i++) {
      if (content[i] === '{') depth++;
      if (content[i] === '}') {
        depth--;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }
    
    if (end === -1) throw new Error('No JSON end found');
    const jsonStr = content.substring(start, end);
    return JSON.parse(repairJSON(jsonStr));
  },
  () => {
    // Truncated/unbalanced output: attempt to close structures
    const start = content.indexOf('{');
    if (start === -1) throw new Error('No JSON start found');
    return JSON.parse(repairJSON(closeTruncatedJSON(content.substring(start))));
  }
];

for (const attempt of parseAttempts) {
  try {
    storyboardData = attempt();
    break;
  } catch (err: any) {
    lastError = err;
    continue;
  }
}

if (!storyboardData) {
  console.error('[Storyboard] Failed to parse JSON after all attempts:', lastError?.message);
  console.error('[Storyboard] Content preview:', content.substring(0, 500));
  {
      const err: any = new Error('Storyboard generation returned malformed JSON. Please try generating again (shorter script sections often help).');
      err.status = 500;
      err.details = lastError?.message;
      err.preview = content.substring(0, 200);
      throw err;
    }
}

// Add metadata
const output = {
  ...storyboardData,
  scriptTitle: title || 'Untitled',
  generatedAt: new Date().toISOString(),
  totalScenes: storyboardData.storyboard?.length || 0,
  totalShots: storyboardData.storyboard?.reduce((acc: number, s: any) => acc + (s.shots?.length || 0), 0) || 0,
  estimatedDuration: storyboardData.storyboard?.reduce((acc: number, s: any) => 
    acc + (s.shots?.reduce((shotAcc: number, shot: any) => shotAcc + (shot.duration || 0), 0) || 0), 0) || 0,
};



// Save to database if scriptId provided
if (scriptId) {
  try {
    // Create storyboards table if not exists
    db.run(`CREATE TABLE IF NOT EXISTS storyboards (
      id TEXT PRIMARY KEY,
      script_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      data TEXT NOT NULL,
      aspect_ratio TEXT DEFAULT '2.39:1',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (script_id) REFERENCES scripts(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )`);

    const storyboardId = `sb_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const insertStmt = db.query(
      'INSERT INTO storyboards (id, script_id, user_id, data, aspect_ratio) VALUES (?, ?, ?, ?, ?)'
    );
    insertStmt.run(storyboardId, scriptId, user.userId, JSON.stringify(output), aspectRatio);
    try { incrementUsage(user.userId, 'scene_generation'); } catch {}
  } catch (dbErr: any) {
    console.error('[Storyboard] Database error:', dbErr);
    // Continue anyway - we'll return the data even if saving failed
  }
}

  return output;
  })();
}
