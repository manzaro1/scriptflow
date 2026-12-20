"use client";

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  MoreHorizontal,
  Trash2,
  ExternalLink,
  Edit2,
  ClipboardList,
  FileSearch,
  Archive,
  ArchiveRestore,
  Tag,
  Square,
  CheckSquare,
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { showSuccess } from "@/utils/toast";
import RenameScriptModal from "./RenameScriptModal";

interface ScriptCardProps {
  id: string;
  title: string;
  author?: string;
  status: 'Draft' | 'Final' | 'In Progress' | 'Archived';
  lastModified: string;
  genre?: string;
  pageCount?: number;
  sceneCount?: number;
  tags?: string[];
  selected?: boolean;
  selectMode?: boolean;
  onRename?: (id: string, newTitle: string) => void;
  onDelete?: (id: string) => void;
  onStatusChange?: (id: string, status: string) => void;
  onToggleSelect?: (id: string) => void;
  onEditTags?: (id: string) => void;
}

const statusConfig: Record<string, { dot: string; badge: string }> = {
  'Draft': {
    dot: 'bg-amber-500',
    badge: 'text-amber-700 dark:text-amber-400 border-amber-500/25 bg-amber-500/10',
  },
  'Final': {
    dot: 'bg-emerald-500',
    badge: 'text-emerald-700 dark:text-emerald-400 border-emerald-500/25 bg-emerald-500/10',
  },
  'In Progress': {
    dot: 'bg-blue-500',
    badge: 'text-blue-700 dark:text-blue-400 border-blue-500/25 bg-blue-500/10',
  },
  'Archived': {
    dot: 'bg-zinc-400',
    badge: 'text-muted-foreground border-border bg-muted/60',
  },
};

const ScriptCard = ({
  id,
  title,
  author,
  status,
  lastModified,
  genre,
  pageCount,
  sceneCount,
  tags = [],
  selected = false,
  selectMode = false,
  onRename,
  onDelete,
  onStatusChange,
  onToggleSelect,
  onEditTags,
}: ScriptCardProps) => {
  const navigate = useNavigate();
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);

  const handleAction = (e: React.MouseEvent, action: string) => {
    e.stopPropagation();
    if (action === 'Deleting' && onDelete) {
      onDelete(id);
    } else {
      showSuccess(`${action}ing "${title}"...`);
    }
  };

  const navigateToEditor = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    navigate(`/editor?id=${id}`);
  };

  const handleCardClick = () => {
    if (selectMode) {
      onToggleSelect?.(id);
    } else {
      navigateToEditor();
    }
  };

  const navigateToCallSheet = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/call-sheet?script=${id}`);
  };

  const navigateToBreakdown = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigate(`/breakdown?script=${id}`);
  };

  const cleanAuthor = author?.trim();
  const cleanGenre = genre?.trim();
  const statusStyle = statusConfig[status] || statusConfig['In Progress'];

  return (
    <>
      <Card
        className={`group relative flex cursor-pointer flex-col rounded-xl border-border bg-card shadow-none transition-colors duration-150 hover:border-foreground/20 ${
          selected ? 'border-primary ring-2 ring-primary/30' : ''
        }`}
        onClick={handleCardClick}
      >
        <CardHeader className="pb-3 pt-4 px-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <CardTitle
                className="truncate text-base font-semibold leading-snug tracking-tight text-foreground transition-colors group-hover:text-primary"
                title={title}
              >
                {title || 'Untitled Screenplay'}
              </CardTitle>
              <CardDescription className="mt-0.5 truncate text-xs text-muted-foreground">
                {cleanAuthor ? `by ${cleanAuthor} · ` : ''}Modified {lastModified}
              </CardDescription>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              {onToggleSelect && (
                <button
                  type="button"
                  aria-label={selected ? `Deselect ${title}` : `Select ${title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleSelect(id);
                  }}
                  className={`flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-opacity hover:bg-accent hover:text-foreground focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                    selectMode || selected ? 'opacity-100' : 'opacity-40 sm:opacity-0 sm:group-hover:opacity-100'
                  }`}
                >
                  {selected ? <CheckSquare size={15} className="text-primary" /> : <Square size={15} />}
                </button>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild onClick={(e) => e.stopPropagation()}>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Actions for ${title}`}
                    className="h-7 w-7 shrink-0 rounded-md text-muted-foreground opacity-70 transition-opacity hover:text-foreground focus:opacity-100 group-hover:opacity-100"
                  >
                    <MoreHorizontal size={16} />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={navigateToEditor}>
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Open Editor
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={navigateToBreakdown}>
                    <FileSearch className="mr-2 h-4 w-4" />
                    Scene Breakdown
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={navigateToCallSheet}>
                    <ClipboardList className="mr-2 h-4 w-4" />
                    View Call Sheet
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={(e) => { e.stopPropagation(); setIsRenameModalOpen(true); }}>
                    <Edit2 className="mr-2 h-4 w-4" />
                    Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onEditTags?.(id); }}>
                    <Tag className="mr-2 h-4 w-4" />
                    Edit Tags
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={(e) => { e.stopPropagation(); onStatusChange?.(id, status === 'Archived' ? 'Draft' : 'Archived'); }}>
                    {status === 'Archived' ? <ArchiveRestore className="mr-2 h-4 w-4" /> : <Archive className="mr-2 h-4 w-4" />}
                    {status === 'Archived' ? 'Unarchive' : 'Archive'}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={(e) => handleAction(e, 'Deleting')}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </CardHeader>

        <CardContent className="flex-1 px-4 pb-3 pt-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge
              variant="outline"
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium ${statusStyle.badge}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusStyle.dot}`} />
              {status || 'Draft'}
            </Badge>

            {cleanGenre && (
              <Badge variant="secondary" className="rounded-md px-2 py-0.5 text-xs font-normal">
                {cleanGenre}
              </Badge>
            )}

            {tags.slice(0, 3).map((t) => (
              <Badge key={t} variant="outline" className="rounded-md px-2 py-0.5 text-xs font-normal text-muted-foreground">
                {t}
              </Badge>
            ))}
            {tags.length > 3 && (
              <span className="text-xs text-muted-foreground">+{tags.length - 3}</span>
            )}
          </div>
        </CardContent>

        <CardFooter className="flex items-center justify-between border-t border-border px-4 py-2.5">
          <span className="text-xs text-muted-foreground tabular-nums">
            {pageCount !== undefined ? `${pageCount} ${pageCount === 1 ? 'page' : 'pages'}` : 'Screenplay'}
            {sceneCount !== undefined && sceneCount > 0 ? ` · ${sceneCount} ${sceneCount === 1 ? 'scene' : 'scenes'}` : ''}
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="h-7 rounded-md px-2.5 text-xs text-muted-foreground hover:text-foreground"
              onClick={navigateToBreakdown}
            >
              Breakdown
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="h-7 rounded-md px-3 text-xs font-medium hover:bg-primary hover:text-primary-foreground"
              onClick={navigateToEditor}
            >
              Open
            </Button>
          </div>
        </CardFooter>
      </Card>

      <RenameScriptModal
        isOpen={isRenameModalOpen}
        onOpenChange={setIsRenameModalOpen}
        currentTitle={title}
        onRename={(newTitle) => onRename?.(id, newTitle)}
      />
    </>
  );
};

export default ScriptCard;
