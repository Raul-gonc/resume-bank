import React, { useState } from 'react';
import {
  AlertCircle,
  Bot,
  Briefcase,
  Check,
  ClipboardCopy,
  CopyPlus,
  Loader2,
  Settings,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { Lang, MasterBank, ResumeVariant } from '../types/cv';
import { AI_PROVIDER_PRESETS, AiConfig, isAiConfigured } from '../types/ai';
import { callAiCompletion } from '../utils/aiClient';
import {
  AiTailorRecommendation,
  buildTailorPrompt,
  parseAiTailorResponse,
} from '../utils/aiPrompts';
import { pickText } from '../utils/i18n';

interface Props {
  open: boolean;
  uiLang: Lang;
  bank: MasterBank;
  variant: ResumeVariant;
  aiConfig: AiConfig;
  onOpenAiSettings: () => void;
  onClose: () => void;
  onApplyRecommendation: (rec: AiTailorRecommendation, asNewVariant: boolean) => void;
}

export const AiTailorModal: React.FC<Props> = ({
  open,
  uiLang,
  bank,
  variant,
  aiConfig,
  onOpenAiSettings,
  onClose,
  onApplyRecommendation,
}) => {
  const isPt = uiLang === 'pt';
  const docLang = variant.language;

  const [mode, setMode] = useState<'api' | 'copypaste'>('api');
  const [jd, setJd] = useState('');
  const [externalJson, setExternalJson] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rec, setRec] = useState<AiTailorRecommendation | null>(null);

  if (!open) return null;

  const aiReady = isAiConfigured(aiConfig);
  const providerName = AI_PROVIDER_PRESETS[aiConfig.provider].name;

  const reset = () => {
    setRec(null);
    setError(null);
    setLoading(false);
    setCopiedPrompt(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleRunDirectAi = async () => {
    if (!jd.trim()) return;
    if (!aiReady) {
      setError(
        isPt
          ? 'Configure um provedor de IA (BYOK ou URL local) primeiro, ou use a aba "Copiar / Colar IA".'
          : 'Configure an AI provider (BYOK or local URL) first, or switch to the "Copy / Paste AI" tab.'
      );
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const prompt = buildTailorPrompt(bank, variant, jd);
      const output = await callAiCompletion(aiConfig, {
        systemPrompt: prompt.systemPrompt,
        userPrompt: prompt.userPrompt,
        expectJson: true,
      });
      const parsed = parseAiTailorResponse(output, bank);
      setRec(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCopyPrompt = async () => {
    if (!jd.trim()) return;
    const prompt = buildTailorPrompt(bank, variant, jd);
    try {
      await navigator.clipboard.writeText(prompt.fullCopyPastePrompt);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = prompt.fullCopyPastePrompt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2200);
  };

  const handleParseExternalJson = () => {
    setError(null);
    try {
      const parsed = parseAiTailorResponse(externalJson, bank);
      setRec(parsed);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={handleClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <Wand2 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {isPt ? 'Adaptar Currículo para Vaga com IA' : 'AI Tailor Resume to Job Description'}
              </h2>
              <p className="text-xs text-slate-500">
                {isPt
                  ? 'A IA escolhe os melhores bullets, skills e objetivo do seu Banco de Dados para a vaga'
                  : 'AI cherry-picks the strongest bullets, skills & objective from your Master Bank for this role'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto p-5 space-y-4">
          {!rec ? (
            <>
              {/* Mode Switch */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-1 bg-slate-100 p-1 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('api');
                      setError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                      mode === 'api'
                        ? 'bg-white text-violet-700 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Bot className="w-3.5 h-3.5" />
                    {isPt ? 'IA Direta (BYOK / Local)' : 'Direct AI (BYOK / Local)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('copypaste');
                      setError(null);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                      mode === 'copypaste'
                        ? 'bg-white text-sky-700 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ClipboardCopy className="w-3.5 h-3.5" />
                    {isPt ? 'Copiar / Colar IA Externa' : 'Copy / Paste External AI'}
                  </button>
                </div>

                {mode === 'api' && (
                  <button
                    type="button"
                    onClick={onOpenAiSettings}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition"
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        aiReady ? 'bg-emerald-500' : 'bg-amber-400'
                      }`}
                    />
                    <Settings className="w-3 h-3 text-slate-400" />
                    {aiReady
                      ? `${providerName} · ${aiConfig.model}`
                      : isPt
                      ? 'Configurar IA'
                      : 'Configure AI'}
                  </button>
                )}
              </div>

              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Job Description Input */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {isPt ? 'Descrição da Vaga (Job Description):' : 'Paste Target Job Description:'}
                </label>
                <textarea
                  rows={8}
                  value={jd}
                  onChange={(e) => setJd(e.target.value)}
                  placeholder={
                    isPt
                      ? 'Cole aqui os requisitos, responsabilidades e stack da vaga...'
                      : 'Paste the role requirements, responsibilities, and desired tech stack here...'
                  }
                  className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              {mode === 'api' ? (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!jd.trim() || loading}
                    onClick={() => void handleRunDirectAi()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 disabled:opacity-40 text-white text-xs font-semibold shadow-xs transition"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {isPt ? 'Analisando vaga e Banco de Dados...' : 'Matching JD to Master Bank...'}
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        {isPt ? 'Sugerir Seleção com IA' : 'Tailor Resume with AI'}
                      </>
                    )}
                  </button>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-sky-200 bg-sky-50/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-sky-950">
                      {isPt
                        ? '1. Copie o prompt (com seu Banco de Dados + Vaga) e cole no ChatGPT / Gemini / Claude:'
                        : '1. Copy the prompt (with your Master Bank + JD) and paste into ChatGPT / Gemini / Claude:'}
                    </span>
                    <button
                      type="button"
                      disabled={!jd.trim()}
                      onClick={handleCopyPrompt}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white text-xs font-semibold transition"
                    >
                      {copiedPrompt ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          {isPt ? 'Copiado!' : 'Copied!'}
                        </>
                      ) : (
                        <>
                          <ClipboardCopy className="w-3.5 h-3.5" />
                          {isPt ? 'Copiar Prompt Completo' : 'Copy Full Prompt'}
                        </>
                      )}
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      {isPt
                        ? '2. Cole o JSON retornado pela IA externa:'
                        : '2. Paste the JSON returned by the external AI:'}
                    </label>
                    <textarea
                      rows={6}
                      value={externalJson}
                      onChange={(e) => setExternalJson(e.target.value)}
                      placeholder='{"suggestedName": "...", "customObjective": "...", "selectedExperiences": [...]}'
                      className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs font-mono text-slate-800 focus:border-sky-500 focus:outline-none"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={!externalJson.trim()}
                        onClick={handleParseExternalJson}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold transition"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {isPt ? 'Pré-visualizar Sugestão' : 'Preview Suggestions'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* PREVIEW AI RECOMMENDATIONS */
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-100 text-violet-800 text-xs font-semibold">
                  <Sparkles className="w-3.5 h-3.5" />
                  {isPt ? 'Sugestão pronta para aplicar' : 'Tailored suggestions ready'}
                </span>
                <button
                  type="button"
                  onClick={reset}
                  className="text-xs text-slate-500 hover:text-indigo-600 underline"
                >
                  {isPt ? 'Tentar outra vaga' : 'Try another JD'}
                </button>
              </div>

              {rec.rationale && (
                <div className="rounded-xl bg-violet-50 border border-violet-200 p-3.5 text-xs text-violet-950 leading-relaxed">
                  <div className="font-bold mb-1">
                    {isPt ? 'Por que esta seleção combina com a vaga:' : 'Why these items match:'}
                  </div>
                  <p>{rec.rationale}</p>
                </div>
              )}

              {/* Suggested CV Name & Objective */}
              <div className="space-y-2.5 rounded-xl border border-slate-200 p-3.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    {isPt ? 'Nome sugerido (se salvar como novo CV):' : 'Suggested CV name (if saved as new):'}
                  </label>
                  <input
                    type="text"
                    value={rec.suggestedName}
                    onChange={(e) => setRec({ ...rec, suggestedName: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                    {isPt ? 'Objetivo adaptado (editável):' : 'Tailored Objective (editable):'}
                  </label>
                  <textarea
                    rows={3}
                    value={rec.customObjective}
                    onChange={(e) => setRec({ ...rec, customObjective: e.target.value })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Selected Experiences & Bullets */}
              {rec.selectedExperiences.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2.5">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-indigo-600" />
                    {isPt ? 'Experiências & Bullets Selecionados' : 'Selected Experiences & Bullets'}
                  </div>
                  {rec.selectedExperiences.map((sel) => {
                    const exp = bank.experiences.find((e) => e.id === sel.experienceId);
                    if (!exp) return null;
                    return (
                      <div key={sel.experienceId} className="rounded-lg bg-slate-50 border border-slate-100 p-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2 font-semibold text-slate-900 mb-1">
                          <span>
                            {pickText(exp.role, docLang)} · {exp.company}
                          </span>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                            {sel.bulletIds.length}/{exp.bullets.length} pts
                          </span>
                        </div>
                        <ul className="list-disc pl-4 space-y-1 text-slate-600">
                          {sel.bulletIds.map((bid) => {
                            const b = exp.bullets.find((x) => x.id === bid);
                            if (!b) return null;
                            return <li key={bid}>{pickText(b.text, docLang)}</li>;
                          })}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Selected Skills */}
              {rec.selectedSkills.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-slate-800">
                    {isPt ? 'Skills Selecionadas' : 'Selected Skills'}
                  </div>
                  <div className="space-y-1.5">
                    {rec.selectedSkills.map((sc) => {
                      const cat = bank.skillCategories.find((c) => c.id === sc.categoryId);
                      if (!cat) return null;
                      return (
                        <div key={sc.categoryId} className="text-xs">
                          <span className="font-semibold text-slate-700">
                            {pickText(cat.name, docLang)}:{' '}
                          </span>
                          <span className="text-slate-600">
                            {sc.skillIds
                              .map((sid) => cat.skills.find((s) => s.id === sid)?.name)
                              .filter(Boolean)
                              .join(', ')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer when previewing recommendation */}
        {rec && (
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-600 transition"
            >
              {isPt ? 'Cancelar' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={() => {
                onApplyRecommendation(rec, false);
                handleClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition"
            >
              <Check className="w-3.5 h-3.5" />
              {isPt ? 'Aplicar no CV Atual' : 'Apply to Current CV'}
            </button>
            <button
              type="button"
              onClick={() => {
                onApplyRecommendation(rec, true);
                handleClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              {isPt ? 'Salvar como Novo CV' : 'Save as New CV Version'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
