import React, { useEffect, useRef, useState } from 'react';
import { MasterBank, ResumeVariant, SectionKey } from '../types/cv';
import { COURSEWORK_LABEL, DEFAULT_SECTION_TITLES, pickText, UI_STRINGS } from '../utils/i18n';
import { RichTextPreview } from './RichTextPreview';
import { AlertTriangle, CheckCircle2, Download, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { downloadResumePdf } from '../utils/pdfExporter';

interface Props {
  bank: MasterBank;
  variant: ResumeVariant;
  uiLang: 'en' | 'pt';
}

function normalizeUrl(url: string): string {
  const t = url.trim();
  if (!t) return '#';
  return /^(https?:\/\/|mailto:)/i.test(t) ? t : `https://${t}`;
}

export const LatexPreview: React.FC<Props> = ({ bank, variant, uiLang }) => {
  const lang = variant.language;
  const titles = DEFAULT_SECTION_TITLES[lang];
  const t = UI_STRINGS[uiLang];

  const containerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

  const [zoomMode, setZoomMode] = useState<'fit' | number>('fit');
  const [fitScale, setFitScale] = useState(0.72);
  const [overflowsOnePage, setOverflowsOnePage] = useState(false);
  const [sheetHeightPx, setSheetHeightPx] = useState(1056);

  // Compute responsive fit scale (8.5in = 816px at 96dpi)
  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const availWidth = containerRef.current.clientWidth - 40;
      const targetWidth = 816;
      const computed = Math.min(1, Math.max(0.42, availWidth / targetWidth));
      setFitScale(computed);
    };
    updateScale();
    const obs = new ResizeObserver(updateScale);
    if (containerRef.current) obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, []);

  // Measure sheet height for 1-page overflow check (11in = 1056px at 96dpi)
  useEffect(() => {
    if (!sheetRef.current) return;
    const h = sheetRef.current.scrollHeight;
    setSheetHeightPx(h);
    setOverflowsOnePage(h > 1062);
  }, [bank, variant]);

  const scale = zoomMode === 'fit' ? fitScale : zoomMode;

  const addr1Parts: React.ReactNode[] = [];
  if (variant.showPhone && (bank.contact.phone || '').trim()) {
    addr1Parts.push(<span key="phone">{bank.contact.phone.trim()}</span>);
  }
  const loc = pickText(bank.contact.location, lang);
  if (loc) {
    addr1Parts.push(<span key="loc">{loc}</span>);
  }

  const addr2Parts: React.ReactNode[] = [];
  if ((bank.contact.email || '').trim()) {
    addr2Parts.push(
      <a key="email" href={`mailto:${bank.contact.email.trim()}`} className="latex-link">
        {bank.contact.email.trim()}
      </a>
    );
  }
  if (variant.showLinkedin && (bank.contact.linkedinUrl || '').trim()) {
    addr2Parts.push(
      <a
        key="linkedin"
        href={normalizeUrl(bank.contact.linkedinUrl)}
        target="_blank"
        rel="noopener noreferrer"
        className="latex-link"
      >
        {(bank.contact.linkedinDisplay || '').trim() || bank.contact.linkedinUrl.trim()}
      </a>
    );
  }
  if (variant.showWebsite && (bank.contact.websiteUrl || '').trim()) {
    addr2Parts.push(
      <a
        key="web"
        href={normalizeUrl(bank.contact.websiteUrl)}
        target="_blank"
        rel="noopener noreferrer"
        className="latex-link"
      >
        {(bank.contact.websiteDisplay || '').trim() || bank.contact.websiteUrl.trim()}
      </a>
    );
  }

  const joinWithDiamond = (items: React.ReactNode[]) =>
    items.map((item, i) => (
      <React.Fragment key={i}>
        {i > 0 && <span className="latex-diamond">◇</span>}
        {item}
      </React.Fragment>
    ));

  const renderSection = (key: SectionKey) => {
    if (!variant.visibleSections[key]) return null;

    switch (key) {
      case 'objective': {
        let objText = variant.customObjective.trim();
        if (!objText && variant.selectedObjectiveId) {
          const found = bank.objectives.find((o) => o.id === variant.selectedObjectiveId);
          objText = pickText(found?.text, lang);
        }
        if (!objText) return null;
        return (
          <section key={key} className="latex-section">
            <div className="latex-section-title">{titles.objective}</div>
            <p className="m-0">
              <RichTextPreview text={objText} />
            </p>
          </section>
        );
      }

      case 'education': {
        const items = variant.selectedEducationIds
          .map((id) => bank.educations.find((e) => e.id === id))
          .filter((e): e is NonNullable<typeof e> => Boolean(e));
        if (items.length === 0) return null;

        return (
          <section key={key} className="latex-section">
            <div className="latex-section-title">{titles.education}</div>
            <div className="space-y-1.5">
              {items.map((edu) => {
                const coursework = pickText(edu.coursework, lang);
                const showCoursework = variant.showCourseworkIds.includes(edu.id) && coursework;
                return (
                  <div key={edu.id}>
                    <div className="flex justify-between items-baseline gap-2">
                      <div>
                        <strong>{pickText(edu.degree, lang)}</strong>, {edu.institution}
                      </div>
                      <div className="shrink-0">{pickText(edu.period, lang)}</div>
                    </div>
                    {showCoursework && (
                      <div>
                        {COURSEWORK_LABEL[lang]}: <RichTextPreview text={coursework} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      }

      case 'skills': {
        const rows = variant.selectedSkills
          .map((sel) => {
            const cat = bank.skillCategories.find((c) => c.id === sel.categoryId);
            if (!cat) return null;
            const chosen = sel.skillIds
              .map((sid) => cat.skills.find((s) => s.id === sid))
              .filter((s): s is NonNullable<typeof s> => Boolean(s))
              .map((s) => (lang === 'pt' && s.ptName?.trim() ? s.ptName.trim() : s.name.trim()))
              .filter(Boolean);
            if (chosen.length === 0) return null;
            return {
              id: cat.id,
              name: pickText(cat.name, lang),
              value: chosen.join(', '),
            };
          })
          .filter((r): r is NonNullable<typeof r> => Boolean(r));

        if (rows.length === 0) return null;

        return (
          <section key={key} className="latex-section">
            <div className="latex-section-title">{titles.skills}</div>
            <table className="latex-skills-table">
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td className="skill-cat">{row.name}</td>
                    <td>{row.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      }

      case 'experience': {
        const entries = variant.selectedExperiences
          .map((sel) => {
            const exp = bank.experiences.find((e) => e.id === sel.experienceId);
            if (!exp) return null;
            const bullets = sel.bulletIds
              .map((bid) => exp.bullets.find((b) => b.id === bid))
              .filter((b): b is NonNullable<typeof b> => Boolean(b));
            return { exp, bullets };
          })
          .filter((x): x is NonNullable<typeof x> => Boolean(x));

        if (entries.length === 0) return null;

        return (
          <section key={key} className="latex-section">
            <div className="latex-section-title">{titles.experience}</div>
            <div className="space-y-2">
              {entries.map(({ exp, bullets }) => (
                <div key={exp.id}>
                  <div className="flex justify-between items-baseline gap-2">
                    <strong>{pickText(exp.role, lang)}</strong>
                    <span className="shrink-0">{pickText(exp.period, lang)}</span>
                  </div>
                  <div className="flex justify-between items-baseline gap-2">
                    <span>{exp.company}</span>
                    <em className="shrink-0">{pickText(exp.location, lang)}</em>
                  </div>
                  {bullets.length > 0 && (
                    <ul className="latex-bullets">
                      {bullets.map((b) => (
                        <li key={b.id}>
                          <RichTextPreview text={pickText(b.text, lang)} />
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          </section>
        );
      }

      case 'projects': {
        const items = variant.selectedProjectIds
          .map((id) => bank.projects.find((p) => p.id === id))
          .filter((p): p is NonNullable<typeof p> => Boolean(p));
        if (items.length === 0) return null;

        return (
          <section key={key} className="latex-section">
            <div className="latex-section-title">{titles.projects}</div>
            <div className="space-y-1.5">
              {items.map((proj) => {
                const linkLabel =
                  pickText(proj.linkLabel, lang) || (lang === 'pt' ? '(Ver projeto)' : '(Try it here)');
                const cleanLabel = linkLabel.startsWith('(') ? linkLabel : `(${linkLabel})`;
                return (
                  <div key={proj.id}>
                    <strong>{pickText(proj.title, lang)}.</strong>{' '}
                    <RichTextPreview text={pickText(proj.description, lang)} />
                    {proj.linkUrl?.trim() && (
                      <>
                        {' '}
                        <a
                          href={normalizeUrl(proj.linkUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="latex-link"
                        >
                          {cleanLabel}
                        </a>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      }

      case 'extraCurricular': {
        const items = variant.selectedExtraCurricularIds
          .map((id) => bank.extraCurriculars.find((e) => e.id === id))
          .filter((e): e is NonNullable<typeof e> => Boolean(e));
        if (items.length === 0) return null;

        return (
          <section key={key} className="latex-section">
            <div className="latex-section-title">{titles.extraCurricular}</div>
            <ul className="latex-bullets">
              {items.map((item) => (
                <li key={item.id}>
                  <RichTextPreview text={pickText(item.text, lang)} />
                </li>
              ))}
            </ul>
          </section>
        );
      }

      case 'leadership': {
        const items = variant.selectedLeadershipIds
          .map((id) => bank.leadership.find((l) => l.id === id))
          .filter((l): l is NonNullable<typeof l> => Boolean(l));
        if (items.length === 0) return null;

        return (
          <section key={key} className="latex-section">
            <div className="latex-section-title">{titles.leadership}</div>
            <ul className="latex-bullets">
              {items.map((item) => (
                <li key={item.id}>
                  <RichTextPreview text={pickText(item.text, lang)} />
                </li>
              ))}
            </ul>
          </section>
        );
      }
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Preview Toolbar */}
      <div className="no-print flex items-center justify-between gap-2 px-4 py-2 bg-slate-100/90 border-b border-slate-200 text-xs">
        <div className="flex items-center gap-2">
          {overflowsOnePage ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-medium">
              <AlertTriangle className="w-3.5 h-3.5" />
              {t.pageStatusWarn}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5" />
              {t.pageStatusOk}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => downloadResumePdf(bank, variant)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-2xs transition"
          >
            <Download className="w-3.5 h-3.5" />
            {t.savePdf}
          </button>

          <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
          <button
            type="button"
            onClick={() => setZoomMode(Math.max(0.5, Number((scale - 0.1).toFixed(2))))}
            className="p-1 rounded hover:bg-slate-100 text-slate-600"
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomMode('fit')}
            className={`px-2 py-0.5 rounded font-medium ${
              zoomMode === 'fit' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'
            }`}
            title="Fit to pane"
          >
            {zoomMode === 'fit' ? 'Fit' : `${Math.round(scale * 100)}%`}
          </button>
          <button
            type="button"
            onClick={() => setZoomMode(Math.min(1.25, Number((scale + 0.1).toFixed(2))))}
            className="p-1 rounded hover:bg-slate-100 text-slate-600"
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setZoomMode(1)}
            className={`p-1 rounded ${zoomMode === 1 ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}
            title="100%"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
        </div>
      </div>

      {/* Scrollable Paper Canvas */}
      <div
        ref={containerRef}
        className="flex-1 overflow-auto bg-slate-200/75 p-5 flex justify-center print-only-container"
      >
        <div
          className="print-only-container"
          style={{
            width: `${816 * scale}px`,
            height: `${Math.max(1056, sheetHeightPx) * scale}px`,
            flexShrink: 0,
          }}
        >
          <div
            ref={sheetRef}
            className="latex-sheet shadow-xl ring-1 ring-slate-900/10 origin-top-left"
            style={{
              transform: `scale(${scale})`,
            }}
          >
            {/* Header */}
            <header className="mb-1">
              <div className="latex-name">{bank.contact.name || 'Firstname Lastname'}</div>
              {addr1Parts.length > 0 && <div className="latex-address">{joinWithDiamond(addr1Parts)}</div>}
              {addr2Parts.length > 0 && <div className="latex-address">{joinWithDiamond(addr2Parts)}</div>}
            </header>

            {/* Ordered Sections */}
            {variant.sectionOrder.map(renderSection)}

            {/* Visual 1-page boundary line when overflowing */}
            {overflowsOnePage && (
              <div
                className="page-break-indicator pointer-events-none absolute left-0 right-0 border-t-2 border-dashed border-amber-500/80 flex justify-end pr-3"
                style={{ top: '11in' }}
              >
                <span className="bg-amber-100 text-amber-800 text-[9px] font-sans font-semibold px-1.5 py-0.5 rounded-b">
                  Page 1 end (11in)
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
