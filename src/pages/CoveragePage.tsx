"use client";

import React, { useMemo, useState } from 'react';
import { HelpCircle, ArrowLeft, FileText } from 'lucide-react';
import AIToolShell from '@/components/ai/AIToolShell';
import ScriptPicker from '@/components/ai/ScriptPicker';
import CoverageReport from '@/components/ai/CoverageReport';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { parseScriptBlocks, useScriptLibrary } from '@/lib/script-utils';

const CoveragePage = () => {
  const { scripts, loading } = useScriptLibrary();
  const [scriptId, setScriptId] = useState<string | null>(null);

  const script = useMemo(() => scripts.find((s) => s.id === scriptId) || null, [scripts, scriptId]);
  const blocks = useMemo(() => parseScriptBlocks(script?.content), [script]);

  return (
    <AIToolShell
      title="Coverage Report"
      description="Get a professional reader's report: premise, structure, characters, dialogue, marketability, and a clear recommendation."
      icon={HelpCircle}
      accent="from-orange-500 to-red-500"
    >
      {!scriptId && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Choose a script</h2>
          <ScriptPicker
            scripts={scripts}
            loading={loading}
            value={scriptId}
            onChange={setScriptId}
            emptyHint="Create a script first, then come back for coverage."
          />
        </section>
      )}

      {scriptId && script && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText size={15} className="text-muted-foreground" />
              <h2 className="text-sm font-semibold">{script.title || 'Untitled'}</h2>
              <Badge variant="outline" className="text-[10px]">
                {blocks.length} blocks
              </Badge>
            </div>
            <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => setScriptId(null)}>
              <ArrowLeft size={14} /> Change script
            </Button>
          </div>

          <div className="rounded-2xl border bg-card p-4 md:p-6">
            <CoverageReport blocks={blocks} scriptTitle={script.title} />
          </div>
        </section>
      )}
    </AIToolShell>
  );
};

export default CoveragePage;
