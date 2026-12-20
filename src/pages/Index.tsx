"use client";

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import Navbar from "@/components/Navbar";
import Sidebar from "@/components/Sidebar";
import ScriptCard from "@/components/ScriptCard";
import NewScriptModal from "@/components/NewScriptModal";
import ProductionStats from "@/components/ProductionStats";
import OnboardingTour from "@/components/OnboardingTour";
import ScriptCardSkeleton from "@/components/ScriptCardSkeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Filter,
  SearchX,
  RefreshCw,
  Film,
  Plus,
  ArrowRight,
  Sparkles,
  Tag,
  Archive,
  ArchiveRestore,
  X,
  Trash2,
} from 'lucide-react';
import { api, type Script } from "@/lib/api";
import { QuickActionsBar } from "@/components/QuickActionsBar";
import { AIAssistantPanel } from "@/components/AIAssistantPanel";
import ProfileIncompleteNotice from "@/components/ProfileIncompleteNotice";
import ResumeWritingCard from "@/components/ResumeWritingCard";
import ActivityFeed from "@/components/ActivityFeed";
import OnboardingChecklist from "@/components/OnboardingChecklist";
import ScriptTagsModal from "@/components/ScriptTagsModal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/hooks/use-auth";
import { showError } from '@/utils/toast';
import { sanitizeInput } from '@/utils/security';

const VALID_TABS = new Set(['all', 'recent', 'shared', 'archived']);

const parseScriptMetrics = (content: unknown) => {
  let blocks = content;
  if (typeof blocks === 'string') {
    try { blocks = JSON.parse(blocks); } catch { blocks = []; }
  }
  if (!Array.isArray(blocks)) blocks = [];

  const pages = Math.max(1, Math.ceil((blocks as unknown[]).length / 15));
  let words = 0;
  let scenes = 0;

  for (const b of blocks as Array<{ type?: string; content?: unknown }>) {
    if (b?.type === 'slugline' || b?.type === 'scene') scenes++;
    if (b?.content) words += String(b.content).trim().split(/\s+/).filter(Boolean).length;
  }

  return { pages, words, scenes, blocks: blocks as Array<{ content?: unknown }> };
};

const Index = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') || 'all';
  const activeTab = VALID_TABS.has(tabParam) ? tabParam : 'all';

  const setActiveTab = (nextTab: string) => {
    const params = new URLSearchParams(searchParams);
    if (nextTab === 'all') {
      params.delete('tab');
    } else {
      params.set('tab', nextTab);
    }
    setSearchParams(params, { replace: true });
  };

  const [scripts, setScripts] = useState<Script[]>([]);
  const [loading, setLoading] = useState(true);
  const [genreFilter, setGenreFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [collaboratorCount, setCollaboratorCount] = useState(0);
  const [showAIAssistant, setShowAIAssistant] = useState(false);
  const [aiAssistantScriptId, setAIAssistantScriptId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [tagFilter, setTagFilter] = useState<string>('all');
  const [tagsModalOpen, setTagsModalOpen] = useState(false);
  const [editingScriptId, setEditingScriptId] = useState<string | null>(null);
  const [newScriptOpen, setNewScriptOpen] = useState(false);
  const [hasActivity, setHasActivity] = useState(false);

  const fetchScripts = useCallback(async (showSkeleton = true) => {
    if (!user) return;
    if (showSkeleton) setLoading(true);

    try {
      const scriptData = await api.getScripts();
      setScripts(scriptData || []);
      const count = await api.getCollaboratorCount();
      setCollaboratorCount(count);
    } catch (err) {
      console.error("[Dashboard] Error:", err);
      showError("Failed to load scripts.");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) fetchScripts();
  }, [user, fetchScripts]);

  const metricsById = useMemo(() => {
    const map = new Map<string, ReturnType<typeof parseScriptMetrics>>();
    if (!Array.isArray(scripts)) return map;
    for (const s of scripts) {
      map.set(s.id, parseScriptMetrics(s.content));
    }
    return map;
  }, [scripts]);

  const filteredScripts = useMemo(() => {
    if (!Array.isArray(scripts)) return [];
    return scripts.filter(script => {
      const matchesTab =
        activeTab === "all" ||
        (activeTab === "recent" && script.status !== 'Archived') ||
        (activeTab === "shared" && script.user_id !== user?.id) ||
        (activeTab === "archived" && script.status === 'Archived');

      const matchesGenre = genreFilter === "all" || script.genre === genreFilter;
      const q = searchQuery.trim().toLowerCase();
      let matchesSearch = !q;
      if (q) {
        matchesSearch =
          (script.title || "").toLowerCase().includes(q) ||
          (script.author || "").toLowerCase().includes(q);
        if (!matchesSearch) {
          const m = metricsById.get(script.id);
          if (m) {
            matchesSearch = m.blocks.some(b =>
              b && typeof b === "object" &&
              String(b.content || "").toLowerCase().includes(q)
            );
          }
        }
      }

      const matchesTag = tagFilter === 'all' || (Array.isArray(script.tags) && script.tags.includes(tagFilter));
      return matchesTab && matchesGenre && matchesSearch && matchesTag;
    });
  }, [scripts, activeTab, genreFilter, searchQuery, user?.id, tagFilter, metricsById]);

  const stats = useMemo(() => {
    if (!Array.isArray(scripts)) return { total: 0, finished: 0, pages: 0, pagesThisWeek: 0, words: 0, scenes: 0 };
    const finished = scripts.filter(s => s.status === 'Final').length;
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
    let pages = 0, pagesThisWeek = 0, words = 0, scenes = 0;

    for (const s of scripts) {
      const m = metricsById.get(s.id) || { pages: 1, words: 0, scenes: 0 };
      pages += m.pages;
      words += m.words;
      scenes += m.scenes;

      const updated = new Date(s.updated_at).getTime();
      if (updated >= weekAgo) pagesThisWeek += m.pages;
    }

    return { total: scripts.length, finished, pages, pagesThisWeek, words, scenes };
  }, [scripts, metricsById]);

  const tabCounts = useMemo(() => {
    if (!Array.isArray(scripts)) return { all: 0, recent: 0, shared: 0, archived: 0 };
    return {
      all: scripts.length,
      recent: scripts.filter(s => s.status !== 'Archived').length,
      shared: scripts.filter(s => s.user_id !== user?.id).length,
      archived: scripts.filter(s => s.status === 'Archived').length,
    };
  }, [scripts, user?.id]);

  const genres = ["all", ...new Set(scripts.map(s => s.genre).filter((g): g is string => Boolean(g && g.trim())))];
  const allTags = useMemo(() => {
    const tags = new Set<string>();
    for (const s of scripts) {
      if (Array.isArray(s.tags)) {
        for (const t of s.tags) if (t) tags.add(t);
      }
    }
    return ["all", ...Array.from(tags).sort()];
  }, [scripts]);

  const handleRename = async (id: string, newTitle: string) => {
    try {
      const sanitizedTitle = sanitizeInput(newTitle);
      await api.updateScript(id, { title: sanitizedTitle });
      fetchScripts(false);
    } catch {
      showError("Failed to rename.");
    }
  };

  const handleStatusChange = async (id: string, status: string) => {
    try {
      await api.updateScript(id, { status });
      fetchScripts(false);
    } catch {
      showError("Failed to update status.");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteScript(id);
      fetchScripts(false);
    } catch {
      showError("Failed to delete.");
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleBulk = async (action: 'archive' | 'unarchive' | 'delete' | 'add_tag' | 'remove_tag') => {
    if (selectedIds.length === 0) return;
    try {
      if (action === 'archive') await api.bulkScripts(selectedIds, 'archive');
      if (action === 'unarchive') await api.bulkScripts(selectedIds, 'unarchive');
      if (action === 'delete') await api.bulkScripts(selectedIds, 'delete');
      if (action === 'add_tag') {
        const tag = prompt('Tag to add:');
        if (tag) await api.bulkScripts(selectedIds, 'add_tag', { tag: tag.trim() });
      }
      if (action === 'remove_tag') {
        const tag = prompt('Tag to remove:');
        if (tag) await api.bulkScripts(selectedIds, 'remove_tag', { tag: tag.trim() });
      }
      setSelectedIds([]);
      fetchScripts(false);
    } catch (e: unknown) {
      showError(e instanceof Error ? e.message : 'Bulk action failed');
    }
  };

  const openEditTags = (id: string) => {
    setEditingScriptId(id);
    setTagsModalOpen(true);
  };

  const handleSaveTags = async (tags: string[]) => {
    if (!editingScriptId) return;
    try {
      await api.updateScript(editingScriptId, { tags });
      fetchScripts(false);
    } catch (e: unknown) {
      showError(e instanceof Error ? e.message : 'Failed to save tags');
    } finally {
      setTagsModalOpen(false);
      setEditingScriptId(null);
    }
  };

  const hasActiveFilters = genreFilter !== 'all' || tagFilter !== 'all' || searchQuery.trim().length > 0;
  const isNewUser = !loading && scripts.length === 0;

  if (isNewUser) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col">
        <Navbar onSearch={setSearchQuery} />
        <div className="flex flex-1">
          <Sidebar />
          <main className="flex-1 p-6 md:p-8 overflow-y-auto">
            <div className="mx-auto max-w-3xl space-y-8 pt-6">
              <ProfileIncompleteNotice />
              <div className="rounded-xl border border-border bg-card p-8 text-center">
                <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Film className="h-6 w-6" />
                </div>
                <h1 className="text-2xl font-semibold tracking-tight">Start your first screenplay</h1>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                  Write from a blank page, pick a structure template, or import an existing script.
                </p>
                <div className="mt-6">
                  <NewScriptModal
                    open={newScriptOpen}
                    onOpenChange={setNewScriptOpen}
                    onComplete={() => fetchScripts(false)}
                  >
                    <Button size="lg" className="gap-2">
                      <Plus size={18} />
                      Create First Script
                      <ArrowRight size={16} />
                    </Button>
                  </NewScriptModal>
                </div>
              </div>
              <OnboardingChecklist
                scripts={scripts}
                collaboratorCount={collaboratorCount}
                user={user}
                onCreateScript={() => setNewScriptOpen(true)}
                onTagScript={openEditTags}
                ready={!loading}
              />
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <OnboardingTour />
      <Navbar onSearch={setSearchQuery} />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="mx-auto max-w-6xl space-y-6">
            <ProfileIncompleteNotice />

            <header className="tour-scripts-header flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                  Scripts
                </h1>
                <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                  {stats.total} {stats.total === 1 ? 'project' : 'projects'} · {stats.pages.toLocaleString()} pages · {stats.words.toLocaleString()} words
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-9 w-9 text-muted-foreground hover:text-foreground"
                  onClick={() => fetchScripts(false)}
                  disabled={loading}
                  title="Refresh scripts"
                  aria-label="Refresh scripts"
                >
                  <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5"
                  onClick={() => { setAIAssistantScriptId(null); setShowAIAssistant(true); }}
                >
                  <Sparkles size={15} className="text-primary" />
                  AI Assistant
                </Button>
                <NewScriptModal
                  open={newScriptOpen}
                  onOpenChange={setNewScriptOpen}
                  onComplete={() => fetchScripts(false)}
                >
                  <Button size="sm" className="h-9 gap-1.5 font-medium">
                    <Plus size={16} />
                    New Script
                  </Button>
                </NewScriptModal>
              </div>
            </header>

            <OnboardingChecklist
              scripts={scripts}
              collaboratorCount={collaboratorCount}
              user={user}
              onCreateScript={() => setNewScriptOpen(true)}
              onTagScript={openEditTags}
              ready={!loading}
            />

            <div className={hasActivity ? "grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,0.75fr)]" : "space-y-4"}>
              <div className="space-y-4">
                <ResumeWritingCard scripts={scripts} />
                <ProductionStats
                  totalScripts={stats.total}
                  totalFinished={stats.finished}
                  totalPages={stats.pages}
                  totalCollaborators={collaboratorCount}
                  pagesThisWeek={stats.pagesThisWeek}
                  totalWords={stats.words}
                  totalScenes={stats.scenes}
                />
              </div>
              <div className={hasActivity ? "min-h-0" : "hidden"}>
                <ActivityFeed onHasItems={setHasActivity} />
              </div>
            </div>

            <QuickActionsBar onCreateScript={() => fetchScripts(false)} />

            <section className="space-y-4 pt-2">
              {selectedIds.length > 0 && (
                <div className="flex flex-col gap-3 rounded-xl border border-primary/30 bg-primary/[0.04] p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded bg-primary px-1.5 text-xs font-semibold text-primary-foreground tabular-nums">
                      {selectedIds.length}
                    </span>
                    <span className="font-medium text-foreground">selected</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => handleBulk('archive')}>
                      <Archive size={13} className="mr-1.5" />Archive
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => handleBulk('unarchive')}>
                      <ArchiveRestore size={13} className="mr-1.5" />Unarchive
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => handleBulk('add_tag')}>
                      <Tag size={13} className="mr-1.5" />Add Tag
                    </Button>
                    <Button size="sm" variant="outline" className="h-8 text-xs" onClick={() => handleBulk('remove_tag')}>
                      <X size={13} className="mr-1.5" />Remove Tag
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      className="h-8 text-xs"
                      onClick={() => { if (confirm('Delete selected scripts?')) handleBulk('delete'); }}
                    >
                      <Trash2 size={13} className="mr-1.5" />Delete
                    </Button>
                    <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => setSelectedIds([])}>
                      Clear
                    </Button>
                  </div>
                </div>
              )}

              <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <TabsList className="tour-tabs h-9 w-full justify-start rounded-lg bg-muted p-1 sm:w-auto">
                    <TabsTrigger value="all" className="rounded-md px-3 py-1 text-xs font-medium">
                      All <span className="ml-1.5 text-muted-foreground tabular-nums">{tabCounts.all}</span>
                    </TabsTrigger>
                    <TabsTrigger value="recent" className="rounded-md px-3 py-1 text-xs font-medium">
                      Recent <span className="ml-1.5 text-muted-foreground tabular-nums">{tabCounts.recent}</span>
                    </TabsTrigger>
                    <TabsTrigger value="shared" className="rounded-md px-3 py-1 text-xs font-medium">
                      Shared <span className="ml-1.5 text-muted-foreground tabular-nums">{tabCounts.shared}</span>
                    </TabsTrigger>
                    <TabsTrigger value="archived" className="rounded-md px-3 py-1 text-xs font-medium">
                      Archived <span className="ml-1.5 text-muted-foreground tabular-nums">{tabCounts.archived}</span>
                    </TabsTrigger>
                  </TabsList>

                  <div className="flex flex-wrap items-center gap-2">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs font-medium">
                          <Filter size={13} className="text-muted-foreground" />
                          {genreFilter === 'all' ? 'Genre' : `Genre: ${genreFilter}`}
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuLabel>Genre</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuRadioGroup value={genreFilter} onValueChange={setGenreFilter}>
                          {genres.map(genre => (
                            <DropdownMenuRadioItem key={genre} value={genre}>
                              {genre === 'all' ? 'All genres' : genre}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="outline" size="sm" className="h-9 gap-1.5 text-xs font-medium">
                          <Tag size={13} className="text-muted-foreground" />
                          {tagFilter === 'all' ? 'Tag' : `Tag: ${tagFilter}`}
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuLabel>Tag</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuRadioGroup value={tagFilter} onValueChange={setTagFilter}>
                          {allTags.map(tag => (
                            <DropdownMenuRadioItem key={tag} value={tag}>
                              {tag === 'all' ? 'All tags' : tag}
                            </DropdownMenuRadioItem>
                          ))}
                        </DropdownMenuRadioGroup>
                      </DropdownMenuContent>
                    </DropdownMenu>

                    {hasActiveFilters && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                        onClick={() => { setSearchQuery(''); setGenreFilter('all'); setTagFilter('all'); }}
                      >
                        Clear
                      </Button>
                    )}
                  </div>
                </div>

                {loading ? (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {[...Array(6)].map((_, i) => <ScriptCardSkeleton key={i} />)}
                  </div>
                ) : filteredScripts.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-card/50 px-6 py-14 text-center">
                    <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-muted text-muted-foreground">
                      <SearchX size={20} />
                    </div>
                    <h3 className="text-base font-semibold text-foreground">No scripts match this view</h3>
                    <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                      {hasActiveFilters
                        ? 'Adjust your search, genre, or tag filters to see your scripts.'
                        : activeTab === 'archived'
                          ? 'Scripts you archive will appear here.'
                          : activeTab === 'shared'
                            ? 'Scripts shared with you by collaborators will appear here.'
                            : 'Create a new script to begin writing.'}
                    </p>
                    {hasActiveFilters ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-4"
                        onClick={() => { setSearchQuery(''); setGenreFilter('all'); setTagFilter('all'); }}
                      >
                        Reset filters
                      </Button>
                    ) : activeTab !== 'all' ? (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-4"
                        onClick={() => setActiveTab('all')}
                      >
                        View all scripts
                      </Button>
                    ) : null}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {filteredScripts.map((script) => {
                      const m = metricsById.get(script.id);
                      return (
                        <ScriptCard
                          key={script.id}
                          id={script.id}
                          title={script.title}
                          author={script.author}
                          status={(script.status || 'Draft') as 'Draft' | 'Final' | 'In Progress' | 'Archived'}
                          genre={script.genre}
                          pageCount={m?.pages}
                          sceneCount={m?.scenes}
                          tags={Array.isArray(script.tags) ? script.tags : []}
                          selected={selectedIds.includes(script.id)}
                          selectMode={selectedIds.length > 0}
                          lastModified={new Date(script.updated_at).toLocaleDateString()}
                          onRename={handleRename}
                          onDelete={handleDelete}
                          onStatusChange={handleStatusChange}
                          onToggleSelect={toggleSelect}
                          onEditTags={openEditTags}
                        />
                      );
                    })}
                  </div>
                )}
              </Tabs>
            </section>
          </div>
        </main>
      </div>

      {tagsModalOpen && (
        <ScriptTagsModal
          isOpen={tagsModalOpen}
          onOpenChange={setTagsModalOpen}
          currentTags={editingScriptId ? (scripts.find(s => s.id === editingScriptId)?.tags || []) : []}
          scriptTitle={editingScriptId ? scripts.find(s => s.id === editingScriptId)?.title : undefined}
          onSave={handleSaveTags}
        />
      )}

      {showAIAssistant && (
        <AIAssistantPanel
          scriptId={aiAssistantScriptId}
          onClose={() => setShowAIAssistant(false)}
        />
      )}
    </div>
  );
};

export default Index;
