export type AiProviderId =
  | 'gemini'
  | 'openai'
  | 'openrouter'
  | 'anthropic'
  | 'custom';

export interface AiConfig {
  provider: AiProviderId;
  baseUrl: string;
  apiKey: string;
  model: string;
  temperature: number;
}

export interface ProviderPreset {
  id: AiProviderId;
  name: string;
  badge: string;
  defaultBaseUrl: string;
  defaultModel: string;
  suggestedModels: string[];
  requiresApiKey: boolean;
  keyHintEn: string;
  keyHintPt: string;
}

export const AI_PROVIDER_PRESETS: Record<AiProviderId, ProviderPreset> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'Remote BYOK',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-2.5-flash',
    suggestedModels: ['gemini-2.5-flash', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'],
    requiresApiKey: true,
    keyHintEn: 'Get a free API key at aistudio.google.com/apikey',
    keyHintPt: 'Gere uma chave gratuita em aistudio.google.com/apikey',
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    badge: 'Remote BYOK',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    suggestedModels: ['gpt-4o-mini', 'gpt-4.1-mini', 'gpt-4.1-nano'],
    requiresApiKey: true,
    keyHintEn: 'Create an API key at platform.openai.com/api-keys',
    keyHintPt: 'Crie uma chave em platform.openai.com/api-keys',
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    badge: 'Remote BYOK',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'google/gemini-2.5-flash',
    suggestedModels: [
      'google/gemini-2.5-flash',
      'openai/gpt-4o-mini',
      'anthropic/claude-3.5-haiku',
      'meta-llama/llama-3.3-70b-instruct:free',
    ],
    requiresApiKey: true,
    keyHintEn: 'Access 100+ models (including free tiers) at openrouter.ai/keys',
    keyHintPt: 'Acesse 100+ modelos (inclusive gratuitos) em openrouter.ai/keys',
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic Claude',
    badge: 'Remote BYOK',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    defaultModel: 'claude-3-5-haiku-latest',
    suggestedModels: ['claude-3-5-haiku-latest', 'claude-sonnet-4-20250514'],
    requiresApiKey: true,
    keyHintEn: 'Create an API key at console.anthropic.com',
    keyHintPt: 'Crie uma chave em console.anthropic.com',
  },
  custom: {
    id: 'custom',
    name: 'Local / Custom URL',
    badge: 'OpenAI-Compatible',
    defaultBaseUrl: 'http://localhost:11434/v1',
    defaultModel: 'llama3.2',
    suggestedModels: ['llama3.2', 'qwen2.5:7b', 'gemma3', 'mistral'],
    requiresApiKey: false,
    keyHintEn: 'Works with Ollama, LM Studio, vLLM, LocalAI, Groq, DeepSeek, or any OpenAI-compatible URL.',
    keyHintPt: 'Funciona com Ollama, LM Studio, vLLM, LocalAI, Groq, DeepSeek ou qualquer URL compatível com OpenAI.',
  },
};

export const LOCAL_URL_SHORTCUTS = [
  { label: 'LM Studio (/api/v1)', baseUrl: 'http://localhost:1234/api/v1', model: 'local-model' },
  { label: 'LM Studio (/v1)', baseUrl: 'http://localhost:1234/v1', model: 'local-model' },
  { label: 'Ollama', baseUrl: 'http://localhost:11434/v1', model: 'llama3.2' },
  { label: 'vLLM', baseUrl: 'http://localhost:8000/v1', model: 'Qwen/Qwen2.5-7B-Instruct' },
  { label: 'Groq', baseUrl: 'https://api.groq.com/openai/v1', model: 'llama-3.3-70b-versatile' },
  { label: 'DeepSeek', baseUrl: 'https://api.deepseek.com/v1', model: 'deepseek-chat' },
];

export const DEFAULT_AI_CONFIG: AiConfig = {
  provider: 'gemini',
  baseUrl: AI_PROVIDER_PRESETS.gemini.defaultBaseUrl,
  apiKey: '',
  model: AI_PROVIDER_PRESETS.gemini.defaultModel,
  temperature: 0.1,
};

const AI_STORAGE_KEY = 'resume-bank-ai-config-v1';
const LEGACY_AI_STORAGE_KEY = 'cv-maker-ai-config-v1';

export function loadAiConfig(): AiConfig {
  try {
    const raw =
      localStorage.getItem(AI_STORAGE_KEY) || localStorage.getItem(LEGACY_AI_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AiConfig>;
      if (parsed && parsed.provider && parsed.provider in AI_PROVIDER_PRESETS) {
        const preset = AI_PROVIDER_PRESETS[parsed.provider];
        return {
          provider: parsed.provider,
          baseUrl: parsed.baseUrl || preset.defaultBaseUrl,
          apiKey: parsed.apiKey || '',
          model: parsed.model || preset.defaultModel,
          temperature: typeof parsed.temperature === 'number' ? parsed.temperature : 0.1,
        };
      }
    }
  } catch {
    // Ignore corrupt config
  }
  return { ...DEFAULT_AI_CONFIG };
}

export function saveAiConfig(config: AiConfig): void {
  try {
    localStorage.setItem(AI_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore quota errors
  }
}

export function isAiConfigured(config: AiConfig): boolean {
  if (!config.baseUrl.trim() || !config.model.trim()) return false;
  const preset = AI_PROVIDER_PRESETS[config.provider];
  if (preset.requiresApiKey && !config.apiKey.trim()) return false;
  return true;
}
