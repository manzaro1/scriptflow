"use client";

import React, { useState, useRef, useEffect } from 'react';
import { Send, Loader2, ArrowLeft, Copy } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { showSuccess, showError } from "@/utils/toast";
import { callAIFunction } from "@/utils/ai";

interface ScriptBlock {
  id: string;
  type: string;
  content: string;
}

interface Message {
  id: string;
  role: 'user' | 'character';
  content: string;
}

interface CharacterChatProps {
  characterName: string;
  scriptBlocks: ScriptBlock[];
  onBack: () => void;
}

const CharacterChat = ({ characterName, scriptBlocks, onBack }: CharacterChatProps) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      role: 'character',
      content: `I'm ${characterName}. Ask me about my motivations, try new dialogue on me, or let's workshop a scene together.`
    }
  ]);
  const [input, setInput] = useState('');
  const [isResponding, setIsResponding] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, isResponding]);

  const normalizeName = (raw: string) =>
    String(raw || '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/\s*\((?:V\.?O\.?|O\.?S\.?|CONT'?D|CONTINUED|VOICEOVER|OFFSCREEN|ON\s*SCREEN)\)\s*$/i, '')
      .replace(/:$/, '')
      .trim()
      .toUpperCase();

  // Extract this character's dialogue from the script
  const getCharacterDialogue = (): { scene: string; line: string }[] => {
    const dialogueLines: { scene: string; line: string }[] = [];
    let currentScene = 'Unknown Scene';
    const target = normalizeName(characterName);

    for (let i = 0; i < scriptBlocks.length; i++) {
      const block = scriptBlocks[i];
      if (block.type === 'slugline') {
        currentScene = block.content || 'Unknown Scene';
      }
      if (block.type === 'character' && normalizeName(block.content) === target) {
        // Next block(s) should be their dialogue
        for (let j = i + 1; j < scriptBlocks.length; j++) {
          if (scriptBlocks[j].type === 'dialogue') {
            const line = String(scriptBlocks[j].content || '').trim();
            if (line) dialogueLines.push({ scene: currentScene, line });
          } else if (scriptBlocks[j].type === 'parenthetical') {
            continue;
          } else {
            break;
          }
        }
      }
    }
    return dialogueLines;
  };

  const handleSend = async () => {
    if (!input.trim() || isResponding) return;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: 'user',
      content: input,
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    const messageToSend = input;
    setInput('');
    setIsResponding(true);

    try {
      const { data, error } = await callAIFunction('ai-character-chat', {
        characterName,
        userMessage: messageToSend,
        characterDialogue: getCharacterDialogue(),
        conversationHistory: updatedMessages.map(m => ({ role: m.role, content: m.content })),
      });

      if (error) {
        if (error !== 'NO_API_KEY') {
          showError(error);
        }
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'character',
          content: `Sorry, I couldn't respond right now. (${error || 'AI request failed'})`,
        }]);
        return;
      }

      if (data?.response) {
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'character',
          content: data.response,
        }]);
      } else {
        setMessages(prev => [...prev, {
          id: (Date.now() + 1).toString(),
          role: 'character',
          content: 'Sorry, I got an empty response. Try sending that again.',
        }]);
      }
    } catch (e: any) {
      const msg = e?.message || 'Character chat failed';
      showError(msg);
      setMessages(prev => [...prev, {
        id: (Date.now() + 1).toString(),
        role: 'character',
        content: `Sorry, I couldn't respond right now. (${msg})`,
      }]);
    } finally {
      setIsResponding(false);
    }
  };

  const copyMessage = (text: string) => {
    navigator.clipboard.writeText(text);
    showSuccess("Copied to clipboard");
  };

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      <div className="p-3 border-b bg-muted/30 flex items-center gap-2 shrink-0">
        <Button variant="ghost" size="icon" className="h-7 w-7 shrink-0" onClick={onBack}>
          <ArrowLeft size={14} />
        </Button>
        <div className="relative">
          <Avatar className="h-7 w-7 border">
            <AvatarFallback className="bg-purple-100 text-purple-700 text-[10px] font-bold">{characterName.substring(0, 2)}</AvatarFallback>
          </Avatar>
          <div className="absolute -bottom-0.5 -right-0.5 bg-green-500 h-2 w-2 rounded-full border border-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold truncate">{characterName}</p>
          <Badge variant="outline" className="text-[9px] h-3.5 px-1 text-purple-600 border-purple-200">AI Actor</Badge>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-3" style={{ WebkitOverflowScrolling: 'touch' } as any}>
        <div className="space-y-3 pb-2">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[90%] rounded-2xl px-3 py-2 text-xs leading-relaxed group relative ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground rounded-tr-none'
                  : 'bg-muted rounded-tl-none border'
              }`}>
                {msg.content}
                {msg.role === 'character' && msg.id !== '1' && (
                  <button
                    className="absolute -right-1 -top-1 h-5 w-5 rounded-full bg-background border shadow-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => copyMessage(msg.content)}
                    title="Copy to clipboard"
                  >
                    <Copy size={10} />
                  </button>
                )}
              </div>
            </div>
          ))}
          {isResponding && (
            <div className="flex justify-start">
              <div className="max-w-[90%] rounded-2xl px-3 py-2 text-xs bg-muted rounded-tl-none border flex items-center gap-2">
                <Loader2 size={12} className="animate-spin text-purple-600" />
                <span className="text-muted-foreground italic">Thinking in character...</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="p-3 border-t shrink-0 bg-background">
        <div className="flex gap-2">
          <Input
            placeholder={`Talk to ${characterName}...`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            className="text-xs h-8"
            disabled={isResponding}
          />
          <Button size="icon" className="h-8 w-8 shrink-0" onClick={handleSend} disabled={!input.trim() || isResponding}>
            {isResponding ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default CharacterChat;
