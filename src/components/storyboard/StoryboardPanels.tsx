"use client";

import React from 'react';
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Users, MapPin, Palette, FileText, Copy, Play, Camera, Wand2 } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import type {
  CharacterConsistencySheet,
  EnvironmentLock,
  ExecutionPlan,
  StoryboardScene,
} from "@/types/storyboard";

export const CharactersPanel = ({ characters }: { characters: CharacterConsistencySheet[] }) => {
  if (!characters.length) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <Users className="w-10 h-10 mx-auto mb-3 opacity-50" />
        No character consistency sheets yet
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {characters.map((char) => (
        <Card key={char.id}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">{char.name}</CardTitle>
              <Badge variant="outline">{char.id}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {char.gender}, {char.age} • {char.bodyType}
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">Skin:</span>
                <p>{char.skinTone}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Hair:</span>
                <p>{char.hairstyle}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Clothing:</span>
                <p>{char.clothing}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Face:</span>
                <p className="line-clamp-2">{char.faceDescription}</p>
              </div>
            </div>
            <div className="p-2 bg-muted/50 rounded text-xs font-mono">
              {char.consistencyPrompt}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export const EnvironmentsPanel = ({ environments }: { environments: EnvironmentLock[] }) => {
  if (!environments.length) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <MapPin className="w-10 h-10 mx-auto mb-3 opacity-50" />
        No environment locks yet
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {environments.map((env) => (
        <Card key={env.id}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">{env.locationStyle}</CardTitle>
              <Badge variant="outline">{env.timeOfDay}</Badge>
            </div>
            <p className="text-sm text-muted-foreground">{env.weather}</p>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-muted-foreground">Lighting:</span>
                <p>{env.lighting}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Architecture:</span>
                <p>{env.architecture}</p>
              </div>
            </div>
            <div className="flex gap-1 mt-2">
              {env.colorPalette?.map((color, i) => (
                <div
                  key={i}
                  className="w-6 h-6 rounded border"
                  style={{ backgroundColor: color }}
                  title={color}
                />
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export const ScriptPanel = ({
  scenes,
  onCopy,
}: {
  scenes: StoryboardScene[];
  onCopy: () => void;
}) => (
  <div className="max-w-3xl mx-auto space-y-6">
    <div className="flex items-center justify-between">
      <div>
        <h2 className="text-xl font-bold">Storyboard Script</h2>
        <p className="text-sm text-muted-foreground">
          Shot-by-shot script — action and dialogue for every frame
        </p>
      </div>
      <Button variant="outline" size="sm" onClick={onCopy}>
        <Copy className="w-4 h-4 mr-2" />
        Copy Script
      </Button>
    </div>
    {scenes.map((scene) => (
      <Card key={scene.id}>
        <div className="p-4 bg-muted/30 border-b">
          <div className="font-mono font-bold text-sm">SCENE {scene.sceneNumber}: {scene.slugline}</div>
          {scene.mood && (
            <div className="text-xs text-muted-foreground mt-1">Mood: {scene.mood}</div>
          )}
        </div>
        <div className="p-4 space-y-4">
          {scene.shots?.map((shot) => (
            <div key={shot.id} className="border-l-2 border-orange-500/50 pl-4 space-y-1">
              <div className="text-xs font-bold uppercase tracking-wider text-orange-500">
                Shot {shot.shotNumber} — {shot.shotType}, {shot.cameraMovement}, {shot.lens}, {shot.duration}s
              </div>
              <p className="text-sm">{shot.detailedAction || shot.description}</p>
              {shot.dialogue && (
                <p className="text-sm italic text-amber-600 dark:text-amber-400">{shot.dialogue}</p>
              )}
            </div>
          ))}
          {scene.directorNotes && (
            <div className="text-xs italic text-muted-foreground pt-2 border-t">
              Director's note: {scene.directorNotes}
            </div>
          )}
        </div>
      </Card>
    ))}
  </div>
);

export const ExecutionPanel = ({ plan }: { plan?: ExecutionPlan }) => {
  if (!plan) {
    return (
      <div className="text-center py-16 text-muted-foreground">
        <Wand2 className="w-10 h-10 mx-auto mb-3 opacity-50" />
        No execution plan yet
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {plan.remotionConfig && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Play className="w-5 h-5 text-orange-500" />
              Remotion Configuration
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">FPS:</span>
                <span className="ml-2 font-mono">{plan.remotionConfig.fps}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Frames:</span>
                <span className="ml-2 font-mono">{plan.remotionConfig.durationInFrames}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Width:</span>
                <span className="ml-2 font-mono">{plan.remotionConfig.width}px</span>
              </div>
              <div>
                <span className="text-muted-foreground">Height:</span>
                <span className="ml-2 font-mono">{plan.remotionConfig.height}px</span>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {plan.imageGenerationCommands?.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Camera className="w-5 h-5 text-blue-500" />
              Image Generation Commands ({plan.imageGenerationCommands.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-64">
              <div className="space-y-2">
                {plan.imageGenerationCommands.map((cmd, i) => (
                  <div key={i} className="p-2 bg-muted/50 rounded text-xs font-mono">
                    <div className="text-orange-500 font-bold">{cmd.shotId}</div>
                    <div className="text-muted-foreground truncate">{cmd.prompt}</div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}

      {plan.toolSuggestions?.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="w-5 h-5 text-green-500" />
              Tool Suggestions
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {plan.toolSuggestions.map((tool, i) => (
                <div key={i} className="p-3 bg-muted/50 rounded-lg">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-bold">{tool.tool}</span>
                    <Badge variant="outline">{tool.purpose}</Badge>
                  </div>
                  {tool.githubRepo && (
                    <a
                      href={tool.githubRepo}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-blue-500 hover:underline"
                    >
                      {tool.githubRepo}
                    </a>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {plan.animationCommands?.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-purple-500" />
              Animation Commands ({plan.animationCommands.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-64">
              <div className="space-y-2">
                {plan.animationCommands.map((cmd, i) => (
                  <div key={i} className="p-2 bg-muted/50 rounded text-xs font-mono">
                    <div className="text-purple-500 font-bold">{cmd.shotId} → {cmd.tool}</div>
                    <div className="text-muted-foreground truncate">{cmd.command}</div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
