"use client";

import React, { useState, useRef, useEffect } from 'react';
import {
  Sparkles,
  Send,
  Lightbulb,
  Wand2,
  MessageCircle,
  Loader2,
  Film,
  Users,
  MapPin,
  Clock,
  ChevronDown,
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { showSuccess, showLoading, dismissToast, showError } from "@/utils/toast";

interface BrainstormingChatProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onComplete: (idea: {
    title: string;
    logline: string;
    genre: string;
    characters: string[];
    setting: string;
  }) => void;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

const BrainstormingChat = ({ isOpen, onOpenChange, onComplete }: BrainstormingChatProps) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [generatedIdea, setGeneratedIdea] = useState<any>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isOpen && messages.length === 0) {
      // Initial greeting
      setMessages([{
        role: 'assistant',
        content: `🎬 Welcome to the Brainstorming Studio!

I'm here to help spark your creativity. Let's develop your film idea together!

**Try answering these questions:**
• What genre interests you? (drama, comedy, thriller, romance...)
• What's a theme you want to explore?
• Do you have a character in mind?
• Is there a specific setting or time period?

Or just tell me what's on your mind, and I'll help shape it into a story concept!`
      }]);
    }
  }, [isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const res = await fetch('/api/brainstorm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          messages: [...messages, { role: 'user', content: userMessage }],
          action: 'brainstorm'
        }),
      });

      if (!res.ok) throw new Error('Failed to get response');

      const data = await res.json();
      
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: data.response 
      }]);

      // Check if we have a complete idea
      if (data.idea) {
        setGeneratedIdea(data.idea);
        setIsComplete(true);
      }
    } catch (error) {
      showError('Failed to get AI response');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUseIdea = () => {
    if (generatedIdea) {
      onComplete(generatedIdea);
      onOpenChange(false);
      // Reset state
      setMessages([]);
      setIsComplete(false);
      setGeneratedIdea(null);
    }
  };

  const handleQuickStart = async (type: string) => {
    const prompts: Record<string, string> = {
      'genre': "I want to write a film but I'm not sure about the genre. Can you help me explore some options?",
      'character': "I have a character idea but I'm not sure how to develop them. Can you help?",
      'setting': "I want to write a story set in a specific place. Can you help me build the world?",
      'theme': "I have a theme I want to explore in my film. Can you help me develop it?",
    };

    setInput(prompts[type] || '');
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-r from-violet-600 to-purple-600 text-white p-2 rounded-xl shadow-lg">
              <Lightbulb size={20} />
            </div>
            <div>
              <DialogTitle className="text-xl">Story Brainstorming Studio</DialogTitle>
              <DialogDescription>
                Chat with AI to develop your screenplay idea
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Quick Start Buttons */}
        {messages.length === 1 && (
          <div className="flex flex-wrap gap-2 py-2">
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => handleQuickStart('genre')}
              className="text-xs"
            >
              <Film size={14} className="mr-1" />
              Pick a Genre
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => handleQuickStart('character')}
              className="text-xs"
            >
              <Users size={14} className="mr-1" />
              Develop Character
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => handleQuickStart('setting')}
              className="text-xs"
            >
              <MapPin size={14} className="mr-1" />
              Build Setting
            </Button>
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => handleQuickStart('theme')}
              className="text-xs"
            >
              <Sparkles size={14} className="mr-1" />
              Explore Theme
            </Button>
          </div>
        )}

        {/* Messages */}
        <ScrollArea className="flex-1 min-h-[300px] max-h-[400px] border rounded-lg p-4" ref={scrollRef}>
          <div className="space-y-4">
            {messages.map((msg, i) => (
              <div
                key={i}
                className={cn(
                  "flex gap-2",
                  msg.role === 'user' ? "justify-end" : "justify-start"
                )}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-r from-violet-600 to-purple-600 flex items-center justify-center text-white text-xs">
                    <Wand2 size={14} />
                  </div>
                )}
                <div
                  className={cn(
                    "max-w-[80%] rounded-lg px-4 py-2",
                    msg.role === 'user'
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted"
                  )}
                >
                  <div className="whitespace-pre-wrap text-sm">{msg.content}</div>
                </div>
              </div>
            ))}
            {isLoading && (
              <div className="flex gap-2 justify-start">
                <div className="w-8 h-8 rounded-full bg-gradient-to-r from-violet-600 to-purple-600 flex items-center justify-center text-white">
                  <Loader2 size={14} className="animate-spin" />
                </div>
                <div className="bg-muted rounded-lg px-4 py-2">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" />
                    <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.1s' }} />
                    <span className="w-2 h-2 bg-muted-foreground rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>

        {/* Generated Idea Preview */}
        {isComplete && generatedIdea && (
          <div className="border rounded-lg p-4 bg-gradient-to-r from-violet-500/10 to-purple-500/10">
            <h4 className="font-bold mb-2 flex items-center gap-2">
              <Sparkles size={16} className="text-violet-500" />
              Story Concept Ready!
            </h4>
            <div className="space-y-2 text-sm">
              <div><strong>Title:</strong> {generatedIdea.title}</div>
              <div><strong>Logline:</strong> {generatedIdea.logline}</div>
              <div><strong>Genre:</strong> {generatedIdea.genre}</div>
              <div><strong>Characters:</strong> {generatedIdea.characters?.join(', ')}</div>
              <div><strong>Setting:</strong> {generatedIdea.setting}</div>
            </div>
          </div>
        )}

        {/* Input */}
        <div className="flex gap-2 pt-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.shiftKey && handleSend()}
            placeholder="Share your ideas, ask questions..."
            className="flex-1 rounded-lg border bg-background px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            disabled={isLoading}
          />
          <Button onClick={handleSend} disabled={!input.trim() || isLoading}>
            <Send size={16} />
          </Button>
        </div>

        {/* Actions */}
        {isComplete && (
          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="ghost" onClick={() => {
              setIsComplete(false);
              setGeneratedIdea(null);
            }}>
              Keep Brainstorming
            </Button>
            <Button onClick={handleUseIdea} className="bg-gradient-to-r from-violet-600 to-purple-600">
              <Wand2 size={16} className="mr-2" />
              Use This Idea
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default BrainstormingChat;