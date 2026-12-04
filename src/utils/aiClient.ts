import { AiConfig } from '../types/ai';

export interface AiCompletionRequest {
  systemPrompt: string;
  userPrompt: string;
  expectJson?: boolean;
}

export interface AiConnectionTestResult {
  ok: boolean;
  message: string;
  models?: string[];
}

function trimTrailingSlash(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function isLocalhostUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.hostname === 'localhost' || u.hostname === '127.0.0.1';
  } catch {
    return false;
  }
}

/**
 * Detects LM Studio's native v1 REST API (`/api/v1` or `/api/v1/chat`),
 * which uses GET /api/v1/models and POST /api/v1/chat.
 */
function isLmStudioNativeUrl(baseUrl: string): boolean {
  const clean = trimTrailingSlash(baseUrl).toLowerCase();
  return clean.endsWith('/api/v1') || clean.endsWith('/api/v1/chat');
}

/**
 * Attempts direct fetch first; if a localhost target fails due to browser CORS
 * during `npm run dev`, automatically retries through Vite's local-only dev proxy.
 */
async function smartFetch(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (directErr) {
    if (typeof window !== 'undefined' && isLocalhostUrl(url)) {
      const proxyUrl = `/__local_llm_proxy__?target=${encodeURIComponent(url)}`;
      const proxyRes = await fetch(proxyUrl, init);
      // If proxy middleware isn't mounted (e.g. static prod hosting), rethrow original error
      const ct = proxyRes.headers.get('content-type') || '';
      if (proxyRes.status === 404 && ct.includes('text/html')) {
        throw directErr;
      }
      return proxyRes;
    }
    throw directErr;
  }
}

/**
 * Extracts a JSON object cleanly even if a model wraps it in markdown fences or extra prose.
 */
export function extractJsonFromLlmOutput(raw: string): unknown {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error('Empty response from AI.');
  }

  // 1. Try direct parse first
  try {
    return JSON.parse(trimmed);
  } catch {
    // Continue to fence / brace extraction
  }

  // 2. Try ```json ... ``` or ``` ... ``` fenced blocks
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {
      // Continue
    }
  }

  // 3. Find outermost balanced { ... } object
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    const slice = trimmed.slice(firstBrace, lastBrace + 1);
    try {
      return JSON.parse(slice);
    } catch (e) {
      throw new Error(
        `Invalid JSON returned by AI: ${e instanceof Error ? e.message : String(e)}`
      );
    }
  }

  throw new Error('Could not find a valid JSON object in the AI response.');
}

function formatFetchError(err: unknown, config: AiConfig): Error {
  const msg = err instanceof Error ? err.message : String(err);
  const isNetwork =
    /failed to fetch|networkerror|load failed|err_connection|cors/i.test(msg);

  if (isNetwork && config.provider === 'custom') {
    return new Error(
      `Connection failed to ${config.baseUrl}. Make sure your local server is running and CORS is enabled (e.g. OLLAMA_ORIGINS=* for Ollama, or "Enable CORS" in LM Studio).`
    );
  }
  if (isNetwork) {
    return new Error(
      `Network/CORS error calling ${config.baseUrl}. Check your internet connection, Base URL, or browser CORS permissions.`
    );
  }
  return err instanceof Error ? err : new Error(msg);
}

/**
 * Parses model lists from OpenAI (`/v1/models`), LM Studio native (`/api/v1/models`), or Ollama formats.
 */
function parseDiscoveredModels(data: unknown): string[] {
  if (!data || typeof data !== 'object') return [];
  const obj = data as Record<string, unknown>;

  // LM Studio native `/api/v1/models`: { models: [{ key, type, loaded_instances }] }
  if (Array.isArray(obj.models)) {
    const items = obj.models
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .filter((m) => m.type !== 'embedding');

    // Sort loaded models first so the active model is immediately first!
    items.sort((a, b) => {
      const aLoaded = Array.isArray(a.loaded_instances) && a.loaded_instances.length > 0 ? 1 : 0;
      const bLoaded = Array.isArray(b.loaded_instances) && b.loaded_instances.length > 0 ? 1 : 0;
      return bLoaded - aLoaded;
    });

    return items
      .map((m) => String(m.key || m.id || m.name || '').trim())
      .filter(Boolean)
      .slice(0, 30);
  }

  // OpenAI-compatible `/v1/models`: { data: [{ id }] }
  if (Array.isArray(obj.data)) {
    return obj.data
      .map((m: { id?: string }) => (m?.id || '').trim())
      .filter(Boolean)
      .slice(0, 30);
  }

  return [];
}

/**
 * Extracts assistant text cleanly from LM Studio native `/api/v1/chat` output.
 */
function extractLmStudioNativeText(data: unknown): string {
  if (!data || typeof data !== 'object') return '';
  const obj = data as Record<string, unknown>;

  if (Array.isArray(obj.output)) {
    const outputs = obj.output.filter(
      (o): o is Record<string, unknown> => Boolean(o && typeof o === 'object')
    );
    // Prefer non-reasoning assistant/message blocks
    const messages = outputs.filter(
      (o) => o.type === 'message' || (o.role === 'assistant' && o.type !== 'reasoning')
    );
    const source = messages.length > 0 ? messages : outputs;
    const joined = source
      .map((o) => {
        if (typeof o.content === 'string') return o.content;
        if (Array.isArray(o.content)) {
          return o.content
            .map((part: { text?: string; content?: string }) => part?.text || part?.content || '')
            .join('');
        }
        return '';
      })
      .join('\n')
      .trim();
    if (joined) return joined;
  }

  // Fallbacks
  const choices = obj.choices as Array<{ message?: { content?: string } }> | undefined;
  if (choices?.[0]?.message?.content) return choices[0].message.content;
  if (typeof obj.response === 'string') return obj.response;
  return '';
}

/**
 * Calls the configured remote BYOK provider or local server (OpenAI-compatible OR LM Studio native /api/v1).
 */
export async function callAiCompletion(
  config: AiConfig,
  req: AiCompletionRequest
): Promise<string> {
  const baseUrl = trimTrailingSlash(config.baseUrl);
  const apiKey = config.apiKey.trim();
  const model = config.model.trim();
  const temperature = config.temperature;

  if (!baseUrl) throw new Error('Base URL is required.');
  if (!model) throw new Error('Model name is required.');

  try {
    // 1. GOOGLE GEMINI
    if (config.provider === 'gemini') {
      if (!apiKey) throw new Error('Gemini API key is required.');
      const endpoint = `${baseUrl}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const body: Record<string, unknown> = {
        systemInstruction: {
          parts: [{ text: req.systemPrompt }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: req.userPrompt }],
          },
        ],
        generationConfig: {
          temperature,
          ...(req.expectJson ? { responseMimeType: 'application/json' } : {}),
        },
      };

      const res = await smartFetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 300)}`);
      }
      const data = await res.json();
      const text =
        data?.candidates?.[0]?.content?.parts
          ?.map((p: { text?: string }) => p.text || '')
          .join('') || '';
      if (!text) throw new Error('Gemini returned an empty response.');
      return text;
    }

    // 2. ANTHROPIC CLAUDE
    if (config.provider === 'anthropic') {
      if (!apiKey) throw new Error('Anthropic API key is required.');
      const endpoint = `${baseUrl}/messages`;
      const res = await smartFetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model,
          max_tokens: 4096,
          temperature,
          system: req.systemPrompt,
          messages: [{ role: 'user', content: req.userPrompt }],
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Anthropic API error (${res.status}): ${errText.slice(0, 300)}`);
      }
      const data = await res.json();
      const text =
        data?.content
          ?.filter((c: { type?: string }) => c.type === 'text')
          .map((c: { text?: string }) => c.text || '')
          .join('') || '';
      if (!text) throw new Error('Anthropic returned an empty response.');
      return text;
    }

    // 3. LM STUDIO NATIVE REST API v1 (`POST /api/v1/chat`)
    if (config.provider === 'custom' && isLmStudioNativeUrl(baseUrl)) {
      const endpoint = baseUrl.toLowerCase().endsWith('/chat')
        ? baseUrl
        : `${baseUrl}/chat`;

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

      const res = await smartFetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          system_prompt: req.systemPrompt,
          input: req.userPrompt,
          temperature,
          stream: false,
          store: false,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`LM Studio /api/v1/chat error (${res.status}): ${errText.slice(0, 300)}`);
      }

      const data = await res.json();
      const text = extractLmStudioNativeText(data);
      if (!text) {
        throw new Error('LM Studio returned an empty response.');
      }
      return text;
    }

    // 4. OPENAI / OPENROUTER / CUSTOM OPENAI-COMPATIBLE (`/chat/completions`)
    const endpoint = baseUrl.endsWith('/chat/completions')
      ? baseUrl
      : `${baseUrl}/chat/completions`;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (apiKey) {
      headers.Authorization = `Bearer ${apiKey}`;
    }
    if (config.provider === 'openrouter') {
      headers['HTTP-Referer'] = window.location.origin;
      headers['X-Title'] = 'Resume Bank';
    }

    const payload: Record<string, unknown> = {
      model,
      temperature,
      messages: [
        { role: 'system', content: req.systemPrompt },
        { role: 'user', content: req.userPrompt },
      ],
    };

    if (req.expectJson && (config.provider === 'openai' || config.provider === 'openrouter')) {
      payload.response_format = { type: 'json_object' };
    }

    const res = await smartFetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`LLM API error (${res.status}): ${errText.slice(0, 300)}`);
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new Error('Model returned an empty completion.');
    }
    return content;
  } catch (err) {
    throw formatFetchError(err, config);
  }
}

/**
 * Tests connectivity and discovers available models when supported
 * (LM Studio /api/v1/models & /v1/models, Ollama, OpenAI, Gemini).
 */
export async function testAiConnection(config: AiConfig): Promise<AiConnectionTestResult> {
  const baseUrl = trimTrailingSlash(config.baseUrl);
  const apiKey = config.apiKey.trim();

  if (!baseUrl) {
    return { ok: false, message: 'Base URL is empty.' };
  }

  try {
    if (config.provider === 'gemini') {
      if (!apiKey) return { ok: false, message: 'Enter your Gemini API key first.' };
      const res = await smartFetch(`${baseUrl}/models?key=${encodeURIComponent(apiKey)}`);
      if (!res.ok) {
        const txt = await res.text();
        return { ok: false, message: `HTTP ${res.status}: ${txt.slice(0, 180)}` };
      }
      const data = await res.json();
      const models: string[] = (data?.models || [])
        .map((m: { name?: string }) => (m.name || '').replace(/^models\//, ''))
        .filter((n: string) => /gemini/i.test(n))
        .slice(0, 20);
      return {
        ok: true,
        message: `Connected to Gemini (${models.length} models found).`,
        models,
      };
    }

    if (config.provider === 'anthropic') {
      if (!apiKey) return { ok: false, message: 'Enter your Anthropic API key first.' };
      const reply = await callAiCompletion(config, {
        systemPrompt: 'Reply with OK.',
        userPrompt: 'Ping',
      });
      return { ok: true, message: `Connected to Anthropic (${reply.slice(0, 40)}).` };
    }

    // OpenAI / OpenRouter / LM Studio (/api/v1/models or /v1/models) / Ollama
    let modelsEndpoint = `${baseUrl}/models`;
    if (baseUrl.endsWith('/chat/completions')) {
      modelsEndpoint = baseUrl.replace(/\/chat\/completions$/, '/models');
    } else if (baseUrl.toLowerCase().endsWith('/api/v1/chat')) {
      modelsEndpoint = baseUrl.replace(/\/chat$/i, '/models');
    }

    const headers: Record<string, string> = {};
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

    const res = await smartFetch(modelsEndpoint, { headers });
    if (res.ok) {
      const data = await res.json();
      const models = parseDiscoveredModels(data);
      const apiFlavor = isLmStudioNativeUrl(baseUrl) ? ' (LM Studio /api/v1)' : '';
      return {
        ok: true,
        message:
          models.length > 0
            ? `Connected${apiFlavor}! Found ${models.length} model(s). Click one below to select.`
            : `Connected${apiFlavor}!`,
        models,
      };
    }

    // Fallback: try a tiny ping completion if /models isn't exposed
    const reply = await callAiCompletion(config, {
      systemPrompt: 'Reply with OK.',
      userPrompt: 'Ping',
    });
    return { ok: true, message: `Connected (${reply.slice(0, 40)}).` };
  } catch (err) {
    return { ok: false, message: formatFetchError(err, config).message };
  }
}
