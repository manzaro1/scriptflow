"use client";

import React from 'react';
import { Card, CardContent } from "@/components/ui/card";

interface StoryboardStatsProps {
  totalScenes: number;
  totalShots: number;
  estimatedDuration: number;
  characters: number;
}

const STATS = [
  { key: 'scenes', label: 'Scenes', cardClass: 'bg-gradient-to-br from-blue-500/10 to-blue-500/5', valueClass: 'text-blue-500' },
  { key: 'shots', label: 'Shots', cardClass: 'bg-gradient-to-br from-orange-500/10 to-orange-500/5', valueClass: 'text-orange-500' },
  { key: 'duration', label: 'Duration', cardClass: 'bg-gradient-to-br from-green-500/10 to-green-500/5', valueClass: 'text-green-500' },
  { key: 'characters', label: 'Characters', cardClass: 'bg-gradient-to-br from-purple-500/10 to-purple-500/5', valueClass: 'text-purple-500' },
];

const StoryboardStats = ({ totalScenes, totalShots, estimatedDuration, characters }: StoryboardStatsProps) => {
  const values: Record<string, React.ReactNode> = {
    scenes: totalScenes,
    shots: totalShots,
    duration: `${estimatedDuration}s`,
    characters,
  };

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {STATS.map((stat) => (
        <Card key={stat.key} className={stat.cardClass}>
          <CardContent className="p-4">
            <div className={`text-3xl font-black ${stat.valueClass}`}>{values[stat.key]}</div>
            <div className="text-xs text-muted-foreground uppercase tracking-widest">{stat.label}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default StoryboardStats;
