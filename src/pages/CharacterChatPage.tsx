"use client";

import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sparkles, Users, Loader2, UserRound, ArrowRight } from 'lucide-react';
import AIToolShell from '@/components/ai/AIToolShell';
import ScriptPicker from '@/components/ai/ScriptPicker';
import CharacterChat from '@/components/CharacterChat';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { extractCharacters, parseScriptBlocks, useScriptLibrary } from '@/lib/script-utils';

const CharacterChatPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { scripts, loading } = useScriptLibrary();
  const [scriptId, setScriptId] = useState<string | null>(searchParams.get('script'));
  const [character, setCharacter] = useState<string | null>(searchParams.get('character'));
  const [manualName, setManualName] = useState('');

  useEffect(() => {
    setCharacter(searchParams.get('character'));
    setScriptId(searchParams.get('script'));
  }, [searchParams]);

  const script = useMemo(() => scripts.find((s) => s.id === scriptId) || null, [scripts, scriptId]);
  const blocks = useMemo(() => parseScriptBlocks(script?.content), [script]);
  const characters = useMemo(() => extractCharacters(blocks), [blocks]);

  const chooseScript = (id: string) => {
    setScriptId(id);
    setCharacter(null);
    setSearchParams({ script: id });
  };

  const startChat = (name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setCharacter(clean);
    setSearchParams({ script: scriptId || '', character: clean });
  };

  return (
    <AIToolShell
      title="Character Chat"
      description="Talk to anyone in your script. Probe their motives, test new lines, and find their voice."
      icon={Sparkles}
      accent="from-green-500 to-emerald-600"
    >
      {!scriptId && (
        <section className="space-y-3">
          <div className="flex items-center gap-2">
            <Users size={15} className="text-muted-foreground" />
            <h2 className="text-sm font-semibold">Choose a script</h2>
          </div>
          <ScriptPicker
            scripts={scripts}
            loading={loading}
            value={scriptId}
            onChange={chooseScript}
            emptyHint="Create a script with some dialogue, then come back to talk to its characters."
          />
        </section>
      )}

      {scriptId && !character && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">{script?.title || 'Script'}</h2>
              <Badge variant="outline" className="text-[10px]">
                {characters.length} character{characters.length === 1 ? '' : 's'}
              </Badge>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setScriptId(null);
                setSearchParams({});
              }}
            >
              Change script
            </Button>
          </div>

          {characters.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {characters.map((name) => (
                <button
                  key={name}
                  type="button"
                  onClick={() => startChat(name)}
                  className="group rounded-xl border bg-card p-4 text-left hover:border-primary/50 hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-purple-100 text-purple-700 flex items-center justify-center font-bold text-sm shrink-0">
                      {name.substring(0, 2).toUpperCase()}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-sm truncate">{name}</p>
                      <p className="text-xs text-muted-foreground">Talk in character</p>
                    </div>
                    <ArrowRight size={15} className="text-muted-foreground group-hover:text-primary transition-colors" />
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed p-6 space-y-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <UserRound size={16} />
                No character cues found
              </div>
              <p className="text-xs text-muted-foreground">
                This script doesn't have formatted CHARACTER blocks yet. Type a character name and
                we'll still let you chat with them.
              </p>
            </div>
          )}

          <div className="rounded-xl border bg-muted/30 p-4">
            <p className="text-xs font-semibold mb-2">Or chat with a character by name</p>
            <div className="flex gap-2 max-w-md">
              <Input
                value={manualName}
                onChange={(e) => setManualName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && startChat(manualName)}
                placeholder="e.g. James"
                className="h-9"
              />
              <Button size="sm" className="h-9" onClick={() => startChat(manualName)} disabled={!manualName.trim()}>
                Chat
              </Button>
            </div>
          </div>
        </section>
      )}

      {scriptId && character && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">{script?.title || 'Script'}</h2>
              <Badge variant="secondary" className="text-[10px]">
                Chatting with {character}
              </Badge>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setCharacter(null)}>
              Switch character
            </Button>
          </div>

          <div className="rounded-2xl border bg-card overflow-hidden h-[70vh] min-h-[420px] max-w-3xl flex flex-col">
            {loading ? (
              <div className="h-full flex items-center justify-center text-muted-foreground">
                <Loader2 className="animate-spin" size={22} />
              </div>
            ) : (
              <CharacterChat
                characterName={character}
                scriptBlocks={blocks}
                onBack={() => setCharacter(null)}
              />
            )}
          </div>
        </section>
      )}
    </AIToolShell>
  );
};

export default CharacterChatPage;
