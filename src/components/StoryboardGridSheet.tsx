"use client";

import React, { useState, useCallback, useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  Film,
  Sparkles,
  RefreshCw,
  Download,
  Loader2,
  ImageIcon,
  Copy,
  Check,
  Printer,
  Layout as LayoutIcon,
  List,
} from "lucide-react";
import { showSuccess, showError, showLoading, dismissToast } from "@/utils/toast";
import type { StoryboardGrid, StoryboardGridFrame } from "@/types/storyboard";
import jsPDF from 'jspdf';

interface StoryboardGridSheetProps {
  scriptId: string | null;
  scriptTitle: string;
  genre?: string;
  onGridSaved?: (grid: StoryboardGrid) => void;
}

const FRAME_FIELDS = [
  { key: "action", label: "ACTION" },
  { key: "dialogueSfx", label: "DIALOGUE / SFX" },
  { key: "lighting", label: "LIGHTING" },
  { key: "transition", label: "TRANSITION" },
] as const;

const COLS = 4; // 4 images per row for A4 fit

export default function StoryboardGridSheet({
  scriptId,
  scriptTitle,
  genre,
  onGridSaved,
}: StoryboardGridSheetProps) {
  const [grid, setGrid] = useState<StoryboardGrid | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [renderingFrames, setRenderingFrames] = useState<Set<number>>(new Set());
  const [renderProgress, setRenderProgress] = useState<{ done: number; total: number } | null>(null);
  const [copied, setCopied] = useState<number | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedView, setSelectedView] = useState<'sheet' | 'list'>('sheet');
  const renderActiveRef = useRef(false);
  const lastStartRef = useRef(0);

  const loadSavedGrid = useCallback(async () => {
    if (!scriptId) return;
    try {
      const res = await fetch(`/api/storyboard/${scriptId}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("auth_token") || localStorage.getItem("scriptflow_token") || ""}` },
      });
      if (!res.ok) return;
      const rows = await res.json();
      if (!Array.isArray(rows)) return;
      for (const row of rows) {
        let data = row.data;
        try {
          data = typeof data === "string" ? JSON.parse(data) : data;
        } catch {
          continue;
        }
        if (data?.type === "grid" && Array.isArray(data.frames) && data.frames.length > 0) {
          const restored: StoryboardGrid = {
            ...data,
            gridId: data.gridId || row.id,
            frames: data.frames.map((f: StoryboardGridFrame) => ({
              ...f,
              status: f.imageUrl ? ("ready" as const) : ("pending" as const),
            })),
          };
          setGrid(restored);
          const missing = restored.frames.filter((f) => !f.imageUrl).length;
          if (missing > 0) {
            setTimeout(() => {
              renderFramesOf(restored).catch(() => {});
            }, 600);
          }
          break;
        }
      }
    } catch {}
  }, [scriptId]);

  useEffect(() => {
    loadSavedGrid();
  }, [loadSavedGrid]);

  const generateGrid = async () => {
    if (!scriptId) return;
    setIsGenerating(true);
    const toastId = showLoading("AI is breaking down your script into cinematic frames...");
    try {
      const res = await fetch("/api/storyboard/grid/generate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("auth_token") || localStorage.getItem("scriptflow_token") || ""}`,
        },
        body: JSON.stringify({
          scriptId,
          scriptTitle,
          genre,
          style: "cinematic",
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to generate grid");
      }
      const data: StoryboardGrid = await res.json();
      data.frames = data.frames.map((f) => ({ ...f, status: "pending" as const }));
      setGrid(data);
      showSuccess(`Storyboard grid generated — ${data.frames.length} cinematic frames`);
      onGridSaved?.(data);
      renderFramesOf(data).catch(() => {});
    } catch (err: any) {
      showError(err.message || "Failed to generate grid");
    } finally {
      dismissToast(toastId);
      setIsGenerating(false);
    }
  };

  const updateFrame = (index: number, patch: Partial<StoryboardGridFrame>) => {
    setGrid((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        frames: prev.frames.map((f, i) => (i === index ? { ...f, ...patch } : f)),
      };
    });
  };

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const FRAME_GAP_MS = 52000;

  const requestFrameImage = async (
    frame: StoryboardGridFrame,
    index: number,
    gridId?: string,
  ): Promise<string> => {
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await fetch("/api/storyboard/regenerate-image", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("auth_token") || localStorage.getItem("scriptflow_token") || ""}`,
        },
        body: JSON.stringify({
          shotId: `grid_f${frame.shotNumber}`,
          prompt: frame.imagePrompt || frame.action,
          aspectRatio: "16:9",
          seed: 42 + frame.shotNumber,
          storyboardId: gridId,
        }),
      });
      if (res.status === 429) {
        const body = await res.json().catch(() => ({}));
        await sleep(Math.max((body.retryAfterSeconds || 50) * 1000 + 4000, 8000));
        continue;
      }
      if (!res.ok) throw new Error("Failed to generate image");
      const { imageUrl } = await res.json();
      if (!imageUrl) throw new Error("No image URL returned");
      return imageUrl;
    }
    throw new Error("Image provider rate limited");
  };

  const renderFramesOf = async (target: StoryboardGrid) => {
    const framesToRender = target.frames.filter((f) => !f.imageUrl);
    if (framesToRender.length === 0) return;
    if (renderActiveRef.current) return;
    renderActiveRef.current = true;

    const total = framesToRender.length;
    setRenderProgress({ done: 0, total });
    let done = 0;

    try {
      for (const frame of framesToRender) {
        const wait = lastStartRef.current + FRAME_GAP_MS - Date.now();
        if (wait > 0) {
          setRenderProgress({ done, total });
          await sleep(wait);
        }
        lastStartRef.current = Date.now();
        const idx = target.frames.indexOf(frame);
        if (idx < 0) continue;
        setRenderingFrames((prev) => new Set(prev).add(idx));
        updateFrame(idx, { status: "generating" });
        try {
          const imageUrl = await requestFrameImage(frame, idx, target.gridId);
          updateFrame(idx, { imageUrl, status: "ready" });
        } catch {
          updateFrame(idx, { status: "error" });
        } finally {
          setRenderingFrames((prev) => {
            const n = new Set(prev);
            n.delete(idx);
            return n;
          });
          done += 1;
          setRenderProgress({ done, total });
        }
      }
    } finally {
      renderActiveRef.current = false;
      setRenderProgress(null);
    }
  };

  const renderAllFrames = async () => {
    if (!grid) return;
    await renderFramesOf(grid);
  };

  const renderSingleFrame = async (index: number) => {
    const frame = grid?.frames[index];
    if (!frame) return;
    if (renderActiveRef.current) return;
    setRenderingFrames((prev) => new Set(prev).add(index));
    updateFrame(index, { status: "generating" });
    try {
      const wait = lastStartRef.current + FRAME_GAP_MS - Date.now();
      if (wait > 0) await sleep(wait);
      lastStartRef.current = Date.now();
      const imageUrl = await requestFrameImage(frame, index, grid?.gridId);
      updateFrame(index, { imageUrl, status: "ready" });
    } catch {
      updateFrame(index, { status: "error" });
    } finally {
      setRenderingFrames((prev) => {
        const n = new Set(prev);
        n.delete(index);
        return n;
      });
    }
  };

  const copyPrompt = async (prompt: string, index: number) => {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(index);
      setTimeout(() => setCopied(null), 2000);
    } catch {}
  };

  const exportPDF = async () => {
    if (!grid) return;
    setIsExporting(true);
    const toastId = showLoading("Building professional A4 storyboard PDF...");
    try {
      const pdf = new jsPDF('l', 'mm', 'a4');
      const pageW = 297;
      const pageH = 210;
      const margin = 8;
      const cols = COLS;
      const gutter = 6;
      const colW = (pageW - margin * 2 - (cols - 1) * gutter) / cols;
      const cardH = 52;
      const headerH = 10;
      const rowsPerPage = Math.floor((pageH - margin - headerH - 14) / (cardH + gutter));
      const perPage = cols * rowsPerPage;

      // Cover page
      pdf.setFillColor(12, 14, 20);
      pdf.rect(0, 0, pageW, pageH, 'F');
      pdf.setFillColor(220, 120, 30);
      pdf.rect(0, 34, pageW, 1.5, 'F');
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(26);
      pdf.text('STORYBOARD', margin, 30);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(14);
      pdf.setTextColor(220, 150, 60);
      pdf.text(grid.scriptTitle, margin, 44);
      pdf.setFontSize(10);
      pdf.setTextColor(180, 180, 185);
      pdf.text(`Genre: ${grid.genre || 'Drama'}`, margin, 54);
      pdf.text(`Generated: ${new Date(grid.generatedAt).toLocaleDateString()}`, margin, 62);
      pdf.text(`Total frames: ${grid.frames.length}`, margin, 70);
      if (grid.synopsis) {
        pdf.setFontSize(9);
        const synLines = pdf.splitTextToSize(`Synopsis: ${grid.synopsis}`, pageW - margin * 2);
        pdf.text(synLines, margin, 78);
      }
      pdf.setFontSize(7);
      pdf.setTextColor(120, 120, 130);
      pdf.text('Generated with ScriptFlow — Africa\u2019s AI screenwriting platform', margin, pageH - 8);

      let frameIndex = 0;
      const renderFrame = (frame: StoryboardGridFrame, x: number, y: number, idx: number) => {
        const imgX = x + 1;
        const imgY = y + headerH + 1;
        const imgW = colW - 2;
        const imgH = cardH - headerH - 4;

        if (frame.imageUrl) {
          try {
            const dataUrl = fetchAsDataURLSync(frame.imageUrl);
            if (dataUrl) {
              pdf.addImage(dataUrl, 'JPEG', imgX, imgY, imgW, imgH, undefined, 'FAST');
            } else {
              drawPlaceholder(imgX, imgY, imgW, imgH, `F${idx}`);
            }
          } catch {
            drawPlaceholder(imgX, imgY, imgW, imgH, `F${idx}`);
          }
        } else {
          drawPlaceholder(imgX, imgY, imgW, imgH, `F${idx}`);
        }

        pdf.setFillColor(0, 0, 0);
        pdf.rect(imgX, imgY, 12, 5, 'F');
        pdf.setTextColor(255, 255, 255);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(5.5);
        pdf.text(String(idx), imgX + 2, imgY + 3.5);

        pdf.setFillColor(248, 248, 247);
        pdf.rect(x, y + cardH - 16, colW, 16, 'F');
        pdf.setDrawColor(210, 210, 210);
        pdf.setLineWidth(0.3);
        pdf.rect(x, y + cardH - 16, colW, 16, 'S');

        let cy = y + cardH - 14;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(5);
        pdf.setTextColor(180, 100, 20);
        pdf.text(`${frame.shotType || 'SHOT'} · ${frame.lens || '35mm'} · ${frame.duration || 3}s`, x + 2, cy);
        cy += 4;

        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(4.8);
        pdf.setTextColor(40, 40, 40);
        const actionLines = pdf.splitTextToSize(frame.action || '', colW - 4);
        pdf.text(actionLines[0] || '', x + 2, cy);
        cy += 4;
        if (frame.dialogueSfx) {
          pdf.setFont('helvetica', 'italic');
          pdf.setTextColor(90, 60, 20);
          const dl = pdf.splitTextToSize(frame.dialogueSfx, colW - 4);
          pdf.text(dl[0] || '', x + 2, cy);
          cy += 4;
        }
        pdf.setFont('helvetica', 'normal');
        pdf.setTextColor(100, 100, 100);
        pdf.text(frame.transition || 'Cut', x + 2, cy);
      };

      const drawPlaceholder = (x: number, y: number, w: number, h: number, label: string) => {
        pdf.setFillColor(235, 235, 236);
        pdf.rect(x, y, w, h, 'F');
        pdf.setDrawColor(200, 200, 200);
        pdf.setLineWidth(0.4);
        pdf.rect(x, y, w, h, 'S');
        pdf.setTextColor(140, 140, 150);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(6);
        pdf.text(label, x + w / 2, y + h / 2, { align: 'center' });
      };

      while (frameIndex < grid.frames.length) {
        pdf.addPage();
        const startY = margin + headerH + 10;
        for (let r = 0; r < rowsPerPage && frameIndex < grid.frames.length; r++) {
          for (let c = 0; c < cols && frameIndex < grid.frames.length; c++) {
            const x = margin + c * (colW + gutter);
            const y = startY + r * (cardH + gutter);
            renderFrame(grid.frames[frameIndex], x, y, frameIndex + 1);
            frameIndex++;
          }
        }
        pdf.setFontSize(7);
        pdf.setTextColor(140, 140, 140);
        pdf.text(`${grid.scriptTitle}  ·  Page ${pdf.getNumberOfPages()} / ${Math.ceil(grid.frames.length / perPage)}`, pageW / 2, pageH - 5, { align: 'center' });
      }

      const filename = `storyboard_grid_${grid.scriptTitle.replace(/\s+/g, '_')}.pdf`;
      pdf.save(filename);
      showSuccess('Professional storyboard PDF downloaded');
    } catch (err: any) {
      showError(err.message || 'PDF export failed');
    } finally {
      dismissToast(toastId);
      setIsExporting(false);
    }
  };

  const fetchAsDataURLSync = (url: string): string | null => {
    return null;
  };

  const exportJSON = () => {
    if (!grid) return;
    const blob = new Blob([JSON.stringify(grid, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `storyboard_grid_${grid.scriptTitle.replace(/\s+/g, "_")}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showSuccess("JSON exported");
  };

  if (!grid) {
    return (
      <div className="flex flex-col items-center justify-center py-16 space-y-4">
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center">
          <Film className="w-10 h-10 text-white" />
        </div>
        <h2 className="text-xl font-bold">Storyboard Grid</h2>
        <p className="text-muted-foreground max-w-md text-center text-sm">
          AI breaks your script into cinematic frames rendered in a professional
          A4 storyboard sheet — with editable shot details under each panel.
        </p>
        <Button onClick={generateGrid} disabled={isGenerating} className="bg-gradient-to-r from-orange-600 to-amber-600">
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Designing Frames...
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 mr-2" />
              Generate Grid
            </>
          )}
        </Button>
      </div>
    );
  }

  const missing = grid.frames.filter((f) => !f.imageUrl).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Film className="w-4 h-4 text-orange-500" />
          <span className="font-medium text-foreground">{grid.scriptTitle}</span>
          <Badge variant="outline">{grid.genre || 'Drama'}</Badge>
          {renderProgress ? (
            <span>
              Rendering {renderProgress.done}/{renderProgress.total} · ~
              {Math.max(renderProgress.total - renderProgress.done, 0) * 46}s left
            </span>
          ) : missing > 0 ? (
            <span className="text-amber-500">{missing} frame{missing > 1 ? "s" : ""} unrendered</span>
          ) : (
            <span className="text-green-500">All frames rendered</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {missing > 0 && !renderProgress && (
            <Button size="sm" variant="outline" onClick={renderAllFrames}>
              <Sparkles className="w-4 h-4 mr-2" />
              Render Frames
            </Button>
          )}
          {renderProgress && (
            <div className="w-32 h-2 bg-muted rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-orange-500 to-amber-500 transition-all"
                style={{ width: `${(renderProgress.done / Math.max(renderProgress.total, 1)) * 100}%` }}
              />
            </div>
          )}
          <Button size="sm" variant="outline" onClick={generateGrid} disabled={isGenerating}>
            {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          </Button>
          <Button size="sm" variant="outline" onClick={exportJSON}>
            <Download className="w-4 h-4 mr-1" />
            JSON
          </Button>
          <Button size="sm" variant="outline" onClick={exportPDF} disabled={isExporting}>
            {isExporting ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Printer className="w-4 h-4 mr-1" />}
            PDF
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-muted/30 pb-2 mb-2">
        <Button
          size="sm"
          variant={selectedView === 'sheet' ? 'default' : 'outline'}
          onClick={() => setSelectedView('sheet')}
        >
          <LayoutIcon className="w-4 h-4 mr-1" />
          Sheet View
        </Button>
        <Button
          size="sm"
          variant={selectedView === 'list' ? 'default' : 'outline'}
          onClick={() => setSelectedView('list')}
        >
          <List className="w-4 h-4 mr-1" />
          List View
        </Button>
        <div className="flex-1" />
        <span className="text-xs text-muted-foreground">
          {grid.frames.length} frames · {COLS} per row · A4 fit
        </span>
      </div>

      {selectedView === 'sheet' ? (
        <div className="relative">
          <div className="bg-white text-black rounded-xl shadow-lg border border-gray-300 overflow-hidden max-w-full mx-auto">
            <div className="flex items-center justify-between px-6 py-3 border-b-2 border-black bg-gray-50">
              <div className="flex items-center gap-3">
                <Film className="w-5 h-5 text-black" />
                <span className="font-black text-lg tracking-widest uppercase">Storyboard Grid</span>
              </div>
              <div className="text-center">
                <div className="font-bold text-base">{grid.scriptTitle}</div>
                <div className="text-xs text-gray-600 uppercase tracking-wider">{grid.genre || 'Drama'}</div>
              </div>
              <div className="text-right text-xs text-gray-600">
                <div>A4 Professional Sheet</div>
                <div>{new Date(grid.generatedAt).toLocaleDateString()}</div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-0 flex-1 min-h-[500px]">
              {grid.frames.map((frame, idx) => (
                <div
                  key={idx}
                  className="flex flex-col border-r border-b border-gray-400 last:border-r-0 overflow-hidden"
                  style={{
                    borderRight: (idx + 1) % 4 === 0 ? "none" : undefined,
                    borderBottom: idx >= grid.frames.length - 4 ? "none" : undefined,
                  }}
                >
                  <div className="relative flex-1 bg-gradient-to-br from-gray-100 to-gray-200 min-h-0">
                    {frame.imageUrl ? (
                      <img
                        src={frame.imageUrl}
                        alt={frame.action}
                        className="w-full h-full object-cover"
                        crossOrigin="anonymous"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-gray-400">
                        <ImageIcon className="w-6 h-6" />
                        <span className="text-[10px]">Frame {frame.shotNumber}</span>
                      </div>
                    )}
                    <div className="absolute top-1 left-1 bg-black/70 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                      {frame.shotNumber}
                    </div>
                    {renderingFrames.has(idx) && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                        <Loader2 className="w-5 h-5 animate-spin text-white" />
                      </div>
                    )}
                    <button
                      onClick={() => renderSingleFrame(idx)}
                      disabled={renderingFrames.has(idx)}
                      className="absolute top-1 right-1 bg-black/60 hover:bg-black/80 text-white rounded p-1 transition-colors disabled:opacity-50"
                      title="Regenerate frame"
                    >
                      <RefreshCw className={`w-3 h-3 ${renderingFrames.has(idx) ? "animate-spin" : ""}`} />
                    </button>
                  </div>
                  <div className="px-2 py-1.5 bg-white border-t border-gray-300 space-y-0.5 text-[10px] leading-tight font-sans">
                    <div className="flex items-center gap-1">
                      <Input
                        value={frame.slugline}
                        onChange={(e) => updateFrame(idx, { slugline: e.target.value })}
                        className="h-5 text-[10px] font-bold px-1 border-none border-b border-transparent hover:border-gray-300 focus:border-gray-500 rounded-none bg-transparent p-0 m-0"
                        style={{ fontWeight: 700 }}
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="font-bold text-gray-700 shrink-0 text-[9px]">SHOT:</span>
                      <Input
                        value={frame.shotType}
                        onChange={(e) => updateFrame(idx, { shotType: e.target.value })}
                        className="h-4 text-[9px] px-1 border-none border-b border-transparent hover:border-gray-300 focus:border-gray-500 rounded-none bg-transparent p-0 m-0 flex-1"
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="font-bold text-gray-700 shrink-0 text-[9px]">TYPE:</span>
                      <Input
                        value={frame.cameraMovement}
                        onChange={(e) => updateFrame(idx, { cameraMovement: e.target.value })}
                        className="h-4 text-[9px] px-1 border-none border-b border-transparent hover:border-gray-300 focus:border-gray-500 rounded-none bg-transparent p-0 m-0 flex-1"
                      />
                      <span className="text-gray-500 text-[8px]">{frame.lens}</span>
                    </div>
                    <div className="flex items-start gap-1">
                      <span className="font-bold text-gray-700 shrink-0 text-[9px] mt-0.5">ACTION:</span>
                      <Textarea
                        value={frame.action}
                        onChange={(e) => updateFrame(idx, { action: e.target.value })}
                        className="text-[9px] px-1 border-none border-b border-transparent hover:border-gray-300 focus:border-gray-500 rounded-none bg-transparent p-0 m-0 flex-1 resize-none min-h-[16px] leading-tight"
                        rows={1}
                      />
                    </div>
                    <div className="flex items-start gap-1">
                      <span className="font-bold text-gray-700 shrink-0 text-[9px] mt-0.5">DIALOGUE/SFX:</span>
                      <Textarea
                        value={frame.dialogueSfx}
                        onChange={(e) => updateFrame(idx, { dialogueSfx: e.target.value })}
                        className="text-[9px] px-1 border-none border-b border-transparent hover:border-gray-300 focus:border-gray-500 rounded-none bg-transparent p-0 m-0 flex-1 resize-none min-h-[16px] leading-tight italic"
                        rows={1}
                      />
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="font-bold text-gray-700 shrink-0 text-[9px]">TRANSITION:</span>
                      <Input
                        value={frame.transition}
                        onChange={(e) => updateFrame(idx, { transition: e.target.value })}
                        className="h-4 text-[9px] px-1 border-none border-b border-transparent hover:border-gray-300 focus:border-gray-500 rounded-none bg-transparent p-0 m-0 flex-1"
                      />
                      <span className="text-gray-500 text-[8px]">{frame.duration}s</span>
                    </div>
                    <div className="flex justify-end pt-0.5">
                      <button
                        onClick={() => copyPrompt(frame.imagePrompt, idx)}
                        className="text-gray-400 hover:text-gray-700 transition-colors"
                        title="Copy image prompt"
                      >
                        {copied === idx ? (
                          <Check className="w-3 h-3 text-green-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between px-6 py-2 border-t-2 border-black bg-gray-50 text-[10px] text-gray-600">
              <span>ScriptFlow Storyboard — AI Pre-visualization</span>
              <span>{grid.synopsis || ''}</span>
              <span>Confidential</span>
            </div>
          </div>
          <p className="text-xs text-muted-foreground text-center mt-2">
            A4 print-ready sheet · {COLS} frames per row · Print or export to PDF
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-w-6xl mx-auto">
          {grid.frames.map((frame, idx) => (
            <Card key={idx} className="overflow-hidden hover:shadow-xl transition-shadow">
              <div className="relative bg-gradient-to-br from-gray-100 to-gray-200 aspect-video">
                {frame.imageUrl ? (
                  <img src={frame.imageUrl} alt={frame.action} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-gray-400">
                    <ImageIcon className="w-8 h-8" />
                    <span className="text-xs">Frame {frame.shotNumber}</span>
                  </div>
                )}
                <div className="absolute top-2 left-2 bg-black/70 text-white text-[10px] font-bold px-2 py-0.5 rounded">
                  {frame.shotNumber}
                </div>
                {renderingFrames.has(idx) && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                    <Loader2 className="w-5 h-5 animate-spin text-white" />
                  </div>
                )}
              </div>
              <CardContent className="p-3 space-y-1 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-gray-700">{frame.slugline}</span>
                  <Badge variant="outline" className="text-[10px]">{frame.shotType}</Badge>
                </div>
                <div className="text-[9px] text-gray-600 font-mono">
                  {frame.lens} · {frame.duration}s · {frame.transition || 'Cut'}
                </div>
                <div className="text-[9px] text-gray-800 line-clamp-2">{frame.action}</div>
                {frame.dialogueSfx && (
                  <div className="text-[9px] italic text-amber-600">{frame.dialogueSfx}</div>
                )}
                <div className="flex items-center gap-1 mt-1">
                  <button
                    onClick={() => renderSingleFrame(idx)}
                    disabled={renderingFrames.has(idx)}
                    className="text-[10px] text-gray-400 hover:text-orange-500 flex items-center gap-1"
                    title="Regenerate frame"
                  >
                    <RefreshCw className="w-3 h-3" /> Regenerate
                  </button>
                  <button
                    onClick={() => copyPrompt(frame.imagePrompt, idx)}
                    className="text-[10px] text-gray-400 hover:text-gray-700 flex items-center gap-1"
                  >
                    {copied === idx ? <Check className="w-3 h-3 text-green-600" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
