"use client";

import React, { useState, useRef } from 'react';
import { 
  Sparkles, 
  Loader2, 
  ArrowRight, 
  Layout,
  History,
  Download,
  Share2,
  Film,
  FileJson,
  FileText,
  Monitor,
  ShieldCheck,
  X
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { showSuccess, showLoading, dismissToast, showError } from "@/utils/toast";
import StoryboardView, { StoryboardRow } from "./StoryboardView";
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { api } from "@/lib/api";

interface ScriptBlock {
  id: string;
  type: string;
  content: string;
}

interface StoryboardGeneratorProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  scriptBlocks: ScriptBlock[];
  scriptTitle: string;
  scriptId: string | null;
}

const AI_MODELS = [
  { id: 'gemini-pro-vision', name: 'Gemini 1.5 Pro (Vision)', provider: 'Google' },
  { id: 'dalle-3-cinematic', name: 'DALL-E 3 (Cinematic)', provider: 'OpenAI' },
  { id: 'flux-1-pro', name: 'Flux.1 Pro (Narrative)', provider: 'Black Forest' },
];

const ASPECT_RATIOS = [
  { id: '2.39:1', name: '2.39:1 (Anamorphic Scope)' },
  { id: '1.85:1', name: '1.85:1 (Flat Cinematic)' },
  { id: '16:9', name: '16:9 (HD / Digital)' },
];

const API_BASE = import.meta.env.VITE_API_URL || 'https://www.skriptflo.com';

const toAbsoluteUrl = (url: string) => (url?.startsWith('/') ? `${API_BASE}${url}` : url);

// The API returns scenes -> shots; StoryboardView renders flat rows
const flattenStoryboard = (scenes: any[]): StoryboardRow[] => {
  const rows: StoryboardRow[] = [];
  for (const scene of scenes || []) {
    for (const shot of scene.shots || []) {
      rows.push({
        id: shot.id,
        sceneTitle: scene.slugline || scene.location || 'SCENE',
        shotNumber: shot.shotNumber || '',
        shotType: shot.shotType || '',
        shotCategory: shot.shotCategory,
        cameraAngle: shot.cameraAngle || shot.cameraMovement || '',
        movement: shot.movement || shot.cameraMovement || '',
        lens: shot.lens || '35mm',
        visualPrompt: shot.imagePrompt || shot.description || shot.detailedAction || '',
        blockingNotes: shot.detailedAction || shot.description || '',
        audioTag: shot.dialogue || scene.mood || '',
        sfx: Array.isArray(shot.soundEffects) ? shot.soundEffects.join(', ') : shot.sfx || '',
        transition: shot.transition || 'cut',
        emotion: shot.emotion || shot.mood || '',
        colorGrade: shot.colorGrade || '',
        lighting: shot.lighting || '',
        imageUrl: shot.imageUrl,
      });
    }
  }
  return rows;
};

const StoryboardGenerator = ({ isOpen, onOpenChange, scriptBlocks, scriptTitle, scriptId }: StoryboardGeneratorProps) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [selectedModel, setSelectedModel] = useState('gemini-pro-vision');
  const [aspectRatio, setAspectRatio] = useState<'2.39:1' | '1.85:1' | '16:9'>('2.39:1');
  const [storyboardData, setStoryboardData] = useState<StoryboardRow[]>([]);
  const [storyboardId, setStoryboardId] = useState<string | null>(null);
  const [generatingShots, setGeneratingShots] = useState<Set<string>>(new Set());
  const [imageProgress, setImageProgress] = useState<{ done: number; total: number } | null>(null);
  const [generatingVideo, setGeneratingVideo] = useState(false);

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const FRAME_GAP_MS = 52000;
  const lastImageStartRef = useRef(0);

  const requestShotImage = async (
    row: StoryboardRow,
    prompt: string,
    sbId: string | null,
  ): Promise<string> => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetch(`${API_BASE}/api/storyboard/regenerate-image`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${api.getToken()}`,
        },
        body: JSON.stringify({
          shotId: row.id,
          prompt,
          storyboardId: sbId ?? undefined,
          aspectRatio,
          seed: Math.floor(Math.random() * 1_000_000),
        }),
      });
      if (res.status === 429) {
        const body = await res.json().catch(() => ({}));
        await sleep(Math.max((body.retryAfterSeconds || 50) * 1000 + 4000, 8000));
        continue;
      }
      if (!res.ok) throw new Error('Failed to generate image');
      const { imageUrl, note } = await res.json();
      if (!imageUrl) throw new Error(note || 'Failed to generate image');
      // note is set when falling back to a placeholder (no image model available);
      // accept the placeholder image so the storyboard still renders.
      return toAbsoluteUrl(imageUrl);
    }
    throw new Error('Image provider rate limited');
  };

  const generateImagesForRows = async (rows: StoryboardRow[], sbId: string | null) => {
    const pending = rows.filter((r) => !r.imageUrl);
    if (pending.length === 0) return;

    setImageProgress({ done: 0, total: pending.length });
    let done = 0;

    for (const row of pending) {
      const wait = lastImageStartRef.current + FRAME_GAP_MS - Date.now();
      if (wait > 0) {
        setImageProgress({ done, total: pending.length });
        await sleep(wait);
      }
      lastImageStartRef.current = Date.now();
      setGeneratingShots((prev) => new Set(prev).add(row.id));
      try {
        const url = await requestShotImage(row, row.visualPrompt, sbId);
        setStoryboardData((prev) => prev.map((r) => (r.id === row.id ? { ...r, imageUrl: url } : r)));
      } catch {
        setStoryboardData((prev) => prev.map((r) => (r.id === row.id ? { ...r, imageUrl: undefined } : r)));
      } finally {
        setGeneratingShots((prev) => {
          const n = new Set(prev);
          n.delete(row.id);
          return n;
        });
        done += 1;
        setImageProgress({ done, total: pending.length });
      }
    }
    setImageProgress(null);
  };

  const handleGenerate = async () => {
    if (!scriptId) {
      showError("Cannot generate blueprint: Script ID is missing.");
      return;
    }
    
    setIsGenerating(true);
    const toastId = showLoading("Forging secure production blueprint...");

    try {
      // Call local API instead of Supabase
      const response = await fetch(`${API_BASE}/api/storyboard/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${api.getToken()}`
        },
        body: JSON.stringify({
          scriptId,
          scriptTitle,
          scriptBlocks,
          aspectRatio,
          model: selectedModel,
          config: {
            aspectRatio,
            style: 'cinematic',
            detailLevel: 'comprehensive'
          }
        })
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Failed to generate storyboard (${response.status})`);
      }

      const generatedData = await response.json();
      const rows = flattenStoryboard(generatedData.storyboard);
      const sbId = generatedData.storyboardId || null;

      // The API already saves to the database, just use the returned data
      setStoryboardId(sbId);
      setStoryboardData(rows);
      setShowResult(true);
      showSuccess(`Storyboard structure ready (${rows.length} shots).`);
      showSuccess('Generating images in background...');
      void generateImagesForRows(rows, sbId);
    } catch (error: any) {
      console.error("[Generator] Error:", error);
      showError(error.message || "Failed to forge storyboard blueprint.");
    } finally {
      dismissToast(toastId);
      setIsGenerating(false);
    }
  };

  const handleExport = async (format: 'json' | 'pdf') => {
    const toastId = showLoading(`Exporting Master Blueprint (${format.toUpperCase()})...`);
    
    try {
      if (format === 'json') {
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(storyboardData, null, 2));
        const downloadAnchorNode = document.createElement('a');
        downloadAnchorNode.setAttribute("href", dataStr);
        downloadAnchorNode.setAttribute("download", `${scriptTitle.replace(/\s+/g, '_')}_Blueprint.json`);
        document.body.appendChild(downloadAnchorNode);
        downloadAnchorNode.click();
        downloadAnchorNode.remove();
      } else {
        const element = document.getElementById('storyboard-blueprint');
        if (!element) throw new Error("Storyboard element not found");
        
        const canvas = await html2canvas(element, {
          useCORS: true,
          scale: 2,
          backgroundColor: '#050505'
        });
        
        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF({
          orientation: 'landscape',
          unit: 'px',
          format: [canvas.width, canvas.height]
        });
        
        pdf.addImage(imgData, 'PNG', 0, 0, canvas.width, canvas.height);
        pdf.save(`${scriptTitle.replace(/\s+/g, '_')}_Master_Production_Blueprint.pdf`);
      }
      
      dismissToast(toastId);
      showSuccess("Export complete.");
    } catch (error) {
      dismissToast(toastId);
      showError("Export failed.");
    }
  };

  const handleRegenerateShot = async (id: string, newPrompt?: string) => {
    const row = storyboardData.find((r) => r.id === id);
    if (!row) return;
    const prompt = newPrompt || row.visualPrompt;

    setStoryboardData((prev) =>
      prev.map((r) => (r.id === id ? { ...r, visualPrompt: prompt, imageUrl: undefined } : r)),
    );
    setGeneratingShots((prev) => new Set(prev).add(id));
    try {
      const wait = lastImageStartRef.current + FRAME_GAP_MS - Date.now();
      if (wait > 0) await sleep(wait);
      lastImageStartRef.current = Date.now();
      const url = await requestShotImage(row, prompt, storyboardId);
      setStoryboardData((prev) => prev.map((r) => (r.id === id ? { ...r, imageUrl: url } : r)));
    } catch {
      showError('Image generation failed for this shot. Try again.');
    } finally {
      setGeneratingShots((prev) => {
        const n = new Set(prev);
        n.delete(id);
        return n;
      });
    }
  };

  const handleGenerateVideo = async (id: string) => {
    const row = storyboardData.find((r) => r.id === id);
    if (!row) return;
    setGeneratingVideo(true);
    try {
      const res = await fetch(`${API_BASE}/api/storyboard/regenerate-video`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${api.getToken()}`
        },
        body: JSON.stringify({
          shotId: row.id,
          prompt: row.visualPrompt,
          storyboardId: storyboardId,
          aspectRatio,
          imageUrl: row.imageUrl,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || err.note || 'Failed to generate video');
      }
      const data = await res.json();
      const videoUrl = data.videoUrl;
      if (!videoUrl) throw new Error(data.note || 'No video returned');
      setStoryboardData((prev) => prev.map((r) => (r.id === id ? { ...r, videoUrl: toAbsoluteUrl(videoUrl) } : r)));
    } catch (e: any) {
      showError(e.message || 'Video generation failed for this shot.');
    } finally {
      setGeneratingVideo(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className={showResult ? "sm:max-w-[98vw] max-h-[95vh] overflow-y-auto bg-black border-white/10 p-0" : "sm:max-w-[600px] bg-white"}>
        <DialogHeader className={showResult ? "hidden" : "p-6"}>
          <div className="flex items-center gap-2 mb-2">
            <div className="bg-orange-600 text-white p-1.5 rounded-lg shadow-lg">
              <Sparkles size={18} />
            </div>
            <DialogTitle>Forge Technical Blueprint</DialogTitle>
          </div>
          <DialogDescription>
            Configure the cinematic parameters for your shot-by-shot extraction from "{scriptTitle}".
          </DialogDescription>
        </DialogHeader>

        {showResult && (
          <div className="sr-only">
            <DialogTitle>Storyboard Results</DialogTitle>
            <DialogDescription>Visual breakdown of shots extracted from your script.</DialogDescription>
          </div>
        )}

        <div className={showResult ? "p-0" : "p-6 py-0"}>
          {!showResult ? (
            <Tabs defaultValue="optics" className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-6">
                <TabsTrigger value="optics" className="gap-2">
                  <Monitor size={14} />
                  Optics & Frame
                </TabsTrigger>
                <TabsTrigger value="engine" className="gap-2">
                  <ShieldCheck size={14} />
                  Security & Engine
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="optics" className="space-y-6 pb-6">
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Target Aspect Ratio</Label>
                    <Select value={aspectRatio} onValueChange={(v: any) => setAspectRatio(v)}>
                      <SelectTrigger className="h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ASPECT_RATIOS.map(ratio => (
                          <SelectItem key={ratio.id} value={ratio.id}>{ratio.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-xs font-black uppercase tracking-widest text-muted-foreground">Lens Simulation</Label>
                    <Select defaultValue="anamorphic">
                      <SelectTrigger className="h-11">
                        <SelectValue placeholder="Select Lens Type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="anamorphic">Anamorphic (Oval Bokeh)</SelectItem>
                        <SelectItem value="spherical">Spherical (Natural)</SelectItem>
                        <SelectItem value="vintage">Vintage / 70s Glass</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                {/* Visual aspect ratio indicator */}
                <div className="p-6 border rounded-2xl bg-muted/30 text-center border-dashed border-primary/20 space-y-4">
                  <div className="mx-auto flex items-center justify-center">
                    <div
                      className="border-2 border-orange-500/30 bg-gradient-to-b from-orange-500/5 to-transparent rounded-sm relative overflow-hidden"
                      style={{
                        width: aspectRatio === '2.39:1' ? '280px' : aspectRatio === '1.85:1' ? '260px' : '240px',
                        height: aspectRatio === '2.39:1' ? '117px' : aspectRatio === '1.85:1' ? '140px' : '135px',
                      }}
                    >
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Film size={24} className="text-orange-500/30" />
                      </div>
                      <div className="absolute bottom-1 right-2 text-[8px] font-mono font-bold text-orange-500/50">{aspectRatio}</div>
                      {/* Letterbox guides */}
                      <div className="absolute top-0 left-0 right-0 h-px bg-orange-500/20" />
                      <div className="absolute bottom-0 left-0 right-0 h-px bg-orange-500/20" />
                      <div className="absolute top-0 bottom-0 left-0 w-px bg-orange-500/20" />
                      <div className="absolute top-0 bottom-0 right-0 w-px bg-orange-500/20" />
                    </div>
                  </div>
                  <h4 className="font-bold">Production: "{scriptTitle}"</h4>
                  <p className="text-[10px] text-muted-foreground uppercase tracking-widest">
                    Extracting {scriptBlocks.filter(b => b.type === 'action').length} shots with focal length heuristics
                  </p>
                </div>
              </TabsContent>

              <TabsContent value="engine" className="space-y-4 pb-6">
                <div className="space-y-3">
                  <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Model Pipeline</Label>
                  <Select value={selectedModel} onValueChange={setSelectedModel}>
                    <SelectTrigger className="h-11">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {AI_MODELS.map(model => (
                        <SelectItem key={model.id} value={model.id}>{model.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="p-4 bg-green-50 border border-green-100 rounded-lg flex gap-3 items-start">
                  <ShieldCheck size={18} className="text-green-600 mt-0.5" />
                  <div>
                    <p className="text-xs font-bold text-green-800">Secure Generation Active</p>
                    <p className="text-[10px] text-green-700 leading-relaxed mt-1">
                      API keys are handled securely via Supabase Edge Functions.
                    </p>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          ) : (
            <div className="p-8">
              <StoryboardView 
                title={scriptTitle} 
                data={storyboardData} 
                aspectRatio={aspectRatio}
                onRegenerateShot={handleRegenerateShot} 
                onGenerateVideo={handleGenerateVideo}
              />
              {imageProgress && (
                <div className="mt-4 flex items-center gap-3 text-xs text-orange-400">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span className="shrink-0">
                    Rendering shot images {imageProgress.done}/{imageProgress.total}
                    {generatingShots.size > 0 ? ` (${generatingShots.size} in progress)` : ''}
                  </span>
                  <div className="flex-1 h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all"
                      style={{
                        width: `${(imageProgress.done / Math.max(imageProgress.total, 1)) * 100}%`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter className={showResult ? "sticky bottom-0 bg-black/90 backdrop-blur border-t border-white/10 p-5 px-10 z-50 flex justify-between items-center" : "p-6 border-t"}>
          {showResult ? (
            <>
              <Button variant="ghost" className="text-white hover:bg-white/10" onClick={() => setShowResult(false)}>
                <History className="mr-2 h-4 w-4" />
                Refine Optics
              </Button>
              <div className="flex gap-4">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="bg-transparent text-white border-white/20 hover:bg-white/10">
                      <Download className="mr-2 h-4 w-4" />
                      Export Package
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="bg-black border-white/10 text-white">
                    <DropdownMenuItem onClick={() => handleExport('json')} className="hover:bg-white/10 cursor-pointer gap-2">
                      <FileJson size={14} className="text-blue-400" />
                      JSON Structure
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleExport('pdf')} className="hover:bg-white/10 cursor-pointer gap-2">
                      <FileText size={14} className="text-orange-400" />
                      PDF Blueprint
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                
                <Button className="bg-orange-600 hover:bg-orange-700 font-bold px-8" onClick={() => showSuccess("Distribution link generated.")}>
                  <Share2 className="mr-2 h-4 w-4" />
                  Distribute to Crew
                </Button>
              </div>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
              <Button
                onClick={handleGenerate}
                disabled={isGenerating || !scriptId}
                className="bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-700 hover:to-amber-700 h-12 min-w-[240px] font-black text-base shadow-xl shadow-orange-600/30 relative overflow-hidden group"
              >
                {isGenerating ? (
                  <div className="flex items-center gap-3">
                    <Loader2 size={20} className="animate-spin" />
                    <div className="text-left">
                      <div className="text-sm font-bold">Forging Blueprint...</div>
                      <div className="text-[10px] opacity-70">Analyzing cinematic structure</div>
                    </div>
                  </div>
                ) : (
                  <>
                    <Sparkles size={18} className="mr-2" />
                    Forge Secure Blueprint
                    <ArrowRight size={18} className="ml-2 group-hover:translate-x-0.5 transition-transform" />
                  </>
                )}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default StoryboardGenerator;