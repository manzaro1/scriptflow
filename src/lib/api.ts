// Local API client to replace Supabase
// Same-origin in production (API serves the built frontend); localhost API in dev
// Delegates CRUD to desktopAPI for hybrid online/offline support
import { desktopAPI, type Script as DesktopScript, type Scene as DesktopScene, type Character as DesktopCharacter } from './desktop-api';

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:3001' : '');

export interface User {
  id: string;
  email: string;
  full_name?: string;
  country?: string;
  profession?: string;
  profile_complete?: number;
  marketing_consent?: number | boolean;
  is_admin?: number;
  is_paid?: number;
  is_owner?: number;
}

export interface Plan {
  id: string;
  name: string;
  description: string;
  price_monthly_mwk: number;
  price_yearly_mwk: number;
  price_monthly_usd: number;
  price_yearly_usd: number;
  currency: string;
  features: any;
  featureList: string[];
  limitations: string[];
}

export interface Subscription {
  id: string;
  user_id: string;
  plan_id: string;
  status: string;
  billing_cycle: string;
  current_period_start: string;
  current_period_end: string;
  cancelled_at: string | null;
  name: string;
  description: string;
  features: any;
  featureList: string[];
  limitations: string[];
  price_monthly_mwk: number;
  price_yearly_mwk: number;
  price_monthly_usd: number;
  price_yearly_usd: number;
}

export interface Script {
  id: string;
  user_id: string;
  title: string;
  author?: string;
  content: string; // JSON string
  created_at: string;
  updated_at: string;
  status?: string;
  genre?: string;
  tags?: string[];
  template_id?: string;
}

export interface Collaborator {
  id: number;
  script_id: string;
  email: string;
  role: 'editor' | 'viewer';
  status: 'active' | 'pending';
  created_at: string;
  script_title?: string;
}

export interface CharacterProfile {
  id?: number;
  script_id?: string;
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
  created_at?: string;
  updated_at?: string;
}

class APIClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('auth_token', token);
    } else {
      localStorage.removeItem('auth_token');
    }
  }

  getToken(): string | null {
    if (!this.token) {
      this.token = localStorage.getItem('auth_token');
    }
    return this.token;
  }

  async fetch(path: string, options: RequestInit = {}): Promise<Response> {
    const url = `${API_URL}${path}`;
    const headers = new Headers(options.headers);
    if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');

    const token = this.getToken();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(url, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      const isCredentialAttempt =
        path.startsWith('/api/auth/signin') ||
        path.startsWith('/api/auth/signup') ||
        path.startsWith('/api/auth/google') ||
        path.startsWith('/api/auth/user');
      if (!isCredentialAttempt) {
        this.setToken(null);
        if (window.location.pathname !== '/login' && window.location.pathname !== '/auth') {
          window.location.href = '/login';
        }
      }
    }

    return response;
  }


  // Auth — delegate to desktopAPI (hybrid online=web, offline=local)
  async signUp(email: string, password: string): Promise<{ user: User; token: string }> {
    const res = await desktopAPI.register({ email, password, name: email });
    this.setToken(res.token);
    return {
      user: {
        id: res.user.id,
        email: res.user.email,
        full_name: res.user.name,
        country: undefined,
        profession: undefined,
        profile_complete: undefined,
        is_admin: undefined,
        is_paid: undefined,
        is_owner: undefined,
      },
      token: res.token,
    };
  }

  async signIn(email: string, password: string): Promise<{ user: User; token: string }> {
    const res = await desktopAPI.login({ email, password });
    this.setToken(res.token);
    return {
      user: {
        id: res.user.id,
        email: res.user.email,
        full_name: res.user.name,
        country: undefined,
        profession: undefined,
        profile_complete: undefined,
        is_admin: undefined,
        is_paid: undefined,
        is_owner: undefined,
      },
      token: res.token,
    };
  }

  async signInWithGoogle(credential: string): Promise<{ user: User; token: string }> {
    // Google auth requires server (web only)
    const res = await this.fetch('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ credential }),
    });
    if (!res.ok) throw new Error('Google sign-in failed');
    const data = await res.json();
    this.setToken(data.token);
    return data;
  }

  async signOut(): Promise<void> {
    await desktopAPI.logout();
    this.setToken(null);
  }

  async getUser(): Promise<User> {
    const res = await desktopAPI.validateToken();
    if (!res) throw new Error('Not authenticated');
    const stored = await desktopAPI.getStoredAuth();
    if (!stored) throw new Error('Not authenticated');
    return {
      id: stored.user.id,
      email: stored.user.email,
      full_name: stored.user.name,
      country: undefined,
      profession: undefined,
      profile_complete: undefined,
      is_admin: undefined,
      is_paid: undefined,
      is_owner: undefined,
    };
  }

  // Scripts — delegate to desktopAPI (hybrid online=web, offline=local)
  async getScripts(): Promise<Script[]> {
    const data = await desktopAPI.getScripts();
    return data.map((s: DesktopScript) => ({
      id: s.id,
      user_id: s.user_id,
      title: s.title,
      author: undefined,
      content: s.content,
      created_at: s.created_at,
      updated_at: s.updated_at,
      status: s.status,
      genre: s.genre,
      tags: undefined,
    }));
  }

  async getScript(id: string): Promise<Script> {
    const s = await desktopAPI.getScript(id);
    if (!s) throw new Error('Script not found');
    return {
      id: s.id,
      user_id: s.user_id,
      title: s.title,
      author: undefined,
      content: s.content,
      created_at: s.created_at,
      updated_at: s.updated_at,
      status: s.status,
      genre: s.genre,
      tags: undefined,
      template_id: (s as DesktopScript & { template_id?: string }).template_id,
    };
  }

  async createScript(script: { title: string; author?: string; content?: any[]; genre?: string; status?: string; template_id?: string }): Promise<Script> {
    const s = await desktopAPI.createScript({
      title: script.title,
      logline: undefined,
      genre: script.genre,
      format: 'fountain',
      template_id: script.template_id,
    });
    return {
      id: s.id,
      user_id: s.user_id,
      title: s.title,
      author: undefined,
      content: s.content,
      created_at: s.created_at,
      updated_at: s.updated_at,
      status: s.status,
      genre: s.genre,
      tags: undefined,
      template_id: (s as DesktopScript & { template_id?: string }).template_id,
    };
  }

  async updateScript(id: string, updates: { title?: string; author?: string; content?: any[]; genre?: string; status?: string; tags?: string[]; template_id?: string }): Promise<void> {
    await desktopAPI.updateScript(id, {
      title: updates.title,
      logline: undefined,
      genre: updates.genre,
      content: updates.content,
      status: updates.status,
      template_id: updates.template_id,
    });
  }

  async applyTemplate(id: string, template_id: string): Promise<void> {
    const res = await this.fetch(`/api/scripts/${id}/apply-template`, {
      method: 'POST',
      body: JSON.stringify({ template_id }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to apply template' }));
      throw new Error(err.error || 'Failed to apply template');
    }
  }

  async bulkScripts(ids: string[], action: 'archive' | 'unarchive' | 'delete' | 'add_tag' | 'remove_tag' | 'set_status', extra: { tag?: string; status?: string } = {}): Promise<{ processed: number }> {
    // Bulk ops require server (web only)
    const res = await fetch(`${API_URL}/api/scripts/bulk`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.getToken()}`,
      },
      body: JSON.stringify({ ids, action, ...extra }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Bulk action failed' }));
      throw new Error(err.error || 'Bulk action failed');
    }
    return res.json();
  }

  async deleteScript(id: string): Promise<void> {
    await desktopAPI.deleteScript(id);
  }

  async emailScriptBackup(id: string): Promise<{ success: boolean; email?: string; error?: string }> {
    const res = await this.fetch(`/api/scripts/${id}/email-backup`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to email backup');
    return data;
  }

  async emailAllScriptsBackup(): Promise<{ success: boolean; sent?: number; total?: number; email?: string; error?: string; failed?: any[] }> {
    const res = await this.fetch('/api/scripts/email-backup-all', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to email backups');
    return data;
  }

  // Collaborators
  async addCollaborator(scriptId: string, email: string, role: 'editor' | 'viewer'): Promise<void> {
    const res = await this.fetch(`/api/scripts/${scriptId}/collaborators`, {
      method: 'POST',
      body: JSON.stringify({ email, role }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to add collaborator' }));
      throw new Error(err.error || 'Failed to add collaborator');
    }
  }

  async getScriptCollaborators(scriptId: string): Promise<any[]> {
    const res = await this.fetch(`/api/scripts/${scriptId}/collaborators`);
    if (!res.ok) throw new Error('Failed to fetch collaborators');
    return res.json();
  }

  async updateCollaboratorRole(scriptId: string, collabId: string, role: string): Promise<void> {
    const res = await this.fetch(`/api/scripts/${scriptId}/collaborators/${collabId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
    if (!res.ok) throw new Error('Failed to update role');
  }

  async removeCollaborator(scriptId: string, collabId: string): Promise<void> {
    const res = await this.fetch(`/api/scripts/${scriptId}/collaborators/${collabId}`, {
      method: 'DELETE',
    });
    if (!res.ok) throw new Error('Failed to remove collaborator');
  }

  // All collaborators across user's scripts (for Teams tab)
  async getAllCollaborators(): Promise<any[]> {
    const res = await this.fetch('/api/collaborators');
    if (!res.ok) throw new Error('Failed to fetch collaborators');
    return res.json();
  }

  async getCollaboratorCount(): Promise<number> {
    const res = await this.fetch('/api/collaborators/count');
    if (!res.ok) return 0;
    const data = await res.json();
    return data.count || 0;
  }

  // Characters — delegate to desktopAPI (hybrid online=web, offline=local)
  async getCharacters(scriptId: string): Promise<CharacterProfile[]> {
    const data = await desktopAPI.getCharacters(scriptId);
    return data.map((c: DesktopCharacter) => ({
      id: Number(c.id),
      script_id: c.script_id,
      name: c.name,
      role: '',
      age: undefined,
      nationality: undefined,
      skin_tone: undefined,
      motivation: undefined,
      setting: undefined,
      backstory: c.backstory,
      personality: c.personality,
      physical_description: undefined,
      actor_comparison: undefined,
      created_at: c.created_at,
      updated_at: c.updated_at,
    }));
  }

  async createCharacter(scriptId: string, profile: CharacterProfile): Promise<CharacterProfile> {
    const c = await desktopAPI.createCharacter({
      script_id: scriptId,
      name: profile.name,
      description: profile.backstory,
      personality: profile.personality,
      backstory: undefined,
      voice_notes: undefined,
      is_main: false,
    });
    return {
      id: Number(c.id),
      script_id: c.script_id,
      name: c.name,
      role: '',
      age: undefined,
      nationality: undefined,
      skin_tone: undefined,
      motivation: undefined,
      setting: undefined,
      backstory: c.backstory,
      personality: c.personality,
      physical_description: undefined,
      actor_comparison: undefined,
      created_at: c.created_at,
      updated_at: c.updated_at,
    };
  }

  async deleteCharacter(scriptId: string, characterId: string): Promise<void> {
    await desktopAPI.deleteCharacter(characterId);
  }

  async extractCharacters(scriptId: string): Promise<{ extracted: number; characters?: CharacterProfile[] }> {
    const res = await this.fetch(`/api/scripts/${scriptId}/characters/extract`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to extract characters' }));
      throw new Error(err.error || 'Failed to extract characters');
    }
    return res.json();
  }

  // Activity feed
  async getActivity(limit = 30): Promise<any[]> {
    const res = await this.fetch(`/api/activity?limit=${limit}`);
    if (!res.ok) return [];
    return res.json();
  }

  async updateProfile(data: { full_name?: string; country?: string; profession?: string; marketing_consent?: number | boolean }): Promise<User> {
    const res = await this.fetch('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error('Failed to update profile');
    const result = await res.json();
    return result.user || result;
  }

  // AI Endpoints
  // Two call styles are supported:
  //  - aiChat({ messages, max_tokens, temperature }) -> raw completion data
  //  - aiChat(scriptId, prompt) -> response string
  async aiChat(
    scriptIdOrOptions: string | { messages: any[]; max_tokens?: number; temperature?: number; model?: string },
    prompt?: string
  ): Promise<any> {
    if (scriptIdOrOptions && typeof scriptIdOrOptions === 'object') {
      const res = await this.fetch('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify(scriptIdOrOptions),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `AI request failed (${res.status})`);
      }
      return res.json();
    }

    const res = await this.fetch('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({
        scriptId: scriptIdOrOptions || undefined,
        messages: [{ role: 'user', content: prompt || '' }],
        tool: 'general',
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `AI request failed (${res.status})`);
    }
    const data = await res.json();
    return data.choices?.[0]?.message?.content || data.response || data.text || '';
  }

  private async aiFunction(fn: string, payload: Record<string, any>): Promise<string> {
    const res = await this.fetch(`/api/ai/${fn}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `AI request failed (${res.status})`);
    }
    const data = await res.json();
    return data.response || data.text || data.suggestion || '';
  }

  async aiCharacterChat(scriptId: string, prompt: string): Promise<string> {
    return this.aiFunction('character-chat', { scriptId, prompt, userMessage: prompt });
  }

  async aiDialoguePolish(scriptId: string, prompt: string): Promise<string> {
    return this.aiFunction('dialogue-polish', { scriptId, prompt });
  }

  async aiCoverageReport(scriptId: string): Promise<string> {
    return this.aiFunction('coverage', { scriptId });
  }

  async aiBrainstorm(prompt: string): Promise<string> {
    return this.aiFunction('brainstorm', { prompt, messages: [{ role: 'user', content: prompt }] });
  }

  async brainstormChat(
    messages: { role: string; content: string }[]
  ): Promise<{ response: string; idea: any | null }> {
    const res = await this.fetch('/api/brainstorm', {
      method: 'POST',
      body: JSON.stringify({ messages }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Brainstorm request failed (${res.status})`);
    }
    return res.json();
  }

  // Telegram
  async getTelegramStatus(): Promise<{ linked: boolean; username?: string | null }> {
    const res = await this.fetch('/api/telegram/status');
    if (!res.ok) throw new Error('Failed to fetch Telegram status');
    return res.json();
  }

  async linkTelegram(code: string): Promise<{ success: boolean; username?: string }> {
    const res = await this.fetch('/api/telegram/verify', {
      method: 'POST',
      body: JSON.stringify({ code }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to link Telegram');
    }
    return res.json();
  }

  async unlinkTelegram(): Promise<void> {
    const res = await this.fetch('/api/telegram/unlink', { method: 'POST' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to unlink Telegram');
    }
  }

  // Email invitation
  async sendEmailInvite(email: string, scriptTitle: string, role: string, scriptId: string): Promise<void> {
    const origin = window.location.origin;
    const res = await this.fetch('/api/email/send', {
      method: 'POST',
      body: JSON.stringify({
        to: email,
        subject: `ScriptFlow Invitation: "${scriptTitle}"`,
        text: `Hi,\n\nYou've been invited to ${role} the screenplay "${scriptTitle}" on ScriptFlow.\n\nOpen the script: ${origin}/editor?id=${scriptId}\n\nIf you don't have a ScriptFlow account, create one at ${origin}\n\nBest,\nScriptFlow Team`,
      }),
    });
    if (!res.ok) throw new Error('Failed to send invitation email');
  }

  // Payments
  async getPlans(): Promise<Plan[]> {
    const res = await this.fetch('/api/payments/plans');
    if (!res.ok) throw new Error('Failed to fetch plans');
    return res.json();
  }

  async getSubscription(): Promise<Subscription> {
    const res = await this.fetch('/api/payments/subscription');
    if (!res.ok) throw new Error('Failed to fetch subscription');
    return res.json();
  }

  async getUsage(): Promise<any> {
    const res = await this.fetch('/api/payments/usage');
    if (!res.ok) throw new Error('Failed to fetch usage');
    return res.json();
  }

  async initiatePayment(planId: string, billingCycle: 'monthly' | 'yearly'): Promise<any> {
    const res = await this.fetch('/api/payments/initiate', {
      method: 'POST',
      body: JSON.stringify({ planId, billingCycle }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to initiate payment' }));
      throw new Error(err.error || 'Failed to initiate payment');
    }
    return res.json();
  }

  async verifyPayment(txRef: string): Promise<any> {
    const res = await this.fetch(`/api/payments/verify/${txRef}`);
    if (!res.ok) throw new Error('Failed to verify payment');
    return res.json();
  }

  async getPaymentHistory(): Promise<any[]> {
    const res = await this.fetch('/api/payments/history');
    if (!res.ok) return [];
    return res.json();
  }

  async cancelSubscription(): Promise<void> {
    const res = await this.fetch('/api/payments/cancel', { method: 'POST' });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Failed to cancel subscription' }));
      throw new Error(err.error || 'Failed to cancel subscription');
    }
  }

  // Global AI model (admin)
  async getGlobalModel(): Promise<{ model: string }> {
    const res = await this.fetch('/api/admin/ai-model');
    if (!res.ok) throw new Error('Not authorized');
    const data = await res.json();
    const p = data.provider || 'k2-horizon';
    // normalize legacy provider ids
    if (p === 'k2think' || p === 'k2-think') return { model: 'k2-horizon' };
    return { model: p };
  }

  async setGlobalModel(provider: string): Promise<void> {
    const res = await this.fetch('/api/admin/ai-model', {
      method: 'PUT',
      body: JSON.stringify({ provider }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Failed to update model');
    }
  }

  async aiSceneRewrite(scriptId: string, prompt: string): Promise<string> {
    return this.aiFunction('scene-rewrite', { scriptId, prompt });
  }

  async aiCharacterArc(scriptId: string, prompt: string): Promise<string> {
    return this.aiFunction('character-arc', { scriptId, prompt });
  }

  // Jev decision helper — proxied through the backend so EXPERIENTIAL_API_KEY
  // stays server-side. Jev is a decision aid, not a chat model.
  async jevDecide(
    state: string,
    questions: Record<string, { type: string; instructions: string; criteria: any }>,
    scriptId?: string,
  ): Promise<{ answers: any; usage: any }> {
    const res = await this.fetch('/api/ai/jev', {
      method: 'POST',
      body: JSON.stringify({ state, questions, scriptId }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || `Jev request failed (${res.status})`);
    }
    return res.json();
  }
}

export const api = new APIClient();
