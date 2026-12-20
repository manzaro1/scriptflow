"use client";

import React from 'react';
import { Button } from "@/components/ui/button";
import { Image, Sparkles } from 'lucide-react';

interface RenderStatusBarProps {
  progress: { done: number; total: number } | null;
  missing: number;
  onRenderMissing: () => void;
}

const RenderStatusBar = ({ progress, missing, onRenderMissing }: RenderStatusBarProps) => {
  const label = progress
    ? `Rendering AI frames ${progress.done}/${progress.total}...`
    : missing > 0
      ? `${missing} frame${missing > 1 ? 's' : ''} not rendered yet`
      : 'All frames rendered';

  return (
    <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg border">
      <div className="flex items-center gap-3 text-sm text-muted-foreground">
        <Image className="w-4 h-4 text-orange-500" />
        {label}
      </div>
      {!progress && missing > 0 && (
        <Button size="sm" variant="outline" onClick={onRenderMissing}>
          <Sparkles className="w-4 h-4 mr-2" />
          Render Missing Frames
        </Button>
      )}
      {progress && (
        <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all"
            style={{ width: `${(progress.done / Math.max(progress.total, 1)) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
};

export default RenderStatusBar;
