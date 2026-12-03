import React, { useState } from 'react';
import {
  Briefcase,
  Code2,
  FolderGit2,
  GraduationCap,
  HeartHandshake,
  Languages,
  Plus,
  Sparkles,
  Target,
  Trash2,
  Upload,
  User,
  X,
} from 'lucide-react';
import { BilingualText, Lang, MasterBank } from '../types/cv';
import { UI_STRINGS } from '../utils/i18n';
import { uid } from '../utils/id';

export type BankTab =
  | 'contact'
  | 'objectives'
  | 'education'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'extra'
  | 'leadership';

interface Props {
  bank: MasterBank;
  uiLang: Lang;
  activeTab: BankTab;
  onChangeTab: (tab: BankTab) => void;
  onUpdateBank: (updater: (b: MasterBank) => MasterBank) => void;
  onOpenImport: () => void;
}

interface BilingualFieldProps {
  label: string;
  value: BilingualText;
  onChange: (next: BilingualText) => void;
  showPt: boolean;
  multiline?: boolean;
  rows?: number;
  placeholderEn?: string;
  placeholderPt?: string;
}

const BilingualInput: React.FC<BilingualFieldProps> = ({
  label,
  value,
  onChange,
  showPt,
  multiline = false,
  rows = 2,
  placeholderEn = '',
  placeholderPt = '',
}) => {
  const inputCls =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none';

  return (
    <div>
      <label className="block text-xs font-medium text-slate-600 mb-1">{label}</label>
      <div className={`grid gap-2 ${showPt ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
        <div>
          {showPt && (
            <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-indigo-600 mb-0.5">
              EN
            </span>
          )}
          {multiline ? (
            <textarea
              rows={rows}
              value={value.en}
              onChange={(e) => onChange({ ...value, en: e.target.value })}
              placeholder={placeholderEn}
              className={inputCls}
            />
          ) : (
            <input
              type="text"
              value={value.en}
              onChange={(e) => onChange({ ...value, en: e.target.value })}
              placeholder={placeholderEn}
              className={inputCls}
            />
          )}
        </div>
        {showPt && (
          <div>
            <span className="inline-block text-[10px] font-semibold uppercase tracking-wider text-emerald-600 mb-0.5">
              PT-BR (optional)
            </span>
            {multiline ? (
              <textarea
                rows={rows}
                value={value.pt}
                onChange={(e) => onChange({ ...value, pt: e.target.value })}
                placeholder={placeholderPt}
                className={inputCls}
              />
            ) : (
              <input
                type="text"
                value={value.pt}
                onChange={(e) => onChange({ ...value, pt: e.target.value })}
                placeholder={placeholderPt}
                className={inputCls}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export const BankEditor: React.FC<Props> = ({
  bank,
  uiLang,
  activeTab,
  onChangeTab,
  onUpdateBank,
  onOpenImport,
}) => {
  const t = UI_STRINGS[uiLang];
  const [showPt, setShowPt] = useState(true);
  const [newSkillDraft, setNewSkillDraft] = useState<Record<string, { name: string; ptName: string }>>({});

  const navItems: { id: BankTab; label: string; icon: React.ReactNode; count?: number }[] = [
    { id: 'contact', label: t.sections.contact, icon: <User className="w-4 h-4" /> },
    {
      id: 'experience',
      label: t.sections.experience,
      icon: <Briefcase className="w-4 h-4" />,
      count: bank.experiences.length,
    },
    {
      id: 'skills',
      label: t.sections.skills,
      icon: <Code2 className="w-4 h-4" />,
      count: bank.skillCategories.reduce((a, c) => a + c.skills.length, 0),
    },
    {
      id: 'objectives',
      label: t.sections.objective,
      icon: <Target className="w-4 h-4" />,
      count: bank.objectives.length,
    },
    {
      id: 'projects',
      label: t.sections.projects,
      icon: <FolderGit2 className="w-4 h-4" />,
      count: bank.projects.length,
    },
    {
      id: 'education',
      label: t.sections.education,
      icon: <GraduationCap className="w-4 h-4" />,
      count: bank.educations.length,
    },
    {
      id: 'extra',
      label: t.sections.extraCurricular,
      icon: <Sparkles className="w-4 h-4" />,
      count: bank.extraCurriculars.length,
    },
    {
      id: 'leadership',
      label: t.sections.leadership,
      icon: <HeartHandshake className="w-4 h-4" />,
      count: bank.leadership.length,
    },
  ];

  const handleAddSkillToCat = (catId: string) => {
    const draft = newSkillDraft[catId];
    const name = draft?.name?.trim();
    if (!name) return;
    const ptName = draft?.ptName?.trim() || undefined;
    // Allow comma-separated entry when ptName is empty
    const items = ptName
      ? [{ id: uid('sk'), name, ptName }]
      : name
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
          .map((s) => ({ id: uid('sk'), name: s }));

    onUpdateBank((b) => ({
      ...b,
      skillCategories: b.skillCategories.map((c) =>
        c.id === catId ? { ...c, skills: [...c.skills, ...items] } : c
      ),
    }));
    setNewSkillDraft((prev) => ({ ...prev, [catId]: { name: '', ptName: '' } }));
  };

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-6">
      {/* Intro & Bilingual Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5 bg-white rounded-xl border border-slate-200 px-4 py-3">
        <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">{t.bankHint}</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200 hover:bg-sky-100 transition"
          >
            <Upload className="w-3.5 h-3.5" />
            {t.importLinkedinPdf}
          </button>
          <button
            type="button"
            onClick={() => setShowPt((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition ${
              showPt
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            {showPt ? 'EN + PT-BR' : 'EN only'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[230px_1fr] gap-5 items-start">
        {/* Left Navigation */}
        <nav className="bg-white rounded-xl border border-slate-200 p-2 space-y-1 lg:sticky lg:top-4">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition ${
                  active
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2 truncate">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                      active ? 'bg-indigo-500 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Main Editor Pane */}
        <div className="space-y-4">
          {/* CONTACT */}
          {activeTab === 'contact' && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
              <h2 className="text-base font-bold text-slate-900">{t.sections.contact}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.nameField}
                  </label>
                  <input
                    type="text"
                    value={bank.contact.name}
                    onChange={(e) =>
                      onUpdateBank((b) => ({
                        ...b,
                        contact: { ...b.contact, name: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.emailField}
                  </label>
                  <input
                    type="email"
                    value={bank.contact.email}
                    onChange={(e) =>
                      onUpdateBank((b) => ({
                        ...b,
                        contact: { ...b.contact, email: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.phoneField}
                  </label>
                  <input
                    type="text"
                    value={bank.contact.phone}
                    onChange={(e) =>
                      onUpdateBank((b) => ({
                        ...b,
                        contact: { ...b.contact, phone: e.target.value },
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div className="md:col-span-2">
                  <BilingualInput
                    label={t.locationField}
                    value={bank.contact.location}
                    onChange={(location) =>
                      onUpdateBank((b) => ({ ...b, contact: { ...b.contact, location } }))
                    }
                    showPt={showPt}
                    placeholderEn="San Francisco, CA"
                    placeholderPt="São Paulo, SP"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.linkedinUrlField}
                  </label>
                  <input
                    type="text"
                    value={bank.contact.linkedinUrl}
                    onChange={(e) =>
                      onUpdateBank((b) => ({
                        ...b,
                        contact: { ...b.contact, linkedinUrl: e.target.value },
                      }))
                    }
                    placeholder="https://linkedin.com/in/username"
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.linkedinDisplayField}
                  </label>
                  <input
                    type="text"
                    value={bank.contact.linkedinDisplay}
                    onChange={(e) =>
                      onUpdateBank((b) => ({
                        ...b,
                        contact: { ...b.contact, linkedinDisplay: e.target.value },
                      }))
                    }
                    placeholder="linkedin.com/in/username"
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.websiteUrlField}
                  </label>
                  <input
                    type="text"
                    value={bank.contact.websiteUrl}
                    onChange={(e) =>
                      onUpdateBank((b) => ({
                        ...b,
                        contact: { ...b.contact, websiteUrl: e.target.value },
                      }))
                    }
                    placeholder="https://mysite.dev"
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {t.websiteDisplayField}
                  </label>
                  <input
                    type="text"
                    value={bank.contact.websiteDisplay}
                    onChange={(e) =>
                      onUpdateBank((b) => ({
                        ...b,
                        contact: { ...b.contact, websiteDisplay: e.target.value },
                      }))
                    }
                    placeholder="mysite.dev"
                    className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* OBJECTIVES */}
          {activeTab === 'objectives' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">{t.sections.objective}</h2>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBank((b) => ({
                      ...b,
                      objectives: [
                        ...b.objectives,
                        { id: uid('obj'), label: 'New Objective', text: { en: '', pt: '' } },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t.addObjective}
                </button>
              </div>
              {bank.objectives.map((obj) => (
                <div
                  key={obj.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={obj.label}
                      onChange={(e) =>
                        onUpdateBank((b) => ({
                          ...b,
                          objectives: b.objectives.map((o) =>
                            o.id === obj.id ? { ...o, label: e.target.value } : o
                          ),
                        }))
                      }
                      placeholder={t.presetLabelField}
                      className="flex-1 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-800 focus:border-indigo-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateBank((b) => ({
                          ...b,
                          objectives: b.objectives.filter((o) => o.id !== obj.id),
                        }))
                      }
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                      title={t.remove}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <BilingualInput
                    label={t.sections.objective}
                    value={obj.text}
                    onChange={(text) =>
                      onUpdateBank((b) => ({
                        ...b,
                        objectives: b.objectives.map((o) =>
                          o.id === obj.id ? { ...o, text } : o
                        ),
                      }))
                    }
                    showPt={showPt}
                    multiline
                    rows={3}
                  />
                </div>
              ))}
            </div>
          )}

          {/* EDUCATION */}
          {activeTab === 'education' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">{t.sections.education}</h2>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBank((b) => ({
                      ...b,
                      educations: [
                        ...b.educations,
                        {
                          id: uid('edu'),
                          degree: { en: '', pt: '' },
                          institution: '',
                          period: { en: '', pt: '' },
                          coursework: { en: '', pt: '' },
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t.addEducation}
                </button>
              </div>
              {bank.educations.map((edu) => (
                <div
                  key={edu.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1">
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        {t.institutionField}
                      </label>
                      <input
                        type="text"
                        value={edu.institution}
                        onChange={(e) =>
                          onUpdateBank((b) => ({
                            ...b,
                            educations: b.educations.map((x) =>
                              x.id === edu.id ? { ...x, institution: e.target.value } : x
                            ),
                          }))
                        }
                        placeholder="Stanford University"
                        className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateBank((b) => ({
                          ...b,
                          educations: b.educations.filter((x) => x.id !== edu.id),
                        }))
                      }
                      className="mt-5 p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <BilingualInput
                    label={t.degreeField}
                    value={edu.degree}
                    onChange={(degree) =>
                      onUpdateBank((b) => ({
                        ...b,
                        educations: b.educations.map((x) =>
                          x.id === edu.id ? { ...x, degree } : x
                        ),
                      }))
                    }
                    showPt={showPt}
                    placeholderEn="B.S. in Computer Science"
                    placeholderPt="Bacharelado em Ciência da Computação"
                  />
                  <BilingualInput
                    label={t.periodField}
                    value={edu.period}
                    onChange={(period) =>
                      onUpdateBank((b) => ({
                        ...b,
                        educations: b.educations.map((x) =>
                          x.id === edu.id ? { ...x, period } : x
                        ),
                      }))
                    }
                    showPt={showPt}
                    placeholderEn="2017 - 2021"
                    placeholderPt="2017 - 2021"
                  />
                  <BilingualInput
                    label={t.courseworkField}
                    value={edu.coursework}
                    onChange={(coursework) =>
                      onUpdateBank((b) => ({
                        ...b,
                        educations: b.educations.map((x) =>
                          x.id === edu.id ? { ...x, coursework } : x
                        ),
                      }))
                    }
                    showPt={showPt}
                    placeholderEn="Algorithms, Distributed Systems, Databases"
                    placeholderPt="Algoritmos, Sistemas Distribuídos, Banco de Dados"
                  />
                </div>
              ))}
            </div>
          )}

          {/* SKILLS */}
          {activeTab === 'skills' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">{t.sections.skills}</h2>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBank((b) => ({
                      ...b,
                      skillCategories: [
                        ...b.skillCategories,
                        { id: uid('cat'), name: { en: 'New Category', pt: 'Nova Categoria' }, skills: [] },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t.addCategory}
                </button>
              </div>

              {bank.skillCategories.map((cat) => {
                const draft = newSkillDraft[cat.id] || { name: '', ptName: '' };
                return (
                  <div
                    key={cat.id}
                    className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1">
                        <BilingualInput
                          label={t.categoryNameField}
                          value={cat.name}
                          onChange={(name) =>
                            onUpdateBank((b) => ({
                              ...b,
                              skillCategories: b.skillCategories.map((c) =>
                                c.id === cat.id ? { ...c, name } : c
                              ),
                            }))
                          }
                          showPt={showPt}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateBank((b) => ({
                            ...b,
                            skillCategories: b.skillCategories.filter((c) => c.id !== cat.id),
                          }))
                        }
                        className="mt-5 p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Existing skill chips */}
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {cat.skills.map((sk) => (
                        <span
                          key={sk.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium"
                        >
                          <span>
                            {sk.name}
                            {sk.ptName ? ` (${sk.ptName})` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBank((b) => ({
                                ...b,
                                skillCategories: b.skillCategories.map((c) =>
                                  c.id === cat.id
                                    ? { ...c, skills: c.skills.filter((s) => s.id !== sk.id) }
                                    : c
                                ),
                              }))
                            }
                            className="text-slate-400 hover:text-red-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>

                    {/* Add skill row */}
                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      <input
                        type="text"
                        value={draft.name}
                        onChange={(e) =>
                          setNewSkillDraft((prev) => ({
                            ...prev,
                            [cat.id]: { ...draft, name: e.target.value },
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddSkillToCat(cat.id);
                          }
                        }}
                        placeholder={`${t.skillNameEn} (e.g. React, Docker, AWS)`}
                        className="flex-1 min-w-[180px] rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      {showPt && (
                        <input
                          type="text"
                          value={draft.ptName}
                          onChange={(e) =>
                            setNewSkillDraft((prev) => ({
                              ...prev,
                              [cat.id]: { ...draft, ptName: e.target.value },
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddSkillToCat(cat.id);
                            }
                          }}
                          placeholder={t.skillNamePt}
                          className="w-48 rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => handleAddSkillToCat(cat.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {t.add}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* EXPERIENCE */}
          {activeTab === 'experience' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{t.sections.experience}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{t.linkTip}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBank((b) => ({
                      ...b,
                      experiences: [
                        {
                          id: uid('exp'),
                          role: { en: 'Software Engineer', pt: 'Engenheiro de Software' },
                          company: 'New Company',
                          period: { en: 'Jan 2024 - Present', pt: 'Jan 2024 - Atual' },
                          location: { en: 'Remote', pt: 'Remoto' },
                          bullets: [],
                        },
                        ...b.experiences,
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t.addExperience}
                </button>
              </div>

              {bank.experiences.map((exp) => (
                <div
                  key={exp.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">
                          {t.companyField}
                        </label>
                        <input
                          type="text"
                          value={exp.company}
                          onChange={(e) =>
                            onUpdateBank((b) => ({
                              ...b,
                              experiences: b.experiences.map((x) =>
                                x.id === exp.id ? { ...x, company: e.target.value } : x
                              ),
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <BilingualInput
                          label={t.roleField}
                          value={exp.role}
                          onChange={(role) =>
                            onUpdateBank((b) => ({
                              ...b,
                              experiences: b.experiences.map((x) =>
                                x.id === exp.id ? { ...x, role } : x
                              ),
                            }))
                          }
                          showPt={showPt}
                        />
                      </div>
                      <BilingualInput
                        label={t.periodField}
                        value={exp.period}
                        onChange={(period) =>
                          onUpdateBank((b) => ({
                            ...b,
                            experiences: b.experiences.map((x) =>
                              x.id === exp.id ? { ...x, period } : x
                            ),
                          }))
                        }
                        showPt={showPt}
                      />
                      <BilingualInput
                        label={t.locationField}
                        value={exp.location}
                        onChange={(location) =>
                          onUpdateBank((b) => ({
                            ...b,
                            experiences: b.experiences.map((x) =>
                              x.id === exp.id ? { ...x, location } : x
                            ),
                          }))
                        }
                        showPt={showPt}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateBank((b) => ({
                          ...b,
                          experiences: b.experiences.filter((x) => x.id !== exp.id),
                        }))
                      }
                      className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                      title={t.remove}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Bullet Bank for this Experience */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        {uiLang === 'pt'
                          ? `Banco de Atividades (${exp.bullets.length})`
                          : `Activity / Bullet Bank (${exp.bullets.length})`}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateBank((b) => ({
                            ...b,
                            experiences: b.experiences.map((x) =>
                              x.id === exp.id
                                ? {
                                    ...x,
                                    bullets: [
                                      ...x.bullets,
                                      { id: uid('b'), text: { en: '', pt: '' }, tags: [] },
                                    ],
                                  }
                                : x
                            ),
                          }))
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        {t.addBullet}
                      </button>
                    </div>

                    {exp.bullets.map((bullet, bIdx) => (
                      <div
                        key={bullet.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-500">
                            #{bIdx + 1}
                          </span>
                          <div className="flex items-center gap-2 flex-1 max-w-xs">
                            <input
                              type="text"
                              value={(bullet.tags || []).join(', ')}
                              onChange={(e) => {
                                const tags = e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean);
                                onUpdateBank((b) => ({
                                  ...b,
                                  experiences: b.experiences.map((x) =>
                                    x.id === exp.id
                                      ? {
                                          ...x,
                                          bullets: x.bullets.map((bl) =>
                                            bl.id === bullet.id ? { ...bl, tags } : bl
                                          ),
                                        }
                                      : x
                                  ),
                                }));
                              }}
                              placeholder={t.tagsField}
                              className="w-full rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] text-slate-600 focus:border-indigo-500 focus:outline-none"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBank((b) => ({
                                ...b,
                                experiences: b.experiences.map((x) =>
                                  x.id === exp.id
                                    ? {
                                        ...x,
                                        bullets: x.bullets.filter((bl) => bl.id !== bullet.id),
                                      }
                                    : x
                                ),
                              }))
                            }
                            className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <BilingualInput
                          label=""
                          value={bullet.text}
                          onChange={(text) =>
                            onUpdateBank((b) => ({
                              ...b,
                              experiences: b.experiences.map((x) =>
                                x.id === exp.id
                                  ? {
                                      ...x,
                                      bullets: x.bullets.map((bl) =>
                                        bl.id === bullet.id ? { ...bl, text } : bl
                                      ),
                                    }
                                  : x
                              ),
                            }))
                          }
                          showPt={showPt}
                          multiline
                          rows={3}
                          placeholderEn="Achieved X% growth for XYZ using A, B, and C..."
                          placeholderPt="Alcancei X% de melhoria em XYZ usando A, B e C..."
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* PROJECTS */}
          {activeTab === 'projects' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">{t.sections.projects}</h2>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBank((b) => ({
                      ...b,
                      projects: [
                        ...b.projects,
                        {
                          id: uid('proj'),
                          title: { en: '', pt: '' },
                          description: { en: '', pt: '' },
                          linkLabel: { en: '(Try it here)', pt: '(Ver projeto)' },
                          linkUrl: '',
                        },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t.addProject}
                </button>
              </div>
              {bank.projects.map((proj) => (
                <div
                  key={proj.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1">
                      <BilingualInput
                        label={t.projectTitleField}
                        value={proj.title}
                        onChange={(title) =>
                          onUpdateBank((b) => ({
                            ...b,
                            projects: b.projects.map((p) =>
                              p.id === proj.id ? { ...p, title } : p
                            ),
                          }))
                        }
                        showPt={showPt}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateBank((b) => ({
                          ...b,
                          projects: b.projects.filter((p) => p.id !== proj.id),
                        }))
                      }
                      className="mt-5 p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <BilingualInput
                    label={t.projectDescField}
                    value={proj.description}
                    onChange={(description) =>
                      onUpdateBank((b) => ({
                        ...b,
                        projects: b.projects.map((p) =>
                          p.id === proj.id ? { ...p, description } : p
                        ),
                      }))
                    }
                    showPt={showPt}
                    multiline
                    rows={2}
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        {t.linkUrlField}
                      </label>
                      <input
                        type="text"
                        value={proj.linkUrl || ''}
                        onChange={(e) =>
                          onUpdateBank((b) => ({
                            ...b,
                            projects: b.projects.map((p) =>
                              p.id === proj.id ? { ...p, linkUrl: e.target.value } : p
                            ),
                          }))
                        }
                        placeholder="https://github.com/..."
                        className="w-full rounded-lg border border-slate-200 px-3 py-1.5 text-sm focus:border-indigo-500 focus:outline-none"
                      />
                    </div>
                    <BilingualInput
                      label={t.linkLabelField}
                      value={proj.linkLabel || { en: '', pt: '' }}
                      onChange={(linkLabel) =>
                        onUpdateBank((b) => ({
                          ...b,
                          projects: b.projects.map((p) =>
                            p.id === proj.id ? { ...p, linkLabel } : p
                          ),
                        }))
                      }
                      showPt={showPt}
                      placeholderEn="(Try it here)"
                      placeholderPt="(Ver projeto)"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* EXTRA-CURRICULAR */}
          {activeTab === 'extra' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {t.sections.extraCurricular}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">{t.linkTip}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBank((b) => ({
                      ...b,
                      extraCurriculars: [
                        ...b.extraCurriculars,
                        { id: uid('ext'), text: { en: '', pt: '' } },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t.addExtra}
                </button>
              </div>
              {bank.extraCurriculars.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 flex items-start gap-2"
                >
                  <div className="flex-1">
                    <BilingualInput
                      label=""
                      value={item.text}
                      onChange={(text) =>
                        onUpdateBank((b) => ({
                          ...b,
                          extraCurriculars: b.extraCurriculars.map((x) =>
                            x.id === item.id ? { ...x, text } : x
                          ),
                        }))
                      }
                      showPt={showPt}
                      multiline
                      rows={2}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBank((b) => ({
                        ...b,
                        extraCurriculars: b.extraCurriculars.filter((x) => x.id !== item.id),
                      }))
                    }
                    className="mt-4 p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* LEADERSHIP */}
          {activeTab === 'leadership' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-slate-900">{t.sections.leadership}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{t.linkTip}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBank((b) => ({
                      ...b,
                      leadership: [
                        ...b.leadership,
                        { id: uid('lead'), text: { en: '', pt: '' } },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t.addLeadership}
                </button>
              </div>
              {bank.leadership.map((item) => (
                <div
                  key={item.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 flex items-start gap-2"
                >
                  <div className="flex-1">
                    <BilingualInput
                      label=""
                      value={item.text}
                      onChange={(text) =>
                        onUpdateBank((b) => ({
                          ...b,
                          leadership: b.leadership.map((x) =>
                            x.id === item.id ? { ...x, text } : x
                          ),
                        }))
                      }
                      showPt={showPt}
                      multiline
                      rows={2}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBank((b) => ({
                        ...b,
                        leadership: b.leadership.filter((x) => x.id !== item.id),
                      }))
                    }
                    className="mt-4 p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
