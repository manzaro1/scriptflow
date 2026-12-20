import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { formatDistanceToNow } from 'date-fns';
import { ArrowRight, FileText } from 'lucide-react';
import type { Script } from '@/lib/api';

const parseContent = (content: Script['content']): unknown[] => {
  if (Array.isArray(content)) return content;
  if (typeof content === 'string') {
    try {
      const parsed = JSON.parse(content);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
};

const ResumeWritingCard = ({ scripts }: { scripts: Script[] }) => {
  const navigate = useNavigate();

  const resume = useMemo(() => {
    if (!Array.isArray(scripts) || scripts.length === 0) return null;
    const active = scripts.filter(s => s.status !== 'Archived');
    const pool = active.length > 0 ? active : scripts;
    return [...pool].sort(
      (a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
    )[0];
  }, [scripts]);

  if (!resume) return null;

  const blocks = parseContent(resume.content) as Array<{ type?: string }>;
  const pages = Math.max(1, Math.ceil(blocks.length / 15));
  const sceneCount = blocks.filter((b) => b?.type === 'slugline' || b?.type === 'scene').length;

  let editedText = 'recently';
  try {
    editedText = formatDistanceToNow(new Date(resume.updated_at), { addSuffix: true });
  } catch {
    // keep fallback
  }

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="flex min-w-0 items-center gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60 text-foreground">
          <FileText size={18} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>Last opened</span>
            <span>·</span>
            <span>Edited {editedText}</span>
          </div>
          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 className="truncate text-base font-semibold tracking-tight text-foreground" title={resume.title}>
              {resume.title || 'Untitled'}
            </h2>
            <span className="text-xs text-muted-foreground tabular-nums">
              {pages} {pages === 1 ? 'page' : 'pages'}
              {sceneCount > 0 ? ` · ${sceneCount} ${sceneCount === 1 ? 'scene' : 'scenes'}` : ''}
              {resume.status ? ` · ${resume.status}` : ''}
            </span>
          </div>
        </div>
      </div>

      <Button
        size="sm"
        className="h-9 shrink-0 gap-1.5"
        onClick={() => navigate(`/editor?id=${resume.id}`)}
      >
        Resume writing
        <ArrowRight size={15} />
      </Button>
    </div>
  );
};

export default ResumeWritingCard;
