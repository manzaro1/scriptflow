"use client";

import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Film, Search, User, Plus, Menu, HelpCircle } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import NewScriptModal from "./NewScriptModal";
import { ModeToggle } from "./ModeToggle";
import SidebarContent from "./SidebarContent";
import NotificationBell from "./NotificationBell";
import { useAuth } from "@/hooks/use-auth";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useQueryClient } from "@tanstack/react-query";
import { showSuccess, showError } from "@/utils/toast";

interface NavbarProps {
  onSearch?: (query: string) => void;
}

const Navbar = ({ onSearch }: NavbarProps) => {
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { isAuthenticated, user, signOut } = useAuth();
  const queryClient = useQueryClient();
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!onSearch) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onSearch]);

  const handleLogout = async () => {
    try {
      await signOut();
      queryClient.clear();
      showSuccess("Logged out successfully");
      navigate('/');
    } catch (error: unknown) {
      showError(error instanceof Error ? error.message : "Failed to log out");
    }
  };

  const restartTour = () => {
    localStorage.removeItem('hasSeenOnboarding');
    showSuccess("Onboarding tour restarted. Refreshing...");
    setTimeout(() => window.location.reload(), 1000);
  };

  const displayName = user?.full_name || user?.user_metadata?.first_name || user?.email?.split('@')[0] || 'Writer';

  return (
    <nav className="sticky top-0 z-50 border-b border-border bg-background/95 backdrop-blur-sm">
      <div className="flex h-14 items-center gap-3 px-4 md:px-6">
        {/* Mobile Menu Trigger - only if authenticated */}
        {isAuthenticated && (
          <div className="md:hidden">
            <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
              <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="h-9 w-9" aria-label="Open navigation">
                  <Menu size={18} />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-4">
                <SheetHeader className="mb-6">
                  <SheetTitle className="flex items-center gap-2 text-base font-semibold">
                    <div className="rounded-md bg-primary p-1.5 text-primary-foreground">
                      <Film size={16} />
                    </div>
                    ScriptFlow
                  </SheetTitle>
                </SheetHeader>
                <SidebarContent onItemClick={() => setIsMobileMenuOpen(false)} />
              </SheetContent>
            </Sheet>
          </div>
        )}

        <button
          type="button"
          className="flex shrink-0 items-center gap-2.5 text-left font-semibold text-base tracking-tight md:mr-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md"
          onClick={() => navigate(isAuthenticated ? '/dashboard' : '/')}
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Film size={17} />
          </div>
          <span className="hidden sm:inline">ScriptFlow</span>
        </button>

        {onSearch && (
          <div className="relative flex flex-1 items-center max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              ref={searchInputRef}
              placeholder="Search scripts..."
              aria-label="Search scripts"
              className="h-9 pl-9 pr-14 bg-muted/60 border-transparent focus-visible:border-border focus-visible:bg-background focus-visible:ring-1 focus-visible:ring-ring"
              onChange={(e) => onSearch(e.target.value)}
            />
            <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 hidden sm:inline-flex h-5 select-none items-center rounded border border-border bg-background px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
              ⌘K
            </kbd>
          </div>
        )}

        <div className="ml-auto flex items-center gap-1.5 md:gap-2">
          <div className="hidden sm:block">
            <ModeToggle />
          </div>

          {isAuthenticated ? (
            <>
              <Button variant="ghost" size="icon" className="hidden h-9 w-9 sm:flex" onClick={restartTour} title="Replay workspace tour" aria-label="Replay workspace tour">
                <HelpCircle size={18} />
              </Button>

              <NotificationBell />

              <div className="tour-new-script hidden sm:block">
                <NewScriptModal>
                  <Button variant="outline" size="sm" className="h-9 gap-1.5">
                    <Plus size={15} />
                    <span className="hidden lg:inline">New Script</span>
                  </Button>
                </NewScriptModal>
              </div>

              <div className="tour-profile">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" className="h-9 w-9 rounded-full p-0 border border-border hover:border-primary/40" aria-label="Account menu">
                      <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-muted">
                        {user?.user_metadata?.avatar_url ? (
                          <img src={user.user_metadata.avatar_url} alt="Profile" className="h-full w-full object-cover" />
                        ) : (
                          <User size={16} className="text-foreground" />
                        )}
                      </div>
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="w-56">
                    <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col space-y-1">
                        <p className="text-sm font-medium leading-none">{displayName}</p>
                        <p className="text-xs leading-none text-muted-foreground truncate">{user?.email}</p>
                      </div>
                    </DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={() => navigate('/dashboard')}>
                      Dashboard
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => navigate('/profile')}>
                      Profile & Settings
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-destructive focus:text-destructive" onClick={handleLogout}>
                      Log out
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </>
          ) : (
            <Button size="sm" onClick={() => navigate('/auth')}>Sign In</Button>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;