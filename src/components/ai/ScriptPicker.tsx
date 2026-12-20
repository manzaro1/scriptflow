"use client";

import React from 'react';
import { FileText, Loader2, Check } from 'lucide-react';
import type { Script } from '@/lib/api';
import { cn } from '@/lib/utils';
import { formatRelativeDate, parseScriptBlocks, scriptWordCount } from '@/lib/script-utils';

interface ScriptPickerProps {
  scripts: Script[];
  loading?: boolean;
  value: string | null;
  onChange: (scriptId: string) => void;
  emptyHint?: string;
}

const ScriptPicker = ({ scripts, loading, value, onChange, emptyHint }: ScriptPickerProps) => {
  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
        <Loader2 size={16} className="animate-spin" />
        Loading your scripts…
      </div>
    );
  }

  if (!scripts.length) {
    return (
      <div className="rounded-xl border border-dashed p-8 text-center">
        <FileText className="mx-auto mb-2 text-muted-foreground" size={24} />
        <p className="text-sm font-medium">No scripts yet</p>
        <p className="text-xs text-muted-foreground mt-1">
          {emptyHint || 'Create a script first, then come back to use this AI tool.'}
        </p>
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {scripts.map((script) => {
        const blocks = parseScriptBlocks(script.content);
        const selected = value === script.id;
        return (
          <button
            key={script.id}
            type="button"
            onClick={() => onChange(script.id)}
            className={cn(
              'text-left rounded-xl border p-4 transition-all hover:border-primary/50 hover:shadow-sm',
              selected ? 'border-primary bg-primary/5 ring-1 ring-primary/30' : 'bg-card'
            )}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-semibold text-sm truncate">{script.title || 'Untitled'}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {blocks.length} blocks · {scriptWordCount(blocks).toLocaleString()} words
                  {script.updated_at ? ` · ${formatRelativeDate(script.updated_at)}` : ''}
                </p>
              </div>
              {selected ? (
                <span className="h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0">
                  <Check size={12} />
                </span>
              ) : (
                <span className="h-5 w-5 rounded-full border shrink-0" />
              )}
            </div>
            {(script.genre || script.status) && (
              <div className="flex flex-wrap gap-1.5 mt-3">
                {script.genre && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    {script.genre}
                  </span>
                )}
                {script.status && (
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                    {script.status}
                  </span>
                )}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default ScriptPicker;
