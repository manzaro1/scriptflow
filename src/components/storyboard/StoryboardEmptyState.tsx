"use client";

import React from 'react';
import { Button } from "@/components/ui/button";
import { Film, Layout, Loader2, Play, Wand2 } from 'lucide-react';

interface StoryboardEmptyStateProps {
  isGenerating: boolean;
  hasProgress: boolean;
  progressDone: number;
  progressTotal: number;
  onGenerate: () => void;
  onShowGrid: () => void;
  onShowSample: () => void;
}

const StoryboardEmptyState = ({
  isGenerating,
  hasProgress,
  progressDone,
  progressTotal,
  onGenerate,
  onShowGrid,
  onShowSample,
}: StoryboardEmptyStateProps) => (
  <div className="h-full flex items-center justify-center p-6">
    <div className="text-center space-y-4 max-w-md">
      <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center mx-auto">
        <Film className="w-10 h-10 text-white" />
      </div>
      <h2 className="text-xl font-bold">No Storyboard Yet</h2>
      <p className="text-muted-foreground">
        AI designs your production blueprint — scenes, shots, camera/lens notes, character consistency, environments, and render-ready frames for pre-production.
      </p>
      <div className="flex items-center gap-3 justify-center flex-wrap">
        <Button
          onClick={onGenerate}
          disabled={isGenerating}
          className="bg-gradient-to-r from-orange-600 to-amber-600"
        >
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Designing...
            </>
          ) : (
            <>
              <Wand2 className="w-4 h-4 mr-2" />
              Generate Storyboard
            </>
          )}
        </Button>
        <Button variant="outline" onClick={onShowGrid}>
          <Layout className="w-4 h-4 mr-2" />
          3x3 Grid Sheet
        </Button>
        <Button variant="outline" onClick={onShowSample}>
          <Play className="w-4 h-4 mr-2" />
          View Sample
        </Button>
      </div>
      {hasProgress && (
        <div className="max-w-xs mx-auto space-y-2">
          <div className="text-sm text-muted-foreground">
            Rendering AI frames {progressDone}/{progressTotal}...
          </div>
          <div className="h-2 bg-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all"
              style={{ width: `${(progressDone / Math.max(progressTotal, 1)) * 100}%` }}
            />
          </div>
        </div>
      )}
    </div>
  </div>
);

export default StoryboardEmptyState;
