"use client";

import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BrainCircuit,
  Send,
  Loader2,
  Sparkles,
  Plus,
  Lightbulb,
  ArrowRight,
} from 'lucide-react';
import AIToolShell from '@/components/ai/AIToolShell';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { api } from '@/lib/api';
import { showError, showSuccess } from '@/utils/toast';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface Idea {
  title?: string;
  logline?: string;
  genre?: string;
  setting?: string;
  characters?: string[];
  themes?: string[];
}

const STARTERS = [
  'A Malawian fisherman fights to keep his family afloat as the lake empties.',
  'A love story between a market vendor and a bus conductor in Lilongwe.',
  'A village comedy about a fake prophet who accidentally performs a miracle.',
  'A thriller about a nurse who discovers a hospital cover-up.',
  'A historical drama about the first women to learn filmmaking in Malawi.',
];

const WELCOME: Message = {
  role: 'assistant',
  content:
    "Let's build your story. Tell me a genre, a character, a place, or a feeling you want to chase — and I'll help you shape it into a film concept.\n\nNot sure where to start? Tap one of the prompts below.",
};

const AIBrainstorm = () => {
  const navigate = useNavigate();
  const [messages, setMessages] = useState<Message[]>([WELCOME]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [idea, setIdea] = useState<Idea | null>(null);
  const [creating, setCreating] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const send = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || loading) return;

    const next: Message[] = [...messages, { role: 'user', content: text }];
    setMessages(next);
    setInput('');
    setLoading(true);

    try {
      const data = await api.brainstormChat(next.map((m) => ({ role: m.role, content: m.content })));
      setMessages((prev) => [...prev, { role: 'assistant', content: data.response }]);
      if (data.idea) setIdea(data.idea as Idea);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content:
            'I hit a snag reaching the AI service. Please try again in a moment — your idea is still here.',
        },
      ]);
      showError(err.message || 'Brainstorm failed');
    } finally {
      setLoading(false);
    }
  };

  const createScript = async () => {
    if (!idea || creating) return;
    setCreating(true);
    try {
      const id = () => crypto.randomUUID();
      const blocks: any[] = [
        { id: id(), type: 'action', content: idea.title || 'UNTITLED' },
        { id: id(), type: 'action', content: idea.logline ? `LOGLINE: ${idea.logline}` : '' },
        { id: id(), type: 'action', content: `GENRE: ${idea.genre || 'Drama'}` },
        { id: id(), type: 'action', content: `SETTING: ${idea.setting || 'To be decided'}` },
        { id: id(), type: 'action', content: '' },
      ];
      if (idea.characters?.length) {
        blocks.push({ id: id(), type: 'action', content: 'CHARACTERS' });
        idea.characters.forEach((name) =>
          blocks.push({
            id: id(),
            type: 'action',
            content: typeof name === 'string' ? name : JSON.stringify(name),
          })
        );
        blocks.push({ id: id(), type: 'action', content: '' });
      }
      if (idea.themes?.length) {
        blocks.push({ id: id(), type: 'action', content: `THEMES: ${idea.themes.join(', ')}` });
        blocks.push({ id: id(), type: 'action', content: '' });
      }
      blocks.push({ id: id(), type: 'slugline', content: 'INT. LOCATION - DAY' });
      blocks.push({ id: id(), type: 'action', content: 'FADE IN:' });

      const script = await api.createScript({
        title: idea.title || 'Untitled Idea',
        content: blocks,
        genre: idea.genre,
      });
      showSuccess('Script created from your concept');
      navigate(`/editor?id=${script.id}`);
    } catch (err: any) {
      showError(err.message || 'Could not create script');
    } finally {
      setCreating(false);
    }
  };

  const showStarters = messages.length <= 1;

  return (
    <AIToolShell
      title="AI Brainstorm"
      description="Develop a film concept through conversation. Describe a spark and build it into a story."
      icon={BrainCircuit}
      accent="from-pink-500 to-purple-600"
    >
      <div className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-2xl border bg-card flex flex-col h-[68vh] min-h-[480px]">
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-4">
            {messages.map((msg, i) => (
              <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-primary text-primary-foreground rounded-tr-sm'
                      : 'bg-muted border rounded-tl-sm'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start">
                <div className="rounded-2xl px-4 py-3 bg-muted border rounded-tl-sm flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 size={14} className="animate-spin" />
                  Thinking through your story…
                </div>
              </div>
            )}

            {showStarters && (
              <div className="pt-2 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Sparkles size={12} /> Try a starting point
                </p>
                <div className="flex flex-wrap gap-2">
                  {STARTERS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="text-left text-xs rounded-full border px-3 py-1.5 hover:bg-accent hover:border-primary/40 transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="border-t p-3 md:p-4">
            <div className="flex gap-2 items-end">
              <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    send();
                  }
                }}
                placeholder="Describe a character, a place, a conflict…"
                className="min-h-[44px] max-h-32 resize-none text-sm"
                disabled={loading}
              />
              <Button onClick={() => send()} disabled={!input.trim() || loading} className="h-11 gap-2">
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
                Send
              </Button>
            </div>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-2xl border bg-card p-4">
            <div className="flex items-center gap-2 mb-3">
              <Lightbulb size={15} className="text-amber-500" />
              <h2 className="text-sm font-bold">Your concept</h2>
            </div>

            {idea ? (
              <div className="space-y-3">
                <div>
                  <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Title</p>
                  <p className="font-semibold">{idea.title || 'Untitled'}</p>
                </div>
                {idea.logline && (
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Logline</p>
                    <p className="text-sm leading-snug">{idea.logline}</p>
                  </div>
                )}
                <div className="flex flex-wrap gap-1.5">
                  {idea.genre && <Badge variant="secondary">{idea.genre}</Badge>}
                  {idea.setting && <Badge variant="outline">{idea.setting}</Badge>}
                </div>
                {idea.characters && idea.characters.length > 0 && (
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Characters</p>
                    <ul className="text-sm space-y-0.5 list-disc pl-4">
                      {idea.characters.map((c, i) => (
                        <li key={i}>{typeof c === 'string' ? c : JSON.stringify(c)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {idea.themes && idea.themes.length > 0 && (
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-1">Themes</p>
                    <p className="text-sm">{idea.themes.join(' · ')}</p>
                  </div>
                )}
                <Button onClick={createScript} disabled={creating} className="w-full gap-2 mt-1">
                  {creating ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                  {creating ? 'Creating…' : 'Create script from this'}
                </Button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground leading-relaxed">
                Keep chatting. Once the story has a title, logline, and characters, your concept card
                appears here and you can turn it into a script in one click.
              </p>
            )}
          </div>

          <div className="rounded-2xl border bg-muted/40 p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider mb-2">Get better ideas</h3>
            <ul className="text-xs text-muted-foreground space-y-2">
              <li className="flex gap-2">
                <ArrowRight size={12} className="mt-0.5 shrink-0" />
                Name a specific place — a market, a lake, a bus route.
              </li>
              <li className="flex gap-2">
                <ArrowRight size={12} className="mt-0.5 shrink-0" />
                Give your protagonist a want and an obstacle.
              </li>
              <li className="flex gap-2">
                <ArrowRight size={12} className="mt-0.5 shrink-0" />
                Ask for three endings and pick the one that stings.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </AIToolShell>
  );
};

export default AIBrainstorm;
