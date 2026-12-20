"use client";

import React from 'react';
import { cn } from "@/lib/utils";
import type { ElementType } from "./types";

const ELEMENTS: { type: ElementType; label: string; short: string; hint: string }[] = [
  { type: 'slugline', label: 'Scene Heading', short: 'Scene', hint: 'INT./EXT. location - time' },
  { type: 'action', label: 'Action', short: 'Action', hint: 'Describe what happens' },
  { type: 'character', label: 'Character', short: 'Character', hint: 'Speaker name' },
  { type: 'dialogue', label: 'Dialogue', short: 'Dialogue', hint: 'What they say' },
  { type: 'parenthetical', label: 'Parenthetical', short: '(Paren)', hint: '(how they say it)' },
  { type: 'transition', label: 'Transition', short: 'Transition', hint: 'CUT TO:, FADE OUT' },
];

interface EditorElementBarProps {
  currentType?: ElementType;
  disabled?: boolean;
  onSelect: (type: ElementType) => void;
}

const EditorElementBar = ({ currentType, disabled, onSelect }: EditorElementBarProps) => {
  return (
    <div className="editor-element-bar border-b bg-background/95 backdrop-blur px-2 py-2 shrink-0">
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground shrink-0 px-1 hidden sm:inline">Element</span>
        {ELEMENTS.map((el) => {
          const active = currentType === el.type;
          return (
            <button
              key={el.type}
              type="button"
              disabled={disabled}
              title={`${el.label}: ${el.hint}${disabled ? '' : ' (click to apply to current block)'}`}
              onMouseDown={(e) => {
                e.preventDefault();
                if (!disabled) onSelect(el.type);
              }}
              className={cn(
                "shrink-0 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors",
                active
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-muted/40 hover:bg-muted text-foreground border-border",
                disabled && "opacity-50 cursor-not-allowed"
              )}
            >
              <span className="sm:hidden">{el.short}</span>
              <span className="hidden sm:inline">{el.label}</span>
            </button>
          );
        })}
        <span className="text-[10px] text-muted-foreground shrink-0 pl-1 hidden md:inline">Tip: Tab cycles elements</span>
      </div>
    </div>
  );
};

export default EditorElementBar;
