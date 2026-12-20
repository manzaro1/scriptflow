"use client";

import React from 'react';
import {
  FileText,
  Lightbulb,
  Upload,
  MessageSquare,
  Film,
  Clapperboard,
  Tv,
  Scroll,
  Feather,
  PenTool,
  FileCheck2,
  ArrowRight,
  X,
  ArrowUpRight,
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import NewScriptModal from "./NewScriptModal";
import { SCRIPT_TEMPLATES } from "@/lib/templates";
import { useNavigate } from 'react-router-dom';
import { cn } from "@/lib/utils";

interface QuickActionsBarProps {
  onCreateScript?: () => void;
  className?: string;
}

const quickActions = [
  {
    id: 'import-script',
    label: 'Import script',
    description: 'Upload .fdx, .pdf, or .txt into the editor',
    icon: Upload,
    action: 'import',
  },
  {
    id: 'templates',
    label: 'Start from template',
    description: 'Feature film, short, TV pilot, or series',
    icon: FileText,
    action: 'templates',
  },
  {
    id: 'ai-brainstorm',
    label: 'Brainstorm',
    description: 'Shape loglines, beats, and concepts',
    icon: Lightbulb,
    action: 'brainstorm',
  },
  {
    id: 'character-chat',
    label: 'Character chat',
    description: 'Interview characters in their voice',
    icon: MessageSquare,
    action: 'character-chat',
  },
  {
    id: 'dialogue-polish',
    label: 'Dialogue polish',
    description: 'Tighten subtext and pacing',
    icon: PenTool,
    action: 'dialogue-polish',
  },
  {
    id: 'coverage-report',
    label: 'Coverage report',
    description: 'Structural notes and script feedback',
    icon: FileCheck2,
    action: 'coverage',
  },
];

const TEMPLATE_ICONS: Record<string, typeof Film> = {
  FileText,
  Film,
  Clapperboard,
  Tv,
  Sparkles: Lightbulb,
  BrainCircuit: Lightbulb,
  Feather,
  Scroll,
};

export const QuickActionsBar = ({ onCreateScript, className }: QuickActionsBarProps) => {
  const navigate = useNavigate();
  const [showTemplates, setShowTemplates] = React.useState(false);
  const [showNewScript, setShowNewScript] = React.useState(false);
  const [pendingTemplate, setPendingTemplate] = React.useState<string>('blank');

  const handleAction = (action: string) => {
    switch (action) {
      case 'import':
        navigate('/editor?import=true');
        break;
      case 'templates':
        setShowTemplates(true);
        break;
      case 'brainstorm':
        navigate('/brainstorm');
        break;
      case 'character-chat':
        navigate('/character-chat');
        break;
      case 'dialogue-polish':
        navigate('/dialogue-polish');
        break;
      case 'coverage':
        navigate('/coverage');
        break;
    }
  };

  return (
    <section className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold text-foreground">Studio tools</h2>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {quickActions.map((action) => (
          <button
            key={action.id}
            type="button"
            className="group flex items-center gap-3 rounded-xl border border-border bg-card px-3.5 py-3 text-left transition-colors hover:border-primary/40 hover:bg-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={() => handleAction(action.action)}
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 text-muted-foreground transition-colors group-hover:border-primary/30 group-hover:text-primary">
              <action.icon size={16} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium text-foreground">{action.label}</span>
              <span className="block truncate text-xs text-muted-foreground">{action.description}</span>
            </span>
            <ArrowUpRight size={14} className="shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
          </button>
        ))}
      </div>

      {showTemplates && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4 backdrop-blur-sm"
          onClick={() => setShowTemplates(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-border bg-card p-6 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold tracking-tight text-foreground">Choose a template</h3>
                <p className="text-sm text-muted-foreground">Start from a structure that fits your story</p>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => setShowTemplates(false)} aria-label="Close templates">
                <X size={16} />
              </Button>
            </div>
            <div className="space-y-2">
              {SCRIPT_TEMPLATES.map((t) => {
                const Icon = TEMPLATE_ICONS[t.icon] || FileText;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className="group flex w-full items-center gap-3 rounded-lg border border-border bg-background p-3 text-left transition-colors hover:border-primary/40 hover:bg-accent/50"
                    onClick={() => {
                      setShowTemplates(false);
                      setPendingTemplate(t.id);
                      setShowNewScript(true);
                    }}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-border bg-muted/60 text-foreground group-hover:text-primary">
                      <Icon size={16} />
                    </span>
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium text-foreground">{t.name}</span>
                      <span className="block text-xs text-muted-foreground">{t.description}</span>
                    </span>
                    <ArrowRight size={15} className="shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <NewScriptModal
        open={showNewScript}
        onOpenChange={setShowNewScript}
        onComplete={onCreateScript}
        initialTemplate={pendingTemplate}
        hideTrigger
      />
    </section>
  );
};

export default QuickActionsBar;
