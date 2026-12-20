"use client";

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Navbar from "@/components/Navbar";
import Sidebar from "@/components/Sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Film,
  RefreshCw,
  ArrowLeft,
  ArrowRight,
  Download,
  Wand2,
  Layout,
  Play,
  Loader2,
  FileText,
  Sparkles,
} from 'lucide-react';
import { showSuccess, showError, showLoading, dismissToast } from "@/utils/toast";
import { api } from "@/lib/api";
import { Switch } from "@/components/ui/switch";
import { SAMPLE_STORYBOARD } from "@/lib/sample-storyboard";
import { generateStoryboardPDF, storyboardToPlainText } from "@/utils/storyboard-pdf";
import StoryboardGridSheet from "@/components/StoryboardGridSheet";
import StoryboardStats from "@/components/storyboard/StoryboardStats";
import StoryboardEmptyState from "@/components/storyboard/StoryboardEmptyState";
import RenderStatusBar from "@/components/storyboard/RenderStatusBar";
import SceneCard from "@/components/storyboard/SceneCard";
import {
  CharactersPanel,
  EnvironmentsPanel,
  ScriptPanel,
  ExecutionPanel,
} from "@/components/storyboard/StoryboardPanels";
import type { StoryboardOutput, StoryboardScene, StoryboardShot } from "@/types/storyboard";

const StoryboardPage = () => {
  const { scriptId } = useParams<{ scriptId: string }>();
  const navigate = useNavigate();

  const [scripts, setScripts] = useState<any[]>([]);
  const [storyboards, setStoryboards] = useState<any[]>([]);
  const [storyboard, setStoryboard] = useState<StoryboardOutput | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [activeTab, setActiveTab] = useState('storyboard');
  const [copiedPrompt, setCopiedPrompt] = useState<string | null>(null);
  const [expandedScenes, setExpandedScenes] = useState<Set<string>>(new Set());
  const [regeneratingShots, setRegeneratingShots] = useState<Set<string>>(new Set());
  const [isSample, setIsSample] = useState(false);
  const [forceGrid, setForceGrid] = useState(false);
  const [generateImages, setGenerateImages] = useState(true);
  const [imageProgress, setImageProgress] = useState<{ done: number; total: number } | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  useEffect(() => {
    if (!scriptId) {
      setIsSample(false);
      fetchScripts();
    } else if (scriptId === 'sample') {
      setIsSample(true);
      setStoryboard(SAMPLE_STORYBOARD);
      setLoading(false);
    } else {
      setIsSample(false);
      fetchStoryboard();
    }
  }, [scriptId]);

  const fetchScripts = async () => {
    setLoading(true);
    try {
      const scriptData = await api.getScripts();
      setScripts(scriptData || []);

      const token = api.getToken();
      const sbPromises = (scriptData || []).map(async (s: any) => {
        try {
          const res = await fetch(`/api/storyboard/${s.id}`, {
            headers: token ? { 'Authorization': `Bearer ${token}` } : {}
          });
          if (res.ok) {
            const data = await res.json();
            return { scriptId: s.id, storyboards: data };
          }
        } catch {}
        return { scriptId: s.id, storyboards: [] };
      });

      const sbResults = await Promise.all(sbPromises);
      const sbMap = new Map(sbResults.map(r => [r.scriptId, r.storyboards]));
      setStoryboards(sbMap as any);
    } catch (err) {
      console.error('Failed to fetch scripts:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchStoryboard = async () => {
    if (!scriptId) return;

    setLoading(true);
    try {
      const token = api.getToken();
      const res = await fetch(`/api/storyboard/${scriptId}`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });

      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const parsed = data
            .map((r: any) => {
              try {
                const payload = typeof r?.data === 'string' ? JSON.parse(r.data) : r?.data;
                return payload ? { ...r, data: payload } : null;
              } catch (parseErr) {
                console.error('Skipping malformed storyboard record:', parseErr, r?.id);
                return null;
              }
            })
            .filter(Boolean) as any[];

          const full = parsed.find((r: any) => r.data?.storyboard?.length);
          const grid = parsed.find((r: any) => r.data?.type === 'grid');
          if (full) {
            setStoryboard({ ...full.data, storyboardId: full.id });
          } else if (grid) {
            setForceGrid(true);
          } else if (data.length > 0 && parsed.length === 0) {
            showError('Saved storyboard data is malformed. Please regenerate the storyboard.');
          }
        }
      } else {
        const err = await res.json().catch(() => ({}));
        if (err?.error) showError(err.error);
      }
    } catch (err) {
      console.error('Failed to fetch storyboard:', err);
      showError('Failed to load storyboard.');
    } finally {
      setLoading(false);
    }
  };

  const updateShotInState = (shotId: string, patch: Partial<StoryboardShot>) => {
    setStoryboard(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        storyboard: prev.storyboard?.map(scene => ({
          ...scene,
          shots: scene.shots?.map(sh => sh.id === shotId ? { ...sh, ...patch } : sh)
        }))
      };
    });
  };

  const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
  const FRAME_GAP_MS = 52000;
  const lastImageStartRef = useRef(0);

  const requestShotImage = async (
    shot: StoryboardShot,
    storyboardId?: string,
  ): Promise<string> => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const token = api.getToken();
      const res = await fetch('/api/storyboard/regenerate-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          shotId: shot.id,
          prompt: shot.imagePrompt || shot.description,
          storyboardId,
          aspectRatio: shot.aspectRatio,
        })
      });
      if (res.status === 429) {
        const body = await res.json().catch(() => ({}));
        await sleep(Math.max((body.retryAfterSeconds || 50) * 1000 + 4000, 8000));
        continue;
      }
      if (!res.ok) throw new Error('Failed to generate image');
      const { imageUrl, note } = await res.json();
      if (!imageUrl) throw new Error(note || 'Image provider unavailable — check AI/image config or try again later.');
      return imageUrl;
    }
    throw new Error('Image provider rate limited');
  };

  const generateImagesForStoryboard = async (data: StoryboardOutput) => {
    const shots: StoryboardShot[] = (data.storyboard || [])
      .flatMap(s => s.shots || [])
      .filter(sh => !sh.imageUrl)
      .slice(0, 24);

    if (shots.length === 0) return;

    setImageProgress({ done: 0, total: shots.length });
    let done = 0;

    for (const shot of shots) {
      const wait = lastImageStartRef.current + FRAME_GAP_MS - Date.now();
      if (wait > 0) {
        setImageProgress({ done, total: shots.length });
        await sleep(wait);
      }
      lastImageStartRef.current = Date.now();
      setRegeneratingShots(prev => new Set(prev).add(shot.id));
      try {
        const imageUrl = await requestShotImage(shot, data.storyboardId);
        updateShotInState(shot.id, { imageUrl, status: 'ready' });
      } catch {
        updateShotInState(shot.id, { status: 'error' });
      } finally {
        setRegeneratingShots(prev => { const n = new Set(prev); n.delete(shot.id); return n; });
        done += 1;
        setImageProgress({ done, total: shots.length });
      }
    }

    setImageProgress(null);
  };

  const handleGenerateStoryboard = async () => {
    if (!scriptId || isSample) return;

    if (storyboard?.storyboard?.length) {
      const ok = window.confirm('A storyboard already exists for this script. Regenerate it with AI? This will create a new version.');
      if (!ok) return;
    }

    setIsRegenerating(true);
    const toastId = showLoading("AI is designing your storyboard...");

    try {
      const token = api.getToken();
      const res = await fetch('/api/storyboard/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          scriptId,
          config: {
            aspectRatio: '2.39:1',
            style: 'cinematic',
            detailLevel: 'comprehensive'
          }
        })
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const details = err?.details ? ` ${String(err.details).slice(0, 180)}` : '';
        throw new Error((err?.error || `Failed to generate storyboard (${res.status})`) + details);
      }

      const data = await res.json();
      setStoryboard(data);
      if (data.storyboard?.[0]) {
        setExpandedScenes(new Set([data.storyboard[0].id]));
      }
      showSuccess(`Storyboard ready: ${data.totalScenes} scenes, ${data.totalShots} shots`);

      if (generateImages) {
        showSuccess('Generating images in background...');
        void generateImagesForStoryboard(data);
      }
    } catch (err: any) {
      showError(err.message || 'Failed to generate storyboard');
    } finally {
      dismissToast(toastId);
      setIsRegenerating(false);
    }
  };

  const handleRegenerateShot = async (shotId: string) => {
    setRegeneratingShots(prev => new Set(prev).add(shotId));

    try {
      const shot = storyboard?.storyboard
        ?.flatMap(s => s.shots || [])
        .find((sh: StoryboardShot) => sh.id === shotId);

      if (!shot) throw new Error('Shot not found');

      const wait = lastImageStartRef.current + FRAME_GAP_MS - Date.now();
      if (wait > 0) await sleep(wait);
      lastImageStartRef.current = Date.now();

      const imageUrl = await requestShotImage(shot, storyboard?.storyboardId);
      updateShotInState(shotId, { imageUrl, status: 'ready' });

      showSuccess('Image regenerated');
    } catch (err: any) {
      showError(err.message || 'Failed to regenerate');
    } finally {
      setRegeneratingShots(prev => {
        const next = new Set(prev);
        next.delete(shotId);
        return next;
      });
    }
  };

  const copyPrompt = async (prompt: string, shotId: string) => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopiedPrompt(shotId);
      setTimeout(() => setCopiedPrompt(null), 2000);
      showSuccess('Prompt copied');
    } catch {
      showError('Failed to copy');
    }
  };

  const exportStoryboard = async (format: 'json' | 'pdf' | 'script') => {
    if (!storyboard) return;

    if (format === 'json') {
      const blob = new Blob([JSON.stringify(storyboard, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `storyboard_${scriptId}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showSuccess('JSON exported');
    } else if (format === 'script') {
      try {
        await navigator.clipboard.writeText(storyboardToPlainText(storyboard));
        showSuccess('Storyboard script copied');
      } catch {
        showError('Failed to copy');
      }
    } else {
      setIsExportingPdf(true);
      const toastId = showLoading('Building PDF with storyboard frames...');
      try {
        await generateStoryboardPDF(storyboard);
        showSuccess('PDF downloaded');
      } catch (err: any) {
        showError(err.message || 'PDF export failed');
      } finally {
        dismissToast(toastId);
        setIsExportingPdf(false);
      }
    }
  };


  const handleUpdateShotDescription = async (shotId: string, description: string) => {
    if (!scriptId || isSample || !storyboard?.storyboardId) return;
    // Optimistic update
    setStoryboard(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        storyboard: prev.storyboard?.map(scene => ({
          ...scene,
          shots: scene.shots?.map(sh => sh.id === shotId ? { ...sh, description } : sh)
        }))
      };
    });
    // Find scene
    const scene = storyboard.storyboard?.find(sc => sc.shots?.some(sh => sh.id === shotId));
    if (!scene) return;
    try {
      const token = api.getToken();
      await fetch(`/api/storyboard/${storyboard.storyboardId}/scene/${scene.id}/shot/${shotId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ description })
      });
      showSuccess('Shot updated');
    } catch {
      showError('Failed to save shot');
    }
  };

  const toggleScene = (sceneId: string) => {
    setExpandedScenes(prev => {
      const next = new Set(prev);
      if (next.has(sceneId)) next.delete(sceneId);
      else next.add(sceneId);
      return next;
    });
  };

  const toggleAllScenes = () => {
    if (!storyboard?.storyboard) return;
    setExpandedScenes(prev =>
      prev.size === storyboard.storyboard!.length
        ? new Set()
        : new Set(storyboard.storyboard!.map(s => s.id))
    );
  };

  const allScenesExpanded = !!storyboard?.storyboard?.length &&
    expandedScenes.size === storyboard.storyboard.length;

  const missingFrames = (storyboard?.storyboard || [])
    .flatMap(s => s.shots || [])
    .filter(sh => !sh.imageUrl).length;

  // Script Selection View (when no scriptId)
  if (!scriptId) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="flex flex-1">
          <Sidebar />
          <main className="flex-1 overflow-y-auto">
            <div className="max-w-6xl mx-auto p-6 md:p-8 space-y-8">
              <header className="flex items-center justify-between">
                <div>
                  <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
                    <Wand2 className="w-8 h-8 text-orange-500" />
                    Storyboards
                  </h1>
                  <p className="text-muted-foreground mt-1">
                    Pick a script — AI designs the storyboard, frame by frame
                  </p>
                </div>
                <Button variant="outline" onClick={() => navigate('/storyboard/sample')}>
                  <Play className="w-4 h-4 mr-2" />
                  View Sample Storyboard
                </Button>
              </header>

              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              ) : scripts.length === 0 ? (
                <div className="text-center py-16">
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center mx-auto mb-4">
                    <FileText className="w-10 h-10 text-white" />
                  </div>
                  <h2 className="text-xl font-bold mb-2">No Scripts Yet</h2>
                  <p className="text-muted-foreground mb-4">
                    Create a script first to generate a storyboard
                  </p>
                  <Button onClick={() => navigate('/editor')}>
                    Create Script
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {scripts.map((script) => {
                    const scriptStoryboards = (storyboards as any)?.get?.(script.id) || [];
                    const hasStoryboard = scriptStoryboards.length > 0;

                    return (
                      <Card
                        key={script.id}
                        className="hover:border-primary/50 cursor-pointer transition-colors"
                        onClick={() => navigate(`/storyboard/${script.id}`)}
                      >
                        <div className="p-4 pb-2">
                          <div className="flex items-start justify-between">
                            <h3 className="font-semibold text-lg line-clamp-1">{script.title}</h3>
                            {hasStoryboard && (
                              <Badge variant="secondary" className="ml-2 shrink-0">
                                <Sparkles className="w-3 h-3 mr-1" />
                                Generated
                              </Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground mt-1">
                            {script.author || 'No author'}
                          </p>
                        </div>
                        <CardContent className="pt-2">
                          <div className="flex items-center justify-between">
                            <div className="text-sm text-muted-foreground">
                              {hasStoryboard
                                ? `${scriptStoryboards[0]?.data?.totalScenes || 0} scenes • ${scriptStoryboards[0]?.data?.totalShots || 0} shots`
                                : 'No storyboard yet'
                              }
                            </div>
                            <Button variant="ghost" size="sm">
                              <ArrowRight className="w-4 h-4" />
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col">
        <Navbar />
        <div className="flex flex-1">
          <Sidebar />
          <main className="flex-1 flex items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <div className="flex flex-1 min-h-0">
        <Sidebar />
        <main className="flex-1 flex flex-col min-w-0">
          {/* Header */}
          <div className="border-b bg-card/50 backdrop-blur-sm shrink-0">
            <div className="px-4 md:px-6 py-3">
              <div className="flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3 min-w-0">
                  <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
                    <ArrowLeft className="w-5 h-5" />
                  </Button>
                  <div className="min-w-0">
                    <h1 className="text-xl md:text-2xl font-bold flex items-center gap-2">
                      <Wand2 className="w-6 h-6 text-orange-500 shrink-0" />
                      Storyboard
                    </h1>
                    <p className="text-sm text-muted-foreground truncate">
                      {isSample ? 'Sample production — Lake Malawi short' : storyboard?.scriptTitle || 'Production Blueprint'}
                    </p>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      {isSample && <Badge className="bg-orange-500/20 text-orange-500" variant="secondary">Sample</Badge>}
                      {storyboard && <Badge variant="outline" className="text-[10px] uppercase tracking-wide">Professional storyboard</Badge>}
                      {storyboard?.metadata?.estimatedDuration ? <Badge variant="secondary" className="text-[10px]">{storyboard.metadata.estimatedDuration}s est.</Badge> : null}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  {!isSample && (
                    <div className="flex items-center gap-2 mr-1">
                      <Switch checked={generateImages} onCheckedChange={setGenerateImages} />
                      <span className="text-sm text-muted-foreground">AI frames</span>
                    </div>
                  )}
                  {storyboard && (
                    <>
                      <Button variant="outline" size="sm" onClick={() => exportStoryboard('script')}>
                        <FileText className="w-4 h-4 mr-2" />
                        Script
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => exportStoryboard('json')}>
                        <Download className="w-4 h-4 mr-2" />
                        JSON
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => exportStoryboard('pdf')}
                        disabled={isExportingPdf}
                      >
                        {isExportingPdf ? (
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        ) : (
                          <Download className="w-4 h-4 mr-2" />
                        )}
                        PDF
                      </Button>
                    </>
                  )}
                  {!isSample && (
                    <Button
                      onClick={handleGenerateStoryboard}
                      disabled={isRegenerating}
                      className="bg-gradient-to-r from-orange-600 to-amber-600"
                    >
                      {isRegenerating ? (
                        <>
                          <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                          Designing...
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2" />
                          {storyboard ? 'Regenerate' : 'Generate'}
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 min-h-0 overflow-hidden">
            {!storyboard ? (
              forceGrid ? (
                <div className="h-full overflow-y-auto p-4 md:p-6">
                  <div className="mb-4">
                    <Button variant="ghost" size="sm" onClick={() => setForceGrid(false)}>
                      <ArrowLeft className="w-4 h-4 mr-2" />
                      Back
                    </Button>
                  </div>
                  <StoryboardGridSheet
                    scriptId={isSample ? null : scriptId || null}
                    scriptTitle="Untitled"
                  />
                </div>
              ) : (
                <StoryboardEmptyState
                  isGenerating={isRegenerating}
                  hasProgress={!!imageProgress}
                  progressDone={imageProgress?.done || 0}
                  progressTotal={imageProgress?.total || 0}
                  onGenerate={handleGenerateStoryboard}
                  onShowGrid={() => setForceGrid(true)}
                  onShowSample={() => navigate('/storyboard/sample')}
                />
              )
            ) : (
              <Tabs value={activeTab} onValueChange={setActiveTab} className="h-full flex flex-col">
                <div className="px-4 md:px-6 py-2 border-b bg-card/30 overflow-x-auto">
                  <TabsList>
                    <TabsTrigger value="storyboard">Storyboard</TabsTrigger>
                    <TabsTrigger value="grid">Grid Sheet</TabsTrigger>
                    <TabsTrigger value="script">Script</TabsTrigger>
                    <TabsTrigger value="characters">Characters</TabsTrigger>
                    <TabsTrigger value="environments">Environments</TabsTrigger>
                    <TabsTrigger value="execution">Execution</TabsTrigger>
                  </TabsList>
                </div>

                <ScrollArea className="flex-1 min-h-0">
                  {/* Storyboard Tab */}
                  <TabsContent value="storyboard" className="m-0 bg-[#0b0c10] p-0 text-white">
                    <div className="mx-auto max-w-[1680px] space-y-5 px-3 py-5 sm:px-5 md:px-7">
                      <section className="border-b border-white/10 pb-4">
                        <div className="flex flex-wrap items-end justify-between gap-4">
                          <div className="min-w-0">
                            <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-orange-300">
                              <Film className="h-3.5 w-3.5" /> Scene-to-scene storyboard
                            </div>
                            <h2 className="truncate text-2xl font-black uppercase tracking-tight sm:text-3xl">{storyboard.scriptTitle || 'Untitled Production'}</h2>
                            <p className="mt-1 text-[10px] font-medium uppercase tracking-[0.13em] text-white/40">
                              {storyboard.estimatedDuration || 0} sec <span className="mx-1.5 text-white/20">·</span> {storyboard.totalShots || 0} frames <span className="mx-1.5 text-white/20">·</span> {storyboard.totalScenes || storyboard.storyboard?.length || 0} scenes <span className="mx-1.5 text-white/20">·</span> {storyboard.colorGradingStyle || 'Cinematic look'}
                            </p>
                          </div>
                          {!isSample && <Button variant="outline" size="sm" className="border-white/15 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white" onClick={toggleAllScenes}>{allScenesExpanded ? 'Collapse scenes' : 'Expand scenes'}</Button>}
                        </div>
                        {storyboard.storyboard?.length > 0 && (
                          <nav aria-label="Storyboard scenes" className="mt-4 flex gap-1 overflow-x-auto pb-1">
                            {storyboard.storyboard.map((scene: StoryboardScene) => (
                              <button
                                key={scene.id}
                                type="button"
                                onClick={() => {
                                  if (!expandedScenes.has(scene.id)) toggleScene(scene.id);
                                  document.getElementById(`storyboard-scene-${scene.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                }}
                                className={`shrink-0 border-b-2 px-2.5 py-2 text-[9px] font-bold uppercase tracking-wide transition-colors ${expandedScenes.has(scene.id) ? 'border-orange-400 text-orange-200' : 'border-white/10 text-white/45 hover:border-white/30 hover:text-white/80'}`}
                                title={scene.slugline}
                              >
                                SC {String(scene.sceneNumber).padStart(2, '0')} <span className="ml-1 text-white/35">· {scene.shots?.length || 0}</span>
                              </button>
                            ))}
                          </nav>
                        )}
                      </section>

                      <div className="rounded-lg border border-white/10 bg-[#111318] p-3 sm:p-4">
                        <StoryboardStats
                          totalScenes={storyboard.totalScenes}
                          totalShots={storyboard.totalShots}
                          estimatedDuration={storyboard.estimatedDuration}
                          characters={storyboard.characterSheet?.length || 0}
                        />
                      </div>

                      <div className="space-y-3">
                        {!isSample && (
                          <div className="flex items-center gap-3">
                            <div className="min-w-0 flex-1">
                              <RenderStatusBar
                                progress={imageProgress}
                                missing={missingFrames}
                                onRenderMissing={() => generateImagesForStoryboard(storyboard)}
                              />
                            </div>
                          </div>
                        )}

                        {storyboard.storyboard?.map((scene: StoryboardScene) => (
                          <div key={scene.id} id={`storyboard-scene-${scene.id}`} className="scroll-mt-4">
                            <SceneCard
                              scene={scene}
                              expanded={expandedScenes.has(scene.id)}
                              onToggle={() => toggleScene(scene.id)}
                              copiedPrompt={copiedPrompt}
                              regeneratingShots={regeneratingShots}
                              onCopyPrompt={copyPrompt}
                              onRegenerateShot={handleRegenerateShot}
                              onUpdateDescription={handleUpdateShotDescription}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </TabsContent>

                  {/* 3x3 Grid Sheet Tab */}
                  <TabsContent value="grid" className="p-4 md:p-6 m-0">
                    <StoryboardGridSheet
                      scriptId={isSample ? null : scriptId || null}
                      scriptTitle={storyboard?.scriptTitle || 'Untitled'}
                      genre={storyboard?.characterSheet?.length ? 'Film' : undefined}
                    />
                  </TabsContent>

                  {/* Storyboard Script Tab */}
                  <TabsContent value="script" className="p-4 md:p-6 m-0">
                    <ScriptPanel
                      scenes={storyboard.storyboard || []}
                      onCopy={() => exportStoryboard('script')}
                    />
                  </TabsContent>

                  {/* Characters Tab */}
                  <TabsContent value="characters" className="p-4 md:p-6 m-0">
                    <CharactersPanel characters={storyboard.characterSheet || []} />
                  </TabsContent>

                  {/* Environments Tab */}
                  <TabsContent value="environments" className="p-4 md:p-6 m-0">
                    <EnvironmentsPanel environments={storyboard.environmentSetup || []} />
                  </TabsContent>

                  {/* Execution Tab */}
                  <TabsContent value="execution" className="p-4 md:p-6 m-0">
                    <ExecutionPanel plan={storyboard.executionPlan} />
                  </TabsContent>
                </ScrollArea>
              </Tabs>
            )}
          </div>
        </main>
      </div>
    </div>
  );
};

export default StoryboardPage;
