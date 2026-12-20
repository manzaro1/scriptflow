"use client";

import React, { useState, useRef, useEffect } from 'react';
import type { LucideIcon } from 'lucide-react';
import { X, Sparkles, MessageSquare, Brain, PenTool, FileSearch, Star, Settings, ChevronDown, Loader2, Send, Copy, Check, Zap } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { api } from "@/lib/api";

interface AITool {
  id: string;
  label: string;
  description: string;
  icon: LucideIcon;
  iconBg: string;
  gradient?: string;
}

const aiTools: AITool[] = [
  {
    id: 'character-chat',
    label: 'Character Chat',
    description: 'Talk to your characters, discover their voices',
    icon: MessageSquare,
    iconBg: 'bg-green-500/10 text-green-600',
  },
  {
    id: 'dialogue-polish',
    label: 'Dialogue Polish',
    description: 'Refine dialogue for authenticity & subtext',
    icon: PenTool,
    iconBg: 'bg-amber-500/10 text-amber-600',
  },
  {
    id: 'coverage',
    label: 'Coverage Report',
    description: 'Full script analysis: structure, pacing, market fit',
    icon: FileSearch,
    iconBg: 'bg-blue-500/10 text-blue-600',
  },
  {
    id: 'brainstorm',
    label: 'Brainstorm',
    description: 'Generate concepts, loglines, characters, worlds',
    icon: Sparkles,
    iconBg: 'bg-pink-500/10 text-pink-600',
  },
  {
    id: 'scene-rewrite',
    label: 'Scene Rewriter',
    description: 'Rewrite scenes for tension, clarity, impact',
    icon: Brain,
    iconBg: 'bg-purple-500/10 text-purple-600',
  },
  {
    id: 'character-arc',
    label: 'Character Arc Tracker',
    description: 'Map growth, flaws, turning points per character',
    icon: Star,
    iconBg: 'bg-orange-500/10 text-orange-600',
  },
  {
    id: 'jev-decision',
    label: 'Jev Decision',
    description: 'Second-opinion decision aid (choice/noul/score)',
    icon: Zap,
    iconBg: 'bg-amber-500/10 text-amber-600',
  },
];

interface Message {
  role: 'user' | 'assistant';
  content: string;
  tool?: string;
}

export const AIAssistantPanel = ({ 
  scriptId, 
  onClose 
}: { 
  scriptId?: string; 
  onClose: () => void;
}) => {
  const [isOpen, setIsOpen] = useState(true);
  const [activeTool, setActiveTool] = useState<string>('character-chat');
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsOpen(true);
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage, tool: activeTool }]);
    setIsLoading(true);

    try {
      // Call the appropriate AI endpoint based on active tool
      let response = '';
      switch (activeTool) {
        case 'character-chat':
          response = await api.aiCharacterChat(scriptId || '', userMessage);
          break;
        case 'dialogue-polish':
          response = await api.aiDialoguePolish(scriptId || '', userMessage);
          break;
        case 'coverage':
          response = await api.aiCoverageReport(scriptId || '');
          break;
        case 'brainstorm':
          response = await api.aiBrainstorm(userMessage);
          break;
        case 'scene-rewrite':
          response = await api.aiSceneRewrite(scriptId || '', userMessage);
          break;
        case 'character-arc':
          response = await api.aiCharacterArc(scriptId || '', userMessage);
          break;
        case 'jev-decision': {
          const { answers } = await api.jevDecide('', {
            review: {
              type: 'noul',
              instructions: userMessage,
              criteria: { true: 'Yes, the proposition holds', false: 'No, the proposition does not hold' },
            },
          }, scriptId || undefined);
          const ans = answers.review;
          response = ans?.answer !== undefined
            ? `Jev decision: ${ans.answer ? 'TRUE' : 'FALSE'}${ans.confidence !== undefined ? ` (confidence: ${Math.round(ans.confidence * 100)}%)` : ''}${ans.reason ? `\nReason: ${ans.reason}` : ''}`
            : 'Jev returned no answer.';
          break;
        }
        default:
          response = await api.aiChat(scriptId || '', userMessage);
      }

      setMessages(prev => [...prev, { role: 'assistant', content: response, tool: activeTool }]);
    } catch (error) {
      console.error('AI Error:', error);
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: 'Sorry, I encountered an error. Please try again.', 
        tool: activeTool 
      }]);
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getWelcomeMessage = (toolId: string) => {
    const welcomes: Record<string, string> = {
      'character-chat': "👋 I'm ready to chat as your character! Which character should I become? Tell me their name, role, and a key trait.",
      'dialogue-polish': "✍️ Paste a dialogue exchange and I'll polish it for subtext, distinct voices, and dramatic tension.",
      'coverage': "📋 I'll analyze your full script for structure, pacing, character arcs, dialogue quality, and market potential.",
      'brainstorm': "💡 Give me a genre, theme, or 'surprise me' — I'll generate fresh story concepts with loglines.",
      'scene-rewrite': "🎬 Paste a scene or describe what you need — I'll rewrite for maximum impact.",
      'character-arc': "📈 Tell me your protagonist's starting flaw and goal — I'll map their complete transformation arc.",
      'jev-decision': "🤔 Ask a yes/no question about your script and Jev will give you a structured second-opinion decision with confidence. Example: 'Is this dialogue in character for the protagonist?'",
    };
    return welcomes[toolId] || welcomes['character-chat'];
  };

  if (!isOpen) return null;

  return (
    <div 
      ref={panelRef}
      className="fixed right-0 top-0 h-full w-full md:w-96 lg:w-[380px] bg-background border-l shadow-2xl z-50 flex flex-col animate-slide-in-right"
      style={{ animation: 'slideInRight 0.3s ease-out' }}
    >
      <style>{`
        @keyframes slideInRight {
          from { transform: translateX(100%); opacity: 0; }
          to { transform: translateX(0); opacity: 1; }
        }
      `}</style>

      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b bg-background/95 backdrop-blur-xl sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center">
            <Sparkles size={18} className="text-white" />
          </div>
          <div>
            <h3 className="font-bold text-sm">AI Assistant</h3>
            <p className="text-xs text-muted-foreground">Your creative co-writer</p>
          </div>
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={onClose}>
          <X size={18} />
        </Button>
      </div>

      {/* Tool Tabs */}
      <div className="p-4 border-b bg-muted/30">
        <Tabs value={activeTool} onValueChange={setActiveTool} className="w-full">
          <TabsList className="grid grid-cols-3 gap-1 bg-muted p-1 rounded-lg h-auto">
            {aiTools.map((tool) => (
              <TabsTrigger 
                key={tool.id} 
                value={tool.id}
                className="h-20 px-2 py-2 flex flex-col items-center gap-1.5 text-xs font-medium transition-all data-[state=active]:bg-background data-[state=active]:shadow-sm"
              >
                <span className={cn("h-7 w-7 rounded-lg flex items-center justify-center", tool.iconBg)}>
                  <tool.icon size={16} />
                </span>
                <span className="text-center leading-tight whitespace-normal">{tool.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {/* Chat Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <ScrollArea className="flex-1 pr-2">
          <div className="p-4 space-y-4">
            {messages.length === 0 && (
              <div className="text-center py-8 text-muted-foreground/60 space-y-2">
                <Sparkles size={32} className="mx-auto text-primary/50" />
                <p className="text-sm font-medium">Start a conversation</p>
                <p className="text-xs">{getWelcomeMessage(activeTool)}</p>
              </div>
            )}
            
            {messages.map((msg, i) => (
              <div 
                key={i} 
                className={cn("flex gap-3 animate-fade-in", msg.role === 'user' && 'flex-row-reverse')}
              >
                <div 
                  className={cn(
                    "h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0",
                    msg.role === 'user' 
                      ? "bg-primary text-primary-foreground" 
                      : "bg-gradient-to-br from-pink-500 to-purple-600 text-white"
                  )}
                >
                  {msg.role === 'user' ? (
                    <span className="text-xs font-bold">You</span>
                  ) : (
                    <Sparkles size={14} />
                  )}
                </div>
                <div className={cn("flex-1 max-w-[calc(100%-44px)]", msg.role === 'user' && 'text-right')}>
                  <div 
                    className={cn(
                      "inline-block px-4 py-2.5 rounded-2xl text-sm",
                      msg.role === 'user'
                        ? "bg-primary text-primary-foreground rounded-tr-sm"
                        : "bg-muted rounded-tl-sm"
                    )}
                  >
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                    {msg.role === 'assistant' && (
                      <div className="flex items-center gap-1 mt-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 p-0"
                          onClick={() => copyToClipboard(msg.content, `msg-${i}`)}
                          title="Copy"
                        >
                          {copiedId === `msg-${i}` ? (
                            <Check size={12} className="text-green-500" />
                          ) : (
                            <Copy size={12} className="text-muted-foreground" />
                          )}
                        </Button>
                        <span className="text-[10px] text-muted-foreground/60">
                          {msg.tool?.replace('-', ' ')}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}

            {isLoading && (
              <div className="flex gap-3">
                <div className="h-8 w-8 rounded-full bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center flex-shrink-0">
                  <Loader2 size={16} className="text-white animate-spin" />
                </div>
                <div className="bg-muted rounded-2xl rounded-tl-sm px-4 py-2.5">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 rounded-full bg-primary animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </ScrollArea>

        {/* Input Area */}
        <div className="p-4 border-t bg-background/95 backdrop-blur-xl">
          <form onSubmit={handleSend} className="flex gap-2">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask ${aiTools.find(t => t.id === activeTool)?.label || 'AI'}...`}
              className="flex-1 min-h-[44px] max-h-32 resize-none"
              rows={1}
              disabled={isLoading}
            />
            <Button 
              type="submit" 
              disabled={!input.trim() || isLoading}
              className="h-[44px] w-[44px] rounded-xl bg-gradient-to-br from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700"
            >
              <Send size={18} className="text-white" />
            </Button>
          </form>
          <p className="text-center text-[10px] text-muted-foreground/60 mt-2">
            Press Enter to send • Shift+Enter for new line
          </p>
        </div>
      </div>
    </div>
  );
};

export default AIAssistantPanel;
