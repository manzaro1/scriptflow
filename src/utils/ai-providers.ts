/**
 * AI Provider Configuration
 * Supports open and free AI models — no proprietary provider restrictions.
 */

export type AIProvider = 'server' | 'gemini' | 'custom' | 'k2horizon' | 'nvidia';

export interface AIProviderConfig {
  provider: AIProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;  // For custom providers
}

export interface ProviderInfo {
  id: AIProvider;
  name: string;
  description: string;
  defaultModel: string;
  models: string[];
  baseUrl?: string;
  requiresApiKey: boolean;
}

export const AI_PROVIDERS: ProviderInfo[] = [
  {
    id: 'server',
    name: 'ScriptFlow AI',
    description: 'Built-in AI — no API key needed',
    defaultModel: '',
    models: [],
    requiresApiKey: false,
  },
  {
    id: 'nvidia',
    name: 'NVIDIA NIM',
    description: 'NVIDIA NIM API with Kimi and Qwen models',
    defaultModel: 'moonshotai/kimi-k2.5',
    models: ['moonshotai/kimi-k2.5', 'qwen/qwen3.5-122b-a10b', 'meta/llama-3.1-405b-instruct', 'meta/llama-3.1-70b-instruct'],
    baseUrl: 'https://integrate.api.nvidia.com/v1',
    requiresApiKey: true,
  },
  {
    id: 'k2horizon',
    name: 'IFM K2-Horizon',
    description: 'IFM K2-Horizon reasoning model (recent K2)',
    defaultModel: 'IFM/K2-Horizon-375B-A23B',
    models: ['IFM/K2-Horizon-375B-A23B'],
    baseUrl: 'https://api.ifm.ai/v1',
    requiresApiKey: true,
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    description: "Google's Gemini AI models",
    defaultModel: 'gemini-2.0-flash',
    models: ['gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-1.5-pro', 'gemini-1.5-flash'],
    requiresApiKey: true,
  },
  {
    id: 'custom',
    name: 'Custom API',
    description: 'OpenAI-compatible custom API (Ollama, LM Studio, etc.)',
    defaultModel: 'llama3',
    models: [],
    requiresApiKey: false,
  },
];

/**
 * Get provider info by provider ID
 */
export const getProviderInfo = (provider: AIProvider): ProviderInfo | undefined => {
  return AI_PROVIDERS.find(p => p.id === provider);
};

/**
 * Default AI configuration
 */
export const DEFAULT_AI_CONFIG: AIProviderConfig = {
  provider: 'server',
  apiKey: '',
  model: '',
};

/**
 * Load AI configuration.
 *
 * ScriptFlow now ships a single built-in AI ("ScriptFlow AI") that runs
 * server-side, so API keys never touch the browser. Any legacy provider
 * config saved by older versions (k2think/k2horizon, nvidia, gemini) is ignored and routed to the server. A custom OpenAI-compatible
 * endpoint is still honoured for self-hosters.
 */
export const loadAIConfig = (): AIProviderConfig => {
  try {
    const saved = localStorage.getItem('ai_provider_config');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed?.provider === 'custom' && parsed.baseUrl) {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed to load AI config:', e);
  }
  return { provider: 'server', apiKey: '', model: '' };
};

/**
 * Save AI configuration to localStorage
 */
export const saveAIConfig = (config: AIProviderConfig): void => {
  try {
    localStorage.setItem('ai_provider_config', JSON.stringify(config));
  } catch (e) {
    console.error('Failed to save AI config:', e);
  }
};

/**
 * Check if user has a valid API key for any provider
 */
export const hasAIKey = async (provider: AIProvider): Promise<boolean> => {
  if (provider === 'server') return true;

  const config = loadAIConfig();

  if (provider === 'custom') {
    // Custom provider doesn't require API key, just base URL
    return !!config.baseUrl;
  }

  return !!config.apiKey;
};

/**
 * Test API key for a provider
 */
export const testAPIKey = async (
  provider: AIProvider, 
  apiKey: string, 
  baseUrl?: string
): Promise<boolean> => {
  try {
    switch (provider) {
      case 'gemini': {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: 'Reply with OK.' }] }],
            }),
          }
        );
        return res.ok;
      }
      
      case 'custom': {
        if (!baseUrl) return false;
        const res = await fetch(`${baseUrl}/models`, {
          headers: apiKey ? { 'Authorization': `Bearer ${apiKey}` } : {},
        });
        return res.ok;
      }
      
      default:
        return false;
    }
  } catch {
    return false;
  }
};
