import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  FileCode2,
  FileText,
  FileUp,
  Linkedin,
  Loader2,
  Lock,
  Sparkles,
  X,
} from 'lucide-react';
import { Lang } from '../types/cv';
import {
  ImportSelection,
  ParsedImportData,
  parseLatexResume,
  parsePdfFile,
  parsePlainTextResume,
} from '../utils/cvImporter';

interface Props {
  open: boolean;
  uiLang: Lang;
  onClose: () => void;
  onConfirmImport: (parsed: ParsedImportData, selection: ImportSelection) => void;
}

function buildDefaultSelection(parsed: ParsedImportData): ImportSelection {
  const selectedSkills: Record<number, number[]> = {};
  parsed.skillGroups.forEach((grp, gIdx) => {
    selectedSkills[gIdx] = grp.skills.map((_, i) => i);
  });

  const selectedExperiences: Record<number, number[]> = {};
  parsed.experiences.forEach((exp, eIdx) => {
    selectedExperiences[eIdx] = exp.bullets.map((_, i) => i);
  });

  const sourceLabel =
    parsed.sourceKind === 'linkedin-pdf'
      ? 'LinkedIn'
      : parsed.sourceKind === 'latex'
      ? 'LaTeX'
      : 'Imported';
  const langTag = parsed.detectedLang === 'pt' ? 'PT-BR' : 'EN';

  return {
    targetLang: parsed.detectedLang,
    mode: 'replace',
    createNewVariant: true,
    newVariantName: `${sourceLabel} CV (${langTag})`,
    includeContact: Boolean(
      parsed.contact.name || parsed.contact.email || parsed.contact.linkedinUrl
    ),
    selectedObjectiveIndices: parsed.objectives.map((_, i) => i),
    selectedSkills,
    selectedExperiences,
    selectedEducationIndices: parsed.educations.map((_, i) => i),
    selectedProjectIndices: parsed.projects.map((_, i) => i),
    selectedExtraIndices: parsed.extraCurriculars.map((_, i) => i),
    selectedLeadershipIndices: parsed.leadership.map((_, i) => i),
  };
}

export const ImportModal: React.FC<Props> = ({
  open,
  uiLang,
  onClose,
  onConfirmImport,
}) => {
  const isPt = uiLang === 'pt';
  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [pasteText, setPasteText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedImportData | null>(null);
  const [selection, setSelection] = useState<ImportSelection | null>(null);
  const [showRawText, setShowRawText] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const resetModal = () => {
    setParsed(null);
    setSelection(null);
    setError(null);
    setLoading(false);
    setShowRawText(false);
  };

  const handleClose = () => {
    resetModal();
    onClose();
  };

  const handleFile = async (file: File) => {
    setError(null);
    setLoading(true);
    try {
      const lower = file.name.toLowerCase();
      let result: ParsedImportData;
      if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
        result = await parsePdfFile(file);
      } else if (lower.endsWith('.tex')) {
        const txt = await file.text();
        result = parseLatexResume(txt);
      } else if (lower.endsWith('.txt') || lower.endsWith('.md')) {
        const txt = await file.text();
        result =
          txt.includes('\\documentclass') || txt.includes('\\begin{rSection}')
            ? parseLatexResume(txt)
            : parsePlainTextResume(txt);
      } else {
        throw new Error(
          isPt
            ? 'Formato não suportado. Envie um arquivo .pdf (LinkedIn ou CV), .tex ou .txt.'
            : 'Unsupported file format. Please upload a .pdf (LinkedIn or resume), .tex, or .txt file.'
        );
      }
      setParsed(result);
      setSelection(buildDefaultSelection(result));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : isPt
          ? 'Não foi possível ler o arquivo.'
          : 'Could not read the file.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleParsePasted = () => {
    const trimmed = pasteText.trim();
    if (!trimmed) return;
    setError(null);
    const result =
      trimmed.includes('\\documentclass') || trimmed.includes('\\begin{rSection}')
        ? parseLatexResume(trimmed)
        : parsePlainTextResume(trimmed);
    setParsed(result);
    setSelection(buildDefaultSelection(result));
  };

  const toggleIndex = (arr: number[], idx: number): number[] =>
    arr.includes(idx) ? arr.filter((i) => i !== idx) : [...arr, idx].sort((a, b) => a - b);

  const toggleSkill = (groupIdx: number, skillIdx: number) => {
    if (!selection) return;
    const current = selection.selectedSkills[groupIdx] || [];
    setSelection({
      ...selection,
      selectedSkills: {
        ...selection.selectedSkills,
        [groupIdx]: toggleIndex(current, skillIdx),
      },
    });
  };

  const toggleExperience = (expIdx: number) => {
    if (!selection || !parsed) return;
    const next = { ...selection.selectedExperiences };
    if (expIdx in next) {
      delete next[expIdx];
    } else {
      next[expIdx] = parsed.experiences[expIdx].bullets.map((_, i) => i);
    }
    setSelection({ ...selection, selectedExperiences: next });
  };

  const toggleExpBullet = (expIdx: number, bulletIdx: number) => {
    if (!selection) return;
    const current = selection.selectedExperiences[expIdx] || [];
    setSelection({
      ...selection,
      selectedExperiences: {
        ...selection.selectedExperiences,
        [expIdx]: toggleIndex(current, bulletIdx),
      },
    });
  };

  const sourceBadge = (kind: ParsedImportData['sourceKind']) => {
    switch (kind) {
      case 'linkedin-pdf':
        return {
          label: isPt ? 'PDF do Perfil LinkedIn detectado' : 'LinkedIn Profile PDF detected',
          cls: 'bg-sky-100 text-sky-800 border-sky-200',
          icon: <Linkedin className="w-3.5 h-3.5" />,
        };
      case 'latex':
        return {
          label: isPt ? 'Template LaTeX (.tex) detectado' : 'LaTeX (.tex) detected',
          cls: 'bg-violet-100 text-violet-800 border-violet-200',
          icon: <FileCode2 className="w-3.5 h-3.5" />,
        };
      case 'general-pdf':
        return {
          label: isPt ? 'Currículo PDF detectado' : 'Resume PDF detected',
          cls: 'bg-indigo-100 text-indigo-800 border-indigo-200',
          icon: <FileText className="w-3.5 h-3.5" />,
        };
      default:
        return {
          label: isPt ? 'Texto analisado' : 'Parsed from text',
          cls: 'bg-slate-100 text-slate-700 border-slate-200',
          icon: <ClipboardPaste className="w-3.5 h-3.5" />,
        };
    }
  };

  const totalSelectedCount = selection
    ? (selection.includeContact ? 1 : 0) +
      selection.selectedObjectiveIndices.length +
      Object.values(selection.selectedSkills).reduce((a, b) => a + b.length, 0) +
      Object.keys(selection.selectedExperiences).length +
      selection.selectedEducationIndices.length +
      selection.selectedProjectIndices.length +
      selection.selectedExtraIndices.length +
      selection.selectedLeadershipIndices.length
    : 0;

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
            <div className="w-9 h-9 rounded-xl bg-sky-600 text-white flex items-center justify-center shadow-xs">
              <FileUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {isPt ? 'Importar do LinkedIn ou Currículo Base' : 'Import from LinkedIn or Base CV'}
              </h2>
              <p className="text-xs text-slate-500">
                {isPt
                  ? 'Extraia automaticamente experiências, skills e formação de PDFs ou .tex'
                  : 'Automatically extract experiences, skills & education from PDFs or .tex'}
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
        <div className="flex-1 overflow-auto p-5">
          {!parsed || !selection ? (
            <div className="space-y-4">
              {/* LinkedIn Export Tip Banner */}
              <div className="rounded-xl bg-sky-50 border border-sky-200/80 p-3.5 flex items-start gap-3">
                <div className="w-7 h-7 rounded-lg bg-sky-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Linkedin className="w-4 h-4" />
                </div>
                <div className="text-xs text-sky-900 space-y-1">
                  <div className="font-semibold">
                    {isPt
                      ? 'Como baixar seu PDF do LinkedIn (Recomendado)'
                      : 'How to export your LinkedIn Profile PDF (Recommended)'}
                  </div>
                  <p className="text-sky-800/90 leading-relaxed">
                    {isPt
                      ? 'Abra seu perfil no LinkedIn → clique em "Recursos" (ou "Mais") abaixo do seu título → clique em "Salvar como PDF". Depois arraste o arquivo aqui embaixo.'
                      : 'Open your LinkedIn profile → click "Resources" (or "More") below your headline → click "Save to PDF". Then drop the file right below.'}
                  </p>
                </div>
              </div>

              {/* Input Mode Switch */}
              <div className="flex gap-1 bg-slate-100 p-1 rounded-lg w-fit">
                <button
                  type="button"
                  onClick={() => setInputMode('file')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                    inputMode === 'file'
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <FileUp className="w-3.5 h-3.5" />
                  {isPt ? 'Enviar PDF / .tex' : 'Upload PDF / .tex'}
                </button>
                <button
                  type="button"
                  onClick={() => setInputMode('paste')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                    inputMode === 'paste'
                      ? 'bg-white text-indigo-700 shadow-2xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  {isPt ? 'Colar Texto / LaTeX' : 'Paste Text / LaTeX'}
                </button>
              </div>

              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {inputMode === 'file' ? (
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    const file = e.dataTransfer.files?.[0];
                    if (file) void handleFile(file);
                  }}
                  onClick={() => !loading && fileRef.current?.click()}
                  className={`rounded-2xl border-2 border-dashed p-10 text-center cursor-pointer transition ${
                    isDragging
                      ? 'border-indigo-500 bg-indigo-50/70'
                      : 'border-slate-300 bg-slate-50/60 hover:border-indigo-400 hover:bg-indigo-50/30'
                  }`}
                >
                  {loading ? (
                    <div className="flex flex-col items-center gap-2 text-indigo-600">
                      <Loader2 className="w-8 h-8 animate-spin" />
                      <div className="text-sm font-semibold">
                        {isPt ? 'Analisando seu PDF...' : 'Parsing your PDF...'}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-2.5">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-100 text-indigo-600 flex items-center justify-center">
                        <FileUp className="w-6 h-6" />
                      </div>
                      <div className="text-sm font-semibold text-slate-800">
                        {isPt
                          ? 'Arraste o PDF do LinkedIn ou outro CV aqui'
                          : 'Drop your LinkedIn Profile PDF or resume here'}
                      </div>
                      <div className="text-xs text-slate-500">
                        {isPt
                          ? 'ou clique para escolher um arquivo (.pdf, .tex, .txt)'
                          : 'or click to browse a file (.pdf, .tex, .txt)'}
                      </div>
                    </div>
                  )}
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".pdf,.tex,.txt,application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleFile(f);
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <textarea
                    rows={10}
                    value={pasteText}
                    onChange={(e) => setPasteText(e.target.value)}
                    placeholder={
                      isPt
                        ? 'Cole aqui o texto do seu currículo, perfil do LinkedIn ou código LaTeX (.tex)...'
                        : 'Paste your resume text, LinkedIn profile copy, or LaTeX (.tex) source here...'
                    }
                    className="w-full rounded-xl border border-slate-200 p-3 text-xs font-mono text-slate-800 focus:border-indigo-500 focus:outline-none"
                  />
                  <div className="flex justify-end">
                    <button
                      type="button"
                      disabled={!pasteText.trim()}
                      onClick={handleParsePasted}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold transition"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {isPt ? 'Analisar Texto' : 'Parse Text'}
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 pt-1">
                <Lock className="w-3 h-3" />
                <span>
                  {isPt
                    ? '100% local no seu navegador — seus dados não são enviados para nenhum servidor.'
                    : '100% local in your browser — your PDF never leaves your device.'}
                </span>
              </div>
            </div>
          ) : (
            /* STEP 2: INTERACTIVE REVIEW */
            <div className="space-y-4">
              {/* Top detection bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-2 flex-wrap">
                  {(() => {
                    const b = sourceBadge(parsed.sourceKind);
                    return (
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${b.cls}`}
                      >
                        {b.icon}
                        {b.label}
                      </span>
                    );
                  })()}
                  <button
                    type="button"
                    onClick={resetModal}
                    className="text-xs text-slate-500 hover:text-indigo-600 underline"
                  >
                    {isPt ? 'Escolher outro arquivo' : 'Choose another file'}
                  </button>
                </div>

                {/* Target Language Toggle */}
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500 font-medium">
                    {isPt ? 'Salvar como:' : 'Import as:'}
                  </span>
                  <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                    <button
                      type="button"
                      onClick={() =>
                        setSelection({
                          ...selection,
                          targetLang: 'en',
                          newVariantName: selection.newVariantName.replace(/\(PT(?:-BR)?\)/i, '(EN)'),
                        })
                      }
                      className={`px-2.5 py-1 rounded-md font-semibold transition ${
                        selection.targetLang === 'en'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSelection({
                          ...selection,
                          targetLang: 'pt',
                          newVariantName: selection.newVariantName.replace(/\(EN\)/i, '(PT-BR)'),
                        })
                      }
                      className={`px-2.5 py-1 rounded-md font-semibold transition ${
                        selection.targetLang === 'pt'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600'
                      }`}
                    >
                      PT-BR
                    </button>
                  </div>
                </div>
              </div>

              {/* Contact */}
              {(parsed.contact.name || parsed.contact.email || parsed.contact.linkedinUrl) && (
                <div className="rounded-xl border border-slate-200 p-3.5 bg-slate-50/50">
                  <label className="flex items-center gap-2 text-xs font-bold text-slate-800 cursor-pointer mb-2">
                    <input
                      type="checkbox"
                      checked={selection.includeContact}
                      onChange={(e) =>
                        setSelection({ ...selection, includeContact: e.target.checked })
                      }
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span>{isPt ? 'Cabeçalho e Contato' : 'Header & Contact'}</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-slate-600 pl-6">
                    {parsed.contact.name && (
                      <div>
                        <strong className="text-slate-800">{parsed.contact.name}</strong>
                      </div>
                    )}
                    {parsed.contact.location && <div>{parsed.contact.location}</div>}
                    {parsed.contact.email && <div>{parsed.contact.email}</div>}
                    {parsed.contact.phone && <div>{parsed.contact.phone}</div>}
                    {parsed.contact.linkedinDisplay && (
                      <div className="text-sky-700 truncate">{parsed.contact.linkedinDisplay}</div>
                    )}
                    {parsed.contact.websiteDisplay && (
                      <div className="text-indigo-700 truncate">
                        {parsed.contact.websiteDisplay}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Objectives / Summary */}
              {parsed.objectives.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-slate-800">
                    {isPt ? 'Resumo / Objetivo' : 'Summary / Objective'} (
                    {selection.selectedObjectiveIndices.length}/{parsed.objectives.length})
                  </div>
                  {parsed.objectives.map((obj, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer p-2 rounded-lg bg-slate-50 border border-slate-100"
                    >
                      <input
                        type="checkbox"
                        checked={selection.selectedObjectiveIndices.includes(idx)}
                        onChange={() =>
                          setSelection({
                            ...selection,
                            selectedObjectiveIndices: toggleIndex(
                              selection.selectedObjectiveIndices,
                              idx
                            ),
                          })
                        }
                        className="mt-0.5 rounded border-slate-300 text-indigo-600"
                      />
                      <div>
                        <div className="font-semibold text-slate-800">{obj.label}</div>
                        <div className="text-slate-600 line-clamp-3 mt-0.5">{obj.text}</div>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {/* Skills */}
              {parsed.skillGroups.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
                  <div className="text-xs font-bold text-slate-800">
                    {isPt ? 'Habilidades / Skills' : 'Skills'} (
                    {Object.values(selection.selectedSkills).reduce((a, b) => a + b.length, 0)})
                  </div>
                  {parsed.skillGroups.map((grp, gIdx) => {
                    const chosen = selection.selectedSkills[gIdx] || [];
                    return (
                      <div key={gIdx} className="space-y-1.5">
                        <div className="text-[11px] font-semibold text-slate-500">
                          {grp.categoryName}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {grp.skills.map((sk, sIdx) => {
                            const active = chosen.includes(sIdx);
                            return (
                              <button
                                key={sIdx}
                                type="button"
                                onClick={() => toggleSkill(gIdx, sIdx)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition ${
                                  active
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-100 text-slate-400 line-through hover:text-slate-600'
                                }`}
                              >
                                {active && <Check className="w-3 h-3" />}
                                {sk}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Experiences */}
              {parsed.experiences.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-3">
                  <div className="text-xs font-bold text-slate-800">
                    {isPt ? 'Experiências e Atividades' : 'Experience & Extracted Bullets'} (
                    {Object.keys(selection.selectedExperiences).length}/{parsed.experiences.length})
                  </div>
                  {parsed.experiences.map((exp, eIdx) => {
                    const isChecked = eIdx in selection.selectedExperiences;
                    const chosenBullets = selection.selectedExperiences[eIdx] || [];
                    return (
                      <div
                        key={eIdx}
                        className={`rounded-lg border p-3 space-y-2 ${
                          isChecked
                            ? 'border-indigo-200 bg-indigo-50/30'
                            : 'border-slate-200 bg-slate-50 opacity-60'
                        }`}
                      >
                        <label className="flex items-start gap-2 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleExperience(eIdx)}
                            className="mt-0.5 rounded border-slate-300 text-indigo-600"
                          />
                          <div className="flex-1 text-xs">
                            <div className="font-bold text-slate-900">
                              {exp.role}{' '}
                              <span className="font-normal text-slate-500">· {exp.company}</span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {exp.period}
                              {exp.location ? ` · ${exp.location}` : ''}
                            </div>
                          </div>
                          <span className="text-[11px] px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-600 font-medium">
                            {chosenBullets.length}/{exp.bullets.length} pts
                          </span>
                        </label>

                        {isChecked && exp.bullets.length > 0 && (
                          <div className="pl-6 space-y-1">
                            {exp.bullets.map((b, bIdx) => (
                              <label
                                key={bIdx}
                                className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={chosenBullets.includes(bIdx)}
                                  onChange={() => toggleExpBullet(eIdx, bIdx)}
                                  className="mt-0.5 rounded border-slate-300 text-indigo-600"
                                />
                                <span className="leading-relaxed">{b}</span>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Education */}
              {parsed.educations.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-slate-800">
                    {isPt ? 'Formação Acadêmica' : 'Education'} (
                    {selection.selectedEducationIndices.length}/{parsed.educations.length})
                  </div>
                  {parsed.educations.map((ed, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selection.selectedEducationIndices.includes(idx)}
                        onChange={() =>
                          setSelection({
                            ...selection,
                            selectedEducationIndices: toggleIndex(
                              selection.selectedEducationIndices,
                              idx
                            ),
                          })
                        }
                        className="mt-0.5 rounded border-slate-300 text-indigo-600"
                      />
                      <div>
                        <span className="font-semibold text-slate-800">{ed.degree}</span>
                        {ed.institution ? `, ${ed.institution}` : ''}
                        {ed.period ? <span className="text-slate-500"> ({ed.period})</span> : ''}
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {/* Projects */}
              {parsed.projects.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                  <div className="text-xs font-bold text-slate-800">
                    {isPt ? 'Projetos' : 'Projects'} ({selection.selectedProjectIndices.length}/
                    {parsed.projects.length})
                  </div>
                  {parsed.projects.map((p, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selection.selectedProjectIndices.includes(idx)}
                        onChange={() =>
                          setSelection({
                            ...selection,
                            selectedProjectIndices: toggleIndex(
                              selection.selectedProjectIndices,
                              idx
                            ),
                          })
                        }
                        className="mt-0.5 rounded border-slate-300 text-indigo-600"
                      />
                      <div>
                        <strong className="text-slate-800">{p.title}.</strong> {p.description}
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {/* Extra-Curriculars / Certifications */}
              {parsed.extraCurriculars.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                  <div className="text-xs font-bold text-slate-800">
                    {isPt
                      ? 'Atividades / Certificações'
                      : 'Extra-Curriculars / Certifications'}{' '}
                    ({selection.selectedExtraIndices.length}/{parsed.extraCurriculars.length})
                  </div>
                  {parsed.extraCurriculars.map((item, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selection.selectedExtraIndices.includes(idx)}
                        onChange={() =>
                          setSelection({
                            ...selection,
                            selectedExtraIndices: toggleIndex(selection.selectedExtraIndices, idx),
                          })
                        }
                        className="mt-0.5 rounded border-slate-300 text-indigo-600"
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
              )}

              {/* Leadership / Honors */}
              {parsed.leadership.length > 0 && (
                <div className="rounded-xl border border-slate-200 p-3.5 space-y-1.5">
                  <div className="text-xs font-bold text-slate-800">
                    {isPt ? 'Liderança / Prêmios' : 'Leadership / Honors'} (
                    {selection.selectedLeadershipIndices.length}/{parsed.leadership.length})
                  </div>
                  {parsed.leadership.map((item, idx) => (
                    <label
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selection.selectedLeadershipIndices.includes(idx)}
                        onChange={() =>
                          setSelection({
                            ...selection,
                            selectedLeadershipIndices: toggleIndex(
                              selection.selectedLeadershipIndices,
                              idx
                            ),
                          })
                        }
                        className="mt-0.5 rounded border-slate-300 text-indigo-600"
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
              )}

              {/* Collapsible Raw Text Preview */}
              <div className="border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRawText((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800"
                >
                  {showRawText ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                  {isPt ? 'Ver texto bruto extraído' : 'Inspect raw extracted text'}
                </button>
                {showRawText && (
                  <pre className="mt-2 p-3 rounded-lg bg-slate-900 text-slate-200 text-[11px] overflow-auto max-h-44 font-mono whitespace-pre-wrap">
                    {parsed.rawTextPreview}
                  </pre>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer when reviewing */}
        {parsed && selection && (
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
              {/* Merge vs Replace */}
              <div className="flex items-center gap-3">
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                  <input
                    type="radio"
                    name="importMode"
                    checked={selection.mode === 'replace'}
                    onChange={() => setSelection({ ...selection, mode: 'replace' })}
                    className="text-indigo-600"
                  />
                  {isPt ? 'Substituir Banco Atual' : 'Replace Master Bank'}
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer font-medium text-slate-700">
                  <input
                    type="radio"
                    name="importMode"
                    checked={selection.mode === 'merge'}
                    onChange={() => setSelection({ ...selection, mode: 'merge' })}
                    className="text-indigo-600"
                  />
                  {isPt ? 'Mesclar ao Banco Atual' : 'Merge into Master Bank'}
                </label>
              </div>

              {/* Create CV variant */}
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700">
                  <input
                    type="checkbox"
                    checked={selection.createNewVariant || selection.mode === 'replace'}
                    disabled={selection.mode === 'replace'}
                    onChange={(e) =>
                      setSelection({ ...selection, createNewVariant: e.target.checked })
                    }
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span>{isPt ? 'Criar CV:' : 'Create CV:'}</span>
                </label>
                <input
                  type="text"
                  value={selection.newVariantName}
                  onChange={(e) =>
                    setSelection({ ...selection, newVariantName: e.target.value })
                  }
                  className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 w-44 focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-500">
                {isPt
                  ? `${totalSelectedCount} itens selecionados para importar`
                  : `${totalSelectedCount} items selected to import`}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-600 transition"
                >
                  {isPt ? 'Cancelar' : 'Cancel'}
                </button>
                <button
                  type="button"
                  disabled={totalSelectedCount === 0}
                  onClick={() => {
                    onConfirmImport(parsed, selection);
                    handleClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold shadow-xs transition"
                >
                  <Check className="w-3.5 h-3.5" />
                  {isPt ? 'Importar Selecionados' : 'Import Selected'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
