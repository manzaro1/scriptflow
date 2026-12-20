"use client";

import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clapperboard, Loader2, Sparkles, Check, ArrowLeft, Wand2 } from 'lucide-react';
import AIToolShell from '@/components/ai/AIToolShell';
import ScriptPicker from '@/components/ai/ScriptPicker';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { aiPrompt } from '@/utils/ai-client';
import { extractJSONFromResponse } from '@/utils/json-extract';
import { parseScriptBlocks, useScriptLibrary } from '@/lib/script-utils';
import { showError, showSuccess } from '@/utils/toast';

const STYLES = [
  { id: 'tarantino', label: 'Tarantino', desc: 'Snappy, pop-culture laden, tension through mundane conversation' },
  { id: 'sorkin', label: 'Sorkin', desc: 'Rapid-fire walk-and-talk, witty, overlapping rhythm' },
  { id: 'nolan', label: 'Nolan', desc: 'Cerebral, exposition-heavy, philosophical undertones' },
  { id: 'coen', label: 'Coen Bros', desc: 'Dry humor, quirky cadence, darkly comic' },
  { id: 'anderson', label: 'Wes Anderson', desc: 'Deadpan delivery, whimsical, formally polite' },
  { id: 'mamet', label: 'Mamet', desc: 'Staccato, aggressive, repetitive rhythms' },
  { id: 'cody', label: 'Diablo Cody', desc: 'Slang-heavy, irreverent, distinctly modern voice' },
];

interface PolishedLine {
  blockIndex: number;
  original: string;
  polished: string;
}

const DialoguePolishPage = () => {
  const navigate = useNavigate();
  const { scripts, loading } = useScriptLibrary();
  const [scriptId, setScriptId] = useState<string | null>(null);
  const [styleId, setStyleId] = useState<string | null>(null);
  const [polishing, setPolishing] = useState(false);
  const [results, setResults] = useState<PolishedLine[]>([]);
  const [applying, setApplying] = useState(false);

  const script = useMemo(() => scripts.find((s) => s.id === scriptId) || null, [scripts, scriptId]);
  const blocks = useMemo(() => parseScriptBlocks(script?.content), [script]);
  const dialogueCount = useMemo(() => blocks.filter((b) => b.type === 'dialogue').length, [blocks]);

  const polish = async () => {
    if (!styleId || polishing) return;
    const style = STYLES.find((s) => s.id === styleId);
    const dialogue = blocks.map((b, i) => ({ ...b, index: i })).filter((b) => b.type === 'dialogue');
    if (!dialogue.length) {
      showError('No dialogue found in this script.');
      return;
    }

    setPolishing(true);
    setResults([]);

    const { text, error } = await aiPrompt(
      `You are a dialogue specialist channeling the writing style of ${style?.label}.
Style description: ${style?.desc}

Rewrite the following dialogue lines in this writer's distinctive voice. Keep the same meaning and plot points, but transform the cadence, word choice, and rhythm to match the style.

Return a JSON array where each item has:
- "blockIndex": the original block index number
- "original": the original dialogue text
- "polished": the rewritten dialogue in ${style?.label}'s style

Return ONLY valid JSON array, no markdown fences.`,
      dialogue.map((b) => `[${b.index}] ${b.content}`).join('\n'),
      0.7
    );

    setPolishing(false);

    if (error) {
      showError(error === 'NO_API_KEY' ? 'Set up AI in Settings > AI' : error);
      return;
    }

    const parsed = extractJSONFromResponse(text);
    const list: any[] = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as any)?.lines)
        ? (parsed as any).lines
        : [];

    if (!list.length) {
      showError('Could not read the polished dialogue. Please try again.');
      return;
    }

    setResults(
      list
        .filter((r) => typeof r?.polished === 'string')
        .map((r) => ({
          blockIndex: Number(r.blockIndex),
          original: String(r.original || blocks[Number(r.blockIndex)]?.content || ''),
          polished: String(r.polished),
        }))
        .filter((r) => Number.isInteger(r.blockIndex) && r.blockIndex >= 0 && r.blockIndex < blocks.length)
    );
  };

  const applyAll = async () => {
    if (!scriptId || !results.length || applying) return;
    setApplying(true);
    try {
      const updated = blocks.map((b, i) => {
        const hit = results.find((r) => r.blockIndex === i);
        return hit ? { ...b, content: hit.polished } : b;
      });
      await api.updateScript(scriptId, { content: updated });
      showSuccess('Polished dialogue saved to your script');
      navigate(`/editor?id=${scriptId}`);
    } catch (err: any) {
      showError(err.message || 'Could not save changes');
    } finally {
      setApplying(false);
    }
  };

  return (
    <AIToolShell
      title="Dialogue Polish"
      description="Rewrite your dialogue in a signature voice while keeping the story intact."
      icon={Clapperboard}
      accent="from-amber-500 to-orange-600"
    >
      {!scriptId && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Choose a script</h2>
          <ScriptPicker
            scripts={scripts}
            loading={loading}
            value={scriptId}
            onChange={(id) => {
              setScriptId(id);
              setResults([]);
              setStyleId(null);
            }}
            emptyHint="Create a script with dialogue, then come back to polish it."
          />
        </section>
      )}

      {scriptId && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">{script?.title || 'Script'}</h2>
              <Badge variant="outline" className="text-[10px]">
                {dialogueCount} dialogue line{dialogueCount === 1 ? '' : 's'}
              </Badge>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setScriptId(null);
                setResults([]);
              }}
            >
              <ArrowLeft size={14} /> Change script
            </Button>
          </div>

          {dialogueCount === 0 && (
            <div className="rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
              This script has no formatted dialogue blocks yet. Add some dialogue in the editor and
              come back.
            </div>
          )}

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              1. Pick a voice
            </h3>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {STYLES.map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setStyleId(style.id)}
                  className={`rounded-xl border p-3 text-left transition-all hover:border-primary/50 ${
                    styleId === style.id ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'bg-card'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm">{style.label}</span>
                    {styleId === style.id && <Check size={14} className="text-primary" />}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 leading-snug">{style.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <Button
            onClick={polish}
            disabled={!styleId || polishing || dialogueCount === 0}
            className="gap-2"
          >
            {polishing ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
            {polishing ? 'Polishing dialogue…' : 'Polish dialogue'}
          </Button>

          {results.length > 0 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  2. Review changes
                </h3>
                <Button onClick={applyAll} disabled={applying} className="gap-2">
                  {applying ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                  {applying ? 'Saving…' : 'Apply all to script'}
                </Button>
              </div>

              <div className="space-y-3">
                {results.map((r) => (
                  <div key={`${r.blockIndex}-${r.polished.slice(0, 12)}`} className="rounded-xl border bg-card p-4 grid gap-3 md:grid-cols-2">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">
                        Original
                      </p>
                      <p className="text-sm text-muted-foreground leading-relaxed">{r.original}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-primary mb-1">Polished</p>
                      <p className="text-sm leading-relaxed">{r.polished}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </AIToolShell>
  );
};

export default DialoguePolishPage;
