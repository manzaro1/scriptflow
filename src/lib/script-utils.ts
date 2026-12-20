import { useEffect, useState } from 'react';
import { api, type Script } from '@/lib/api';

export interface ScriptBlock {
  id: string;
  type: string;
  content: string;
}

export function parseScriptBlocks(content: string | ScriptBlock[] | null | undefined): ScriptBlock[] {
  if (!content) return [];
  if (Array.isArray(content)) return content as ScriptBlock[];
  try {
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function normalizeCharacterName(raw: string): string {
  let name = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!name) return '';

  // Strip common screenplay extensions like (V.O.), (O.S.), (CONT'D)
  name = name.replace(/\s*\((?:V\.?O\.?|O\.?S\.?|CONT'?D|CONTINUED|VOICEOVER|OFFSCREEN|ON\s*SCREEN)\)\s*$/i, '').trim();

  // Remove trailing colon if present
  name = name.replace(/:$/, '').trim();

  return name;
}

export function isLikelyCharacterName(name: string): boolean {
  const normalized = normalizeCharacterName(name);
  if (!normalized) return false;

  const upper = normalized.toUpperCase();

  // Filter obvious non-character labels sometimes mistyped as character blocks
  const blocked = new Set([
    'FADE IN', 'FADE OUT', 'FADE TO BLACK', 'CUT TO', 'SMASH CUT TO', 'DISSOLVE TO',
    'THE END', 'END', 'CONTINUED', 'MORE', 'BACK TO SCENE'
  ]);
  if (blocked.has(upper)) return false;

  // Screenplay character cues are usually short; long lines are likely titles/action
  if (normalized.length > 40) return false;
  if (normalized.split(/\s+/).length > 6) return false;

  // Must contain at least one letter
  if (!/[A-Za-z]/.test(normalized)) return false;

  return true;
}

export function extractCharacters(blocks: ScriptBlock[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const block of blocks || []) {
    if (!block || block.type !== 'character') continue;

    const name = normalizeCharacterName(block.content || '');
    if (!isLikelyCharacterName(name)) continue;

    const key = name.toUpperCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(name);
  }

  // Fallback: if no character-typed blocks were detected, infer likely speakers
  // from ALL CAPS lines that appear before dialogue/parenthetical blocks.
  if (result.length === 0) {
    for (let i = 0; i < (blocks || []).length - 1; i++) {
      const current = blocks[i];
      const next = blocks[i + 1];
      if (!current || !next) continue;
      if (!['dialogue', 'parenthetical'].includes(next.type)) continue;
      if (['character', 'slugline', 'transition'].includes(current.type)) continue;

      const raw = String(current.content || '').trim();
      if (!raw) continue;
      const letters = raw.replace(/[^A-Za-z]/g, '');
      if (!letters) continue;
      const upperRatio = letters.replace(/[^A-Z]/g, '').length / letters.length;
      if (upperRatio < 0.8) continue;

      const name = normalizeCharacterName(raw);
      if (!isLikelyCharacterName(name)) continue;

      const key = name.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      result.push(name);
    }
  }

  return result;
}

export function scriptWordCount(blocks: ScriptBlock[]): number {
  return blocks.reduce(
    (sum, b) => sum + String(b.content || '').trim().split(/\s+/).filter(Boolean).length,
    0
  );
}

export function formatRelativeDate(value?: string): string {
  if (!value) return '';
  const date = new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z');
  if (Number.isNaN(date.getTime())) return '';
  const diff = Date.now() - date.getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString();
}

export function useScriptLibrary() {
  const [scripts, setScripts] = useState<Script[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getScripts();
      setScripts(data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load scripts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return { scripts, loading, error, reload: load };
}
