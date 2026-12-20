import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

export interface Script {
  id: string;
  user_id: string;
  title: string;
  logline?: string;
  genre?: string;
  format: string;
  content: string;
  page_count: number;
  status: string;
  is_public: boolean;
  settings: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  synced_at?: string;
  sync_status: 'synced' | 'pending' | 'conflict' | 'error';
  version: number;
}

export interface Scene {
  id: string;
  script_id: string;
  scene_number: number;
  heading: string;
  location: string;
  time_of_day: string;
  content: string;
  page_start?: number;
  page_end?: number;
  created_at: string;
  updated_at: string;
  synced_at?: string;
  sync_status: 'synced' | 'pending' | 'conflict' | 'error';
  version: number;
}

export interface Character {
  id: string;
  script_id: string;
  name: string;
  description?: string;
  personality?: string;
  backstory?: string;
  voice_notes?: string;
  is_main: boolean;
  created_at: string;
  updated_at: string;
  synced_at?: string;
  sync_status: 'synced' | 'pending' | 'conflict' | 'error';
  version: number;
}

export interface SyncStatus {
  last_sync?: string;
  pending_count: number;
  conflict_count: number;
  error_count: number;
  is_online: boolean;
  is_syncing: boolean;
}

export interface CreateScriptRequest {
  title: string;
  logline?: string;
  genre?: string;
  format?: string;
  template_id?: string;
}

export interface UpdateScriptRequest {
  title?: string;
  logline?: string;
  genre?: string;
  content?: string | any[];
  status?: string;
  settings?: Record<string, unknown>;
  template_id?: string;
}

export interface CreateSceneRequest {
  script_id: string;
  scene_number: number;
  heading: string;
  location: string;
  time_of_day: string;
  content: string;
}

export interface UpdateSceneRequest {
  heading?: string;
  location?: string;
  time_of_day?: string;
  content?: string;
}

export interface CreateCharacterRequest {
  script_id: string;
  name: string;
  description?: string;
  personality?: string;
  backstory?: string;
  voice_notes?: string;
  is_main?: boolean;
}

export interface UpdateCharacterRequest {
  name?: string;
  description?: string;
  personality?: string;
  backstory?: string;
  voice_notes?: string;
  is_main?: boolean;
}

export type ExportFormat = 'fountain' | 'pdf' | 'json' | 'fdx';

export interface AuthUser {
  id: string;
  email: string;
  name?: string;
  avatar_url?: string;
  plan: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

export interface ApiKeyRequest {
  key: string;
}

export interface ExportScriptRequest {
  script_id: string;
  format: ExportFormat;
}

const isTauri = () => {
  return typeof window !== 'undefined' && '__TAURI__' in window;
};

class DesktopAPI {
  private isDesktop: boolean;
  private syncListeners: Map<string, (status: SyncStatus) => void> = new Map();
  private onlineStatus: boolean = true;

  constructor() {
    this.isDesktop = isTauri();
    if (this.isDesktop) {
      this.setupSyncListeners();
    }
  }

  private authHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = localStorage.getItem('auth_token');
    if (token) headers['Authorization'] = `Bearer ${token}`;
    return headers;
  }

  private webFetch(path: string, options: RequestInit = {}): Promise<Response> {
    const { headers, ...rest } = options;
    return fetch(path, {
      ...rest,
      headers: { ...this.authHeaders(), ...(headers as Record<string, string> | undefined) },
    });
  }

  private async setupSyncListeners() {
    try {
      await listen('sync-status-changed', (event) => {
        const status = event.payload as SyncStatus;
        this.syncListeners.forEach((callback) => callback(status));
      });
    } catch (e) {
      console.warn('Failed to setup sync listeners:', e);
    }
  }

  onSyncStatusChange(callback: (status: SyncStatus) => void): () => void {
    const id = Math.random().toString(36).substr(2, 9);
    this.syncListeners.set(id, callback);
    return () => this.syncListeners.delete(id);
  }

  async getScripts(): Promise<Script[]> {
    if (this.isDesktop) {
      return await invoke('get_scripts');
    }
    const res = await this.webFetch('/api/scripts');
    return res.json();
  }

  async getScript(id: string): Promise<Script | null> {
    if (this.isDesktop) {
      return await invoke('get_script', { id });
    }
    const res = await this.webFetch(`/api/scripts/${id}`);
    if (!res.ok) return null;
    return res.json();
  }

  async createScript(request: CreateScriptRequest): Promise<Script> {
    if (this.isDesktop) {
      return await invoke('create_script', { request });
    }
    const res = await this.webFetch('/api/scripts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({} as any));
      const error: any = new Error(err.error || 'Failed to create script');
      error.code = err.code;
      error.upgradeUrl = err.upgradeUrl;
      throw error;
    }
    return res.json();
  }
  async updateScript(id: string, request: UpdateScriptRequest): Promise<Script> {
    if (this.isDesktop) {
      return await invoke('update_script', { id, request });
    }
    const res = await this.webFetch(`/api/scripts/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    return res.json();
  }
  async deleteScript(id: string): Promise<void> {
    if (this.isDesktop) {
      return await invoke('delete_script', { id });
    }
    await this.webFetch(`/api/scripts/${id}`, { method: 'DELETE' });
  }

  async getScenes(scriptId: string): Promise<Scene[]> {
    if (this.isDesktop) {
      return await invoke('get_scenes', { script_id: scriptId });
    }
    const res = await this.webFetch(`/api/scripts/${scriptId}/scenes`);
    return res.json();
  }

  async createScene(request: CreateSceneRequest): Promise<Scene> {
    if (this.isDesktop) {
      return await invoke('create_scene', { request });
    }
    const res = await this.webFetch(`/api/scripts/${request.script_id}/scenes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    return res.json();
  }

  async updateScene(id: string, request: UpdateSceneRequest): Promise<Scene> {
    if (this.isDesktop) {
      return await invoke('update_scene', { id, request });
    }
    const res = await this.webFetch(`/api/scenes/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    return res.json();
  }

  async deleteScene(id: string): Promise<void> {
    if (this.isDesktop) {
      return await invoke('delete_scene', { id });
    }
    await this.webFetch(`/api/scenes/${id}`, { method: 'DELETE' });
  }

  async getCharacters(scriptId: string): Promise<Character[]> {
    if (this.isDesktop) {
      return await invoke('get_characters', { script_id: scriptId });
    }
    const res = await this.webFetch(`/api/scripts/${scriptId}/characters`);
    return res.json();
  }

  async createCharacter(request: CreateCharacterRequest): Promise<Character> {
    if (this.isDesktop) {
      return await invoke('create_character', { request });
    }
    const res = await this.webFetch(`/api/scripts/${request.script_id}/characters`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    return res.json();
  }

  async updateCharacter(id: string, request: UpdateCharacterRequest): Promise<Character> {
    if (this.isDesktop) {
      return await invoke('update_character', { id, request });
    }
    const res = await this.webFetch(`/api/characters/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    return res.json();
  }

  async deleteCharacter(id: string): Promise<void> {
    if (this.isDesktop) {
      return await invoke('delete_character', { id });
    }
    await this.webFetch(`/api/characters/${id}`, { method: 'DELETE' });
  }

  async syncNow(): Promise<SyncStatus> {
    if (this.isDesktop) {
      return await invoke('sync_now');
    }
    // Web version - trigger sync via API
    const res = await this.webFetch('/api/sync', { method: 'POST' });
    return res.json();
  }

  async getSyncStatus(): Promise<SyncStatus> {
    if (this.isDesktop) {
      return await invoke('get_sync_status');
    }
    const res = await this.webFetch('/api/sync/status');
    return res.json();
  }

  async checkOnlineStatus(): Promise<boolean> {
    if (this.isDesktop) {
      this.onlineStatus = await invoke('check_online_status');
      return this.onlineStatus;
    }
    try {
      const res = await this.webFetch('/api/health', { method: 'HEAD' });
      this.onlineStatus = res.ok;
      return this.onlineStatus;
    } catch {
      this.onlineStatus = false;
      return false;
    }
  }

  isOnline(): boolean {
    return this.onlineStatus;
  }

  async exportScript(request: ExportScriptRequest): Promise<string> {
    if (this.isDesktop) {
      return await invoke('export_script', { request });
    }
    const res = await this.webFetch('/api/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    return res.text();
  }

  async importScript(json: string): Promise<Script> {
    if (this.isDesktop) {
      return await invoke('import_script', { json });
    }
    const res = await this.webFetch('/api/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ json }),
    });
    return res.json();
  }

  // Auth methods
  async login(request: LoginRequest): Promise<AuthResponse> {
    if (this.isDesktop) {
      return await invoke('login', { request });
    }
    const res = await this.webFetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    const data = await res.json();
    if (res.ok && data?.token) {
      localStorage.setItem('auth_token', data.token);
      localStorage.setItem('auth_user', JSON.stringify(data.user));
    }
    return data;
  }

  async register(request: RegisterRequest): Promise<AuthResponse> {
    if (this.isDesktop) {
      return await invoke('register', { request });
    }
    const res = await this.webFetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
    });
    const data = await res.json();
    if (res.ok && data?.token) {
      localStorage.setItem('auth_token', data.token);
      localStorage.setItem('auth_user', JSON.stringify(data.user));
    }
    return data;
  }

  async logout(): Promise<void> {
    if (this.isDesktop) {
      return await invoke('logout');
    }
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    await this.webFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
  }

  async getStoredAuth(): Promise<AuthResponse | null> {
    if (this.isDesktop) {
      return await invoke('get_stored_auth');
    }
    // For web, check localStorage or session
    const token = localStorage.getItem('auth_token');
    const userStr = localStorage.getItem('auth_user');
    if (token && userStr) {
      return { token, user: JSON.parse(userStr) };
    }
    return null;
  }

  async setApiKey(request: ApiKeyRequest): Promise<void> {
    if (this.isDesktop) {
      return await invoke('set_api_key', { request });
    }
    localStorage.setItem('api_key', request.key);
  }

  async getApiKey(): Promise<string | null> {
    if (this.isDesktop) {
      return await invoke('get_api_key');
    }
    return localStorage.getItem('api_key');
  }

  async validateToken(): Promise<boolean> {
    if (this.isDesktop) {
      return await invoke('validate_token');
    }
    const token = localStorage.getItem('auth_token');
    if (!token) return false;
    try {
      const res = await this.webFetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}

export const desktopAPI = new DesktopAPI();