"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import { api, Script } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { showError, showSuccess } from '@/utils/toast';
import { Copy, DollarSign, Download, FileText, Loader2, Sparkles, Tag } from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3001' : '');

type Dept = { name?: string; subtotal?: number; lineItems?: Array<{ item?: string; quantity?: number; unit?: string; unitCost?: number; total?: number; notes?: string }> };

const fmt = (n: any, currency = 'USD') => {
  const v = Number(n || 0);
  try { return new Intl.NumberFormat(undefined, { style: 'currency', currency, maximumFractionDigits: 0 }).format(v); } catch { return `${currency} ${v.toLocaleString()}`; }
};

const BudgetAnalysis = () => {
  const [scripts, setScripts] = useState<Script[]>([]);
  const [loadingScripts, setLoadingScripts] = useState(true);
  const [scriptId, setScriptId] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [region, setRegion] = useState('');
  const [notes, setNotes] = useState('');
  const [draft, setDraft] = useState(false);
  const [running, setRunning] = useState(false);
  const [analysis, setAnalysis] = useState<any>(null);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.getScripts();
        setScripts(data || []);
        if (data?.[0]?.id) setScriptId(data[0].id);
      } catch (e: any) {
        showError(e?.message || 'Failed to load scripts');
      } finally {
        setLoadingScripts(false);
      }
    })();
  }, []);

  const selected = useMemo(() => scripts.find((s) => s.id === scriptId), [scripts, scriptId]);

  useEffect(() => {
    const existing = Array.isArray((selected as any)?.tags) ? (selected as any).tags : [];
    if (existing.length && tags.length === 0) setTags(existing.slice(0, 8));
  }, [selected]);

  const addTag = (t?: string) => {
    const v = (t ?? tagInput).trim();
    if (!v) return;
    setTags((prev) => Array.from(new Set([...prev, v])).slice(0, 12));
    setTagInput('');
  };

  const run = async () => {
    if (!scriptId) return showError('Select a script to analyze');
    setRunning(true);
    setAnalysis(null);
    try {
      const token = api.getToken();
      const res = await fetch(`${API_URL}/api/budget/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ scriptId, tags, currency, region, notes, draft }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.details || data?.error || `Budget analysis failed (${res.status})`);
      setAnalysis(data.analysis);
      showSuccess('Budget analysis ready');
    } catch (e: any) {
      showError(e?.message || 'Budget analysis failed');
    } finally {
      setRunning(false);
    }
  };

  const departments: Dept[] = Array.isArray(analysis?.departments) ? analysis.departments : [];
  const cur = analysis?.currency || currency;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <Navbar />
      <div className="flex flex-1 overflow-hidden">
        <Sidebar />
        <main className="flex-1 p-4 md:p-6 overflow-y-auto">
          <div className="max-w-6xl mx-auto space-y-6">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2"><DollarSign className="text-green-500" /> Budget Analysis</h1>
              <p className="text-sm text-muted-foreground mt-1">Tag a script and let AI break it into a practical film budget.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <Card className="lg:col-span-1">
                <CardHeader><CardTitle className="text-sm">Script & Tags</CardTitle></CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label>Script</Label>
                    <Select value={scriptId} onValueChange={setScriptId} disabled={loadingScripts || scripts.length === 0}>
                      <SelectTrigger><SelectValue placeholder={loadingScripts ? 'Loading scripts…' : 'Select a script'} /></SelectTrigger>
                      <SelectContent>
                        {scripts.map((s) => <SelectItem key={s.id} value={s.id}>{s.title || 'Untitled'}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {selected && <p className="text-[11px] text-muted-foreground flex items-center gap-1"><FileText size={12} /> {selected.status || 'Draft'}{selected.genre ? ` · ${selected.genre}` : ''}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-1"><Tag size={12} /> Tags</Label>
                    <div className="flex gap-2">
                      <Input value={tagInput} onChange={(e) => setTagInput(e.target.value)} placeholder="e.g. low-budget, Malawi, night shoots" onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())} />
                      <Button type="button" variant="outline" onClick={() => addTag()}>Add</Button>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {tags.map((t) => (
                        <Badge key={t} variant="secondary" className="cursor-pointer" onClick={() => setTags(tags.filter(x => x !== t))}>{t} ×</Badge>
                      ))}
                      {tags.length === 0 && <span className="text-[11px] text-muted-foreground">No tags yet — add tags to guide the estimate.</span>}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2"><Label>Currency</Label><Input value={currency} onChange={(e) => setCurrency(e.target.value.toUpperCase())} placeholder="USD" /></div>
                    <div className="space-y-2"><Label>Region</Label><Input value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Malawi / Global" /></div>
                  </div>

                  <div className="space-y-2"><Label>Notes for AI</Label><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Cast size assumptions, locations, gear level, union/non-union…" rows={4} /></div>

                  <label className="flex items-center gap-2 text-sm"><Checkbox checked={draft} onCheckedChange={(v) => setDraft(!!v)} /> Draft/quick estimate</label>

                  <Button onClick={run} disabled={running || !scriptId} className="w-full gap-2">
                    {running ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                    {running ? 'Analyzing script…' : 'Generate Budget Breakdown'}
                  </Button>
                </CardContent>
              </Card>

              <Card className="lg:col-span-2 min-h-[420px]">
                <CardHeader className="flex flex-row items-center justify-between gap-2">
                  <CardTitle className="text-sm">AI Budget Breakdown</CardTitle>
                  <div className="flex items-center gap-2">
                    {analysis?.provider && <Badge variant="secondary" className="text-[10px]">{analysis.provider}</Badge>}
                    {analysis?.budgetTier && <Badge variant="outline">{analysis.budgetTier}</Badge>}
                    {analysis && (
                      <>
                        <Button size="sm" variant="ghost" className="h-7 px-2" title="Copy JSON" onClick={async () => { await navigator.clipboard.writeText(JSON.stringify(analysis, null, 2)); showSuccess('Budget JSON copied'); }}>
                          <Copy size={14} />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 px-2" title="Download JSON" onClick={() => { const blob = new Blob([JSON.stringify(analysis, null, 2)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${(analysis.scriptTitle || 'budget').replace(/[^a-z0-9]+/gi,'-').toLowerCase()}-budget.json`; a.click(); URL.revokeObjectURL(a.href); }}>
                          <Download size={14} />
                        </Button>
                      </>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {!analysis && !running && <div className="text-sm text-muted-foreground py-12 text-center">Select a script, add tags, and generate a breakdown.</div>}
                  {running && <div className="flex items-center justify-center py-16 gap-2 text-muted-foreground"><Loader2 className="animate-spin" /> Building budget from script…</div>}
                  {analysis && (
                    <div className="space-y-4">
                      <div className="rounded-lg border bg-muted/20 p-4 flex flex-wrap items-end justify-between gap-3">
                        <div>
                          <p className="text-xs text-muted-foreground uppercase font-semibold">Grand Total</p>
                          <p className="text-2xl font-black text-green-600">{fmt(analysis.grandTotal, cur)}</p>
                          <p className="text-xs text-muted-foreground">Subtotal {fmt(analysis.subtotal, cur)} + contingency {fmt(analysis.contingencyAmount, cur)} ({analysis.contingencyPercent ?? 0}%)</p>
                        </div>
                        <div className="text-xs text-muted-foreground max-w-md">{analysis.summary}</div>
                      </div>
                      <ScrollArea className="h-[420px] pr-3">
                        <div className="space-y-3">
                          {departments.map((d, i) => (
                            <div key={i} className="rounded-lg border p-3">
                              <div className="flex items-center justify-between mb-2"><span className="font-semibold text-sm">{d.name || 'Department'}</span><span className="text-sm font-medium">{fmt(d.subtotal, cur)}</span></div>
                              <div className="space-y-1">
                                {(d.lineItems || []).slice(0, 20).map((li, j) => (
                                  <div key={j} className="text-xs grid grid-cols-[1fr_auto] gap-2 border-t pt-1">
                                    <div><span className="font-medium">{li.item}</span>{li.notes ? <span className="text-muted-foreground"> — {li.notes}</span> : null}<div className="text-muted-foreground">{Number(li.quantity||1)} {li.unit||''} × {fmt(li.unitCost, cur)}</div></div>
                                    <div className="font-medium">{fmt(li.total, cur)}</div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                          {(analysis.assumptions?.length || analysis.risks?.length) ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {analysis.assumptions?.length ? <div className="rounded-lg border p-3"><p className="text-xs font-semibold mb-1">Assumptions</p><ul className="text-xs text-muted-foreground list-disc pl-4 space-y-1">{analysis.assumptions.map((a: string, i: number) => <li key={i}>{a}</li>)}</ul></div> : null}
                              {analysis.risks?.length ? <div className="rounded-lg border border-amber-200 p-3"><p className="text-xs font-semibold mb-1 text-amber-700">Risks</p><ul className="text-xs text-muted-foreground list-disc pl-4 space-y-1">{analysis.risks.map((a: string, i: number) => <li key={i}>{a}</li>)}</ul></div> : null}
                            </div>
                          ) : null}
                        </div>
                      </ScrollArea>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default BudgetAnalysis;
