"use client";

import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  MessageSquare, 
  Send, 
  Check, 
  Trash2, 
  Clock,
  User,
  MessageCircle
} from 'lucide-react';
import { api } from "@/lib/api";
import { useAuth } from "@/hooks/use-auth";
import { showError, showSuccess } from '@/utils/toast';

interface Comment {
  id: string;
  script_id: string;
  user_id: string;
  user_email?: string;
  block_id?: string;
  content: string;
  resolved: number;
  created_at: string;
}

interface CommentsPanelProps {
  scriptId: string;
  blockId?: string;
  onCommentAdded?: () => void;
}

const CommentsPanel: React.FC<CommentsPanelProps> = ({ scriptId, blockId, onCommentAdded }) => {
  const { user } = useAuth();
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [newComment, setNewComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchComments();
  }, [scriptId]);

  const fetchComments = async () => {
    try {
      const res = await fetch(`https://www.skriptflo.com/api/scripts/${scriptId}/comments`, {
        headers: { 'Authorization': `Bearer ${api.getToken()}` },
      });
      if (res.ok) {
        const data = await res.json();
        setComments(data || []);
      }
    } catch (err) {
      console.error('Failed to fetch comments:', err);
    } finally {
      setLoading(false);
    }
  };

  const addComment = async () => {
    if (!newComment.trim()) return;
    setSubmitting(true);

    try {
      const res = await fetch(`https://www.skriptflo.com/api/scripts/${scriptId}/comments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${api.getToken()}`,
        },
        body: JSON.stringify({
          content: newComment,
          block_id: blockId,
        }),
      });

      if (res.ok) {
        const comment = await res.json();
        setComments([comment, ...comments]);
        setNewComment('');
        showSuccess('Comment added');
        onCommentAdded?.();
      } else {
        showError('Failed to add comment');
      }
    } catch (err) {
      showError('Network error');
    } finally {
      setSubmitting(false);
    }
  };

  const resolveComment = async (commentId: string) => {
    try {
      const res = await fetch(`https://www.skriptflo.com/api/comments/${commentId}/resolve`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${api.getToken()}` },
      });

      if (res.ok) {
        setComments(comments.map(c => 
          c.id === commentId ? { ...c, resolved: 1 } : c
        ));
        showSuccess('Comment resolved');
      }
    } catch (err) {
      showError('Failed to resolve');
    }
  };

  const deleteComment = async (commentId: string) => {
    try {
      const res = await fetch(`https://www.skriptflo.com/api/comments/${commentId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${api.getToken()}` },
      });

      if (res.ok) {
        setComments(comments.filter(c => c.id !== commentId));
        showSuccess('Comment deleted');
      }
    } catch (err) {
      showError('Failed to delete');
    }
  };

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const unresolvedComments = comments.filter(c => !c.resolved);
  const resolvedComments = comments.filter(c => c.resolved);

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <MessageSquare className="h-5 w-5" />
          Comments
          {unresolvedComments.length > 0 && (
            <Badge variant="secondary" className="ml-auto">
              {unresolvedComments.length}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="p-4 pt-0">
        {/* Add comment */}
        <div className="mb-4 space-y-2">
          <Textarea
            placeholder="Add a comment..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            className="min-h-[80px]"
          />
          <Button 
            size="sm" 
            onClick={addComment}
            disabled={submitting || !newComment.trim()}
            className="w-full"
          >
            <Send className="h-4 w-4 mr-2" />
            {submitting ? 'Sending...' : 'Add Comment'}
          </Button>
        </div>

        <ScrollArea className="h-[calc(100vh-400px)]">
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">
              Loading comments...
            </div>
          ) : comments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <MessageCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No comments yet</p>
              <p className="text-xs mt-1">Be the first to add feedback</p>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Unresolved */}
              {unresolvedComments.length > 0 && (
                <>
                  <p className="text-xs font-semibold text-muted-foreground uppercase">
                    Active ({unresolvedComments.length})
                  </p>
                  {unresolvedComments.map(comment => (
                    <CommentItem
                      key={comment.id}
                      comment={comment}
                      isOwner={comment.user_id === user?.id}
                      onResolve={() => resolveComment(comment.id)}
                      onDelete={() => deleteComment(comment.id)}
                      formatDate={formatDate}
                    />
                  ))}
                </>
              )}

              {/* Resolved */}
              {resolvedComments.length > 0 && (
                <>
                  <p className="text-xs font-semibold text-muted-foreground uppercase mt-4">
                    Resolved ({resolvedComments.length})
                  </p>
                  {resolvedComments.map(comment => (
                    <CommentItem
                      key={comment.id}
                      comment={comment}
                      isOwner={comment.user_id === user?.id}
                      resolved
                      onDelete={() => deleteComment(comment.id)}
                      formatDate={formatDate}
                    />
                  ))}
                </>
              )}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
};

interface CommentItemProps {
  comment: Comment;
  isOwner: boolean;
  resolved?: boolean;
  onResolve?: () => void;
  onDelete: () => void;
  formatDate: (date: string) => string;
}

const CommentItem: React.FC<CommentItemProps> = ({
  comment,
  isOwner,
  resolved,
  onResolve,
  onDelete,
  formatDate,
}) => (
  <div className={`p-3 rounded-lg border ${resolved ? 'bg-muted/50 opacity-60' : 'bg-background'}`}>
    <div className="flex items-start justify-between gap-2">
      <div className="flex items-center gap-2 text-sm">
        <User className="h-4 w-4 text-muted-foreground" />
        <span className="font-medium">{comment.user_email || 'User'}</span>
      </div>
      <div className="flex items-center gap-1">
        {resolved && <Check className="h-4 w-4 text-green-500" />}
        <Clock className="h-3 w-3 text-muted-foreground" />
        <span className="text-xs text-muted-foreground">
          {formatDate(comment.created_at)}
        </span>
      </div>
    </div>
    <p className="mt-2 text-sm">{comment.content}</p>
    <div className="mt-2 flex justify-end gap-2">
      {!resolved && onResolve && (
        <Button size="sm" variant="ghost" onClick={onResolve}>
          <Check className="h-3 w-3 mr-1" /> Resolve
        </Button>
      )}
      {isOwner && (
        <Button size="sm" variant="ghost" onClick={onDelete}>
          <Trash2 className="h-3 w-3" />
        </Button>
      )}
    </div>
  </div>
);

export default CommentsPanel;