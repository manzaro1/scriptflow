"use client";

import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Folder,
  FolderPlus,
  MoreHorizontal,
  ChevronRight,
  ChevronDown,
  FileText,
  Trash2,
  Edit3,
  Loader2,
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";
import { showError, showSuccess } from '@/utils/toast';

interface Folder {
  id: string;
  name: string;
  script_count?: number;
}

interface Script {
  id: string;
  title: string;
  folder_id?: string;
}

interface FolderSidebarProps {
  onScriptSelect?: (scriptId: string) => void;
  activeScriptId?: string;
}

const FolderSidebar: React.FC<FolderSidebarProps> = ({ onScriptSelect, activeScriptId }) => {
  const navigate = useNavigate();
  const [folders, setFolders] = useState<Folder[]>([]);
  const [scripts, setScripts] = useState<Script[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [creating, setCreating] = useState(false);
  const [editingFolder, setEditingFolder] = useState<Folder | null>(null);
  const [editName, setEditName] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [foldersRes, scriptsRes] = await Promise.all([
        fetch('/api/folders', {
          headers: { 'Authorization': `Bearer ${api.getToken()}` },
        }),
        api.getScripts(),
      ]);

      if (foldersRes.ok) {
        const data = await foldersRes.json();
        setFolders(data.folders || []);
      }
      if (scriptsRes) {
        setScripts(scriptsRes.map((s: any) => ({
          id: s.id,
          title: s.title,
          folder_id: undefined,
        })));
      }
    } catch (err) {
      console.error('Failed to fetch data:', err);
    } finally {
      setLoading(false);
    }
  };

  const createFolder = async () => {
    if (!newFolderName.trim()) return;
    setCreating(true);

    try {
      const res = await fetch('/api/folders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${api.getToken()}`,
        },
        body: JSON.stringify({ name: newFolderName }),
      });

      if (res.ok) {
        const folder = await res.json();
        setFolders([...folders, folder]);
        setNewFolderName('');
        setShowNewFolder(false);
        showSuccess('Folder created');
      } else {
        showError('Failed to create folder');
      }
    } catch (err) {
      showError('Network error');
    } finally {
      setCreating(false);
    }
  };

  const renameFolder = async () => {
    if (!editingFolder || !editName.trim()) return;

    try {
      const res = await fetch(`/api/folders/${editingFolder.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${api.getToken()}`,
        },
        body: JSON.stringify({ name: editName }),
      });

      if (res.ok) {
        setFolders(folders.map(f => 
          f.id === editingFolder.id ? { ...f, name: editName } : f
        ));
        setEditingFolder(null);
        setEditName('');
        showSuccess('Folder renamed');
      }
    } catch (err) {
      showError('Failed to rename');
    }
  };

  const deleteFolder = async (folderId: string) => {
    if (!confirm('Delete this folder? Scripts will be moved to Uncategorized.')) return;

    try {
      const res = await fetch(`/api/folders/${folderId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${api.getToken()}` },
      });

      if (res.ok) {
        setFolders(folders.filter(f => f.id !== folderId));
        setExpandedFolders(prev => {
          const next = new Set(prev);
          next.delete(folderId);
          return next;
        });
        showSuccess('Folder deleted');
      }
    } catch (err) {
      showError('Failed to delete');
    }
  };

  const toggleFolder = (folderId: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  };

  const getScriptsInFolder = (folderId: string) => {
    return scripts.filter(s => s.folder_id === folderId);
  };

  const getUncategorizedScripts = () => {
    const folderIds = new Set(folders.map(f => f.id));
    return scripts.filter(s => !s.folder_id || !folderIds.has(s.folder_id));
  };

  const handleScriptClick = (scriptId: string) => {
    onScriptSelect?.(scriptId);
    navigate(`/editor?id=${scriptId}`);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-4">
        <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-1 py-2">
      {/* Header */}
      <div className="flex items-center justify-between px-3 mb-2">
        <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-[0.15em]">
          Folders
        </span>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={() => setShowNewFolder(true)}
        >
          <FolderPlus className="h-4 w-4" />
        </Button>
      </div>

      {/* Folders */}
      {folders.map(folder => (
        <div key={folder.id}>
          <div
            className={cn(
              "flex items-center gap-2 px-3 py-2 rounded-lg text-sm cursor-pointer",
              "hover:bg-muted transition-colors group"
            )}
            onClick={() => toggleFolder(folder.id)}
          >
            {expandedFolders.has(folder.id) ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
            <Folder className="h-4 w-4 text-amber-500" />
            <span className="flex-1 truncate">{folder.name}</span>
            <span className="text-xs text-muted-foreground">
              {getScriptsInFolder(folder.id).length}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="opacity-0 group-hover:opacity-100 p-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => {
                  setEditingFolder(folder);
                  setEditName(folder.name);
                }}>
                  <Edit3 className="h-4 w-4 mr-2" /> Rename
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => deleteFolder(folder.id)}
                  className="text-red-500"
                >
                  <Trash2 className="h-4 w-4 mr-2" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Scripts in folder */}
          {expandedFolders.has(folder.id) && (
            <div className="ml-6 space-y-1">
              {getScriptsInFolder(folder.id).map(script => (
                <button
                  key={script.id}
                  onClick={() => handleScriptClick(script.id)}
                  className={cn(
                    "flex items-center gap-2 w-full px-3 py-1.5 rounded text-sm",
                    "hover:bg-muted transition-colors",
                    activeScriptId === script.id && "bg-primary/10 text-primary"
                  )}
                >
                  <FileText className="h-3 w-3 text-muted-foreground" />
                  <span className="truncate">{script.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      ))}

      {/* Uncategorized */}
      {getUncategorizedScripts().length > 0 && (
        <div>
          <div
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm cursor-pointer hover:bg-muted transition-colors"
            onClick={() => toggleFolder('uncategorized')}
          >
            {expandedFolders.has('uncategorized') ? (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronRight className="h-4 w-4 text-muted-foreground" />
            )}
            <Folder className="h-4 w-4 text-gray-400" />
            <span className="flex-1 truncate">Uncategorized</span>
            <span className="text-xs text-muted-foreground">
              {getUncategorizedScripts().length}
            </span>
          </div>
          {expandedFolders.has('uncategorized') && (
            <div className="ml-6 space-y-1">
              {getUncategorizedScripts().map(script => (
                <button
                  key={script.id}
                  onClick={() => handleScriptClick(script.id)}
                  className={cn(
                    "flex items-center gap-2 w-full px-3 py-1.5 rounded text-sm",
                    "hover:bg-muted transition-colors",
                    activeScriptId === script.id && "bg-primary/10 text-primary"
                  )}
                >
                  <FileText className="h-3 w-3 text-muted-foreground" />
                  <span className="truncate">{script.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* New folder dialog */}
      <Dialog open={showNewFolder} onOpenChange={setShowNewFolder}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>New Folder</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Folder name"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && createFolder()}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowNewFolder(false)}>
                Cancel
              </Button>
              <Button onClick={createFolder} disabled={creating || !newFolderName.trim()}>
                {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create'}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Rename dialog */}
      <Dialog open={!!editingFolder} onOpenChange={() => setEditingFolder(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename Folder</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <Input
              placeholder="Folder name"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && renameFolder()}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setEditingFolder(null)}>
                Cancel
              </Button>
              <Button onClick={renameFolder} disabled={!editName.trim()}>
                Rename
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default FolderSidebar;