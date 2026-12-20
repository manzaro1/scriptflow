import { useState, useEffect, useCallback } from 'react';
import { desktopAPI, Script, Scene, Character, SyncStatus, CreateScriptRequest, UpdateScriptRequest, CreateSceneRequest, UpdateSceneRequest, CreateCharacterRequest, UpdateCharacterRequest, ExportScriptRequest } from '@/lib/desktop-api';

export function useDesktopScripts() {
  const [scripts, setScripts] = useState<Script[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadScripts = useCallback(async () => {
    try {
      setLoading(true);
      const data = await desktopAPI.getScripts();
      setScripts(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load scripts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadScripts();
  }, [loadScripts]);

  const createScript = async (request: CreateScriptRequest) => {
    const script = await desktopAPI.createScript(request);
    setScripts(prev => [script, ...prev]);
    return script;
  };

  const updateScript = async (id: string, request: UpdateScriptRequest) => {
    const script = await desktopAPI.updateScript(id, request);
    setScripts(prev => prev.map(s => s.id === id ? script : s));
    return script;
  };

  const deleteScript = async (id: string) => {
    await desktopAPI.deleteScript(id);
    setScripts(prev => prev.filter(s => s.id !== id));
  };

  return { scripts, loading, error, refetch: loadScripts, createScript, updateScript, deleteScript };
}

export function useDesktopScript(id: string | null) {
  const [script, setScript] = useState<Script | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadScript = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      const data = await desktopAPI.getScript(id);
      setScript(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load script');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadScript();
  }, [loadScript]);

  const updateScript = async (request: UpdateScriptRequest) => {
    if (!script) return;
    const updated = await desktopAPI.updateScript(script.id, request);
    setScript(updated);
    return updated;
  };

  return { script, loading, error, refetch: loadScript, updateScript };
}

export function useDesktopScenes(scriptId: string | null) {
  const [scenes, setScenes] = useState<Scene[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadScenes = useCallback(async () => {
    if (!scriptId) return;
    try {
      setLoading(true);
      const data = await desktopAPI.getScenes(scriptId);
      setScenes(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load scenes');
    } finally {
      setLoading(false);
    }
  }, [scriptId]);

  useEffect(() => {
    loadScenes();
  }, [loadScenes]);

  const createScene = async (request: CreateSceneRequest) => {
    const scene = await desktopAPI.createScene(request);
    setScenes(prev => [...prev, scene].sort((a, b) => a.scene_number - b.scene_number));
    return scene;
  };

  const updateScene = async (id: string, request: UpdateSceneRequest) => {
    const scene = await desktopAPI.updateScene(id, request);
    setScenes(prev => prev.map(s => s.id === id ? scene : s));
    return scene;
  };

  const deleteScene = async (id: string) => {
    await desktopAPI.deleteScene(id);
    setScenes(prev => prev.filter(s => s.id !== id));
  };

  return { scenes, loading, error, refetch: loadScenes, createScene, updateScene, deleteScene };
}

export function useDesktopCharacters(scriptId: string | null) {
  const [characters, setCharacters] = useState<Character[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCharacters = useCallback(async () => {
    if (!scriptId) return;
    try {
      setLoading(true);
      const data = await desktopAPI.getCharacters(scriptId);
      setCharacters(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load characters');
    } finally {
      setLoading(false);
    }
  }, [scriptId]);

  useEffect(() => {
    loadCharacters();
  }, [loadCharacters]);

  const createCharacter = async (request: CreateCharacterRequest) => {
    const character = await desktopAPI.createCharacter(request);
    setCharacters(prev => [...prev, character]);
    return character;
  };

  const updateCharacter = async (id: string, request: UpdateCharacterRequest) => {
    const character = await desktopAPI.updateCharacter(id, request);
    setCharacters(prev => prev.map(c => c.id === id ? character : c));
    return character;
  };

  const deleteCharacter = async (id: string) => {
    await desktopAPI.deleteCharacter(id);
    setCharacters(prev => prev.filter(c => c.id !== id));
  };

  return { characters, loading, error, refetch: loadCharacters, createCharacter, updateCharacter, deleteCharacter };
}

export function useSyncStatus() {
  const [status, setStatus] = useState<SyncStatus>({
    pending_count: 0,
    conflict_count: 0,
    error_count: 0,
    is_online: true,
    is_syncing: false,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const loadStatus = async () => {
      try {
        const data = await desktopAPI.getSyncStatus();
        if (mounted) setStatus(data);
      } catch (e) {
        console.error('Failed to load sync status:', e);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    loadStatus();
    const unsubscribe = desktopAPI.onSyncStatusChange((newStatus) => {
      if (mounted) setStatus(newStatus);
    });

    const interval = setInterval(loadStatus, 30000);

    return () => {
      mounted = false;
      unsubscribe();
      clearInterval(interval);
    };
  }, []);

  const syncNow = async () => {
    setLoading(true);
    try {
      const data = await desktopAPI.syncNow();
      setStatus(data);
    } finally {
      setLoading(false);
    }
  };

  const checkOnline = async () => {
    const online = await desktopAPI.checkOnlineStatus();
    setStatus(prev => ({ ...prev, is_online: online }));
    return online;
  };

  return { status, loading, syncNow, checkOnline };
}

export function useExportImport() {
  const exportScript = async (request: ExportScriptRequest): Promise<string> => {
    return await desktopAPI.exportScript(request);
  };

  const importScript = async (json: string) => {
    return await desktopAPI.importScript(json);
  };

  return { exportScript, importScript };
}