"use client";

import React, { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { X, Plus, Tag } from 'lucide-react';

interface ScriptTagsModalProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  currentTags: string[];
  scriptTitle?: string;
  onSave: (tags: string[]) => void;
}

const MAX_TAGS = 12;

const ScriptTagsModal = ({ isOpen, onOpenChange, currentTags, scriptTitle, onSave }: ScriptTagsModalProps) => {
  const [tags, setTags] = useState<string[]>(currentTags);
  const [input, setInput] = useState("");

  useEffect(() => {
    if (isOpen) {
      setTags(currentTags);
      setInput("");
    }
  }, [isOpen, currentTags]);

  const addTag = () => {
    const tag = input.trim();
    if (!tag) return;
    if (tags.length >= MAX_TAGS) return;
    if (!tags.some(t => t.toLowerCase() === tag.toLowerCase())) {
      setTags([...tags, tag]);
    }
    setInput("");
  };

  const removeTag = (tag: string) => {
    setTags(tags.filter(t => t !== tag));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addTag();
    }
  };

  const handleSave = () => {
    onSave(tags);
    onOpenChange(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Tag size={16} />
            {scriptTitle ? `Tags — ${scriptTitle}` : 'Tags'}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="flex gap-2">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Add a tag..."
              autoFocus
              maxLength={40}
            />
            <Button type="button" variant="outline" onClick={addTag} disabled={!input.trim() || tags.length >= MAX_TAGS}>
              <Plus size={16} />
            </Button>
          </div>
          <div className="flex gap-2 flex-wrap min-h-[32px]">
            {tags.length === 0 && (
              <p className="text-sm text-muted-foreground">No tags yet. Add tags to organise and filter your scripts.</p>
            )}
            {tags.map(tag => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-medium text-secondary-foreground"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => removeTag(tag)}
                  className="hover:text-destructive transition-colors"
                  aria-label={`Remove ${tag}`}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">{tags.length}/{MAX_TAGS} tags</p>
        </div>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="button" onClick={handleSave}>Save Tags</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ScriptTagsModal;
