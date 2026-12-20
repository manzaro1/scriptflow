"use client";

import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Sidebar from '@/components/Sidebar';
import { Button } from '@/components/ui/button';

interface AIToolShellProps {
  title: string;
  description: string;
  icon: LucideIcon;
  accent?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

const AIToolShell = ({
  title,
  description,
  icon: Icon,
  accent = 'from-pink-500 to-purple-600',
  actions,
  children,
}: AIToolShellProps) => {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar />
      <div className="flex flex-1">
        <Sidebar />
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-5xl mx-auto p-4 md:p-8 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <Button
                  variant="ghost"
                  size="icon"
                  className="mt-1 h-8 w-8"
                  onClick={() => navigate('/dashboard')}
                  aria-label="Back to dashboard"
                >
                  <ArrowLeft size={16} />
                </Button>
                <div className={`h-11 w-11 rounded-xl bg-gradient-to-br ${accent} flex items-center justify-center text-white shadow-lg shrink-0`}>
                  <Icon size={20} />
                </div>
                <div>
                  <h1 className="text-xl md:text-2xl font-bold tracking-tight">{title}</h1>
                  <p className="text-sm text-muted-foreground mt-0.5 max-w-2xl">{description}</p>
                </div>
              </div>
              {actions && <div className="flex items-center gap-2">{actions}</div>}
            </div>

            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default AIToolShell;
