/**
 * JSON Extraction Utility for AI Responses
 * Handles ChatAI's reasoning format and extracts clean JSON
 */

/**
 * Extract final answer from ChatAI model output
 * Removes chain-of-thought reasoning and returns only the final response
 * NOTE: Only applies extraction when ChatAI markers are present.
 * For other models (NVIDIA, OpenAI, etc.), returns content as-is.
 */
export function extractChatAIFinalResponse(content: string): string {
  if (!content) return '';

  const trimmed = content.trim();

  // Pattern 0: ChatAI uses  tag to separate reasoning from final answer
  // Handle both actual tag and HTML-encoded version
  const thinkPatterns = ['\x3C/think\x3E', '&lt;/think&gt;'];
  for (const pattern of thinkPatterns) {
    if (trimmed.includes(pattern)) {
      const parts = trimmed.split(pattern);
      if (parts.length > 1) {
        const finalAnswer = parts[parts.length - 1].trim();
        if (finalAnswer) {
          return finalAnswer;
        }
      }
    }
  }

  // Alternative markers that indicate ChatAI format
  if (content.includes('### Response') || content.includes('### Answer') || content.includes('### Final')) {
    const markers = ['### Response', '### Answer', '### Final'];
    for (const marker of markers) {
      if (content.includes(marker)) {
        const idx = content.indexOf(marker);
        return content.substring(idx + marker.length).trim();
      }
    }
  }

  // Pattern 1: Triple backticks on their own line (ChatAI alternative format)
  // Only apply if we find a standalone ``` line (not ```json which is markdown code fence)
  if (trimmed.includes('```')) {
    const lines = trimmed.split('\n');
    let foundStandaloneMarker = false;
    let result: string[] = [];

    for (const line of lines) {
      if (line.trim() === '```') {
        foundStandaloneMarker = true;
        result = [];
        continue;
      }
      if (foundStandaloneMarker) {
        result.push(line);
      }
    }

    if (foundStandaloneMarker && result.length > 0) {
      return result.join('\n').trim();
    }
  }

  // For NVIDIA, OpenAI, and other standard models:
  // Return content as-is. JSON extraction will handle code fences.
  return content.trim();
}

/**
 * Extract JSON from AI response that may contain reasoning prefix
 * Works with ChatAI format and markdown code fences
 */
export function extractJSONFromResponse(text: string): any {
  if (!text) return null;

  // First extract final response if it contains ChatAI markers
  const cleaned = extractChatAIFinalResponse(text);

  const tryParse = (raw: string): any => {
    const candidate = raw.trim();
    if (!candidate) return null;
    try {
      return JSON.parse(candidate);
    } catch {
      // Try lightweight repairs for common model formatting issues
      const repaired = candidate
        .replace(/,\s*([}\]])/g, '$1') // trailing commas
        .replace(/[“”]/g, '"')
        .replace(/[‘’]/g, "'");
      try {
        return JSON.parse(repaired);
      } catch {
        return null;
      }
    }
  };

  // 1) If the whole cleaned response is JSON, parse directly
  const direct = tryParse(cleaned);
  if (direct !== null) return direct;

  // 2) Prefer fenced json blocks
  const fenced = cleaned.match(/```json\s*([\s\S]*?)```/i);
  if (fenced?.[1]) {
    const parsedFence = tryParse(fenced[1]);
    if (parsedFence !== null) return parsedFence;
  }

  // 3) Remove generic markdown fences and try again
  const unfenced = cleaned.replace(/```json\n?/gi, '').replace(/```\n?/g, '').trim();
  const unfencedDirect = tryParse(unfenced);
  if (unfencedDirect !== null) return unfencedDirect;

  // 4) Find balanced JSON object/array boundaries
  const objStart = unfenced.indexOf('{');
  const arrStart = unfenced.indexOf('[');
  let start = -1;
  let end = -1;

  if (objStart !== -1 && (arrStart === -1 || objStart < arrStart)) {
    start = objStart;
    let depth = 0;
    let inString = false;
    let escape = false;
    for (let i = start; i < unfenced.length; i++) {
      const ch = unfenced[i];
      if (inString) {
        if (escape) escape = false;
        else if (ch === '\\') escape = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      if (ch === '{') depth++;
      if (ch === '}') {
        depth--;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }
  } else if (arrStart !== -1) {
    start = arrStart;
    let depth = 0;
    let inString = false;
    let escape = false;
    for (let i = start; i < unfenced.length; i++) {
      const ch = unfenced[i];
      if (inString) {
        if (escape) escape = false;
        else if (ch === '\\') escape = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      if (ch === '[') depth++;
      if (ch === ']') {
        depth--;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }
  }

  if (start !== -1 && end !== -1) {
    const parsed = tryParse(unfenced.substring(start, end));
    if (parsed !== null) return parsed;
  }

  // 5) Last resort: parse first line/object-like chunk after trimming prose
  const lines = unfenced.split('\n').map(l => l.trim()).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    if (lines[i].startsWith('{') || lines[i].startsWith('[')) {
      const parsed = tryParse(lines.slice(i).join('\n'));
      if (parsed !== null) return parsed;
    }
  }

  console.error('[json-extract] JSON parse failed, snippet:', unfenced.substring(0, 240));
  return null;
}

/**
 * Safely parse JSON from AI response with error handling
 */
export function safeParseAIJSON<T = any>(text: string, fallback: T): T {
  const result = extractJSONFromResponse(text);
  return result !== null ? result : fallback;
}
