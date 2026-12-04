import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Save,
  Settings2,
  Tag,
  Check,
  Wand2,
} from 'lucide-react';
import { Lang, MasterBank, ResumeVariant, SectionKey } from '../types/cv';
import { pickText, UI_STRINGS } from '../utils/i18n';
import { uid } from '../utils/id';

interface Props {
  bank: MasterBank;
  variant: ResumeVariant;
  uiLang: Lang;
  onUpdateVariant: (updater: (v: ResumeVariant) => ResumeVariant) => void;
  onUpdateBank: (updater: (b: MasterBank) => MasterBank) => void;
  onOpenBankSection: (section: string) => void;
  onOpenAiTailor: () => void;
}

export const BuilderPanel: React.FC<Props> = ({
  bank,
  variant,
  uiLang,
  onUpdateVariant,
  onUpdateBank,
  onOpenBankSection,
  onOpenAiTailor,
}) => {
  const t = UI_STRINGS[uiLang];
  const docLang = variant.language;

  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    contact: false,
    objective: true,
    education: false,
    skills: true,
    experience: true,
    projects: true,
    extraCurricular: false,
    leadership: false,
  });

  const [quickSkillInputs, setQuickSkillInputs] = useState<Record<string, string>>({});
  const [quickBulletInputs, setQuickBulletInputs] = useState<Record<string, string>>({});
  const [activeTagFilter, setActiveTagFilter] = useState<string>('ALL');

  const toggleExpand = (key: string) => {
    setExpanded((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Collect all unique tags from experience bullets
  const allBulletTags = useMemo(() => {
    const set = new Set<string>();
    bank.experiences.forEach((exp) =>
      exp.bullets.forEach((b) => b.tags?.forEach((tg) => tg.trim() && set.add(tg.trim().toLowerCase())))
    );
    return Array.from(set).sort();
  }, [bank.experiences]);

  const moveSection = (key: SectionKey, dir: -1 | 1) => {
    onUpdateVariant((v) => {
      const idx = v.sectionOrder.indexOf(key);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= v.sectionOrder.length) return v;
      const next = [...v.sectionOrder];
      [next[idx], next[nextIdx]] = [next[nextIdx], next[idx]];
      return { ...v, sectionOrder: next, updatedAt: new Date().toISOString() };
    });
  };

  const toggleSectionVisible = (key: SectionKey) => {
    onUpdateVariant((v) => ({
      ...v,
      visibleSections: { ...v.visibleSections, [key]: !v.visibleSections[key] },
      updatedAt: new Date().toISOString(),
    }));
  };

  // --- Skills helpers ---
  const isSkillSelected = (catId: string, skillId: string) => {
    const cat = variant.selectedSkills.find((s) => s.categoryId === catId);
    return cat ? cat.skillIds.includes(skillId) : false;
  };

  const toggleSkill = (catId: string, skillId: string) => {
    onUpdateVariant((v) => {
      const existing = v.selectedSkills.find((s) => s.categoryId === catId);
      let nextSelected = [...v.selectedSkills];
      if (!existing) {
        nextSelected.push({ categoryId: catId, skillIds: [skillId] });
      } else {
        const has = existing.skillIds.includes(skillId);
        const nextIds = has
          ? existing.skillIds.filter((id) => id !== skillId)
          : [...existing.skillIds, skillId];
        nextSelected = nextSelected.map((s) =>
          s.categoryId === catId ? { ...s, skillIds: nextIds } : s
        );
      }
      return { ...v, selectedSkills: nextSelected, updatedAt: new Date().toISOString() };
    });
  };

  const setCategorySkills = (catId: string, skillIds: string[]) => {
    onUpdateVariant((v) => {
      const exists = v.selectedSkills.some((s) => s.categoryId === catId);
      const nextSelected = exists
        ? v.selectedSkills.map((s) => (s.categoryId === catId ? { ...s, skillIds } : s))
        : [...v.selectedSkills, { categoryId: catId, skillIds }];
      return { ...v, selectedSkills: nextSelected, updatedAt: new Date().toISOString() };
    });
  };

  const handleQuickAddSkill = (catId: string) => {
    const raw = (quickSkillInputs[catId] || '').trim();
    if (!raw) return;
    // Allow comma-separated quick adding!
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const newSkills = parts.map((name) => ({ id: uid('sk'), name }));
    onUpdateBank((b) => ({
      ...b,
      skillCategories: b.skillCategories.map((c) =>
        c.id === catId ? { ...c, skills: [...c.skills, ...newSkills] } : c
      ),
    }));
    onUpdateVariant((v) => {
      const exists = v.selectedSkills.some((s) => s.categoryId === catId);
      const newIds = newSkills.map((s) => s.id);
      const nextSelected = exists
        ? v.selectedSkills.map((s) =>
            s.categoryId === catId ? { ...s, skillIds: [...s.skillIds, ...newIds] } : s
          )
        : [...v.selectedSkills, { categoryId: catId, skillIds: newIds }];
      return { ...v, selectedSkills: nextSelected, updatedAt: new Date().toISOString() };
    });
    setQuickSkillInputs((prev) => ({ ...prev, [catId]: '' }));
  };

  // --- Experience helpers ---
  const toggleExperience = (expId: string) => {
    const expInBank = bank.experiences.find((e) => e.id === expId);
    onUpdateVariant((v) => {
      const exists = v.selectedExperiences.some((e) => e.experienceId === expId);
      if (exists) {
        return {
          ...v,
          selectedExperiences: v.selectedExperiences.filter((e) => e.experienceId !== expId),
          updatedAt: new Date().toISOString(),
        };
      }
      // Default to selecting first 3 bullets when toggling an experience on
      const defaultBullets = (expInBank?.bullets || []).slice(0, 3).map((b) => b.id);
      return {
        ...v,
        selectedExperiences: [
          ...v.selectedExperiences,
          { experienceId: expId, bulletIds: defaultBullets },
        ],
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const moveExperience = (expId: string, dir: -1 | 1) => {
    onUpdateVariant((v) => {
      const idx = v.selectedExperiences.findIndex((e) => e.experienceId === expId);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= v.selectedExperiences.length) return v;
      const next = [...v.selectedExperiences];
      [next[idx], next[nextIdx]] = [next[nextIdx], next[idx]];
      return { ...v, selectedExperiences: next, updatedAt: new Date().toISOString() };
    });
  };

  const toggleBullet = (expId: string, bulletId: string) => {
    onUpdateVariant((v) => {
      const existing = v.selectedExperiences.find((e) => e.experienceId === expId);
      if (!existing) {
        return {
          ...v,
          selectedExperiences: [
            ...v.selectedExperiences,
            { experienceId: expId, bulletIds: [bulletId] },
          ],
          updatedAt: new Date().toISOString(),
        };
      }
      const has = existing.bulletIds.includes(bulletId);
      const nextBullets = has
        ? existing.bulletIds.filter((id) => id !== bulletId)
        : [...existing.bulletIds, bulletId];
      return {
        ...v,
        selectedExperiences: v.selectedExperiences.map((e) =>
          e.experienceId === expId ? { ...e, bulletIds: nextBullets } : e
        ),
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const moveBullet = (expId: string, bulletId: string, dir: -1 | 1) => {
    onUpdateVariant((v) => ({
      ...v,
      selectedExperiences: v.selectedExperiences.map((e) => {
        if (e.experienceId !== expId) return e;
        const idx = e.bulletIds.indexOf(bulletId);
        const nextIdx = idx + dir;
        if (idx < 0 || nextIdx < 0 || nextIdx >= e.bulletIds.length) return e;
        const next = [...e.bulletIds];
        [next[idx], next[nextIdx]] = [next[nextIdx], next[idx]];
        return { ...e, bulletIds: next };
      }),
      updatedAt: new Date().toISOString(),
    }));
  };

  const setAllBulletsForExp = (expId: string, bulletIds: string[]) => {
    onUpdateVariant((v) => {
      const exists = v.selectedExperiences.some((e) => e.experienceId === expId);
      const next = exists
        ? v.selectedExperiences.map((e) =>
            e.experienceId === expId ? { ...e, bulletIds } : e
          )
        : [...v.selectedExperiences, { experienceId: expId, bulletIds }];
      return { ...v, selectedExperiences: next, updatedAt: new Date().toISOString() };
    });
  };

  const handleQuickAddBullet = (expId: string) => {
    const raw = (quickBulletInputs[expId] || '').trim();
    if (!raw) return;
    const newId = uid('b');
    const newBullet = {
      id: newId,
      text: docLang === 'en' ? { en: raw, pt: '' } : { en: '', pt: raw },
      tags: [],
    };
    onUpdateBank((b) => ({
      ...b,
      experiences: b.experiences.map((e) =>
        e.id === expId ? { ...e, bullets: [...e.bullets, newBullet] } : e
      ),
    }));
    onUpdateVariant((v) => {
      const exists = v.selectedExperiences.some((e) => e.experienceId === expId);
      const next = exists
        ? v.selectedExperiences.map((e) =>
            e.experienceId === expId ? { ...e, bulletIds: [...e.bulletIds, newId] } : e
          )
        : [...v.selectedExperiences, { experienceId: expId, bulletIds: [newId] }];
      return { ...v, selectedExperiences: next, updatedAt: new Date().toISOString() };
    });
    setQuickBulletInputs((prev) => ({ ...prev, [expId]: '' }));
  };

  // --- Generic list toggles (Education, Projects, Extra, Leadership) ---
  const toggleIdInList = (
    field:
      | 'selectedEducationIds'
      | 'showCourseworkIds'
      | 'selectedProjectIds'
      | 'selectedExtraCurricularIds'
      | 'selectedLeadershipIds',
    id: string
  ) => {
    onUpdateVariant((v) => {
      const list = v[field];
      const next = list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
      return { ...v, [field]: next, updatedAt: new Date().toISOString() };
    });
  };

  const moveIdInList = (
    field: 'selectedProjectIds' | 'selectedExtraCurricularIds' | 'selectedLeadershipIds',
    id: string,
    dir: -1 | 1
  ) => {
    onUpdateVariant((v) => {
      const list = [...v[field]];
      const idx = list.indexOf(id);
      const nextIdx = idx + dir;
      if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return v;
      [list[idx], list[nextIdx]] = [list[nextIdx], list[idx]];
      return { ...v, [field]: list, updatedAt: new Date().toISOString() };
    });
  };

  // Save custom objective as a new preset in Master Bank
  const handleSaveCustomObjectiveAsPreset = () => {
    const txt = variant.customObjective.trim();
    if (!txt) return;
    const newId = uid('obj');
    const label = `${variant.name} Objective`;
    onUpdateBank((b) => ({
      ...b,
      objectives: [
        ...b.objectives,
        {
          id: newId,
          label,
          text: docLang === 'en' ? { en: txt, pt: '' } : { en: '', pt: txt },
        },
      ],
    }));
    onUpdateVariant((v) => ({
      ...v,
      selectedObjectiveId: newId,
      customObjective: '',
      updatedAt: new Date().toISOString(),
    }));
  };

  const getSectionBadge = (key: SectionKey): string => {
    switch (key) {
      case 'objective':
        return variant.customObjective.trim()
          ? 'Custom'
          : variant.selectedObjectiveId
          ? 'Preset'
          : 'Empty';
      case 'education':
        return `${variant.selectedEducationIds.length}/${bank.educations.length}`;
      case 'skills': {
        const total = bank.skillCategories.reduce((acc, c) => acc + c.skills.length, 0);
        const sel = variant.selectedSkills.reduce((acc, s) => acc + s.skillIds.length, 0);
        return `${sel}/${total}`;
      }
      case 'experience': {
        const totalBullets = bank.experiences.reduce((acc, e) => acc + e.bullets.length, 0);
        const selBullets = variant.selectedExperiences.reduce(
          (acc, e) => acc + e.bulletIds.length,
          0
        );
        return `${variant.selectedExperiences.length} roles · ${selBullets}/${totalBullets} pts`;
      }
      case 'projects':
        return `${variant.selectedProjectIds.length}/${bank.projects.length}`;
      case 'extraCurricular':
        return `${variant.selectedExtraCurricularIds.length}/${bank.extraCurriculars.length}`;
      case 'leadership':
        return `${variant.selectedLeadershipIds.length}/${bank.leadership.length}`;
    }
  };

  const renderSectionBody = (key: SectionKey) => {
    switch (key) {
      case 'objective': {
        const selectedPreset = bank.objectives.find((o) => o.id === variant.selectedObjectiveId);
        const presetText = pickText(selectedPreset?.text, docLang);
        const isOverridden = variant.customObjective.trim().length > 0;

        return (
          <div className="space-y-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {t.objectivePreset}
              </label>
              <div className="flex gap-2">
                <select
                  value={variant.selectedObjectiveId || ''}
                  onChange={(e) => {
                    const val = e.target.value || null;
                    onUpdateVariant((v) => ({
                      ...v,
                      selectedObjectiveId: val,
                      updatedAt: new Date().toISOString(),
                    }));
                  }}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="">— {t.none} —</option>
                  {bank.objectives.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onOpenBankSection('objectives')}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-600 hover:bg-slate-50"
                  title={t.editInBank}
                >
                  <Settings2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-600">
                  {t.objectiveOverrideLabel}
                </label>
                {isOverridden && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveCustomObjectiveAsPreset}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-700"
                    >
                      <Save className="w-3 h-3" />
                      {uiLang === 'pt' ? 'Salvar como modelo' : 'Save as preset'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateVariant((v) => ({
                          ...v,
                          customObjective: '',
                          updatedAt: new Date().toISOString(),
                        }))
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-700"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>
                )}
              </div>
              <textarea
                rows={3}
                value={variant.customObjective}
                onChange={(e) => {
                  const val = e.target.value;
                  onUpdateVariant((v) => ({
                    ...v,
                    customObjective: val,
                    updatedAt: new Date().toISOString(),
                  }));
                }}
                placeholder={presetText || t.objectiveOverrideHint}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
              <p className="mt-1 text-[11px] text-slate-400">{t.objectiveOverrideHint}</p>
            </div>
          </div>
        );
      }

      case 'education': {
        if (bank.educations.length === 0) {
          return (
            <div className="text-xs text-slate-500 py-2 flex items-center justify-between">
              <span>{t.noItemsInBank}</span>
              <button
                type="button"
                onClick={() => onOpenBankSection('education')}
                className="text-indigo-600 font-medium hover:underline"
              >
                + {t.addEducation}
              </button>
            </div>
          );
        }
        return (
          <div className="space-y-2">
            {bank.educations.map((edu) => {
              const checked = variant.selectedEducationIds.includes(edu.id);
              const showCw = variant.showCourseworkIds.includes(edu.id);
              return (
                <div
                  key={edu.id}
                  className={`rounded-lg border p-2.5 transition ${
                    checked ? 'border-indigo-200 bg-indigo-50/40' : 'border-slate-200 bg-white'
                  }`}
                >
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleIdInList('selectedEducationIds', edu.id)}
                      className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-800">
                        {pickText(edu.degree, docLang)}
                      </div>
                      <div className="text-xs text-slate-500">
                        {edu.institution} · {pickText(edu.period, docLang)}
                      </div>
                    </div>
                  </label>
                  {checked && pickText(edu.coursework, docLang) && (
                    <label className="mt-2 ml-6 flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={showCw}
                        onChange={() => toggleIdInList('showCourseworkIds', edu.id)}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span>{t.showCoursework}</span>
                    </label>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      case 'skills': {
        if (bank.skillCategories.length === 0) {
          return (
            <div className="text-xs text-slate-500 py-2 flex items-center justify-between">
              <span>{t.noItemsInBank}</span>
              <button
                type="button"
                onClick={() => onOpenBankSection('skills')}
                className="text-indigo-600 font-medium hover:underline"
              >
                + {t.addCategory}
              </button>
            </div>
          );
        }

        return (
          <div className="space-y-4">
            {bank.skillCategories.map((cat) => {
              const selObj = variant.selectedSkills.find((s) => s.categoryId === cat.id);
              const selCount = selObj ? selObj.skillIds.length : 0;
              return (
                <div key={cat.id} className="rounded-lg border border-slate-200 bg-slate-50/50 p-3">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        {pickText(cat.name, docLang)}
                      </span>
                      <span className="text-[11px] px-1.5 py-0.5 rounded-full bg-white border border-slate-200 text-slate-500">
                        {selCount}/{cat.skills.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={() =>
                          setCategorySkills(
                            cat.id,
                            cat.skills.map((s) => s.id)
                          )
                        }
                        className="text-indigo-600 hover:underline font-medium"
                      >
                        {t.all}
                      </button>
                      <span className="text-slate-300">|</span>
                      <button
                        type="button"
                        onClick={() => setCategorySkills(cat.id, [])}
                        className="text-slate-500 hover:underline"
                      >
                        {t.none}
                      </button>
                    </div>
                  </div>

                  {/* Clickable Tech Chips */}
                  <div className="flex flex-wrap gap-1.5 mb-2.5">
                    {cat.skills.map((skill) => {
                      const active = isSkillSelected(cat.id, skill.id);
                      const label =
                        docLang === 'pt' && skill.ptName?.trim() ? skill.ptName : skill.name;
                      return (
                        <button
                          key={skill.id}
                          type="button"
                          onClick={() => toggleSkill(cat.id, skill.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium transition cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white shadow-xs hover:bg-indigo-700'
                              : 'bg-white text-slate-500 border border-dashed border-slate-300 hover:border-indigo-400 hover:text-indigo-600'
                          }`}
                        >
                          {active && <Check className="w-3 h-3" />}
                          {label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick-add skill inline */}
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={quickSkillInputs[cat.id] || ''}
                      onChange={(e) =>
                        setQuickSkillInputs((prev) => ({ ...prev, [cat.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleQuickAddSkill(cat.id);
                        }
                      }}
                      placeholder={t.quickAddSkill}
                      className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleQuickAddSkill(cat.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      {t.add}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }

      case 'experience': {
        if (bank.experiences.length === 0) {
          return (
            <div className="text-xs text-slate-500 py-2 flex items-center justify-between">
              <span>{t.noItemsInBank}</span>
              <button
                type="button"
                onClick={() => onOpenBankSection('experience')}
                className="text-indigo-600 font-medium hover:underline"
              >
                + {t.addExperience}
              </button>
            </div>
          );
        }

        return (
          <div className="space-y-3">
            {/* Optional Tag Filter Bar */}
            {allBulletTags.length > 0 && (
              <div className="flex items-center flex-wrap gap-1.5 pb-1">
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 mr-1">
                  <Tag className="w-3 h-3" />
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTagFilter('ALL')}
                  className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition ${
                    activeTagFilter === 'ALL'
                      ? 'bg-slate-800 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {t.allTags}
                </button>
                {allBulletTags.map((tg) => (
                  <button
                    key={tg}
                    type="button"
                    onClick={() => setActiveTagFilter(activeTagFilter === tg ? 'ALL' : tg)}
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium transition ${
                      activeTagFilter === tg
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    #{tg}
                  </button>
                ))}
              </div>
            )}

            {[
              ...variant.selectedExperiences
                .map((sel) => bank.experiences.find((e) => e.id === sel.experienceId))
                .filter((e): e is NonNullable<typeof e> => Boolean(e)),
              ...bank.experiences.filter(
                (e) => !variant.selectedExperiences.some((sel) => sel.experienceId === e.id)
              ),
            ].map((exp) => {
              const selExpIdx = variant.selectedExperiences.findIndex(
                (e) => e.experienceId === exp.id
              );
              const selExp = selExpIdx >= 0 ? variant.selectedExperiences[selExpIdx] : undefined;
              const isExpIncluded = Boolean(selExp);
              const selectedBulletIds = selExp?.bulletIds || [];
              const visibleBullets =
                activeTagFilter === 'ALL'
                  ? exp.bullets
                  : exp.bullets.filter((b) =>
                      b.tags?.some((tg) => tg.toLowerCase() === activeTagFilter)
                    );

              // Sort bullets: selected ones in their chosen order, then unselected
              const orderedVisibleBullets = [
                ...selectedBulletIds
                  .map((bid) => visibleBullets.find((b) => b.id === bid))
                  .filter((b): b is NonNullable<typeof b> => Boolean(b)),
                ...visibleBullets.filter((b) => !selectedBulletIds.includes(b.id)),
              ];

              return (
                <div
                  key={exp.id}
                  className={`rounded-xl border transition ${
                    isExpIncluded
                      ? 'border-indigo-200 bg-white shadow-2xs'
                      : 'border-slate-200 bg-slate-50/70 opacity-80'
                  }`}
                >
                  {/* Experience Role Header */}
                  <div className="flex items-start justify-between gap-2 p-3 border-b border-slate-100">
                    <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={isExpIncluded}
                        onChange={() => toggleExperience(exp.id)}
                        className="mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 truncate">
                          {pickText(exp.role, docLang)}
                        </div>
                        <div className="text-xs text-slate-500">
                          {exp.company} · {pickText(exp.period, docLang)}
                        </div>
                      </div>
                    </label>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          selectedBulletIds.length > 0
                            ? 'bg-indigo-100 text-indigo-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {t.selectedCount(selectedBulletIds.length, exp.bullets.length)}
                      </span>
                      {isExpIncluded && variant.selectedExperiences.length > 1 && (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            disabled={selExpIdx === 0}
                            onClick={() => moveExperience(exp.id, -1)}
                            className="p-0.5 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 disabled:opacity-25"
                            title={t.moveUp}
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={selExpIdx === variant.selectedExperiences.length - 1}
                            onClick={() => moveExperience(exp.id, 1)}
                            className="p-0.5 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 disabled:opacity-25"
                            title={t.moveDown}
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Bullet Selection List */}
                  {isExpIncluded && (
                    <div className="p-3 space-y-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                        <span>
                          {uiLang === 'pt'
                            ? 'Marque apenas as atividades que quer neste CV:'
                            : 'Check only the bullet points you want in this CV:'}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setAllBulletsForExp(
                                exp.id,
                                exp.bullets.map((b) => b.id)
                              )
                            }
                            className="text-indigo-600 hover:underline font-medium"
                          >
                            {t.all}
                          </button>
                          <span className="text-slate-300">|</span>
                          <button
                            type="button"
                            onClick={() => setAllBulletsForExp(exp.id, [])}
                            className="text-slate-500 hover:underline"
                          >
                            {t.none}
                          </button>
                        </div>
                      </div>

                      {orderedVisibleBullets.length === 0 ? (
                        <p className="text-xs text-slate-400 italic py-1">{t.noBulletsYet}</p>
                      ) : (
                        <div className="space-y-1.5">
                          {orderedVisibleBullets.map((b) => {
                            const selIdx = selectedBulletIds.indexOf(b.id);
                            const isChecked = selIdx >= 0;
                            return (
                              <div
                                key={b.id}
                                className={`group flex items-start gap-2 rounded-lg border p-2 text-xs transition ${
                                  isChecked
                                    ? 'border-indigo-200 bg-indigo-50/40 text-slate-800'
                                    : 'border-slate-100 bg-slate-50/50 text-slate-500 hover:border-slate-200'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleBullet(exp.id, b.id)}
                                  className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                                />
                                <div
                                  className="flex-1 min-w-0 cursor-pointer leading-relaxed"
                                  onClick={() => toggleBullet(exp.id, b.id)}
                                >
                                  <div>{pickText(b.text, docLang)}</div>
                                  {b.tags && b.tags.length > 0 && (
                                    <div className="flex flex-wrap gap-1 mt-1">
                                      {b.tags.map((tg) => (
                                        <span
                                          key={tg}
                                          className="px-1.5 py-0.2 rounded bg-white/80 border border-slate-200 text-[10px] text-slate-500"
                                        >
                                          #{tg}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>
                                {isChecked && (
                                  <div className="flex flex-col gap-0.5 shrink-0 opacity-60 group-hover:opacity-100">
                                    <button
                                      type="button"
                                      disabled={selIdx === 0}
                                      onClick={() => moveBullet(exp.id, b.id, -1)}
                                      className="p-0.5 rounded hover:bg-indigo-100 disabled:opacity-25"
                                      title={t.moveUp}
                                    >
                                      <ArrowUp className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={selIdx === selectedBulletIds.length - 1}
                                      onClick={() => moveBullet(exp.id, b.id, 1)}
                                      className="p-0.5 rounded hover:bg-indigo-100 disabled:opacity-25"
                                      title={t.moveDown}
                                    >
                                      <ArrowDown className="w-3 h-3" />
                                    </button>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Quick-add bullet inline */}
                      <div className="flex gap-1.5 pt-1">
                        <input
                          type="text"
                          value={quickBulletInputs[exp.id] || ''}
                          onChange={(e) =>
                            setQuickBulletInputs((prev) => ({ ...prev, [exp.id]: e.target.value }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleQuickAddBullet(exp.id);
                            }
                          }}
                          placeholder={t.quickAddBullet}
                          className="flex-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleQuickAddBullet(exp.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200 transition"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          {t.add}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      case 'projects': {
        if (bank.projects.length === 0) {
          return (
            <div className="text-xs text-slate-500 py-2 flex items-center justify-between">
              <span>{t.noItemsInBank}</span>
              <button
                type="button"
                onClick={() => onOpenBankSection('projects')}
                className="text-indigo-600 font-medium hover:underline"
              >
                + {t.addProject}
              </button>
            </div>
          );
        }
        const ordered = [
          ...variant.selectedProjectIds
            .map((id) => bank.projects.find((p) => p.id === id))
            .filter((p): p is NonNullable<typeof p> => Boolean(p)),
          ...bank.projects.filter((p) => !variant.selectedProjectIds.includes(p.id)),
        ];
        return (
          <div className="space-y-2">
            {ordered.map((proj) => {
              const selIdx = variant.selectedProjectIds.indexOf(proj.id);
              const checked = selIdx >= 0;
              return (
                <div
                  key={proj.id}
                  className={`flex items-start gap-2.5 rounded-lg border p-2.5 transition ${
                    checked ? 'border-indigo-200 bg-indigo-50/40' : 'border-slate-200 bg-white'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleIdInList('selectedProjectIds', proj.id)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <div
                    className="flex-1 min-w-0 cursor-pointer"
                    onClick={() => toggleIdInList('selectedProjectIds', proj.id)}
                  >
                    <div className="text-xs font-semibold text-slate-800">
                      {pickText(proj.title, docLang)}
                    </div>
                    <div className="text-xs text-slate-500 line-clamp-2 mt-0.5">
                      {pickText(proj.description, docLang)}
                    </div>
                  </div>
                  {checked && (
                    <div className="flex flex-col gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={selIdx === 0}
                        onClick={() => moveIdInList('selectedProjectIds', proj.id, -1)}
                        className="p-0.5 rounded hover:bg-indigo-100 disabled:opacity-25"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        disabled={selIdx === variant.selectedProjectIds.length - 1}
                        onClick={() => moveIdInList('selectedProjectIds', proj.id, 1)}
                        className="p-0.5 rounded hover:bg-indigo-100 disabled:opacity-25"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      case 'extraCurricular': {
        if (bank.extraCurriculars.length === 0) {
          return (
            <div className="text-xs text-slate-500 py-2 flex items-center justify-between">
              <span>{t.noItemsInBank}</span>
              <button
                type="button"
                onClick={() => onOpenBankSection('extra')}
                className="text-indigo-600 font-medium hover:underline"
              >
                + {t.addExtra}
              </button>
            </div>
          );
        }
        return (
          <div className="space-y-1.5">
            {bank.extraCurriculars.map((item) => {
              const checked = variant.selectedExtraCurricularIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs cursor-pointer transition ${
                    checked ? 'border-indigo-200 bg-indigo-50/40 text-slate-800' : 'border-slate-200 bg-white text-slate-500'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleIdInList('selectedExtraCurricularIds', item.id)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="leading-relaxed">{pickText(item.text, docLang)}</span>
                </label>
              );
            })}
          </div>
        );
      }

      case 'leadership': {
        if (bank.leadership.length === 0) {
          return (
            <div className="text-xs text-slate-500 py-2 flex items-center justify-between">
              <span>{t.noItemsInBank}</span>
              <button
                type="button"
                onClick={() => onOpenBankSection('leadership')}
                className="text-indigo-600 font-medium hover:underline"
              >
                + {t.addLeadership}
              </button>
            </div>
          );
        }
        return (
          <div className="space-y-1.5">
            {bank.leadership.map((item) => {
              const checked = variant.selectedLeadershipIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs cursor-pointer transition ${
                    checked ? 'border-indigo-200 bg-indigo-50/40 text-slate-800' : 'border-slate-200 bg-white text-slate-500'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleIdInList('selectedLeadershipIds', item.id)}
                    className="mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="leading-relaxed">{pickText(item.text, docLang)}</span>
                </label>
              );
            })}
          </div>
        );
      }
    }
  };

  return (
    <div className="p-4 space-y-3">
      <div className="flex items-start justify-between gap-2.5">
        <p className="text-xs text-slate-500 leading-relaxed flex-1">{t.builderHint}</p>
        <button
          type="button"
          onClick={onOpenAiTailor}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-xs transition shrink-0"
        >
          <Wand2 className="w-3.5 h-3.5" />
          {uiLang === 'pt' ? 'Adaptar p/ Vaga' : 'AI Tailor'}
        </button>
      </div>

      {/* Header & Contact Options Card */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => toggleExpand('contact')}
          className="w-full flex items-center justify-between px-3.5 py-2.5 hover:bg-slate-50 transition"
        >
          <div className="flex items-center gap-2">
            {expanded.contact ? (
              <ChevronDown className="w-4 h-4 text-slate-400" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-400" />
            )}
            <span className="text-sm font-semibold text-slate-800">{t.sections.contact}</span>
            <span className="text-xs text-slate-400 truncate max-w-[140px]">
              {bank.contact.name}
            </span>
          </div>
          <span
            onClick={(e) => {
              e.stopPropagation();
              onOpenBankSection('contact');
            }}
            className="text-[11px] font-medium text-indigo-600 hover:underline px-2 py-0.5 rounded"
          >
            {t.editInBank}
          </span>
        </button>

        {expanded.contact && (
          <div className="px-3.5 pb-3 pt-1 border-t border-slate-100 flex flex-wrap gap-4 text-xs text-slate-700">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={variant.showPhone}
                onChange={(e) =>
                  onUpdateVariant((v) => ({ ...v, showPhone: e.target.checked }))
                }
                className="rounded border-slate-300 text-indigo-600"
              />
              {t.contactPhone}
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={variant.showLinkedin}
                onChange={(e) =>
                  onUpdateVariant((v) => ({ ...v, showLinkedin: e.target.checked }))
                }
                className="rounded border-slate-300 text-indigo-600"
              />
              {t.contactLinkedin}
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={variant.showWebsite}
                onChange={(e) =>
                  onUpdateVariant((v) => ({ ...v, showWebsite: e.target.checked }))
                }
                className="rounded border-slate-300 text-indigo-600"
              />
              {t.contactWebsite}
            </label>
          </div>
        )}
      </div>

      {/* Ordered Resume Sections */}
      {variant.sectionOrder.map((secKey, idx) => {
        const visible = variant.visibleSections[secKey];
        const isOpen = expanded[secKey];

        return (
          <div
            key={secKey}
            className={`rounded-xl border overflow-hidden transition ${
              visible ? 'border-slate-200 bg-white' : 'border-slate-200/70 bg-slate-50/80 opacity-65'
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 bg-white/60">
              <button
                type="button"
                onClick={() => toggleExpand(secKey)}
                className="flex items-center gap-2 flex-1 min-w-0 text-left"
              >
                {isOpen ? (
                  <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                ) : (
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                )}
                <span className="text-sm font-semibold text-slate-800 truncate">
                  {t.sections[secKey]}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium shrink-0">
                  {getSectionBadge(secKey)}
                </span>
              </button>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => moveSection(secKey, -1)}
                  className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 disabled:opacity-25"
                  title={t.moveUp}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === variant.sectionOrder.length - 1}
                  onClick={() => moveSection(secKey, 1)}
                  className="p-1 rounded hover:bg-slate-100 text-slate-400 hover:text-slate-700 disabled:opacity-25"
                  title={t.moveDown}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => toggleSectionVisible(secKey)}
                  className={`p-1.5 rounded-lg transition ${
                    visible
                      ? 'text-indigo-600 bg-indigo-50 hover:bg-indigo-100'
                      : 'text-slate-400 hover:bg-slate-200'
                  }`}
                  title={visible ? 'Hide section' : 'Show section'}
                >
                  {visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            {isOpen && visible && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-100">
                {renderSectionBody(secKey)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
