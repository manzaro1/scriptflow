"use client";

import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Settings,
  Clock,
  Archive,
  ClipboardList,
  FileSearch,
  Clapperboard,
  DollarSign,
  Lightbulb,
  MessageSquare,
  PenTool,
  FileCheck2,
} from 'lucide-react';
import { cn } from "@/lib/utils";

interface SidebarContentProps {
  onItemClick?: () => void;
}

const SidebarContent = ({ onItemClick }: SidebarContentProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const currentTab = searchParams.get('tab') || 'all';

  const productionItems = [
    { icon: LayoutDashboard, label: 'All Scripts', path: '/dashboard', tab: 'all' },
    { icon: FileSearch, label: 'Scene Breakdown', path: '/breakdown' },
    { icon: Clapperboard, label: 'Storyboard', path: '/storyboard' },
    { icon: ClipboardList, label: 'Call Sheets', path: '/call-sheet' },
    { icon: DollarSign, label: 'Budget Analysis', path: '/budget' },
  ];

  const writingTools = [
    { icon: Lightbulb, label: 'Brainstorm', path: '/brainstorm' },
    { icon: MessageSquare, label: 'Character Chat', path: '/character-chat' },
    { icon: PenTool, label: 'Dialogue Polish', path: '/dialogue-polish' },
    { icon: FileCheck2, label: 'Coverage Report', path: '/coverage' },
  ];

  const libraryItems = [
    { icon: Clock, label: 'Recent', path: '/dashboard?tab=recent', tab: 'recent' },
    { icon: Users, label: 'Shared', path: '/dashboard?tab=shared', tab: 'shared' },
    { icon: Archive, label: 'Archived', path: '/dashboard?tab=archived', tab: 'archived' },
  ];

  const isActive = (path: string, tab?: string) => {
    if (tab !== undefined) {
      return location.pathname === '/dashboard' && currentTab === tab;
    }
    if (path === '/storyboard') {
      return location.pathname.startsWith('/storyboard');
    }
    return location.pathname === path;
  };

  const handleNavigate = (path: string) => {
    navigate(path);
    onItemClick?.();
  };

  const renderNavButton = (item: { icon: typeof LayoutDashboard; label: string; path: string; tab?: string }) => {
    const active = isActive(item.path, item.tab);
    return (
      <button
        key={item.label}
        type="button"
        onClick={() => handleNavigate(item.path)}
        aria-current={active ? 'page' : undefined}
        className={cn(
          "relative flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors",
          active
            ? "bg-primary/10 font-medium text-primary"
            : "text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-foreground"
        )}
      >
        {active && (
          <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-primary" />
        )}
        <item.icon size={16} className={active ? "text-primary" : "text-muted-foreground"} />
        <span className="truncate">{item.label}</span>
      </button>
    );
  };

  return (
    <div className="flex h-full flex-col gap-5 overflow-y-auto">
      <div className="space-y-0.5">
        <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Production
        </p>
        {productionItems.map(renderNavButton)}
      </div>

      <div className="space-y-0.5">
        <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Writing Tools
        </p>
        {writingTools.map(renderNavButton)}
      </div>

      <div className="space-y-0.5">
        <p className="px-3 pb-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          Library
        </p>
        {libraryItems.map(renderNavButton)}
      </div>

      <div className="mt-auto border-t border-sidebar-border pt-3">
        {renderNavButton({ icon: Settings, label: 'Profile & Settings', path: '/profile' })}
      </div>
    </div>
  );
};

export default SidebarContent;
