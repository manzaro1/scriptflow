"use client";

import React from 'react';
import { Badge } from "@/components/ui/badge";
import { ChevronDown, Clapperboard, MapPin, Sun } from 'lucide-react';
import ShotCard from "./ShotCard";
import type { StoryboardScene } from "@/types/storyboard";

interface SceneCardProps {
  scene: StoryboardScene;
  expanded: boolean;
  onToggle: () => void;
  copiedPrompt: string | null;
  regeneratingShots: Set<string>;
  onCopyPrompt: (prompt: string, shotId: string) => void;
  onRegenerateShot: (shotId: string) => void;
  onUpdateDescription?: (shotId: string, description: string) => void;
}

const SceneCard = ({
  scene,
  expanded,
  onToggle,
  copiedPrompt,
  regeneratingShots,
  onCopyPrompt,
  onRegenerateShot,
  onUpdateDescription,
}: SceneCardProps) => {
  const shots = scene.shots || [];

  return (
    <section className="overflow-hidden rounded-xl border border-white/10 bg-[#111318] shadow-sm shadow-black/20">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={onToggle}
        className="flex w-full items-center gap-3 border-b border-white/10 bg-[#17191f] px-4 py-3 text-left transition-colors hover:bg-[#1c1f26] sm:px-5"
      >
        <span className="flex h-9 min-w-9 items-center justify-center rounded-md bg-orange-500/15 px-2 font-mono text-xs font-bold text-orange-300 ring-1 ring-inset ring-orange-400/25">
          {String(scene.sceneNumber).padStart(2, '0')}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold tracking-wide text-white sm:text-base">{scene.slugline}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/45">
            {scene.location && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{scene.location}</span>}
            {scene.timeOfDay && <span className="inline-flex items-center gap-1"><Sun className="h-3 w-3" />{scene.timeOfDay}</span>}
          </span>
        </span>
        {scene.mood && <Badge variant="outline" className="hidden border-orange-400/25 bg-orange-400/5 text-[10px] text-orange-200/80 sm:inline-flex">{scene.mood}</Badge>}
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-[10px] font-medium text-white/55">
          <Clapperboard className="h-3 w-3" />{shots.length} shots
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-white/40 transition-transform ${expanded ? 'rotate-180' : ''}`} />
      </button>

      {expanded && (
        <div className="space-y-4 p-3 sm:p-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {shots.map((shot, index) => (
              <ShotCard
                key={shot.id}
                shot={{ ...shot, shotNumber: String(index + 1) }}
                isRegenerating={regeneratingShots.has(shot.id)}
                isPromptCopied={copiedPrompt === shot.id}
                onCopyPrompt={() => onCopyPrompt(shot.imagePrompt, shot.id)}
                onRegenerate={() => onRegenerateShot(shot.id)}
                onUpdateDescription={onUpdateDescription ? (id, desc) => onUpdateDescription(id, desc) : undefined}
                characterAvatar={undefined}
                hasAudio={false}
              />
            ))}
          </div>

          {(scene.continuityNotes || scene.directorNotes) && (
            <div className="grid gap-3 md:grid-cols-2">
              {scene.continuityNotes && (
                <div className="rounded-lg border border-sky-400/15 bg-sky-400/[0.04] p-3">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-sky-300">Continuity</div>
                  <p className="text-xs leading-relaxed text-white/60">{scene.continuityNotes}</p>
                </div>
              )}
              {scene.directorNotes && (
                <div className="rounded-lg border border-amber-400/15 bg-amber-400/[0.04] p-3">
                  <div className="mb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-amber-300">Director’s notes</div>
                  <p className="text-xs leading-relaxed text-white/60">{scene.directorNotes}</p>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default SceneCard;
