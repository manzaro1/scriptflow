"use client";

import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Check,
  ChevronDown,
  Clock,
  Copy,
  Edit3,
  Image,
  Loader2,
  RefreshCw,
  Volume2,
} from 'lucide-react';
import type { StoryboardShot } from "@/types/storyboard";

interface ShotCardProps {
  shot: StoryboardShot;
  isRegenerating: boolean;
  isPromptCopied: boolean;
  onCopyPrompt: () => void;
  onRegenerate: () => void;
  onUpdateDescription?: (shotId: string, description: string) => void;
  characterAvatar?: string;
  hasAudio?: boolean;
}

const ShotCard = ({ shot, isRegenerating, isPromptCopied, onCopyPrompt, onRegenerate, onUpdateDescription, characterAvatar, hasAudio }: ShotCardProps) => {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(shot.description || '');
  const [showDetails, setShowDetails] = useState(true);

  const saveDescription = () => {
    setEditing(false);
    if (editText.trim() && editText !== shot.description && onUpdateDescription) {
      onUpdateDescription(shot.id, editText.trim());
    }
  };

  const formatShotNumber = (num: number | string) => String(num).padStart(2, '0');
  const details = [
    { label: 'Action', value: shot.detailedAction || shot.description },
    { label: 'Dialogue', value: shot.dialogue },
    { label: 'Camera', value: [shot.cameraMovement, shot.lens, shot.shotType].filter(Boolean).join(' · ') },
    { label: 'Mood', value: [shot.mood, shot.emotion, shot.lighting].filter(Boolean).join(' · ') },
    { label: 'Transition', value: [shot.transition, shot.motionType].filter(Boolean).join(' · ') },
  ].filter((detail) => detail.value && String(detail.value).trim());

  return (
    <article className="group relative overflow-hidden rounded-lg border border-white/10 bg-[#17191f] transition-colors hover:border-orange-400/40">
      <div className="absolute inset-y-0 left-0 z-10 w-[3px] bg-orange-500/80" />
      <div className="relative aspect-video overflow-hidden bg-[#0c0e12]">
        {shot.imageUrl ? (
          <img src={shot.imageUrl} alt={shot.description || 'Storyboard shot'} className="absolute inset-0 h-full w-full object-cover" />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[radial-gradient(ellipse_at_center,#252831_0%,#101116_72%)]">
            {isRegenerating ? <Loader2 className="h-7 w-7 animate-spin text-orange-400" /> : <Image className="h-7 w-7 text-white/25" />}
            <span className="text-[10px] font-medium uppercase tracking-[0.15em] text-white/40">{isRegenerating ? 'Rendering frame' : 'Frame pending'}</span>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent" />
        <div className="absolute left-2.5 top-2.5 rounded bg-black/65 px-2 py-1 text-[9px] font-bold uppercase tracking-[0.14em] text-orange-200 backdrop-blur-sm">
          {String(shot.shotType || '').replace(/-/g, ' ') || 'Shot'}
        </div>
        <div className="absolute right-2.5 top-2.5 flex h-7 min-w-7 items-center justify-center rounded bg-black/70 px-1.5 font-mono text-[10px] font-bold text-white backdrop-blur-sm">
          {formatShotNumber(shot.shotNumber)}
        </div>
        <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 text-[10px] font-medium text-white/80">
          <Clock className="h-3 w-3 text-orange-300" />{shot.duration || 0}s
          {shot.cameraMovement && <><span className="text-white/40">·</span><span className="truncate">{String(shot.cameraMovement).replace(/-/g, ' ')}</span></>}
        </div>
        <div className="absolute right-2 bottom-2 flex translate-y-1 gap-1 opacity-0 transition-all group-hover:translate-y-0 group-hover:opacity-100 focus-within:translate-y-0 focus-within:opacity-100">
          <Button variant="secondary" size="icon" className="h-7 w-7 border-0 bg-black/70 text-white hover:bg-black" onClick={onCopyPrompt} title="Copy image prompt">
            {isPromptCopied ? <Check className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
          </Button>
          <Button variant="secondary" size="icon" className="h-7 w-7 border-0 bg-orange-500 text-white hover:bg-orange-400" onClick={onRegenerate} disabled={isRegenerating} title="Regenerate frame">
            {isRegenerating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      <div className="p-3 sm:p-3.5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            {editing ? (
              <div className="flex gap-1.5">
                <Input
                  value={editText}
                  onChange={(event) => setEditText(event.target.value)}
                  onBlur={saveDescription}
                  onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); saveDescription(); } }}
                  className="h-8 border-white/15 bg-black/30 text-xs text-white"
                  autoFocus
                />
                <Button size="icon" variant="outline" className="h-8 w-8 border-white/15 text-orange-300" onClick={saveDescription} aria-label="Save description"><Check className="h-3.5 w-3.5" /></Button>
              </div>
            ) : (
              <p className="text-[11px] leading-[1.55] text-white/75">{shot.description || shot.detailedAction || 'No shot description yet.'}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center">
            {onUpdateDescription && <Button variant="ghost" size="icon" className="h-7 w-7 text-white/35 hover:text-orange-300" onClick={() => { setEditText(shot.description || ''); setEditing(true); }} title="Edit description"><Edit3 className="h-3.5 w-3.5" /></Button>}
            <Button variant="ghost" size="icon" className="h-7 w-7 text-white/35 hover:text-white" onClick={() => setShowDetails((value) => !value)} title={showDetails ? 'Hide shot details' : 'Show shot details'} aria-expanded={showDetails}><ChevronDown className={`h-3.5 w-3.5 transition-transform ${showDetails ? 'rotate-180' : ''}`} /></Button>
          </div>
        </div>

        {showDetails && details.length > 0 && (
          <div className="mt-3 space-y-1.5 border-t border-white/8 pt-2.5">
            {details.map((detail) => (
              <div key={detail.label} className="text-[10px] leading-relaxed">
                <span className="mr-1 font-semibold uppercase tracking-wide text-orange-200/75">{detail.label}</span>
                <span className={detail.label === 'Dialogue' ? 'italic text-amber-200/80' : 'text-white/55'}>{String(detail.value)}</span>
              </div>
            ))}
          </div>
        )}
        {(characterAvatar || hasAudio) && <div className="mt-2 flex items-center gap-2">{characterAvatar && <img src={characterAvatar} alt="Character" className="h-5 w-5 rounded-full object-cover" />}{hasAudio && <Volume2 className="h-3.5 w-3.5 text-orange-300" />}</div>}
      </div>
    </article>
  );
};

export default ShotCard;
