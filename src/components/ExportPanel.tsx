"use client";

import React, { useState } from 'react';
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { 
  Download, 
  FileText, 
  FileType, 
  FileCode,
  Loader2,
  ChevronDown
} from 'lucide-react';
import { showError, showSuccess } from '@/utils/toast';

interface ExportPanelProps {
  scriptId: string;
  scriptTitle: string;
  variant?: 'dropdown' | 'buttons';
}

const ExportPanel: React.FC<ExportPanelProps> = ({ 
  scriptId, 
  scriptTitle,
  variant = 'dropdown' 
}) => {
  const [exporting, setExporting] = useState<string | null>(null);

  const exportScript = async (format: 'txt' | 'pdf' | 'fdx') => {
    setExporting(format);
    
    try {
      const res = await fetch(
        `https://www.skriptflo.com/api/scripts/${scriptId}/export/${format}`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('scriptflow_token') || ''}`
          }
        }
      );

      if (!res.ok) {
        throw new Error('Export failed');
      }

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      
      const ext = format === 'fdx' ? 'fdx' : format === 'pdf' ? 'pdf' : 'txt';
      const safeTitle = scriptTitle.replace(/[^a-z0-9]/gi, '_');
      a.download = `${safeTitle}.${ext}`;
      
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
      
      showSuccess(`Exported as ${format.toUpperCase()}`);
    } catch (err) {
      showError(`Failed to export as ${format.toUpperCase()}`);
    } finally {
      setExporting(null);
    }
  };

  if (variant === 'buttons') {
    return (
      <div className="flex gap-2">
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => exportScript('txt')}
          disabled={exporting !== null}
        >
          {exporting === 'txt' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileText className="h-4 w-4 mr-2" />
          )}
          TXT
        </Button>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => exportScript('pdf')}
          disabled={exporting !== null}
        >
          {exporting === 'pdf' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileType className="h-4 w-4 mr-2" />
          )}
          PDF
        </Button>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => exportScript('fdx')}
          disabled={exporting !== null}
        >
          {exporting === 'fdx' ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileCode className="h-4 w-4 mr-2" />
          )}
          Final Draft
        </Button>
      </div>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={exporting !== null}>
          {exporting ? (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          ) : (
            <Download className="h-4 w-4 mr-2" />
          )}
          Export
          <ChevronDown className="h-4 w-4 ml-2" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Export Format</DropdownMenuLabel>
        <DropdownMenuSeparator />
        
        <DropdownMenuItem onClick={() => exportScript('txt')}>
          <FileText className="h-4 w-4 mr-2" />
          Plain Text (.txt)
        </DropdownMenuItem>
        
        <DropdownMenuItem onClick={() => exportScript('pdf')}>
          <FileType className="h-4 w-4 mr-2" />
          PDF Document
        </DropdownMenuItem>
        
        <DropdownMenuItem onClick={() => exportScript('fdx')}>
          <FileCode className="h-4 w-4 mr-2" />
          Final Draft (.fdx)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default ExportPanel;