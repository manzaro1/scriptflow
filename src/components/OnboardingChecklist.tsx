"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  ArrowRight,
  ChevronDown,
  FilePlus2,
  Flag,
  PenLine,
  PlayCircle,
  Sparkles,
  Tag,
  UserCircle2,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { AnimatePresence, animate, motion, useReducedMotion } from 'framer-motion';

const STORAGE_KEY = 'sf_onboarding_checklist_hidden';
const COLORS = ['#f43f5e', '#a855f7', '#06b6d4', '#f59e0b', '#22c55e', '#ec4899', '#3b82f6', '#eab308'];

type Particle = {
  id: string;
  x: number;
  y: number;
  rot: number;
  color: string;
  w: number;
  h: number;
  delay: number;
};

const makeParticles = (count: number, spread: number): Particle[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `p-${i}-${Math.random().toString(36).slice(2, 8)}`,
    x: (Math.random() - 0.5) * spread * 2,
    y: -40 - Math.random() * spread * 0.9,
    rot: (Math.random() - 0.5) * 900,
    color: COLORS[i % COLORS.length],
    w: 5 + Math.random() * 7,
    h: 3 + Math.random() * 5,
    delay: Math.random() * 0.18,
  }));

const Confetti = ({
  count,
  spread = 170,
  className,
}: {
  count: number;
  spread?: number;
  className?: string;
}) => {
  const reduceMotion = useReducedMotion();
  const particles = useMemo(() => makeParticles(count, spread), [count, spread]);
  if (reduceMotion) return null;

  return (
    <div className={cn('pointer-events-none absolute z-20 h-0 w-0', className)} aria-hidden="true">
      {particles.map((p) => (
        <motion.span
          key={p.id}
          className="absolute block rounded-[1px]"
          style={{ width: p.w, height: p.h, backgroundColor: p.color }}
          initial={{ x: 0, y: 0, rotate: 0, opacity: 0, scale: 0.4 }}
          animate={{
            x: p.x,
            y: [0, p.y, p.y + 110, p.y + 230],
            rotate: p.rot,
            opacity: [0, 1, 1, 0],
            scale: [0.4, 1, 1, 0.6],
          }}
          transition={{
            duration: 1.5,
            delay: p.delay,
            times: [0, 0.15, 0.7, 1],
            ease: [0.2, 0.7, 0.35, 1],
          }}
        />
      ))}
    </div>
  );
};

const ProgressRing = ({ percent, complete }: { percent: number; complete: boolean }) => {
  const reduceMotion = useReducedMotion();
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const [display, setDisplay] = useState(0);
  const valueRef = useRef(0);

  useEffect(() => {
    const controls = animate(valueRef.current, percent, {
      duration: reduceMotion ? 0 : 0.8,
      ease: 'easeOut',
      onUpdate: (v) => {
        valueRef.current = v;
        setDisplay(v);
      },
    });
    return () => controls.stop();
  }, [percent, reduceMotion]);

  return (
    <div className="relative h-16 w-16 shrink-0">
      <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
        <circle cx="32" cy="32" r={radius} fill="none" strokeWidth="6" className="stroke-muted" />
        <motion.circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          stroke="url(#sf-onboarding-gradient)"
          strokeDasharray={circumference}
          initial={false}
          animate={{ strokeDashoffset: circumference * (1 - percent / 100) }}
          transition={{ type: 'spring', stiffness: 80, damping: 18 }}
        />
        <defs>
          <linearGradient id="sf-onboarding-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f43f5e" />
            <stop offset="50%" stopColor="#a855f7" />
            <stop offset="100%" stopColor="#6366f1" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatePresence mode="wait" initial={false}>
          {complete ? (
            <motion.span
              key="done"
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 380, damping: 16 }}
            >
              <Sparkles size={18} className="text-emerald-500" />
            </motion.span>
          ) : (
            <motion.span
              key="pct"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-sm font-black tabular-nums"
            >
              {Math.round(display)}%
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

type StepDef = {
  id: string;
  title: string;
  description: string;
  icon: LucideIcon;
  done: boolean;
  actionLabel: string;
  onAction: () => void;
};

interface OnboardingChecklistProps {
  scripts: any[];
  collaboratorCount: number;
  user: any;
  onCreateScript: () => void;
  onTagScript: (id: string) => void;
  ready?: boolean;
}

const OnboardingChecklist = ({
  scripts,
  collaboratorCount,
  user,
  onCreateScript,
  onTagScript,
  ready = true,
}: OnboardingChecklistProps) => {
  const navigate = useNavigate();
  const safeScripts = useMemo(() => (Array.isArray(scripts) ? scripts : []), [scripts]);

  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [collapsed, setCollapsed] = useState(false);
  const [rowBurst, setRowBurst] = useState<string | null>(null);
  const [cardBurst, setCardBurst] = useState(0);
  const prevDoneRef = useRef<Set<string> | null>(null);
  const burstTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const parsed = useMemo(() => {
    let pages = 0;
    let words = 0;
    let scenes = 0;
    let tagged = 0;
    let finals = 0;

    for (const script of safeScripts) {
      let blocks: any = script?.content;
      if (typeof blocks === 'string') {
        try {
          blocks = JSON.parse(blocks);
        } catch {
          blocks = [];
        }
      }
      if (!Array.isArray(blocks)) blocks = [];

      pages += Math.max(1, Math.ceil(blocks.length / 15));
      for (const block of blocks) {
        if (block?.type === 'slugline' || block?.type === 'scene') scenes++;
        if (block?.content) {
          words += String(block.content).trim().split(/\s+/).filter(Boolean).length;
        }
      }

      let tags: any = script?.tags;
      if (typeof tags === 'string') {
        try {
          tags = JSON.parse(tags);
        } catch {
          tags = [];
        }
      }
      if (Array.isArray(tags) && tags.length > 0) tagged++;
      if (script?.status === 'Final') finals++;
    }

    return { pages, words, scenes, tagged, finals };
  }, [safeScripts]);

  const firstScript = safeScripts[0];

  const openFirstScript = useCallback(() => {
    if (firstScript?.id) {
      navigate(`/editor?id=${firstScript.id}`);
      return;
    }
    onCreateScript();
  }, [firstScript?.id, navigate, onCreateScript]);

  const firstUntagged = useMemo(
    () =>
      safeScripts.find((script) => {
        let tags: any = script?.tags;
        if (typeof tags === 'string') {
          try {
            tags = JSON.parse(tags);
          } catch {
            tags = [];
          }
        }
        return !Array.isArray(tags) || tags.length === 0;
      }),
    [safeScripts]
  );

  const steps = useMemo<StepDef[]>(
    () => [
      {
        id: 'profile',
        title: 'Set up your profile',
        description: 'Add your name, country and profession for proper credits.',
        icon: UserCircle2,
        done: !!user?.profile_complete,
        actionLabel: 'Complete',
        onAction: () => navigate('/profile-setup?redirect=/dashboard'),
      },
      {
        id: 'script',
        title: 'Create your first script',
        description: 'Start from scratch or import an existing screenplay.',
        icon: FilePlus2,
        done: safeScripts.length > 0,
        actionLabel: 'Create',
        onAction: onCreateScript,
      },
      {
        id: 'scene',
        title: 'Draft your first scene',
        description: 'Write a slugline and a few lines of action in the editor.',
        icon: PenLine,
        done: parsed.scenes > 0 || parsed.words >= 50,
        actionLabel: 'Write',
        onAction: openFirstScript,
      },
      {
        id: 'tag',
        title: 'Tag a script',
        description: 'Organise your library by genre, client or production stage.',
        icon: Tag,
        done: parsed.tagged > 0,
        actionLabel: 'Tag',
        onAction: () => {
          if (firstUntagged?.id) onTagScript(firstUntagged.id);
          else openFirstScript();
        },
      },
      {
        id: 'collaborator',
        title: 'Invite a collaborator',
        description: 'Share a script with a co-writer, editor or producer.',
        icon: Users,
        done: collaboratorCount > 0,
        actionLabel: 'Invite',
        onAction: openFirstScript,
      },
      {
        id: 'final',
        title: 'Mark a script as Final',
        description: 'Lock in a finished draft and celebrate the win.',
        icon: Flag,
        done: parsed.finals > 0,
        actionLabel: 'Finish',
        onAction: openFirstScript,
      },
    ],
    [
      user?.profile_complete,
      safeScripts.length,
      parsed.scenes,
      parsed.words,
      parsed.tagged,
      parsed.finals,
      collaboratorCount,
      navigate,
      onCreateScript,
      openFirstScript,
      firstUntagged?.id,
      onTagScript,
    ]
  );

  const doneCount = steps.filter((step) => step.done).length;
  const percent = Math.round((doneCount / steps.length) * 100);
  const complete = doneCount === steps.length;
  const nextStepId = steps.find((step) => !step.done)?.id;

  useEffect(() => {
    if (!ready) return;

    const doneNow = new Set(steps.filter((step) => step.done).map((step) => step.id));

    if (prevDoneRef.current === null) {
      prevDoneRef.current = doneNow;
      if (doneNow.size === steps.length) setCollapsed(true);
      return;
    }

    const newlyDone = [...doneNow].filter((id) => !prevDoneRef.current?.has(id));
    prevDoneRef.current = doneNow;

    if (newlyDone.length === 0) return;

    setCollapsed(false);
    if (burstTimer.current) clearTimeout(burstTimer.current);

    if (doneNow.size === steps.length) {
      setCardBurst((n) => n + 1);
      burstTimer.current = setTimeout(() => {
        setRowBurst(null);
        setCardBurst(0);
      }, 1800);
    } else {
      setRowBurst(newlyDone[0]);
      burstTimer.current = setTimeout(() => setRowBurst(null), 1600);
    }
  }, [steps, ready]);

  useEffect(() => () => {
    if (burstTimer.current) clearTimeout(burstTimer.current);
  }, []);

  const hideChecklist = () => {
    try {
      localStorage.setItem(STORAGE_KEY, 'true');
    } catch {
      // ignore storage failures
    }
    setHidden(true);
  };

  const replayTour = () => {
    try {
      localStorage.removeItem('hasSeenOnboarding');
    } catch {
      // ignore storage failures
    }
    window.location.reload();
  };

  if (hidden) return null;
  if (safeScripts.length >= 5 && !complete) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="relative"
    >
      <motion.div
        className="relative overflow-hidden rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/[0.07] via-background to-purple-500/[0.07] p-5 shadow-sm"
        animate={complete ? { boxShadow: '0 12px 40px -18px rgba(168, 85, 247, 0.55)' } : undefined}
        transition={{ duration: 0.5 }}
      >
        <div
          className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full bg-primary/10 blur-3xl"
          aria-hidden="true"
        />

        {cardBurst > 0 && <Confetti key={cardBurst} count={64} spread={240} className="left-1/2 top-1/2" />}

        <div className="relative flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <ProgressRing percent={percent} complete={complete} />
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold tracking-tight">
                  {complete ? "You're all set" : 'Getting started'}
                </h2>
                <AnimatePresence>
                  {complete && (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.5, rotate: -20 }}
                      animate={{ opacity: 1, scale: 1, rotate: 0 }}
                      transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                      className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400"
                    >
                      Complete
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {complete
                  ? 'Every step ticked off — now go write something unforgettable.'
                  : `${doneCount} of ${steps.length} steps complete${parsed.words > 0 ? ` • ${parsed.words.toLocaleString()} words written` : ''}`}
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0"
            onClick={() => setCollapsed((value) => !value)}
            aria-label={collapsed ? 'Expand onboarding checklist' : 'Collapse onboarding checklist'}
            aria-expanded={!collapsed}
          >
            <motion.span animate={{ rotate: collapsed ? 0 : 180 }} transition={{ duration: 0.25 }}>
              <ChevronDown size={18} />
            </motion.span>
          </Button>
        </div>

        <div className="relative mt-4 h-2 w-full overflow-hidden rounded-full bg-muted">
          <motion.div
            className="relative h-full rounded-full bg-gradient-to-r from-rose-500 via-fuchsia-500 to-violet-500"
            initial={{ width: 0 }}
            animate={{ width: `${percent}%` }}
            transition={{ type: 'spring', stiffness: 70, damping: 18 }}
          >
            <div className="h-full w-full animate-shimmer bg-[linear-gradient(110deg,transparent,rgba(255,255,255,0.5),transparent)] bg-[length:200%_100%]" />
          </motion.div>
        </div>

        <AnimatePresence initial={false}>
          {!collapsed && (
            <motion.div
              key="steps"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden"
            >
              <div className="mt-4 space-y-2">
                {steps.map((step, index) => {
                  const isNext = step.id === nextStepId && !complete;
                  const Icon = step.icon;

                  return (
                    <motion.div
                      key={step.id}
                      layout
                      initial={{ opacity: 0, x: -14 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.35, delay: index * 0.05, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <button
                        type="button"
                        onClick={step.onAction}
                        disabled={step.done}
                        className={cn(
                          'group relative flex w-full items-center gap-3 overflow-visible rounded-xl border bg-card/70 px-3 py-2.5 text-left transition-colors',
                          step.done
                            ? 'cursor-default border-emerald-500/25 bg-emerald-500/[0.04]'
                            : 'border-border hover:border-primary/40 hover:bg-primary/[0.04]'
                        )}
                      >
                        {rowBurst === step.id && (
                          <Confetti count={22} spread={130} className="right-10 top-1/2" />
                        )}

                        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center">
                          {isNext && (
                            <motion.span
                              className="absolute inset-0 rounded-full border-2 border-primary/60"
                              animate={{ scale: [1, 1.45], opacity: [0.65, 0] }}
                              transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                              aria-hidden="true"
                            />
                          )}
                          <AnimatePresence initial={false} mode="wait">
                            {step.done ? (
                              <motion.span
                                key="done"
                                initial={{ scale: 0.5 }}
                                animate={{ scale: 1 }}
                                transition={{ type: 'spring', stiffness: 420, damping: 16 }}
                                className="absolute inset-0 flex items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-[0_0_0_4px_rgba(16,185,129,0.12)]"
                              >
                                <svg
                                  viewBox="0 0 24 24"
                                  className="h-4 w-4"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth={3.2}
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <motion.path
                                    d="M4 12.5l5 5L20 6.5"
                                    initial={{ pathLength: 0, opacity: 0 }}
                                    animate={{ pathLength: 1, opacity: 1 }}
                                    transition={{
                                      pathLength: { duration: 0.45, ease: 'easeOut', delay: 0.08 },
                                      opacity: { duration: 0.08 },
                                    }}
                                  />
                                </svg>
                              </motion.span>
                            ) : (
                              <motion.span
                                key="pending"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1 }}
                                exit={{ opacity: 0 }}
                                className={cn(
                                  'absolute inset-0 flex items-center justify-center rounded-full border',
                                  isNext
                                    ? 'border-primary/40 bg-primary/10 text-primary'
                                    : 'border-border bg-muted/60 text-muted-foreground'
                                )}
                              >
                                <Icon size={16} />
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </span>

                        <span className="min-w-0 flex-1">
                          <span
                            className={cn(
                              'block text-sm font-semibold transition-colors',
                              step.done && 'text-muted-foreground line-through decoration-emerald-500/50'
                            )}
                          >
                            {step.title}
                          </span>
                          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                            {step.description}
                          </span>
                        </span>

                        {step.done ? (
                          <motion.span
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400"
                          >
                            Done
                          </motion.span>
                        ) : (
                          <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-primary opacity-80 transition-all group-hover:gap-2 group-hover:opacity-100">
                            {step.actionLabel}
                            <ArrowRight size={13} />
                          </span>
                        )}
                      </button>
                    </motion.div>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[11px] text-muted-foreground">
                  Steps tick off automatically as you use ScriptFlow.
                </p>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 text-xs" onClick={replayTour}>
                    <PlayCircle size={13} /> Replay tour
                  </Button>
                  {complete ? (
                    <Button size="sm" className="h-7 px-3 text-xs" onClick={hideChecklist}>
                      Hide
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs text-muted-foreground"
                      onClick={hideChecklist}
                    >
                      Don't show again
                    </Button>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
};

export default OnboardingChecklist;
