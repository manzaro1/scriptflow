"use client";

import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Pencil, UserPlus, Sparkles, ChevronDown, ChevronUp } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { api } from "@/lib/api";

interface ActivityItem {
  type: 'edit' | 'invite' | 'ai';
  created_at: string;
  title?: string | null;
  actor?: string | null;
  detail?: string | null;
  ai_type?: string | null;
  script_id?: string | null;
}

const typeConfig = {
  edit: { icon: Pencil, color: 'text-foreground', bg: 'bg-muted' },
  invite: { icon: UserPlus, color: 'text-foreground', bg: 'bg-muted' },
  ai: { icon: Sparkles, color: 'text-primary', bg: 'bg-primary/10' },
};

const describe = (item: ActivityItem): string => {
  if (item.type === 'edit') {
    return `${item.actor || 'Someone'} edited "${item.title || 'Untitled'}"`;
  }
  if (item.type === 'invite') {
    return `${item.actor} was invited as ${item.detail || 'collaborator'} on "${item.title || 'Untitled'}"`;
  }
  const aiLabel = item.detail || item.ai_type || 'AI action';
  return item.title ? `${aiLabel} in "${item.title}"` : aiLabel;
};

interface ActivityFeedProps {
  onHasItems?: (hasItems: boolean) => void;
}

const ActivityFeed = ({ onHasItems }: ActivityFeedProps) => {
  const navigate = useNavigate();
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api.getActivity(30).then(data => {
      if (!cancelled) {
        const list = Array.isArray(data) ? data : [];
        setItems(list);
        setLoaded(true);
        onHasItems?.(list.length > 0);
      }
    }).catch(() => {
      if (!cancelled) {
        setLoaded(true);
        onHasItems?.(false);
      }
    });
    return () => { cancelled = true; };
  }, [onHasItems]);

  if (!loaded || items.length === 0) return null;

  const visible = expanded ? items.slice(0, 30) : items.slice(0, 5);

  return (
    <Card className="rounded-xl border-border shadow-none">
      <CardHeader className="flex flex-row items-center justify-between pb-2 pt-4">
        <CardTitle className="text-sm font-semibold text-foreground">
          Recent activity
        </CardTitle>
        {items.length > 5 && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs text-muted-foreground"
            onClick={() => setExpanded(v => !v)}
          >
            {expanded ? <><ChevronUp className="mr-1 h-3 w-3" /> Less</> : <><ChevronDown className="mr-1 h-3 w-3" /> More</>}
          </Button>
        )}
      </CardHeader>
      <CardContent className="pb-4">
        <ul className="space-y-1">
          {visible.map((item, i) => {
            const cfg = typeConfig[item.type] || typeConfig.edit;
            const Icon = cfg.icon;
            return (
              <li key={`${item.type}-${item.created_at}-${i}`}>
                <button
                  type="button"
                  disabled={!item.script_id}
                  onClick={() => item.script_id && navigate(`/editor?id=${item.script_id}`)}
                  className="flex w-full items-start gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted/60 disabled:hover:bg-transparent"
                >
                  <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${cfg.bg}`}>
                    <Icon className={`h-3 w-3 ${cfg.color}`} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-foreground">{describe(item)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(item.created_at), { addSuffix: true })}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
};

export default ActivityFeed;
