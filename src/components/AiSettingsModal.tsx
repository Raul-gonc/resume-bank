import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bot,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  PlugZap,
  Server,
  Sparkles,
  X,
} from 'lucide-react';
import { Lang } from '../types/cv';
import {
  AI_PROVIDER_PRESETS,
  AiConfig,
  AiProviderId,
  LOCAL_URL_SHORTCUTS,
} from '../types/ai';
import { AiConnectionTestResult, testAiConnection } from '../utils/aiClient';

interface Props {
  open: boolean;
  uiLang: Lang;
  config: AiConfig;
  onClose: () => void;
  onSave: (next: AiConfig) => void;
}

const PROVIDER_ORDER: AiProviderId[] = [
  'gemini',
  'openai',
  'openrouter',
  'anthropic',
  'custom',
];

export const AiSettingsModal: React.FC<Props> = ({
  open,
  uiLang,
  config,
  onClose,
  onSave,
}) => {
  const isPt = uiLang === 'pt';
  const [draft, setDraft] = useState<AiConfig>(config);
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<AiConnectionTestResult | null>(null);

  useEffect(() => {
    if (open) {
      setDraft(config);
      setTestResult(null);
      setShowKey(false);
    }
  }, [open, config]);

  if (!open) return null;

  const preset = AI_PROVIDER_PRESETS[draft.provider];

  const handleSelectProvider = (provider: AiProviderId) => {
    const nextPreset = AI_PROVIDER_PRESETS[provider];
    setDraft((prev) => ({
      ...prev,
      provider,
      baseUrl: nextPreset.defaultBaseUrl,
      model: nextPreset.defaultModel,
      // Keep apiKey if switching back to same provider, clear if switching away to prevent accidental leak across providers
      apiKey: prev.provider === provider ? prev.apiKey : '',
    }));
    setTestResult(null);
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const result = await testAiConnection(draft);
    setTestResult(result);
    if (
      result.ok &&
      result.models &&
      result.models.length > 0 &&
      (!draft.model.trim() || draft.model === 'local-model')
    ) {
      setDraft((prev) => ({ ...prev, model: result.models![0] }));
    }
    setTesting(false);
  };

  const discoveredModels = testResult?.models || [];
  const quickModels =
    discoveredModels.length > 0 ? discoveredModels : preset.suggestedModels;

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-violet-600 text-white flex items-center justify-center shadow-xs">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {isPt ? 'Configuração de IA (BYOK & Modelos Locais)' : 'AI Settings (BYOK & Local Models)'}
              </h2>
              <p className="text-xs text-slate-500">
                {isPt
                  ? 'Conecte sua própria API key remota ou um servidor local (Ollama, LM Studio, vLLM)'
                  : 'Connect your own remote API key or a local OpenAI-compatible server (Ollama, LM Studio, vLLM)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto p-5 space-y-5">
          {/* Provider Selector Grid */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
              {isPt ? 'Provedor' : 'Provider'}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {PROVIDER_ORDER.map((pid) => {
                const p = AI_PROVIDER_PRESETS[pid];
                const active = draft.provider === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => handleSelectProvider(pid)}
                    className={`text-left rounded-xl border p-2.5 transition ${
                      active
                        ? 'border-violet-500 bg-violet-50/70 ring-1 ring-violet-500'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-bold text-slate-900">{p.name}</span>
                      {pid === 'custom' && <Server className="w-3.5 h-3.5 text-slate-400" />}
                    </div>
                    <div className="text-[10px] font-medium text-slate-500 mt-0.5">{p.badge}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Local / Custom URL Shortcuts */}
          {draft.provider === 'custom' && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-2">
              <div className="text-[11px] font-semibold text-slate-600">
                {isPt ? 'Atalhos rápidos de URL:' : 'Quick URL presets:'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {LOCAL_URL_SHORTCUTS.map((sc) => (
                  <button
                    key={sc.label}
                    type="button"
                    onClick={() => {
                      setDraft((prev) => ({
                        ...prev,
                        baseUrl: sc.baseUrl,
                        model: sc.model,
                      }));
                      setTestResult(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:border-violet-400 hover:text-violet-700 text-xs font-medium text-slate-700 transition"
                  >
                    {sc.label}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                {isPt
                  ? 'Dica para rodar local no navegador: no Ollama defina OLLAMA_ORIGINS=* ; no LM Studio ative "Enable CORS" nas configurações do servidor.'
                  : 'Local browser tip: for Ollama set OLLAMA_ORIGINS=* ; in LM Studio toggle "Enable CORS" in Local Server settings.'}
              </p>
            </div>
          )}

          {/* Base URL */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isPt ? 'Base URL (Personalizável)' : 'Base URL (Customizable)'}
            </label>
            <input
              type="text"
              value={draft.baseUrl}
              onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
              placeholder={preset.defaultBaseUrl}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono text-slate-800 focus:border-violet-500 focus:outline-none"
            />
          </div>

          {/* API Key */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-semibold text-slate-700">
                API Key {!preset.requiresApiKey && (isPt ? '(opcional para modelos locais)' : '(optional for local models)')}
              </label>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <Lock className="w-3 h-3" />
                localStorage only
              </span>
            </div>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={draft.apiKey}
                onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                placeholder={preset.requiresApiKey ? 'sk-... / AIza...' : 'Optional Bearer token'}
                className="w-full rounded-lg border border-slate-200 pl-3 pr-10 py-2 text-xs font-mono text-slate-800 focus:border-violet-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowKey((s) => !s)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            <p className="mt-1 text-[11px] text-slate-500">
              {isPt ? preset.keyHintPt : preset.keyHintEn}
            </p>
          </div>

          {/* Model Name + Suggested Chips */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {isPt ? 'Modelo' : 'Model'}
            </label>
            <input
              type="text"
              value={draft.model}
              onChange={(e) => setDraft({ ...draft, model: e.target.value })}
              placeholder={preset.defaultModel}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-mono text-slate-800 focus:border-violet-500 focus:outline-none"
            />
            {quickModels.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {quickModels.slice(0, 10).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDraft({ ...draft, model: m })}
                    className={`px-2 py-0.5 rounded-full text-[11px] font-mono transition ${
                      draft.model === m
                        ? 'bg-violet-600 text-white font-semibold'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Test Connection */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              disabled={testing}
              onClick={handleTest}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
            >
              {testing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-600" />
              ) : (
                <PlugZap className="w-3.5 h-3.5 text-violet-600" />
              )}
              {isPt ? 'Testar Conexão & Listar Modelos' : 'Test Connection & List Models'}
            </button>

            {testResult && (
              <div
                className={`flex-1 min-w-[200px] rounded-lg px-3 py-2 text-xs flex items-start gap-2 ${
                  testResult.ok
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-red-50 text-red-700 border border-red-200'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span className="leading-relaxed">{testResult.message}</span>
              </div>
            )}
          </div>

          {/* Copy/Paste Free Alternative Note */}
          <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/70 p-3 flex items-start gap-2.5 text-xs text-indigo-900">
            <Sparkles className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
            <span>
              {isPt
                ? 'Sem API key agora? Você sempre pode usar o modo "Copiar / Colar IA Externa" na Importação e na Adaptação para Vaga para copiar o prompt pronto, colar no ChatGPT/Gemini/Claude web e trazer o JSON de volta!'
                : 'No API key handy? You can always use the "Copy / Paste External AI" mode inside Import & Job Tailor to copy the ready-made prompt into ChatGPT/Gemini/Claude web and paste the JSON right back!'}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-600 transition"
          >
            {isPt ? 'Cancelar' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-xs transition"
          >
            {isPt ? 'Salvar Configuração' : 'Save Configuration'}
          </button>
        </div>
      </div>
    </div>
  );
};
