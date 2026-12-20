"use client";

import React, { useState, useEffect } from 'react';
import {
  Shield,
  AlertTriangle,
  Clock,
  CheckCircle2,
  XCircle,
  Calendar,
  FileText,
  Users,
  TrendingUp,
  Eye,
  Bell,
  RefreshCw,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { showSuccess, showError, showLoading, dismissToast } from "@/utils/toast";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

interface ScriptBlock {
  id: string;
  type: string;
  content: string;
}

interface SupervisionIssue {
  id: string;
  type: 'consistency' | 'deadline' | 'formatting' | 'character' | 'plot' | 'reminder';
  severity: 'critical' | 'warning' | 'info';
  title: string;
  description: string;
  location?: string;
  suggestion?: string;
  resolved: boolean;
}

interface Deadline {
  id: string;
  title: string;
  date: string;
  type: 'draft' | 'revision' | 'submission' | 'meeting';
  status: 'upcoming' | 'overdue' | 'completed';
}

interface ProgressMetric {
  label: string;
  value: number;
  target: number;
  unit: string;
}

interface ScriptSupervisorProps {
  scriptId: string | null;
  scriptTitle: string;
  blocks: ScriptBlock[];
}

const ISSUE_ICONS: Record<string, React.ReactNode> = {
  consistency: <Eye size={14} />,
  deadline: <Clock size={14} />,
  formatting: <FileText size={14} />,
  character: <Users size={14} />,
  plot: <TrendingUp size={14} />,
  reminder: <Bell size={14} />,
};

const SEVERITY_COLORS = {
  critical: 'bg-red-500/10 text-red-500 border-red-500/30',
  warning: 'bg-amber-500/10 text-amber-500 border-amber-500/30',
  info: 'bg-blue-500/10 text-blue-500 border-blue-500/30',
};

const ScriptSupervisor = ({ scriptId, scriptTitle, blocks }: ScriptSupervisorProps) => {
  const [loading, setLoading] = useState(false);
  const [issues, setIssues] = useState<SupervisionIssue[]>([]);
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [progress, setProgress] = useState<ProgressMetric[]>([]);
  const [expandedIssue, setExpandedIssue] = useState<string | null>(null);

  useEffect(() => {
    if (scriptId) {
      runSupervision();
    }
  }, [scriptId, blocks]);

  const runSupervision = async () => {
    if (!scriptId) return;

    setLoading(true);
    const toastId = showLoading("Supervising script...");

    try {
      // Analyze script for issues
      const scriptText = blocks.map(b => `[${b.type}] ${b.content}`).join('\n');
      
      // Run consistency check via AI
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'https://www.skriptflo.com'}/api/ai/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${api.getToken()}`,
        },
        body: JSON.stringify({
          messages: [
            {
              role: 'system',
              content: `You are a Script Supervisor. Analyze this screenplay for:

1. **Consistency Issues**: Character names changing, locations contradicting, timeline problems
2. **Character Issues**: Characters introduced but never used, inconsistent character traits
3. **Plot Issues**: Unresolved threads, logic gaps, pacing problems
4. **Formatting Issues**: Non-standard formatting, missing sluglines, dialogue issues

Return a JSON array of issues found. Each issue should have:
- "type": one of "consistency", "character", "plot", "formatting"
- "severity": "critical", "warning", or "info"
- "title": short title
- "description": what's wrong
- "location": where in script (scene or line reference)
- "suggestion": how to fix it

If no issues, return empty array: []

CRITICAL: Return ONLY valid JSON array. No markdown fences.`
            },
            {
              role: 'user',
              content: `Script: "${scriptTitle}"\n\n${scriptText.substring(0, 8000)}`
            }
          ],
          max_tokens: 2048,
          temperature: 0.3,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || '';
        
        // Extract JSON from response
        const jsonMatch = content.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          try {
            const parsed = JSON.parse(jsonMatch[0]);
            setIssues(parsed.map((issue: any, i: number) => ({
              ...issue,
              id: `issue-${i}`,
              resolved: false,
            })));
          } catch (e) {
            console.error('Failed to parse issues:', e);
          }
        }
      }

      // Calculate progress metrics
      const pageCount = Math.ceil(blocks.length / 55);
      const sceneCount = blocks.filter(b => b.type === 'slugline').length;
      const dialogueCount = blocks.filter(b => b.type === 'dialogue').length;
      const characterCount = new Set(
        blocks
          .filter(b => b.type === 'character')
          .map(b => b.content?.toUpperCase().split('(')[0].trim())
      ).size;

      setProgress([
        { label: 'Pages', value: pageCount, target: 90, unit: 'pages' },
        { label: 'Scenes', value: sceneCount, target: 45, unit: 'scenes' },
        { label: 'Dialogue Lines', value: dialogueCount, target: 500, unit: 'lines' },
        { label: 'Characters', value: characterCount, target: 8, unit: 'chars' },
      ]);

      // Generate mock deadlines (in real app, these would come from database)
      const now = new Date();
      setDeadlines([
        {
          id: 'd1',
          title: 'First Draft Complete',
          date: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          type: 'draft',
          status: 'upcoming',
        },
        {
          id: 'd2',
          title: 'Character Revision',
          date: new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString(),
          type: 'revision',
          status: 'upcoming',
        },
      ]);

      dismissToast(toastId);
      showSuccess(`Supervision complete: ${issues.length || 0} issues found`);
    } catch (error: any) {
      dismissToast(toastId);
      showError(error.message || 'Supervision failed');
    } finally {
      setLoading(false);
    }
  };

  const resolveIssue = (issueId: string) => {
    setIssues(prev => prev.map(i => 
      i.id === issueId ? { ...i, resolved: true } : i
    ));
    showSuccess('Issue marked as resolved');
  };

  const criticalCount = issues.filter(i => i.severity === 'critical' && !i.resolved).length;
  const warningCount = issues.filter(i => i.severity === 'warning' && !i.resolved).length;
  const infoCount = issues.filter(i => i.severity === 'info' && !i.resolved).length;

  return (
    <div className="space-y-6 p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="bg-gradient-to-r from-indigo-600 to-purple-600 text-white p-2.5 rounded-xl shadow-lg">
            <Shield size={20} />
          </div>
          <div>
            <h2 className="text-lg font-bold">Script Supervisor</h2>
            <p className="text-sm text-muted-foreground">Monitoring "{scriptTitle}"</p>
          </div>
        </div>
        <Button
          onClick={runSupervision}
          disabled={loading || !scriptId}
          variant="outline"
          size="sm"
          className="gap-2"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          {loading ? 'Supervising...' : 'Refresh'}
        </Button>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-4 gap-4">
        <Card className="border-red-500/20">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="text-red-500" size={18} />
              <div>
                <p className="text-2xl font-bold">{criticalCount}</p>
                <p className="text-xs text-muted-foreground">Critical</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-amber-500/20">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="text-amber-500" size={18} />
              <div>
                <p className="text-2xl font-bold">{warningCount}</p>
                <p className="text-xs text-muted-foreground">Warnings</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-blue-500/20">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <Eye className="text-blue-500" size={18} />
              <div>
                <p className="text-2xl font-bold">{infoCount}</p>
                <p className="text-xs text-muted-foreground">Info</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="border-green-500/20">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="text-green-500" size={18} />
              <div>
                <p className="text-2xl font-bold">{issues.filter(i => i.resolved).length}</p>
                <p className="text-xs text-muted-foreground">Resolved</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* Issues Panel */}
        <div className="col-span-2">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <AlertTriangle size={16} />
                Issues Found
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                {issues.length === 0 && !loading && (
                  <div className="text-center py-12">
                    <CheckCircle2 size={48} className="mx-auto text-green-500 mb-4" />
                    <p className="font-medium">No issues found!</p>
                    <p className="text-sm text-muted-foreground">Your script looks consistent.</p>
                  </div>
                )}
                
                <div className="space-y-2">
                  {issues.filter(i => !i.resolved).map((issue) => (
                    <div
                      key={issue.id}
                      className={cn(
                        "border rounded-lg p-3 cursor-pointer transition-colors",
                        SEVERITY_COLORS[issue.severity],
                        expandedIssue === issue.id && "ring-2 ring-offset-2"
                      )}
                      onClick={() => setExpandedIssue(expandedIssue === issue.id ? null : issue.id)}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2">
                          {ISSUE_ICONS[issue.type]}
                          <div>
                            <p className="font-medium text-sm">{issue.title}</p>
                            {issue.location && (
                              <p className="text-xs opacity-70">📍 {issue.location}</p>
                            )}
                          </div>
                        </div>
                        <Badge variant="outline" className="text-xs capitalize shrink-0">
                          {issue.severity}
                        </Badge>
                      </div>
                      
                      {expandedIssue === issue.id && (
                        <div className="mt-3 pt-3 border-t space-y-2">
                          <p className="text-sm">{issue.description}</p>
                          {issue.suggestion && (
                            <div className="bg-background/50 p-2 rounded text-xs">
                              <strong>Suggestion:</strong> {issue.suggestion}
                            </div>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            className="mt-2"
                            onClick={(e) => {
                              e.stopPropagation();
                              resolveIssue(issue.id);
                            }}
                          >
                            <CheckCircle2 size={12} className="mr-1" />
                            Mark Resolved
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Progress */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <TrendingUp size={16} />
                Progress
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {progress.map((metric, i) => (
                <div key={i} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>{metric.label}</span>
                    <span className="text-muted-foreground">
                      {metric.value}/{metric.target} {metric.unit}
                    </span>
                  </div>
                  <Progress 
                    value={Math.min((metric.value / metric.target) * 100, 100)} 
                    className="h-2"
                  />
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Deadlines */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Calendar size={16} />
                Deadlines
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[150px]">
                {deadlines.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No deadlines set
                  </p>
                ) : (
                  <div className="space-y-2">
                    {deadlines.map((deadline) => {
                      const daysLeft = Math.ceil(
                        (new Date(deadline.date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
                      );
                      return (
                        <div
                          key={deadline.id}
                          className={cn(
                            "p-2 rounded-lg border",
                            deadline.status === 'overdue' && "border-red-500/50 bg-red-500/5",
                            deadline.status === 'upcoming' && "border-amber-500/50 bg-amber-500/5"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-medium">{deadline.title}</span>
                            <Badge variant="outline" className="text-[10px]">
                              {deadline.type}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            {daysLeft > 0 ? `${daysLeft} days left` : 'Overdue!'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Quick Stats */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <FileText size={16} />
                Script Stats
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total Blocks</span>
                <span className="font-medium">{blocks.length}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Scenes</span>
                <span className="font-medium">
                  {blocks.filter(b => b.type === 'slugline').length}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Action Lines</span>
                <span className="font-medium">
                  {blocks.filter(b => b.type === 'action').length}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Dialogue Lines</span>
                <span className="font-medium">
                  {blocks.filter(b => b.type === 'dialogue').length}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default ScriptSupervisor;