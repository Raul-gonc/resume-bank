import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bot,
  Code,
  CopyPlus,
  Database,
  Download,
  Eye,
  FileArchive,
  FileCode2,
  FileText,
  Globe,
  Moon,
  MoreVertical,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import { AppState, MasterBank, ResumeVariant } from './types/cv';
import {
  AI_PROVIDER_PRESETS,
  AiConfig,
  isAiConfigured,
  loadAiConfig,
  saveAiConfig,
} from './types/ai';
import {
  createEmptyBank,
  createInitialAppState,
  DEFAULT_SECTION_ORDER,
} from './data/defaultData';
import { generateLatex } from './utils/latexGenerator';
import { UI_STRINGS } from './utils/i18n';
import { downloadLatexBundleZip, downloadTextFile, uid } from './utils/id';
import { downloadResumePdf } from './utils/pdfExporter';
import { BuilderPanel } from './components/BuilderPanel';
import { BankEditor, BankTab } from './components/BankEditor';
import { LatexPreview } from './components/LatexPreview';
import { LatexCodeView } from './components/LatexCodeView';
import { ImportModal } from './components/ImportModal';
import { AiSettingsModal } from './components/AiSettingsModal';
import { AiTailorModal } from './components/AiTailorModal';
import { applyImportToState, ImportSelection, ParsedImportData } from './utils/cvImporter';
import { AiTailorRecommendation } from './utils/aiPrompts';

const STORAGE_KEY = 'resume-bank-state-v1';
const LEGACY_STORAGE_KEY = 'cv-maker-state-v1';

function normalizeVariant(v: Partial<ResumeVariant>): ResumeVariant {
  return {
    id: v.id || uid('cv'),
    name: v.name || 'Untitled CV',
    language: v.language === 'pt' ? 'pt' : 'en',
    updatedAt: v.updatedAt || new Date().toISOString(),
    sectionOrder:
      Array.isArray(v.sectionOrder) && v.sectionOrder.length > 0
        ? v.sectionOrder
        : [...DEFAULT_SECTION_ORDER],
    visibleSections: {
      objective: v.visibleSections?.objective ?? true,
      education: v.visibleSections?.education ?? true,
      skills: v.visibleSections?.skills ?? true,
      experience: v.visibleSections?.experience ?? true,
      projects: v.visibleSections?.projects ?? true,
      extraCurricular: v.visibleSections?.extraCurricular ?? false,
      leadership: v.visibleSections?.leadership ?? false,
    },
    showPhone: v.showPhone ?? true,
    showLinkedin: v.showLinkedin ?? true,
    showWebsite: v.showWebsite ?? true,
    selectedObjectiveId: v.selectedObjectiveId ?? null,
    customObjective: typeof v.customObjective === 'string' ? v.customObjective : '',
    selectedEducationIds: Array.isArray(v.selectedEducationIds) ? v.selectedEducationIds : [],
    showCourseworkIds: Array.isArray(v.showCourseworkIds) ? v.showCourseworkIds : [],
    selectedSkills: Array.isArray(v.selectedSkills)
      ? v.selectedSkills.map((s) => ({
          categoryId: s.categoryId,
          skillIds: Array.isArray(s.skillIds) ? s.skillIds : [],
        }))
      : [],
    selectedExperiences: Array.isArray(v.selectedExperiences)
      ? v.selectedExperiences.map((e) => ({
          experienceId: e.experienceId,
          bulletIds: Array.isArray(e.bulletIds) ? e.bulletIds : [],
        }))
      : [],
    selectedProjectIds: Array.isArray(v.selectedProjectIds) ? v.selectedProjectIds : [],
    selectedExtraCurricularIds: Array.isArray(v.selectedExtraCurricularIds)
      ? v.selectedExtraCurricularIds
      : [],
    selectedLeadershipIds: Array.isArray(v.selectedLeadershipIds) ? v.selectedLeadershipIds : [],
  };
}

function loadInitialState(): AppState {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && parsed.bank && Array.isArray(parsed.variants) && parsed.variants.length > 0) {
        const variants = parsed.variants.map(normalizeVariant);
        const activeId = variants.some((v) => v.id === parsed.activeVariantId)
          ? parsed.activeVariantId
          : variants[0].id;
        return {
          ...parsed,
          uiLang: parsed.uiLang === 'pt' ? 'pt' : 'en',
          variants,
          activeVariantId: activeId,
        };
      }
    }
  } catch {
    // Ignore corrupt localStorage
  }
  return createInitialAppState();
}

export function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [mainMode, setMainMode] = useState<'builder' | 'bank'>('builder');
  const [bankTab, setBankTab] = useState<BankTab>('experience');
  const [rightTab, setRightTab] = useState<'preview' | 'tex' | 'cls'>('preview');
  const [mobilePane, setMobilePane] = useState<'controls' | 'preview'>('controls');
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [aiSettingsOpen, setAiSettingsOpen] = useState(false);
  const [aiTailorOpen, setAiTailorOpen] = useState(false);
  const [aiConfig, setAiConfig] = useState<AiConfig>(loadAiConfig);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  // Sync dark mode class & localStorage
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    try {
      localStorage.setItem('resume-bank-theme', darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  // Auto-save to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues
    }
  }, [state]);

  // Close dropdown menu on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  const t = UI_STRINGS[state.uiLang];

  const activeVariant: ResumeVariant = useMemo(() => {
    const found =
      state.variants.find((v) => v.id === state.activeVariantId) || state.variants[0];
    return normalizeVariant(found);
  }, [state.variants, state.activeVariantId]);

  const generatedTex = useMemo(
    () => generateLatex(state.bank, activeVariant),
    [state.bank, activeVariant]
  );

  const updateBank = (updater: (b: MasterBank) => MasterBank) => {
    setState((prev) => ({ ...prev, bank: updater(prev.bank) }));
  };

  const updateActiveVariant = (updater: (v: ResumeVariant) => ResumeVariant) => {
    setState((prev) => {
      const targetId = prev.variants.some((v) => v.id === prev.activeVariantId)
        ? prev.activeVariantId
        : prev.variants[0]?.id;
      return {
        ...prev,
        variants: prev.variants.map((v) => (v.id === targetId ? updater(v) : v)),
      };
    });
  };

  const handleNewCv = () => {
    const name = window.prompt(t.newCvPrompt, 'New Tailored CV (EN)');
    if (!name || !name.trim()) return;
    const newVar: ResumeVariant = {
      id: uid('cv'),
      name: name.trim(),
      language: 'en',
      updatedAt: new Date().toISOString(),
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      visibleSections: {
        objective: true,
        education: true,
        skills: true,
        experience: true,
        projects: true,
        extraCurricular: false,
        leadership: false,
      },
      showPhone: true,
      showLinkedin: true,
      showWebsite: true,
      selectedObjectiveId: state.bank.objectives[0]?.id || null,
      customObjective: '',
      selectedEducationIds: state.bank.educations.map((e) => e.id),
      showCourseworkIds: [],
      selectedSkills: state.bank.skillCategories.map((c) => ({
        categoryId: c.id,
        skillIds: c.skills.map((s) => s.id),
      })),
      selectedExperiences: state.bank.experiences.map((e) => ({
        experienceId: e.id,
        bulletIds: e.bullets.slice(0, 3).map((b) => b.id),
      })),
      selectedProjectIds: state.bank.projects.slice(0, 2).map((p) => p.id),
      selectedExtraCurricularIds: [],
      selectedLeadershipIds: [],
    };
    setState((prev) => ({
      ...prev,
      variants: [...prev.variants, newVar],
      activeVariantId: newVar.id,
    }));
    setMainMode('builder');
  };

  const handleDuplicateCv = () => {
    const copy: ResumeVariant = {
      ...JSON.parse(JSON.stringify(activeVariant)),
      id: uid('cv'),
      name: `${activeVariant.name} (Copy)`,
      updatedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      variants: [...prev.variants, copy],
      activeVariantId: copy.id,
    }));
  };

  const handleRenameCv = () => {
    const nextName = window.prompt(t.renameCvPrompt, activeVariant.name);
    if (!nextName || !nextName.trim()) return;
    updateActiveVariant((v) => ({ ...v, name: nextName.trim() }));
  };

  const handleDeleteCv = () => {
    if (state.variants.length <= 1) return;
    if (!window.confirm(t.confirmDeleteCv)) return;
    setState((prev) => {
      const remaining = prev.variants.filter((v) => v.id !== activeVariant.id);
      return {
        ...prev,
        variants: remaining,
        activeVariantId: remaining[0].id,
      };
    });
  };

  const handleDownloadPdf = () => {
    downloadResumePdf(state.bank, activeVariant);
    showToast(t.pdfSaved);
  };

  const handlePrintPdf = () => {
    if (mainMode !== 'builder' || rightTab !== 'preview') {
      setMainMode('builder');
      setRightTab('preview');
      setTimeout(() => window.print(), 120);
    } else {
      window.print();
    }
  };

  const handleExportJson = () => {
    downloadTextFile(
      `resume-bank-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(state, null, 2),
      'application/json'
    );
    setMenuOpen(false);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppState;
        if (parsed && parsed.bank && Array.isArray(parsed.variants) && parsed.variants.length > 0) {
          setState(parsed);
          showToast(t.importSuccess);
        } else {
          showToast(t.importError);
        }
      } catch {
        showToast(t.importError);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
    setMenuOpen(false);
  };

  const handleResetSample = () => {
    if (!window.confirm(t.confirmReset)) return;
    setState((prev) => ({ ...createInitialAppState(), uiLang: prev.uiLang }));
    setMenuOpen(false);
  };

  const handleClearBank = () => {
    if (!window.confirm(t.confirmClear)) return;
    const emptyVar: ResumeVariant = {
      id: uid('cv'),
      name: 'My Resume (EN)',
      language: 'en',
      updatedAt: new Date().toISOString(),
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      visibleSections: {
        objective: true,
        education: true,
        skills: true,
        experience: true,
        projects: true,
        extraCurricular: false,
        leadership: false,
      },
      showPhone: true,
      showLinkedin: true,
      showWebsite: true,
      selectedObjectiveId: null,
      customObjective: '',
      selectedEducationIds: [],
      showCourseworkIds: [],
      selectedSkills: [],
      selectedExperiences: [],
      selectedProjectIds: [],
      selectedExtraCurricularIds: [],
      selectedLeadershipIds: [],
    };
    setState((prev) => ({
      ...prev,
      bank: createEmptyBank(),
      variants: [emptyVar],
      activeVariantId: emptyVar.id,
    }));
    setMainMode('bank');
    setBankTab('contact');
    setMenuOpen(false);
  };

  const handleOpenBankSection = (sec: string) => {
    setBankTab(sec as BankTab);
    setMainMode('bank');
  };

  const handleConfirmImport = (parsed: ParsedImportData, selection: ImportSelection) => {
    setState((prev) => {
      const { nextBank, newVariant } = applyImportToState(prev.bank, parsed, selection);
      if (selection.mode === 'replace' && newVariant) {
        return {
          ...prev,
          bank: nextBank,
          variants: [newVariant],
          activeVariantId: newVariant.id,
        };
      }
      if (newVariant) {
        return {
          ...prev,
          bank: nextBank,
          variants: [...prev.variants, newVariant],
          activeVariantId: newVariant.id,
        };
      }
      return {
        ...prev,
        bank: nextBank,
      };
    });
    setImportModalOpen(false);
    setMainMode('builder');
    setRightTab('preview');
    showToast(t.importCompleted);
  };

  const handleSaveAiConfig = (next: AiConfig) => {
    setAiConfig(next);
    saveAiConfig(next);
    showToast(
      state.uiLang === 'pt'
        ? 'Configuração de IA salva localmente!'
        : 'AI configuration saved locally!'
    );
  };

  const handleApplyTailorRecommendation = (
    rec: AiTailorRecommendation,
    asNewVariant: boolean
  ) => {
    const applyPatch = (base: ResumeVariant): ResumeVariant => ({
      ...base,
      updatedAt: new Date().toISOString(),
      customObjective: rec.customObjective || base.customObjective,
      visibleSections: {
        ...base.visibleSections,
        objective: Boolean(rec.customObjective || base.selectedObjectiveId),
        experience: rec.selectedExperiences.length > 0 || base.visibleSections.experience,
        skills: rec.selectedSkills.length > 0 || base.visibleSections.skills,
        projects: rec.selectedProjectIds.length > 0,
      },
      selectedExperiences:
        rec.selectedExperiences.length > 0 ? rec.selectedExperiences : base.selectedExperiences,
      selectedSkills:
        rec.selectedSkills.length > 0 ? rec.selectedSkills : base.selectedSkills,
      selectedProjectIds:
        rec.selectedProjectIds.length > 0 ? rec.selectedProjectIds : base.selectedProjectIds,
    });

    if (asNewVariant) {
      const cloned: ResumeVariant = applyPatch({
        ...(JSON.parse(JSON.stringify(activeVariant)) as ResumeVariant),
        id: uid('cv'),
        name: rec.suggestedName.trim() || `${activeVariant.name} (AI)`,
      });
      setState((prev) => ({
        ...prev,
        variants: [...prev.variants, cloned],
        activeVariantId: cloned.id,
      }));
    } else {
      updateActiveVariant(applyPatch);
    }

    setMainMode('builder');
    setRightTab('preview');
    showToast(
      state.uiLang === 'pt'
        ? 'Sugestões da IA aplicadas ao currículo!'
        : 'AI tailored selections applied!'
    );
  };

  const aiReady = isAiConfigured(aiConfig);
  const aiShortLabel =
    aiConfig.provider === 'custom'
      ? 'Local'
      : AI_PROVIDER_PRESETS[aiConfig.provider].name.split(' ')[0];

  return (
    <div className="h-screen flex flex-col bg-slate-50 overflow-hidden print:h-auto print:overflow-visible">
      {/* TOP BAR */}
      <header className="no-print shrink-0 bg-white border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 z-20">
        {/* Brand + Mode Switcher */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
              <FileText className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold text-slate-900 tracking-tight">{t.appTitle}</div>
              <div className="text-[11px] text-slate-500 hidden sm:block">{t.appSubtitle}</div>
            </div>
          </div>

          <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200/80">
            <button
              type="button"
              onClick={() => setMainMode('builder')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                mainMode === 'builder'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {t.tabBuilder}
            </button>
            <button
              type="button"
              onClick={() => setMainMode('bank')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition ${
                mainMode === 'bank'
                  ? 'bg-white text-indigo-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              {t.tabBank}
            </button>
          </div>
        </div>

        {/* Center: Active CV Switcher + CV Language */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg p-1">
            <select
              value={activeVariant.id}
              onChange={(e) => {
                const nextId = e.target.value;
                setState((prev) => ({ ...prev, activeVariantId: nextId }));
              }}
              className="bg-transparent text-xs font-semibold text-slate-800 pl-2 pr-1 py-1 focus:outline-none max-w-[200px]"
            >
              {state.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleNewCv}
              className="p-1 rounded hover:bg-white text-slate-500 hover:text-indigo-600 transition"
              title={t.newCv}
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleDuplicateCv}
              className="p-1 rounded hover:bg-white text-slate-500 hover:text-indigo-600 transition"
              title={t.duplicateCv}
            >
              <CopyPlus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRenameCv}
              className="p-1 rounded hover:bg-white text-slate-500 hover:text-indigo-600 transition"
              title={t.renameCv}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
            {state.variants.length > 1 && (
              <button
                type="button"
                onClick={handleDeleteCv}
                className="p-1 rounded hover:bg-white text-slate-500 hover:text-red-600 transition"
                title={t.deleteCv}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* CV Document Language Switch */}
          <div
            className="flex items-center bg-slate-100 rounded-lg p-0.5 border border-slate-200"
            title={t.cvLanguage}
          >
            <span className="px-1.5 text-[10px] font-semibold text-slate-400 uppercase hidden md:inline">
              CV
            </span>
            <button
              type="button"
              onClick={() => updateActiveVariant((v) => ({ ...v, language: 'en' }))}
              className={`px-2 py-1 rounded-md text-xs font-semibold transition ${
                activeVariant.language === 'en'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => updateActiveVariant((v) => ({ ...v, language: 'pt' }))}
              className={`px-2 py-1 rounded-md text-xs font-semibold transition ${
                activeVariant.language === 'pt'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              PT-BR
            </button>
          </div>
        </div>

        {/* Right: Export Actions + UI Language + Backup Menu */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAiSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-700 text-xs font-semibold transition"
            title={state.uiLang === 'pt' ? 'Configurar IA (BYOK / Local)' : 'Configure AI (BYOK / Local)'}
          >
            <Bot className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">{aiReady ? `AI · ${aiShortLabel}` : 'AI'}</span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                aiReady ? 'bg-emerald-500' : 'bg-amber-400'
              }`}
            />
          </button>

          <button
            type="button"
            onClick={() => setImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-semibold transition"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden md:inline">{t.importLinkedinPdf}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.savePdf}</span>
          </button>

          <button
            type="button"
            onClick={() => downloadLatexBundleZip(activeVariant.name, generatedTex)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
          >
            <FileArchive className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.downloadZip}</span>
          </button>

          {/* Dark / Light Theme Toggle */}
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition"
            title={
              darkMode
                ? state.uiLang === 'pt'
                  ? 'Mudar para modo claro'
                  : 'Switch to light mode'
                : state.uiLang === 'pt'
                ? 'Mudar para modo escuro'
                : 'Switch to dark mode'
            }
            aria-label="Toggle dark mode"
          >
            {darkMode ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-500" />
            )}
          </button>

          {/* UI Language Toggle */}
          <button
            type="button"
            onClick={() =>
              setState((prev) => ({ ...prev, uiLang: prev.uiLang === 'en' ? 'pt' : 'en' }))
            }
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-600 transition"
            title={t.uiLanguage}
          >
            <Globe className="w-3.5 h-3.5 text-slate-400" />
            {state.uiLang === 'en' ? 'EN' : 'PT'}
          </button>

          {/* Overflow Menu */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600"
              aria-label="More options"
            >
              <MoreVertical className="w-4 h-4" />
            </button>
            {menuOpen && (
              <div className="absolute right-0 mt-1.5 w-52 bg-white rounded-xl shadow-lg border border-slate-200 py-1.5 z-50 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    handlePrintPdf();
                  }}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="w-3.5 h-3.5 text-slate-400" />
                  {t.printPdf}
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={handleExportJson}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5 text-slate-400" />
                  {t.exportJson}
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="w-3.5 h-3.5 text-slate-400" />
                  {t.importJson}
                </button>
                <div className="my-1 border-t border-slate-100" />
                <button
                  type="button"
                  onClick={handleResetSample}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
                  {t.resetSample}
                </button>
                <button
                  type="button"
                  onClick={handleClearBank}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {t.clearBank}
                </button>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleImportJson}
              className="hidden"
            />
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 dark:border dark:border-slate-700 text-white text-xs font-medium shadow-lg">
          {toast}
        </div>
      )}

      {/* MAIN WORKSPACE */}
      {mainMode === 'bank' ? (
        <main className="no-print flex-1 overflow-auto">
          <BankEditor
            bank={state.bank}
            uiLang={state.uiLang}
            activeTab={bankTab}
            onChangeTab={setBankTab}
            onUpdateBank={updateBank}
            onOpenImport={() => setImportModalOpen(true)}
          />
        </main>
      ) : (
        <main className="flex-1 flex flex-col lg:flex-row overflow-hidden print:block print:overflow-visible">
          {/* Mobile / Narrow Screen Switcher */}
          <div className="no-print flex lg:hidden border-b border-slate-200 bg-white px-4 py-1.5 gap-2">
            <button
              type="button"
              onClick={() => setMobilePane('controls')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${
                mobilePane === 'controls'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {t.tabBuilder}
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('preview')}
              className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition ${
                mobilePane === 'preview'
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {t.previewTab} / LaTeX
            </button>
          </div>

          {/* LEFT: Modular Builder Controls */}
          <div
            className={`no-print w-full lg:w-[44%] xl:w-[42%] lg:border-r border-slate-200 bg-slate-50/70 overflow-auto ${
              mobilePane === 'controls' ? 'flex-1 lg:flex-none' : 'hidden lg:block'
            }`}
          >
            <BuilderPanel
              key={activeVariant.id}
              bank={state.bank}
              variant={activeVariant}
              uiLang={state.uiLang}
              onUpdateVariant={updateActiveVariant}
              onUpdateBank={updateBank}
              onOpenBankSection={handleOpenBankSection}
              onOpenAiTailor={() => setAiTailorOpen(true)}
            />
          </div>

          {/* RIGHT: Live Preview & LaTeX Code */}
          <div
            className={`flex-1 flex-col min-w-0 overflow-hidden bg-slate-100 print-only-container ${
              mobilePane === 'preview' ? 'flex' : 'hidden lg:flex'
            }`}
          >
            <div className="no-print flex items-center justify-between px-4 py-1.5 bg-white border-b border-slate-200">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setRightTab('preview')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    rightTab === 'preview'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  {t.previewTab}
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('tex')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    rightTab === 'tex'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Code className="w-3.5 h-3.5" />
                  {t.latexTab}
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab('cls')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    rightTab === 'cls'
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <FileCode2 className="w-3.5 h-3.5" />
                  {t.clsTab}
                </button>
              </div>
              <span className="text-[11px] text-slate-400 font-medium hidden sm:inline">
                FAANGPath · resume.cls
              </span>
            </div>

            <div className="flex-1 overflow-hidden print-only-container">
              {rightTab === 'preview' ? (
                <LatexPreview
                  key={activeVariant.id}
                  bank={state.bank}
                  variant={activeVariant}
                  uiLang={state.uiLang}
                />
              ) : (
                <LatexCodeView
                  key={`${activeVariant.id}-${rightTab}`}
                  texCode={generatedTex}
                  cvName={activeVariant.name}
                  mode={rightTab}
                  uiLang={state.uiLang}
                />
              )}
            </div>
          </div>
        </main>
      )}

      {/* LinkedIn / PDF / LaTeX / AI Import Modal */}
      <ImportModal
        open={importModalOpen}
        uiLang={state.uiLang}
        aiConfig={aiConfig}
        onOpenAiSettings={() => setAiSettingsOpen(true)}
        onClose={() => setImportModalOpen(false)}
        onConfirmImport={handleConfirmImport}
      />

      {/* AI Job Tailor Modal */}
      <AiTailorModal
        open={aiTailorOpen}
        uiLang={state.uiLang}
        bank={state.bank}
        variant={activeVariant}
        aiConfig={aiConfig}
        onOpenAiSettings={() => setAiSettingsOpen(true)}
        onClose={() => setAiTailorOpen(false)}
        onApplyRecommendation={handleApplyTailorRecommendation}
      />

      {/* AI Provider Settings Modal (BYOK & Local URL) */}
      <AiSettingsModal
        open={aiSettingsOpen}
        uiLang={state.uiLang}
        config={aiConfig}
        onClose={() => setAiSettingsOpen(false)}
        onSave={handleSaveAiConfig}
      />
    </div>
  );
}

export default App;
