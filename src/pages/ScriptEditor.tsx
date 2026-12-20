"use client";

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2, List, BrainCircuit, HelpCircle } from 'lucide-react';
import { showSuccess, showLoading, dismissToast, showError } from "@/utils/toast";
import { api } from "@/lib/api";
import { sanitizeInput } from "@/utils/security";
import RenameScriptModal from "@/components/RenameScriptModal";
import StoryboardGenerator from "@/components/StoryboardGenerator";
import SceneGeneratorModal from "@/components/SceneGeneratorModal";
import LoglineSynopsisModal from "@/components/ai/LoglineSynopsisModal";
import SceneRewriterModal from "@/components/ai/SceneRewriterModal";
import DialoguePolishModal from "@/components/ai/DialoguePolishModal";
import TranslationModal from "@/components/ai/TranslationModal";
import EditorToolbar from "@/components/editor/EditorToolbar";
import SceneNavigator from "@/components/editor/SceneNavigator";
import AIPanel from "@/components/editor/AIPanel";
import ScriptBlockItem from "@/components/editor/ScriptBlockItem";
import EditorElementBar from "@/components/editor/EditorElementBar";
import EditorTour, { shouldRunEditorTour } from "@/components/editor/EditorTour";
import type { ElementType, ScriptBlock } from "@/components/editor/types";
import { SCRIPT_TEMPLATES, getTemplate, buildTemplateBlocks } from "@/lib/templates";
import { cn } from "@/lib/utils";
import { AnimatePresence } from "framer-motion";
import { useAuth } from "@/hooks/use-auth";
import { callAIFunction } from "@/utils/ai";
import { extractCharacters } from "@/lib/script-utils";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";

const ScriptEditor = () => {
  const [isLgScreen, setIsLgScreen] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(min-width: 1024px)').matches;
  });
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsLgScreen(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  const [searchParams] = useSearchParams();
  const scriptId = searchParams.get('id');
  const { user: authUser } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [showRightPanel, setShowRightPanel] = useState<'ai' | null>(null);
  const [aiTab, setAiTab] = useState<string>("overseer");
  const [activeCharChat, setActiveCharChat] = useState<string | null>(null);
  const [isStoryboardOpen, setIsStoryboardOpen] = useState(false);
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [isSceneGenOpen, setIsSceneGenOpen] = useState(false);
  const [isLoglineOpen, setIsLoglineOpen] = useState(false);
  const [isRewriterOpen, setIsRewriterOpen] = useState(false);
  const [isPolishOpen, setIsPolishOpen] = useState(false);
  const [isTranslateOpen, setIsTranslateOpen] = useState(false);
  const [showSceneNav, setShowSceneNav] = useState(false);
  const [showTour, setShowTour] = useState(false);
  const [autocompleteEnabled, setAutocompleteEnabled] = useState(() => {
    try { return localStorage.getItem('scriptflow_autocomplete') === 'true'; } catch { return false; }
  });

  // AI state
  const [aiSuggestion, setAiSuggestion] = useState<string | null>(null);
  const [suggestionBlockId, setSuggestionBlockId] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const [scriptTitle, setScriptTitle] = useState("");
  const [scriptAuthor, setScriptAuthor] = useState("");
  const [blocks, setBlocks] = useState<ScriptBlock[]>([]);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [isReadOnly, setIsReadOnly] = useState(false);

  const [focusedBlockId, setFocusedBlockId] = useState<string | null>(null);
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null);
  const blockRefs = useRef<{ [key: string]: HTMLDivElement | null }>({});
  const blocksRef = useRef<ScriptBlock[]>([]);
  const templateBlockIds = useRef<Set<string>>(new Set());

  useEffect(() => { blocksRef.current = blocks; }, [blocks]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const TAWK_ID = '69e6215fe166a41c328b6b12';
    const TAWK_WIDGET_ID = '1jmlf4nqp';
    if (document.querySelector('script[data-tawk-scriptflow]')) return;
    (window as any).Tawk_API = (window as any).Tawk_API || {};
    (window as any).Tawk_LoadStart = new Date();
    const s1 = document.createElement('script');
    s1.async = true;
    s1.src = `https://embed.tawk.to/${TAWK_ID}/${TAWK_WIDGET_ID}`;
    s1.charset = 'UTF-8';
    s1.setAttribute('crossorigin', '*');
    s1.dataset.tawkScriptflow = 'true';
    document.head.appendChild(s1);
    return () => {
      try {
        document.querySelector('script[data-tawk-scriptflow]')?.remove();
        document.querySelectorAll('[id^="tawk"], [class^="tawk"], [class*="tawk"]').forEach((node) => node.remove());
      } catch {}
    };
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleSave();
      }
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        setShowRightPanel(prev => prev === 'ai' ? null : 'ai');
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  useEffect(() => {
    const fetchScript = async () => {
      if (!scriptId || !authUser) return;
      try {
        const data = await api.getScript(scriptId);
        setScriptTitle(data.title);
        setScriptAuthor(data.author || '');
        const readOnly = data.user_id !== authUser.id;
        if (readOnly) setIsReadOnly(true);
        const parsedContent = JSON.parse(data.content);
        const rawContent = Array.isArray(parsedContent) && parsedContent.length > 0 ? parsedContent : [{ id: '1', type: 'slugline', content: 'EXT. NEW SCENE - DAY' }];
        const parsedBlocks = rawContent.map((b: any) => ({ ...b, content: sanitizeInput(b.content) }));
        setBlocks(parsedBlocks);
        setTemplateId(data.template_id || null);
        if (data.template_id) {
          parsedBlocks.forEach((b: ScriptBlock) => templateBlockIds.current.add(b.id));
        }
        if (!readOnly && shouldRunEditorTour()) {
          setTimeout(() => setShowTour(true), 600);
        }
      } catch {
        showError("Failed to load script.");
      }
      setLoading(false);
    };
    fetchScript();
  }, [scriptId, authUser]);

  useEffect(() => {
    if (pendingFocusId && blockRefs.current[pendingFocusId] && !isReadOnly) {
      const el = blockRefs.current[pendingFocusId];
      el?.focus();
      const range = document.createRange();
      const sel = window.getSelection();
      if (el && el.childNodes.length) {
        try {
          range.setStart(el.childNodes[0], el.innerText.length);
          range.collapse(true);
          sel?.removeAllRanges();
          sel?.addRange(range);
        } catch {}
      }
      setPendingFocusId(null);
    }
  }, [pendingFocusId, blocks, isReadOnly]);

  const syncBlockFromDOM = (id: string) => {
    const el = blockRefs.current[id];
    if (el) blocksRef.current = blocksRef.current.map(b => b.id === id ? { ...b, content: el.innerText } : b);
  };

  const handleSave = async () => {
    if (!scriptId || isReadOnly) return;
    setSaving(true);
    const toastId = showLoading("Saving...");
    const updated = blocksRef.current.map(b => ({ ...b, content: blockRefs.current[b.id]?.innerText || b.content }));
    try {
      await api.updateScript(scriptId, { content: updated, title: sanitizeInput(scriptTitle), author: sanitizeInput(scriptAuthor) });
      setHasUnsaved(false);
      showSuccess("Saved");
    } catch {
      showError("Failed to save");
    } finally {
      dismissToast(toastId);
      setSaving(false);
    }
  };

  const handleAutocompleteToggle = useCallback((enabled: boolean) => {
    setAutocompleteEnabled(enabled);
    try { localStorage.setItem('scriptflow_autocomplete', String(enabled)); } catch {}
  }, []);

  const handleFixBlock = useCallback((blockIndex: number, newType: string, newContent: string) => {
    const updated = blocksRef.current.map((b, i) => i === blockIndex ? { ...b, type: newType as ElementType, content: newContent } : b);
    setBlocks(updated);
    const el = blockRefs.current[blocksRef.current[blockIndex]?.id];
    if (el) el.innerText = newContent;
    setHasUnsaved(true);
  }, []);

  const handleFixAll = useCallback((fixes: { blockIndex: number; newType: string; newContent: string }[]) => {
    const updated = [...blocksRef.current];
    fixes.forEach(fix => {
      if (updated[fix.blockIndex]) {
        updated[fix.blockIndex] = { ...updated[fix.blockIndex], type: fix.newType as ElementType, content: fix.newContent };
        const el = blockRefs.current[updated[fix.blockIndex].id];
        if (el) el.innerText = fix.newContent;
      }
    });
    setBlocks(updated);
    setHasUnsaved(true);
  }, []);

  const handleDialoguePolishApply = useCallback((updates: { blockIndex: number; newContent: string }[]) => {
    const updated = [...blocksRef.current];
    updates.forEach(u => {
      if (updated[u.blockIndex]) {
        updated[u.blockIndex] = { ...updated[u.blockIndex], content: u.newContent };
        const el = blockRefs.current[updated[u.blockIndex].id];
        if (el) el.innerText = u.newContent;
      }
    });
    setBlocks(updated);
    setHasUnsaved(true);
  }, []);

  const handleInsertScene = useCallback((newBlocks: ScriptBlock[]) => {
    const idx = focusedBlockId ? blocks.findIndex(b => b.id === focusedBlockId) : blocks.length - 1;
    let insertAt = idx + 1;
    for (let i = idx + 1; i < blocks.length; i++) {
      if (blocks[i].type === 'slugline') { insertAt = i; break; }
      insertAt = i + 1;
    }
    const updated = [...blocks.slice(0, insertAt), ...newBlocks, ...blocks.slice(insertAt)];
    setBlocks(updated);
    setHasUnsaved(true);
    if (newBlocks.length) setPendingFocusId(newBlocks[0].id);
  }, [blocks, focusedBlockId]);

  const handleApplyTranslation = useCallback((newBlocks: ScriptBlock[]) => {
    setBlocks(newBlocks as ScriptBlock[]);
    newBlocks.forEach(b => {
      const el = blockRefs.current[b.id];
      if (el) { el.innerText = b.content; el.dataset.initialized = 'true'; }
    });
    setHasUnsaved(true);
  }, []);

  const handleApplyTemplate = useCallback(async (newTemplateId: string) => {
    if (!scriptId || isReadOnly) return;
    try {
      await api.applyTemplate(scriptId, newTemplateId);
      const newBlocks = buildTemplateBlocks(newTemplateId) as ScriptBlock[];
      templateBlockIds.current = new Set(newBlocks.map((b) => b.id));
      setBlocks(newBlocks);
      setTemplateId(newTemplateId);
      setHasUnsaved(true);
      if (newBlocks.length) setPendingFocusId(newBlocks[0].id);
      showSuccess(`Applied ${getTemplate(newTemplateId).name} template`);
    } catch {
      showError("Failed to apply template.");
    }
  }, [scriptId, isReadOnly]);

  const setBlockType = useCallback((type: ElementType) => {
    if (isReadOnly) return;
    let targetId = focusedBlockId;
    if (!targetId && blocksRef.current.length > 0) targetId = blocksRef.current[blocksRef.current.length - 1].id;
    if (!targetId) return;
    const idx = blocksRef.current.findIndex(b => b.id === targetId);
    if (idx === -1) return;
    const updated = blocksRef.current.map((b, i) => i === idx ? { ...b, type } : b);
    blocksRef.current = updated;
    setBlocks(updated);
    setHasUnsaved(true);
    setFocusedBlockId(targetId);
    setTimeout(() => blockRefs.current[targetId!]?.focus(), 0);
  }, [focusedBlockId, isReadOnly]);

  const triggerAutocomplete = useCallback(async () => {
    if (isReadOnly || !focusedBlockId) return;
    syncBlockFromDOM(focusedBlockId);
    const idx = blocksRef.current.findIndex(b => b.id === focusedBlockId);
    if (idx === -1) return;
    setAiLoading(true); setSuggestionBlockId(focusedBlockId); setAiSuggestion(null);
    try {
      const { data } = await callAIFunction('ai-autocomplete', { blocks: blocksRef.current, currentBlockIndex: idx });
      if (data?.suggestion) setAiSuggestion(data.suggestion);
    } catch {}
    setAiLoading(false);
  }, [focusedBlockId, isReadOnly]);

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (isReadOnly) return;
    const block = blocksRef.current[index];
    if (e.key === 'j' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); triggerAutocomplete(); return; }
    if (e.key === 'Tab') {
      e.preventDefault();
      if (aiSuggestion) {
        const el = blockRefs.current[block.id];
        if (el) { el.innerText += (el.innerText.trim() ? ' ' : '') + aiSuggestion; setAiSuggestion(null); syncBlockFromDOM(block.id); setHasUnsaved(true); }
        return;
      }
      const types: ElementType[] = ['action', 'character', 'parenthetical', 'dialogue', 'slugline', 'transition'];
      const nextType = types[(types.indexOf(block.type) + 1) % types.length];
      const updated = blocksRef.current.map((b, i) => i === index ? { ...b, type: nextType } : b);
      setBlocks(updated); blocksRef.current = updated; setHasUnsaved(true); return;
    }
    if (e.key === 'Escape' && aiSuggestion) { setAiSuggestion(null); return; }
    if (e.key === 'Enter') {
      e.preventDefault(); syncBlockFromDOM(block.id);
      const newId = Math.random().toString(36).substr(2, 9);
      const newBlocks = [...blocksRef.current];
      newBlocks.splice(index + 1, 0, { id: newId, type: 'action', content: '' });
      setBlocks(newBlocks); blocksRef.current = newBlocks; setPendingFocusId(newId); setHasUnsaved(true); return;
    }
    if (e.key === 'Backspace' && !blockRefs.current[block.id]?.innerText && blocksRef.current.length > 1) {
      e.preventDefault(); const tid = blocksRef.current[index - 1]?.id || blocksRef.current[index + 1]?.id;
      const nb = blocksRef.current.filter((_, i) => i !== index);
      setBlocks(nb); blocksRef.current = nb; if (tid) setPendingFocusId(tid); setHasUnsaved(true);
    }
  };

  const handleBlur = (index: number) => {
    if (isReadOnly) return;
    const block = blocksRef.current[index];
    if (!block) return;
    const el = blockRefs.current[block.id];
    if (!el) return;
    let content = el.innerText; let type = block.type;
    const isTemplateBlock = templateBlockIds.current.has(block.id);
    if (!isTemplateBlock) {
      const upper = content.toUpperCase().trim();
      if (upper.startsWith('INT.') || upper.startsWith('EXT.')) type = 'slugline';
      else if (upper.match(/^(CUT TO:|FADE (IN|OUT).|SMASH CUT TO:)$/)) type = 'transition';
    }
    if (['slugline', 'character', 'transition'].includes(type)) { content = content.toUpperCase(); el.innerText = content; }
    const updated = blocksRef.current.map((b, i) => i === index ? { ...b, content, type } : b);
    blocksRef.current = updated;
    setBlocks(updated);
    setHasUnsaved(true);
  };

  const autocompleteTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleInputWithAutocomplete = useCallback(() => {
    setHasUnsaved(true);
    if (autocompleteEnabled && focusedBlockId) {
      if (autocompleteTimerRef.current) clearTimeout(autocompleteTimerRef.current);
      autocompleteTimerRef.current = setTimeout(() => { triggerAutocomplete(); }, 1500);
    }
  }, [autocompleteEnabled, focusedBlockId, triggerAutocomplete]);

  const pageCount = Math.max(1, Math.ceil(blocks.length / 15));
  const sceneSlugs = useMemo(() => blocks.filter(b => b.type === 'slugline'), [blocks]);
  const uniqueCharacters = useMemo(() => extractCharacters(blocks), [blocks]);
  const focusedBlockType = blocks.find(b => b.id === focusedBlockId)?.type;

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (!hasUnsaved || !scriptId || isReadOnly) return;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    autoSaveTimerRef.current = setTimeout(async () => {
      const updated = blocksRef.current.map(b => ({ ...b, content: blockRefs.current[b.id]?.innerText || b.content }));
      try {
        await api.updateScript(scriptId, { content: updated, title: sanitizeInput(scriptTitle), author: sanitizeInput(scriptAuthor) });
        setHasUnsaved(false);
      } catch {}
    }, 3000);
    return () => { if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current); };
  }, [hasUnsaved, scriptId, isReadOnly, scriptTitle, scriptAuthor]);

  if (!scriptId) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-background">
        <div className="text-center space-y-4">
          <p className="text-lg font-semibold">No script selected</p>
          <p className="text-sm text-muted-foreground">Open a script from your dashboard to start editing.</p>
          <a href="/dashboard" className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90">Go to Dashboard</a>
        </div>
      </div>
    );
  }

  if (loading) return <div className="h-screen w-screen flex items-center justify-center"><Loader2 className="animate-spin" /></div>;


  const handleEmailBackup = async () => {
    if (!scriptId) return;
    const tid = showLoading('Sending script backup to your email...');
    try {
      const res = await api.emailScriptBackup(scriptId);
      dismissToast(tid);
      showSuccess(`Backup emailed to ${res.email || 'your account email'}`);
    } catch (err: any) {
      dismissToast(tid);
      showError(err?.message || 'Failed to email backup');
    }
  };

  const handleDownload = () => {
    const content = blocksRef.current.map((block) => {
      const text = blockRefs.current[block.id]?.innerText || block.content;
      if (block.type === 'slugline') return `\n${text.toUpperCase()}\n`;
      if (block.type === 'character') return `\n${text.toUpperCase()}`;
      if (block.type === 'dialogue') return `    ${text}`;
      if (block.type === 'parenthetical') return `  (${text})`;
      if (block.type === 'transition') return `\n${text.toUpperCase()}\n`;
      return text;
    }).join('\n');
    const blob = new Blob([`${scriptTitle.toUpperCase()}\n\nWritten by ${scriptAuthor}\n\n${content}\n`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${scriptTitle.trim() || 'Untitled Script'}.fountain`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const aiOpen = showRightPanel === 'ai';

  return (
    <div className="h-screen flex flex-col bg-background text-foreground">
      <EditorTour run={showTour} onDone={() => setShowTour(false)} />
      <EditorToolbar
        scriptId={scriptId} scriptTitle={scriptTitle} scriptAuthor={scriptAuthor} isReadOnly={isReadOnly}
        pageCount={pageCount} hasUnsaved={hasUnsaved} saving={saving} user={authUser}
        templateId={templateId}
        templates={SCRIPT_TEMPLATES.map((t) => ({ id: t.id, name: t.name, description: t.description }))}
        focusedBlockType={focusedBlockType}
        onSave={handleSave} onRenameClick={() => setIsRenameModalOpen(true)}

        onStoryboardEngineClick={() => setIsStoryboardOpen(true)} onGenerateSceneClick={() => setIsSceneGenOpen(true)}
        onOverseerClick={() => setShowRightPanel(aiOpen ? null : 'ai')} showOverseer={aiOpen}
        autocompleteEnabled={autocompleteEnabled} onAutocompleteToggle={handleAutocompleteToggle}
        onLoglineClick={() => setIsLoglineOpen(true)} onRewriterClick={() => setIsRewriterOpen(true)}
        onPolishClick={() => setIsPolishOpen(true)} onTranslateClick={() => setIsTranslateOpen(true)}
        onTemplateChange={handleApplyTemplate}
        onDownload={handleDownload}
        onEmailBackup={handleEmailBackup}
        onScenesClick={() => setShowSceneNav(true)}
        onHelpClick={() => setShowTour(true)}
      />

      <EditorElementBar currentType={focusedBlockType} disabled={isReadOnly} onSelect={setBlockType} />

      <div className="lg:hidden border-b bg-background px-2 py-1.5 flex items-center gap-2 shrink-0 overflow-x-auto no-scrollbar">
        <Button variant="outline" size="sm" className="h-8 gap-1.5 shrink-0 editor-scenes-toggle" onClick={() => setShowSceneNav(true)}>
          <List size={14} /> Scenes
        </Button>
        <Button variant={aiOpen ? "secondary" : "outline"} size="sm" className="h-8 gap-1.5 shrink-0 editor-ai-toggle" onClick={() => setShowRightPanel(aiOpen ? null : 'ai')}>
          <BrainCircuit size={14} /> AI
        </Button>
        <Button variant="ghost" size="sm" className="h-8 gap-1.5 shrink-0" onClick={() => setShowTour(true)}>
          <HelpCircle size={14} /> Tour
        </Button>
        <div className="ml-auto text-[10px] text-muted-foreground font-medium px-1 shrink-0 whitespace-nowrap">
          {focusedBlockType ? focusedBlockType.toUpperCase() : 'ELEMENT'}
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden relative">
        <SceneNavigator blocks={blocks} sceneSlugs={sceneSlugs} focusedBlockId={focusedBlockId} onSceneClick={(id) => { setFocusedBlockId(id); blockRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }} />

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-2 sm:p-4 md:p-8 lg:p-12 flex justify-center bg-muted/30">
          <div className="editor-script-area w-full max-w-[8.5in] min-h-[60vh] md:min-h-[11in] bg-white text-black shadow-xl py-5 sm:py-8 md:py-[1in] px-3 sm:px-6 md:pl-[1.5in] md:pr-[1in] font-screenplay text-[12pt] screenplay-page relative" style={{ direction: 'ltr' }}>
            <div className="hidden md:block absolute top-6 right-[1in] text-[10pt] text-gray-400">1.</div>
            <div className="text-center mb-6 sm:mb-8 md:mb-12 uppercase">
              <h1 className={cn("text-lg sm:text-xl md:text-2xl font-bold rounded px-2 outline-none break-words", !isReadOnly && "focus:bg-violet-50")} contentEditable={!isReadOnly} suppressContentEditableWarning onBlur={(e) => { if (!isReadOnly) { setScriptTitle(sanitizeInput(e.currentTarget.innerText)); setHasUnsaved(true); } }}>{scriptTitle.toUpperCase()}</h1>
              <p className="mt-2 text-sm">Written by</p>
              <p className={cn("mt-1 rounded px-2 min-w-[100px] inline-block outline-none break-words max-w-full", !isReadOnly && "focus:bg-violet-50")} contentEditable={!isReadOnly} suppressContentEditableWarning onBlur={(e) => { if (!isReadOnly) { setScriptAuthor(sanitizeInput(e.currentTarget.innerText)); setHasUnsaved(true); } }}>{scriptAuthor}</p>
            </div>
            {blocks.map((block, i) => (
              <ScriptBlockItem
                key={block.id} block={block} index={i} isReadOnly={isReadOnly} isFocused={focusedBlockId === block.id}
                blockRef={el => { blockRefs.current[block.id] = el; if (el && el.dataset.initialized !== 'true') { el.innerText = block.content; el.dataset.initialized = 'true'; } }}
                onKeyDown={(e) => handleKeyDown(e, i)} onInput={handleInputWithAutocomplete} onBlur={() => handleBlur(i)} onFocus={() => { setFocusedBlockId(block.id); setAiSuggestion(null); }}
                getCharacterName={() => { for (let j = i-1; j>=0; j--) { if (blocks[j].type === 'character') return blocks[j].content; if (['slugline', 'action'].includes(blocks[j].type)) break; } return 'UNKNOWN'; }}
                onApplySuggestion={(t) => { const el = blockRefs.current[block.id]; if (el) { el.innerText = t; syncBlockFromDOM(block.id); setBlocks([...blocksRef.current]); setHasUnsaved(true); } }}
                aiLoading={aiLoading} aiSuggestion={aiSuggestion} isSuggestionTarget={suggestionBlockId === block.id} scriptBlocks={blocks}
              />
            ))}
          </div>
        </main>

        <div className="hidden lg:block">
          <AnimatePresence>
            {aiOpen && (
              <AIPanel isOpen={true} onClose={() => setShowRightPanel(null)} aiTab={aiTab} setAiTab={setAiTab} uniqueCharacters={uniqueCharacters} activeCharChat={activeCharChat} setActiveCharChat={setActiveCharChat} blocks={blocks} scriptTitle={scriptTitle} onFixBlock={handleFixBlock} onFixAll={handleFixAll} />
            )}
          </AnimatePresence>
        </div>
      </div>

      <Sheet open={showSceneNav} onOpenChange={setShowSceneNav}>
        <SheetContent side="left" className="w-[85vw] max-w-sm p-0">
          <div className="h-full overflow-y-auto">
            <SceneNavigator blocks={blocks} sceneSlugs={sceneSlugs} focusedBlockId={focusedBlockId} onSceneClick={(id) => { setFocusedBlockId(id); setShowSceneNav(false); setTimeout(() => blockRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 100); }} inSheet />
          </div>
        </SheetContent>
      </Sheet>

      <Sheet open={aiOpen && !isLgScreen} onOpenChange={(open) => { if (!open) setShowRightPanel(null); else setShowRightPanel('ai'); }}>
        <SheetContent side="right" className="w-[95vw] sm:max-w-xl p-0 lg:hidden">
          <div className="h-full overflow-hidden">
            <AIPanel isOpen={true} onClose={() => setShowRightPanel(null)} aiTab={aiTab} setAiTab={setAiTab} uniqueCharacters={uniqueCharacters} activeCharChat={activeCharChat} setActiveCharChat={setActiveCharChat} blocks={blocks} scriptTitle={scriptTitle} onFixBlock={handleFixBlock} onFixAll={handleFixAll} asSheet />
          </div>
        </SheetContent>
      </Sheet>

      <SceneGeneratorModal isOpen={isSceneGenOpen} onOpenChange={setIsSceneGenOpen} existingCharacters={uniqueCharacters} onInsert={(nb) => { const idx = blocks.findIndex(b => b.id === focusedBlockId); const ins = idx === -1 ? blocks.length : idx + 1; const upd = [...blocks.slice(0, ins), ...(nb as ScriptBlock[]), ...blocks.slice(ins)]; setBlocks(upd); blocksRef.current = upd; setHasUnsaved(true); if (nb.length) setPendingFocusId(nb[0].id); }} />
      <StoryboardGenerator isOpen={isStoryboardOpen} onOpenChange={setIsStoryboardOpen} scriptBlocks={blocks} scriptTitle={scriptTitle} scriptId={scriptId} />
      <RenameScriptModal isOpen={isRenameModalOpen} onOpenChange={setIsRenameModalOpen} currentTitle={scriptTitle} onRename={(t) => { setScriptTitle(sanitizeInput(t)); setHasUnsaved(true); }} />
      <LoglineSynopsisModal isOpen={isLoglineOpen} onOpenChange={setIsLoglineOpen} blocks={blocks} scriptTitle={scriptTitle} />
      <SceneRewriterModal isOpen={isRewriterOpen} onOpenChange={setIsRewriterOpen} blocks={blocks} focusedBlockId={focusedBlockId} onInsertScene={handleInsertScene} />
      <DialoguePolishModal isOpen={isPolishOpen} onOpenChange={setIsPolishOpen} blocks={blocks} onApply={handleDialoguePolishApply} />
      <TranslationModal isOpen={isTranslateOpen} onOpenChange={setIsTranslateOpen} blocks={blocks} scriptTitle={scriptTitle} onApplyTranslation={handleApplyTranslation} />
    </div>
  );
};

export default ScriptEditor;
