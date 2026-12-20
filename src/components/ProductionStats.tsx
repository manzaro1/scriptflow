"use client";

import React from 'react';

interface ProductionStatsProps {
  totalScripts: number;
  totalFinished: number;
  totalCollaborators?: number;
  totalPages?: number;
  pagesThisWeek?: number;
  totalWords?: number;
  totalScenes?: number;
}

const ProductionStats = ({
  totalScripts = 0,
  totalFinished = 0,
  totalCollaborators = 0,
  totalPages = 0,
  pagesThisWeek = 0,
  totalWords = 0,
  totalScenes = 0,
}: ProductionStatsProps) => {
  const stats = [
    { label: 'Scripts', value: totalScripts.toLocaleString() },
    { label: 'Total pages', value: totalPages.toLocaleString() },
    { label: 'Pages this week', value: pagesThisWeek.toLocaleString() },
    { label: 'Words', value: totalWords.toLocaleString() },
    { label: 'Scenes', value: totalScenes.toLocaleString() },
    { label: 'Final / Collab', value: `${totalFinished} / ${totalCollaborators}` },
  ];

  return (
    <div className="tour-stats grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3 lg:grid-cols-6">
      {stats.map((stat) => (
        <div key={stat.label} className="bg-card px-4 py-3">
          <p className="text-xs text-muted-foreground">{stat.label}</p>
          <p className="mt-1 text-xl font-semibold tracking-tight text-foreground tabular-nums">
            {stat.value}
          </p>
        </div>
      ))}
    </div>
  );
};

export default ProductionStats;
