"use client";

import React, { useState } from 'react';
import {
  Clapperboard,
  Loader2,
  Download,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Camera,
  Video,
  Volume2,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { showSuccess, showLoading, dismissToast, showError } from "@/utils/toast";

interface ScriptBlock {
  id: string;
  type: string;
  content: string;
}

interface ShootingPlanRow {
  id: string;
  shotType: string;
  shootingAngle: string;
  cameraPosition: string;
  visual: string;
  sound: string;
  effect: string;
  sceneRef?: string;
}

interface StoryboardPanel {
  id: string;
  panelId: string;
  visualComposition: string;
  actionMovement: string;
  audioSoundNote: string;
  shotType?: string;
  cameraAngle?: string;
  cameraPosition?: string;
}

interface ShootingPlanGeneratorProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  scriptBlocks: ScriptBlock[];
  scriptTitle: string;
  scriptId: string | null;
}

const SHOT_TYPES = ['ECU', 'CU', 'MCU', 'MS', 'WS', 'EWS'];
const SHOOTING_ANGLES = ['Upper Angle', 'Normal Angle', 'Low Angle', 'Dutch Tilt'];
const CAMERA_POSITIONS = ['Objective', 'Subjective', 'POV'];

const ShootingPlanGenerator = ({
  isOpen,
  onOpenChange,
  scriptBlocks,
  scriptTitle,
  scriptId,
}: ShootingPlanGeneratorProps) => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [shootingPlan, setShootingPlan] = useState<ShootingPlanRow[]>([]);
  const [storyboardPanels, setStoryboardPanels] = useState<StoryboardPanel[]>([]);
  const [activeTab, setActiveTab] = useState('shooting-plan');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const getToken = () => {
    try {
      return localStorage.getItem('scriptflow_token') || '';
    } catch {
      return '';
    }
  };

  const handleGenerate = async () => {
    if (!scriptId) {
      showError("Cannot generate: Script ID is missing.");
      return;
    }

    setIsGenerating(true);
    const toastId = showLoading("Generating Shooting Plan & Storyboard...");

    try {
      const token = getToken();
      
      // Generate Shooting Plan
      const res = await fetch('/api/storyboard/shooting-plan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          scriptBlocks,
          scriptTitle,
          scriptId,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed to generate shooting plan');
      }

      const data = await res.json();
      setShootingPlan(data.shootingPlan || []);
      setStoryboardPanels(data.storyboardPanels || []);
      showSuccess(`Generated ${data.shootingPlan?.length || 0} shots`);
    } catch (error: any) {
      console.error('[ShootingPlan] Error:', error);
      showError(error.message || 'Failed to generate shooting plan');
    } finally {
      dismissToast(toastId);
      setIsGenerating(false);
    }
  };

  const copyToClipboard = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
      showSuccess('Copied to clipboard');
    } catch {
      showError('Failed to copy');
    }
  };

  const exportPlan = (format: 'markdown' | 'json') => {
    if (shootingPlan.length === 0) return;

    let content = '';
    let filename = '';

    if (format === 'markdown') {
      content = `# Shooting Plan: ${scriptTitle}\n\n`;
      content += `| Shot Type | Shooting Angle | Camera Position | Visual | Sound | Effect |\n`;
      content += `|-----------|----------------|-----------------|--------|-------|--------|\n`;
      shootingPlan.forEach(row => {
        content += `| ${row.shotType} | ${row.shootingAngle} | ${row.cameraPosition} | ${row.visual} | ${row.sound} | ${row.effect} |\n`;
      });
      filename = `${scriptTitle.replace(/\s+/g, '_')}_Shooting_Plan.md`;
    } else {
      content = JSON.stringify({ shootingPlan, storyboardPanels }, null, 2);
      filename = `${scriptTitle.replace(/\s+/g, '_')}_Shooting_Plan.json`;
    }

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showSuccess(`Exported as ${format.toUpperCase()}`);
  };

  const getShotTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      'ECU': 'bg-red-500/10 text-red-400 border-red-500/30',
      'CU': 'bg-orange-500/10 text-orange-400 border-orange-500/30',
      'MCU': 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30',
      'MS': 'bg-green-500/10 text-green-400 border-green-500/30',
      'WS': 'bg-blue-500/10 text-blue-400 border-blue-500/30',
      'EWS': 'bg-purple-500/10 text-purple-400 border-purple-500/30',
    };
    return colors[type] || 'bg-gray-500/10 text-gray-400 border-gray-500/30';
  };

  const getAngleIcon = (angle: string) => {
    if (angle === 'Low Angle') return '🔽';
    if (angle === 'Upper Angle') return '🔼';
    if (angle === 'Dutch Tilt') return '↗️';
    return '➡️';
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className={shootingPlan.length > 0 ? "max-w-[95vw] max-h-[90vh] overflow-hidden flex flex-col" : "max-w-[600px]"}>
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white p-2 rounded-xl shadow-lg">
              <Clapperboard size={20} />
            </div>
            <div>
              <DialogTitle className="text-xl">Shooting Plan & Storyboard</DialogTitle>
              <DialogDescription>
                Professional shot-by-shot breakdown with visual storyboard descriptions
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {shootingPlan.length === 0 ? (
          // Initial state - Generate button
          <div className="py-8 space-y-6">
            <div className="p-6 border rounded-2xl bg-gradient-to-br from-purple-500/5 to-pink-500/5 border-dashed border-purple-500/20">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="font-bold text-lg">{scriptTitle}</h4>
                  <p className="text-sm text-muted-foreground">
                    {scriptBlocks.length} blocks to analyze
                  </p>
                </div>
                <Camera className="text-purple-500" size={32} />
              </div>
              
              <div className="grid grid-cols-3 gap-4 text-center text-sm">
                <div className="p-3 bg-muted/30 rounded-lg">
                  <div className="text-2xl font-bold text-purple-500">7</div>
                  <div className="text-xs text-muted-foreground">Columns</div>
                </div>
                <div className="p-3 bg-muted/30 rounded-lg">
                  <div className="text-2xl font-bold text-pink-500">{scriptBlocks.filter(b => b.type === 'action' || b.type === 'slugline').length}</div>
                  <div className="text-xs text-muted-foreground">Scenes</div>
                </div>
                <div className="p-3 bg-muted/30 rounded-lg">
                  <div className="text-2xl font-bold text-orange-500">AI</div>
                  <div className="text-xs text-muted-foreground">Powered</div>
                </div>
              </div>
            </div>

            <div className="p-4 bg-muted/50 rounded-lg space-y-2">
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Output Format</p>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <Video size={14} className="text-purple-500" />
                  <span>Shooting Plan Table</span>
                </div>
                <div className="flex items-center gap-2">
                  <Sparkles size={14} className="text-pink-500" />
                  <span>Storyboard Panels</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          // Results - Tabs
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
            <TabsList className="grid w-full grid-cols-2 mx-6 mt-4">
              <TabsTrigger value="shooting-plan" className="gap-2">
                <Clapperboard size={14} />
                Shooting Plan ({shootingPlan.length})
              </TabsTrigger>
              <TabsTrigger value="storyboard" className="gap-2">
                <Video size={14} />
                Storyboard ({storyboardPanels.length})
              </TabsTrigger>
            </TabsList>

            <ScrollArea className="flex-1 px-6 py-4">
              {/* Shooting Plan Tab */}
              <TabsContent value="shooting-plan" className="mt-0">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="bg-muted/50">
                        <th className="p-3 text-left font-bold uppercase text-xs tracking-widest border-b">Shot Type</th>
                        <th className="p-3 text-left font-bold uppercase text-xs tracking-widest border-b">Shooting Angle</th>
                        <th className="p-3 text-left font-bold uppercase text-xs tracking-widest border-b">Camera Position</th>
                        <th className="p-3 text-left font-bold uppercase text-xs tracking-widest border-b">Visual</th>
                        <th className="p-3 text-left font-bold uppercase text-xs tracking-widest border-b">Sound</th>
                        <th className="p-3 text-left font-bold uppercase text-xs tracking-widest border-b">Effect</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shootingPlan.map((row, i) => (
                        <tr 
                          key={row.id} 
                          className={cn(
                            "hover:bg-muted/30 cursor-pointer transition-colors",
                            expandedRow === row.id ? "bg-muted/20" : ""
                          )}
                          onClick={() => setExpandedRow(expandedRow === row.id ? null : row.id)}
                        >
                          <td className="p-3 border-b">
                            <Badge className={getShotTypeColor(row.shotType)}>
                              {row.shotType}
                            </Badge>
                          </td>
                          <td className="p-3 border-b">
                            <span className="flex items-center gap-1.5">
                              <span>{getAngleIcon(row.shootingAngle)}</span>
                              {row.shootingAngle}
                            </span>
                          </td>
                          <td className="p-3 border-b">
                            <Badge variant="outline">{row.cameraPosition}</Badge>
                          </td>
                          <td className="p-3 border-b max-w-[200px]">
                            <p className="truncate" title={row.visual}>{row.visual}</p>
                          </td>
                          <td className="p-3 border-b max-w-[150px]">
                            <p className="truncate text-muted-foreground" title={row.sound}>{row.sound}</p>
                          </td>
                          <td className="p-3 border-b max-w-[150px]">
                            <p className="truncate text-muted-foreground" title={row.effect}>{row.effect}</p>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </TabsContent>

              {/* Storyboard Tab */}
              <TabsContent value="storyboard" className="mt-0 space-y-4">
                {storyboardPanels.map((panel, i) => (
                  <div key={panel.id} className="border rounded-xl overflow-hidden bg-card">
                    <div className="flex items-center justify-between p-4 bg-muted/30 border-b">
                      <div className="flex items-center gap-3">
                        <div className="bg-gradient-to-r from-purple-600 to-pink-600 text-white px-3 py-1 rounded-lg font-bold text-sm">
                          {panel.panelId}
                        </div>
                        {panel.shotType && (
                          <Badge className={getShotTypeColor(panel.shotType)}>
                            {panel.shotType}
                          </Badge>
                        )}
                        {panel.cameraAngle && (
                          <Badge variant="outline">{panel.cameraAngle}</Badge>
                        )}
                      </div>
                      <button
                        onClick={() => copyToClipboard(panel.visualComposition, panel.id)}
                        className="text-xs text-purple-500 hover:text-purple-600 flex items-center gap-1"
                      >
                        {copiedId === panel.id ? (
                          <>
                            <Check size={12} />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy size={12} />
                            Copy Prompt
                          </>
                        )}
                      </button>
                    </div>
                    <div className="p-4 space-y-3">
                      <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1">Visual Composition</p>
                        <p className="text-sm leading-relaxed">{panel.visualComposition}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1">Action/Movement</p>
                          <p className="text-sm text-muted-foreground">{panel.actionMovement}</p>
                        </div>
                        <div>
                          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1">Audio Note</p>
                          <div className="flex items-start gap-2">
                            <Volume2 size={14} className="text-orange-500 mt-0.5 shrink-0" />
                            <p className="text-sm text-muted-foreground">{panel.audioSoundNote}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </TabsContent>
            </ScrollArea>
          </Tabs>
        )}

        {/* Footer */}
        <div className="flex justify-between items-center gap-3 pt-4 border-t px-6 pb-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <div className="flex gap-3">
            {shootingPlan.length > 0 && (
              <>
                <Button 
                  variant="outline" 
                  onClick={() => exportPlan('markdown')}
                  className="gap-2"
                >
                  <Download size={14} />
                  Export MD
                </Button>
                <Button 
                  variant="outline" 
                  onClick={() => exportPlan('json')}
                  className="gap-2"
                >
                  <Download size={14} />
                  Export JSON
                </Button>
                <Button
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 gap-2"
                >
                  {isGenerating ? (
                    <>
                      <RefreshCw size={14} className="animate-spin" />
                      Regenerating...
                    </>
                  ) : (
                    <>
                      <RefreshCw size={14} />
                      Regenerate
                    </>
                  )}
                </Button>
              </>
            )}
            {shootingPlan.length === 0 && (
              <Button
                onClick={handleGenerate}
                disabled={isGenerating || !scriptId}
                className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 min-w-[200px]"
              >
                {isGenerating ? (
                  <>
                    <Loader2 size={16} className="mr-2 animate-spin" />
                    Generating...
                  </>
                ) : (
                  <>
                    <Clapperboard size={16} className="mr-2" />
                    Generate Plan
                  </>
                )}
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ShootingPlanGenerator;