"use client";

import React from 'react';
import {
  ArrowLeft,
  Download,
  Save,
  BrainCircuit,
  Share2,
  Edit2,
  Files,
  Loader2,
  Lock,
  Wand2,
  Zap,
  ChevronDown,
  FileText,
  RefreshCw,
  MessageSquare,
  Globe,
  FileDown,
  Film,
  Type,
  LayoutTemplate,
  Mail,
  List,
  HelpCircle,
  MoreHorizontal,
} from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from "@/components/ui/dropdown-menu";
import CollaboratorStack from "@/components/CollaboratorStack";
import ShareScriptModal from "@/components/ShareScriptModal";
import { cn } from "@/lib/utils";

interface EditorToolbarProps {
  scriptId: string | null;
  scriptTitle: string;
  scriptAuthor: string;
  isReadOnly: boolean;
  pageCount: number;
  hasUnsaved: boolean;
  saving: boolean;
  focusedBlockType?: string;
  templateId?: string | null;
  templates: { id: string; name: string; description: string }[];
  onSave: () => void;
  onRenameClick: () => void;
  onStoryboardEngineClick?: () => void;
  onGenerateSceneClick: () => void;
  onOverseerClick: () => void;
  showOverseer: boolean;
  user: any;
  autocompleteEnabled: boolean;
  onAutocompleteToggle: (enabled: boolean) => void;
  onLoglineClick: () => void;
  onRewriterClick: () => void;
  onPolishClick: () => void;
  onTranslateClick: () => void;
  onDownload: () => void;
  onDownloadPdf?: () => void;
  onDownloadDocx?: () => void;
  onDirectDownloadPdf?: () => void;
  onEmailBackup?: () => void;
  onTemplateChange: (templateId: string) => void;
  onScenesClick?: () => void;
  onHelpClick?: () => void;
}

const EditorToolbar = ({
  scriptId,
  scriptTitle,
  scriptAuthor,
  isReadOnly,
  pageCount,
  hasUnsaved,
  saving,
  focusedBlockType,
  templateId,
  templates,
  onSave,
  onRenameClick,
  onStoryboardEngineClick,
  onGenerateSceneClick,
  onOverseerClick,
  showOverseer,
  user,
  autocompleteEnabled,
  onAutocompleteToggle,
  onLoglineClick,
  onRewriterClick,
  onPolishClick,
  onTranslateClick,
  onDownload,
  onDownloadPdf,
  onDownloadDocx,
  onDirectDownloadPdf,
  onEmailBackup,
  onTemplateChange,
  onScenesClick,
  onHelpClick,
}: EditorToolbarProps) => {
  return (
    <header className="editor-toolbar min-h-14 border-b bg-background flex items-center px-2 sm:px-4 justify-between shrink-0 z-10 shadow-sm gap-2 py-1">
      <div className="flex items-center gap-2 min-w-0">
        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => window.history.back()}>
          <ArrowLeft size={18} />
        </Button>

        <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 lg:hidden editor-scenes-toggle" onClick={onScenesClick} title="Scenes">
          <List size={18} />
        </Button>

        <div className="h-5 w-px bg-border shrink-0" />

        <div className="flex flex-col group cursor-pointer min-w-0" onClick={() => !isReadOnly && onRenameClick()}>
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-sm font-semibold truncate max-w-[120px] sm:max-w-[220px] md:max-w-[320px]">{scriptTitle || "Untitled"}</span>
            {!isReadOnly && <Edit2 size={12} className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />}
            {isReadOnly && <Lock size={12} className="text-muted-foreground shrink-0" />}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-muted-foreground uppercase tracking-widest font-bold">{isReadOnly ? 'Read Only' : 'Draft'}</span>
            {focusedBlockType && !isReadOnly && (
              <Badge variant="outline" className="text-[9px] font-bold uppercase py-0 px-1.5 h-4 hidden sm:inline-flex">
                {focusedBlockType}
              </Badge>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        <div className="hidden xl:block">
          <CollaboratorStack scriptId={scriptId || undefined} />
        </div>

        <div className="hidden lg:flex items-center gap-1.5 px-3 h-8 bg-muted rounded-md border mr-1">
          <Files size={14} className="text-muted-foreground" />
          <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{pageCount} {pageCount === 1 ? 'Page' : 'Pages'}</span>
        </div>

        {!isReadOnly && (
          <Button
            variant="outline"
            size="sm"
            className="gap-2 h-8 bg-gradient-to-r from-blue-500/10 to-cyan-500/10 border-blue-300 dark:border-blue-700 text-blue-700 dark:text-blue-300 hidden md:inline-flex"
            onClick={onGenerateSceneClick}
          >
            <Wand2 size={16} />
            <span className="hidden lg:inline">Generate Scene</span>
          </Button>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="gap-1.5 h-8 bg-gradient-to-r from-violet-500/10 to-pink-500/10 border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300"
            >
              <Wand2 size={14} />
              <span className="hidden sm:inline">AI Tools</span>
              <ChevronDown size={12} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {!isReadOnly && (
              <>
                <DropdownMenuItem onClick={onGenerateSceneClick} className="gap-2 cursor-pointer md:hidden">
                  <Wand2 size={14} /> Generate Scene
                </DropdownMenuItem>
                <DropdownMenuSeparator className="md:hidden" />
              </>
            )}
            <DropdownMenuItem onClick={onLoglineClick} className="gap-2 cursor-pointer">
              <FileText size={14} /> Logline & Synopsis
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onStoryboardEngineClick} className="gap-2 cursor-pointer">
              <Film size={14} /> Video Production Blueprint
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onRewriterClick} className="gap-2 cursor-pointer">
              <RefreshCw size={14} /> Scene Rewriter
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onPolishClick} className="gap-2 cursor-pointer">
              <MessageSquare size={14} /> Dialogue Polish
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onTranslateClick} className="gap-2 cursor-pointer">
              <Globe size={14} /> Translate Script
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {!isReadOnly && (
          <div className="hidden lg:flex items-center gap-1.5 px-2 h-8 bg-muted rounded-md border">
            <Zap size={12} className={autocompleteEnabled ? 'text-amber-500' : 'text-muted-foreground'} />
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-wider">Auto</span>
            <Switch checked={autocompleteEnabled} onCheckedChange={onAutocompleteToggle} className="scale-75" />
          </div>
        )}

        <Button
          variant={showOverseer ? 'secondary' : 'ghost'}
          size="sm"
          className="gap-2 h-8 hidden lg:inline-flex editor-ai-toggle"
          onClick={onOverseerClick}
        >
          <BrainCircuit size={16} />
          <span className="hidden xl:inline">Overseer</span>
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5 h-8">
              <Download size={14} />
              <span className="hidden sm:inline">Export</span>
              <ChevronDown size={12} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            {onDirectDownloadPdf && (
              <DropdownMenuItem onClick={onDirectDownloadPdf} className="gap-2 cursor-pointer">
                <FileDown size={14} /> Download PDF
              </DropdownMenuItem>
            )}
            {onDownloadPdf && (
              <DropdownMenuItem onClick={onDownloadPdf} className="gap-2 cursor-pointer">
                <FileText size={14} /> Print to PDF
              </DropdownMenuItem>
            )}
            {onDownloadDocx && (
              <DropdownMenuItem onClick={onDownloadDocx} className="gap-2 cursor-pointer">
                <FileDown size={14} /> Export as Word (.docx)
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={onDownload} className="gap-2 cursor-pointer">
              <FileText size={14} /> Export as Text (.txt)
            </DropdownMenuItem>
            {onEmailBackup && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={onEmailBackup} className="gap-2 cursor-pointer">
                  <Mail size={14} /> Email me backup
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {!isReadOnly && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1.5 h-8 hidden md:inline-flex">
                <LayoutTemplate size={14} />
                <span className="hidden lg:inline">Template</span>
                <ChevronDown size={12} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 p-1">
              {templates.map((t) => (
                <DropdownMenuItem
                  key={t.id}
                  onClick={() => onTemplateChange(t.id)}
                  className={cn("gap-2 cursor-pointer flex items-center px-3 py-2 text-sm", templateId === t.id && "bg-indigo-50/50 font-semibold")}
                >
                  <Type size={12} className={templateId === t.id ? "text-indigo-600" : "text-muted-foreground"} />
                  <span className="flex-1">{t.name}</span>
                  {templateId === t.id && <span className="text-[10px] bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded">Applied</span>}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-8 w-8 md:hidden">
              <MoreHorizontal size={16} />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem onClick={onScenesClick} className="gap-2 cursor-pointer">
              <List size={14} /> Scenes
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onOverseerClick} className="gap-2 cursor-pointer">
              <BrainCircuit size={14} /> AI Studio
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onHelpClick} className="gap-2 cursor-pointer">
              <HelpCircle size={14} /> Editor Tour
            </DropdownMenuItem>
            {!isReadOnly && (
              <>
                <DropdownMenuSeparator />
                <div className="px-2 py-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm"><Zap size={14} className={autocompleteEnabled ? 'text-amber-500' : 'text-muted-foreground'} /> Autocomplete</div>
                  <Switch checked={autocompleteEnabled} onCheckedChange={onAutocompleteToggle} />
                </div>
              </>
            )}
            {!isReadOnly && templates.length > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="gap-2 cursor-pointer" onClick={() => templates[0] && onTemplateChange(templates[0].id)}>
                  <LayoutTemplate size={14} /> Apply Template
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <ShareScriptModal
          scriptId={scriptId || ''}
          scriptTitle={scriptTitle}
          inviterName={user?.user_metadata?.first_name || user?.email}
        >
          <Button variant="outline" size="sm" className="gap-2 h-8 hidden sm:inline-flex">
            <Share2 size={16} />
            <span className="hidden lg:inline">Share</span>
          </Button>
        </ShareScriptModal>

        {!isReadOnly && (
          <Button
            size="sm"
            className={cn(
              "gap-2 h-8 font-semibold",
              hasUnsaved ? "bg-green-600 hover:bg-green-700 text-white shadow-md shadow-green-600/20" : ""
            )}
            onClick={onSave}
            disabled={saving}
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            <span className="hidden sm:inline">{hasUnsaved ? 'Save*' : 'Save'}</span>
          </Button>
        )}

        <Button variant="ghost" size="icon" className="h-8 w-8 hidden sm:inline-flex" onClick={onHelpClick} title="Editor tour">
          <HelpCircle size={16} />
        </Button>
      </div>
    </header>
  );
};

export default EditorToolbar;
