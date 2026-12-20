"use client";

import React, { useState, useEffect } from 'react';
import { Users, Loader2, ArrowLeft, Sparkles, MapPin, Save, Trash2, RefreshCw, Edit3 } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { aiPrompt } from "@/utils/ai-client";
import { showError, showSuccess } from "@/utils/toast";
import { extractJSONFromResponse } from "@/utils/json-extract";
import { api } from "@/lib/api";

interface ScriptBlock {
  id: string;
  type: string;
  content: string;
}

interface CharacterProfile {
  id?: number;
  name: string;
  role: string;
  age?: number | string;
  nationality?: string;
  skin_tone?: string;
  motivation?: string;
  setting?: string;
  backstory?: string;
  personality?: string;
  physical_description?: string;
  actor_comparison?: string;
}

interface CharacterDetailsPanelProps {
  blocks: ScriptBlock[];
  characters: string[];
  scriptId?: string;
}

const CharacterDetailsPanel = ({ blocks, characters, scriptId }: CharacterDetailsPanelProps) => {
  const [selectedChar, setSelectedChar] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [profile, setProfile] = useState<CharacterProfile | null>(null);
  const [savedProfiles, setSavedProfiles] = useState<Record<string, CharacterProfile>>({});
  const [isEditing, setIsEditing] = useState(false);
  const [editedProfile, setEditedProfile] = useState<CharacterProfile | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadingProfiles, setLoadingProfiles] = useState(false);
  const [extractingAll, setExtractingAll] = useState(false);

  // Load saved profiles from database when scriptId changes
  useEffect(() => {
    if (scriptId) {
      loadSavedProfiles();
    }
  }, [scriptId]);

  const loadSavedProfiles = async () => {
    if (!scriptId) return;
    setLoadingProfiles(true);
    try {
      const profiles = await api.getCharacters(scriptId);
      const profileMap: Record<string, CharacterProfile> = {};
      for (const p of profiles) {
        profileMap[p.name] = p;
      }
      setSavedProfiles(profileMap);
    } catch (e) {
      console.error('Failed to load character profiles:', e);
    } finally {
      setLoadingProfiles(false);
    }
  };

  const analyzeCharacter = async (name: string) => {
    setSelectedChar(name);
    setIsEditing(false);

    // Check if we have a saved profile
    if (savedProfiles[name]) {
      setProfile(savedProfiles[name]);
      return;
    }

    setAnalyzing(true);
    setProfile(null);

    const charDialogue = blocks
      .reduce((acc, b, i) => {
        if (b.type === 'character' && b.content.toUpperCase() === name.toUpperCase()) {
          const nextBlock = blocks[i + 1];
          if (nextBlock && nextBlock.type === 'dialogue') {
            acc.push(nextBlock.content);
          }
        }
        return acc;
      }, [] as string[]);

    const charActions = blocks
      .filter(b => b.type === 'action' && b.content.toUpperCase().includes(name.toUpperCase()))
      .map(b => b.content);

    const { text, error } = await aiPrompt(
      `You are an expert Hollywood casting director and character analyst. Analyze this character and provide comprehensive details.

Character name: ${name}
Their dialogue lines: ${charDialogue.join(' | ') || 'None found'}
Action lines mentioning them: ${charActions.join(' | ') || 'None found'}

Return a JSON object with:
- "name": "${name}"
- "role": "Protagonist", "Antagonist", or "Supporting" based on importance
- "age": estimated age or age range (e.g., "25-35")
- "nationality": if can be inferred from context
- "skin_tone": if described
- "motivation": their primary goal/motivation in the story
- "setting": key scenes/locations where they appear
- "backstory": inferred background based on dialogue and actions
- "personality": key personality traits
- "physical_description": physical characteristics based on script
- "actor_comparison": suggested actor type for casting

Return ONLY valid JSON object, no markdown fences.`,
      `Analyze character: ${name}`,
      0.6
    );

    setAnalyzing(false);

    if (error) {
      showError(error === 'NO_API_KEY' ? 'Set up your API key in Settings > AI' : error);
      return;
    }

    const parsed = extractJSONFromResponse(text);
    if (parsed && !Array.isArray(parsed)) {
      setProfile(parsed);
    } else {
      console.error('[CharacterDetailsPanel] Failed to parse:', text?.substring(0, 200));
      showError("Failed to parse character analysis. Please try again.");
    }
  };

  const handleSaveProfile = async () => {
    if (!scriptId || !profile) return;
    setSaving(true);
    try {
      const saved = await api.createCharacter(scriptId, profile);
      setSavedProfiles(prev => ({ ...prev, [profile.name]: saved }));
      setProfile(saved);
      setIsEditing(false);
      showSuccess(`Character "${profile.name}" saved!`);
    } catch (e) {
      showError("Failed to save character profile");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProfile = async () => {
    if (!scriptId || !profile?.id) return;
    try {
      await api.deleteCharacter(scriptId, profile.id.toString());
      const newProfiles = { ...savedProfiles };
      delete newProfiles[profile.name];
      setSavedProfiles(newProfiles);
      setSelectedChar(null);
      setProfile(null);
      showSuccess("Character profile deleted");
    } catch (e) {
      showError("Failed to delete character profile");
    }
  };

  const handleExtractAll = async () => {
    if (!scriptId) return;
    setExtractingAll(true);
    try {
      const result = await api.extractCharacters(scriptId);
      showSuccess(`Extracted ${result.extracted} characters!`);
      await loadSavedProfiles();
    } catch (e) {
      showError("Failed to extract characters");
    } finally {
      setExtractingAll(false);
    }
  };

  const startEditing = () => {
    setEditedProfile(profile ? { ...profile } : null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setEditedProfile(null);
  };

  const saveEditedProfile = async () => {
    if (!editedProfile) return;
    setProfile(editedProfile);
    setIsEditing(false);
    
    // Auto-save if we have scriptId
    if (scriptId) {
      setSaving(true);
      try {
        const saved = await api.createCharacter(scriptId, editedProfile);
        setSavedProfiles(prev => ({ ...prev, [editedProfile.name]: saved }));
        setProfile(saved);
        showSuccess(`Character "${editedProfile.name}" updated!`);
      } catch (e) {
        showError("Failed to save changes");
      } finally {
        setSaving(false);
      }
    }
  };

  if (characters.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-6 text-center">
        <Users size={32} className="text-muted-foreground mb-2" />
        <p className="text-sm text-muted-foreground">No characters in script yet.</p>
      </div>
    );
  }

  if (!selectedChar) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users size={16} className="text-orange-500" />
            <h3 className="text-xs font-black uppercase tracking-widest">Characters</h3>
          </div>
          {scriptId && (
            <Button 
              size="sm" 
              variant="outline" 
              onClick={handleExtractAll} 
              disabled={extractingAll}
              className="h-7 text-xs gap-1.5"
            >
              {extractingAll ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
              {extractingAll ? 'Extracting...' : 'Extract All'}
            </Button>
          )}
        </div>
        
        <p className="text-xs text-muted-foreground">
          {loadingProfiles ? 'Loading saved profiles...' : 'Select a character to view/edit their details:'}
        </p>
        
        <div className="space-y-2">
          {characters.map(name => (
            <button
              key={name}
              className="w-full text-left p-3 rounded-lg border hover:bg-muted/50 transition-colors flex items-center gap-3"
              onClick={() => analyzeCharacter(name)}
            >
              <div className="h-9 w-9 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center text-xs font-bold text-orange-700 dark:text-orange-400">
                {name.substring(0, 2)}
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-sm font-semibold block truncate">{name}</span>
                {savedProfiles[name] && (
                  <p className="text-[10px] text-muted-foreground truncate">
                    {savedProfiles[name].role} • {savedProfiles[name].motivation?.substring(0, 30)}...
                  </p>
                )}
              </div>
              {savedProfiles[name] && (
                <Badge variant="outline" className="text-[9px] text-green-600 border-green-200">Saved</Badge>
              )}
            </button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={() => { setSelectedChar(null); setProfile(null); setIsEditing(false); }}>
          <ArrowLeft size={14} />
        </Button>
        <div className="h-8 w-8 rounded-full bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center text-xs font-bold text-orange-700 dark:text-orange-400">
          {selectedChar.substring(0, 2)}
        </div>
        <h3 className="text-xs font-black uppercase tracking-widest flex-1">{selectedChar}</h3>
        {profile && !isEditing && (
          <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={startEditing}>
            <Edit3 size={12} />
          </Button>
        )}
      </div>

      {analyzing && (
        <div className="flex items-center justify-center py-12">
          <Loader2 size={24} className="animate-spin text-muted-foreground" />
        </div>
      )}

      {profile && !analyzing && (
        <ScrollArea className="max-h-[500px]">
          <div className="space-y-4">
            {isEditing ? (
              // Edit mode
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-[10px]">Role</Label>
                    <Select value={editedProfile?.role || 'Supporting'} onValueChange={(v) => setEditedProfile(prev => prev ? { ...prev, role: v } : null)}>
                      <SelectTrigger className="h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Protagonist">Protagonist</SelectItem>
                        <SelectItem value="Antagonist">Antagonist</SelectItem>
                        <SelectItem value="Supporting">Supporting</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px]">Age</Label>
                    <Input 
                      value={editedProfile?.age || ''} 
                      onChange={(e) => setEditedProfile(prev => prev ? { ...prev, age: e.target.value } : null)}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label className="text-[10px]">Nationality</Label>
                    <Input 
                      value={editedProfile?.nationality || ''} 
                      onChange={(e) => setEditedProfile(prev => prev ? { ...prev, nationality: e.target.value } : null)}
                      className="h-8 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[10px]">Skin Tone</Label>
                    <Input 
                      value={editedProfile?.skin_tone || ''} 
                      onChange={(e) => setEditedProfile(prev => prev ? { ...prev, skin_tone: e.target.value } : null)}
                      className="h-8 text-xs"
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px]">Motivation</Label>
                  <Textarea 
                    value={editedProfile?.motivation || ''} 
                    onChange={(e) => setEditedProfile(prev => prev ? { ...prev, motivation: e.target.value } : null)}
                    className="min-h-[60px] text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px] flex items-center gap-1"><MapPin size={10} /> Scene Setting</Label>
                  <Input 
                    value={editedProfile?.setting || ''} 
                    onChange={(e) => setEditedProfile(prev => prev ? { ...prev, setting: e.target.value } : null)}
                    className="h-8 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px]">Backstory</Label>
                  <Textarea 
                    value={editedProfile?.backstory || ''} 
                    onChange={(e) => setEditedProfile(prev => prev ? { ...prev, backstory: e.target.value } : null)}
                    className="min-h-[60px] text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px]">Personality</Label>
                  <Textarea 
                    value={editedProfile?.personality || ''} 
                    onChange={(e) => setEditedProfile(prev => prev ? { ...prev, personality: e.target.value } : null)}
                    className="min-h-[40px] text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-[10px]">Physical Description</Label>
                  <Textarea 
                    value={editedProfile?.physical_description || ''} 
                    onChange={(e) => setEditedProfile(prev => prev ? { ...prev, physical_description: e.target.value } : null)}
                    className="min-h-[40px] text-xs"
                  />
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={cancelEditing} className="flex-1 h-8 text-xs">Cancel</Button>
                  <Button size="sm" onClick={saveEditedProfile} disabled={saving} className="flex-1 h-8 text-xs gap-1.5">
                    {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                    Save
                  </Button>
                </div>
              </div>
            ) : (
              // View mode
              <>
                <div className="border rounded-lg p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <Sparkles size={12} className="text-orange-500" />
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Role</p>
                  </div>
                  <Badge variant="outline">{profile.role || 'Supporting'}</Badge>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="border rounded-lg p-3">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Age</p>
                    <p className="text-sm font-semibold">{profile.age || '—'}</p>
                  </div>
                  <div className="border rounded-lg p-3">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Nationality</p>
                    <p className="text-xs">{profile.nationality || '—'}</p>
                  </div>
                </div>

                {profile.skin_tone && (
                  <div className="border rounded-lg p-3">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Skin Tone</p>
                    <p className="text-xs">{profile.skin_tone}</p>
                  </div>
                )}

                <div className="border rounded-lg p-3 space-y-2">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Motivation</p>
                  <p className="text-xs">{profile.motivation || 'Not specified'}</p>
                </div>

                {profile.setting && (
                  <div className="border rounded-lg p-3 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1">
                      <MapPin size={10} /> Scene Setting
                    </p>
                    <p className="text-xs">{profile.setting}</p>
                  </div>
                )}

                {profile.backstory && (
                  <div className="border rounded-lg p-3 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Backstory</p>
                    <p className="text-xs">{profile.backstory}</p>
                  </div>
                )}

                {profile.personality && (
                  <div className="border rounded-lg p-3 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Personality</p>
                    <p className="text-xs">{profile.personality}</p>
                  </div>
                )}

                {profile.physical_description && (
                  <div className="border rounded-lg p-3 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Physical Description</p>
                    <p className="text-xs">{profile.physical_description}</p>
                  </div>
                )}

                {profile.actor_comparison && (
                  <div className="border rounded-lg p-3 space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Actor Comparison</p>
                    <p className="text-xs italic">{profile.actor_comparison}</p>
                  </div>
                )}

                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 h-8 text-xs gap-1.5"
                    onClick={() => analyzeCharacter(selectedChar)}
                  >
                    <RefreshCw size={12} />
                    Re-analyze
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 h-8 text-xs gap-1.5"
                    onClick={startEditing}
                  >
                    <Edit3 size={12} />
                    Add / Edit Details
                  </Button>
                  {scriptId && !savedProfiles[profile.name] && (
                    <Button
                      size="sm"
                      className="flex-1 h-8 text-xs gap-1.5"
                      onClick={handleSaveProfile}
                      disabled={saving}
                    >
                      {saving ? <Loader2 size={12} className="animate-spin" /> : <Save size={12} />}
                      Save Profile
                    </Button>
                  )}
                  {scriptId && savedProfiles[profile.name]?.id && (
                    <Button
                      size="sm"
                      variant="destructive"
                      className="h-8 text-xs gap-1.5"
                      onClick={handleDeleteProfile}
                    >
                      <Trash2 size={12} />
                    </Button>
                  )}
                </div>
              </>
            )}
          </div>
        </ScrollArea>
      )}
    </div>
  );
};

export default CharacterDetailsPanel;
