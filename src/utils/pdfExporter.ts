import { jsPDF } from 'jspdf';
import { MasterBank, ResumeVariant, SectionKey } from '../types/cv';
import { COURSEWORK_LABEL, DEFAULT_SECTION_TITLES, pickText } from './i18n';
import { slugifyFilename } from './id';

interface RichSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  url?: string;
}

interface WordToken {
  text: string;
  bold: boolean;
  italic: boolean;
  url?: string;
  isSpace: boolean;
}

const PAGE_W = 612; // 8.5in in pt
const PAGE_H = 792; // 11in in pt
const MARGIN = 28.8; // 0.4in in pt
const CONTENT_W = PAGE_W - MARGIN * 2; // 554.4pt

const TEXT_COLOR: [number, number, number] = [17, 17, 17];
const LINK_COLOR: [number, number, number] = [0, 115, 168]; // #0073a8
const RULE_COLOR: [number, number, number] = [26, 26, 26];

function normalizeUrl(url: string): string {
  const t = (url || '').trim();
  if (!t) return '';
  return /^(https?:\/\/|mailto:)/i.test(t) ? t : `https://${t}`;
}

/**
 * Replaces rare Unicode symbols unsupported by standard PDF WinAnsi encoding
 * with clean ASCII/WinAnsi equivalents while preserving all Portuguese accents.
 */
function sanitizePdfText(raw: string): string {
  return (raw || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, '...')
    .replace(/[▪▸▹‣◦●]/g, '-')
    .replace(/[\u200B-\u200D\uFEFF]/g, '');
}

/**
 * Parses inline markdown `[label](url)` and `**bold**` into rich spans.
 */
function parseRichText(text: string): RichSpan[] {
  const clean = sanitizePdfText(text);
  const tokenRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)|\*\*([^*]+)\*\*/g;
  const spans: RichSpan[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(clean)) !== null) {
    if (match.index > lastIdx) {
      spans.push({ text: clean.slice(lastIdx, match.index) });
    }
    if (match[1] && match[2]) {
      spans.push({ text: match[1], url: match[2] });
    } else if (match[3]) {
      spans.push({ text: match[3], bold: true });
    }
    lastIdx = tokenRegex.lastIndex;
  }

  if (lastIdx < clean.length) {
    spans.push({ text: clean.slice(lastIdx) });
  }

  return spans;
}

function drawDiamond(doc: jsPDF, cx: number, cy: number, r = 2.1): void {
  doc.setDrawColor(...TEXT_COLOR);
  doc.setLineWidth(0.55);
  doc.lines(
    [
      [r, -r],
      [r, r],
      [-r, r],
      [-r, -r],
    ],
    cx - r,
    cy,
    [1, 1],
    'S',
    true
  );
}

/**
 * Builds an ATS-friendly, vector-text FAANGPath PDF directly from the active CV state
 * with exact 0.4in margins, selectable text, clickable links, and zero browser print headers.
 */
export function buildResumePdf(bank: MasterBank, variant: ResumeVariant): jsPDF {
  const lang = variant.language === 'pt' ? 'pt' : 'en';
  const titles = DEFAULT_SECTION_TITLES[lang];

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
    compress: true,
  });

  doc.setProperties({
    title: `${bank.contact.name || 'Resume'} - ${variant.name}`,
    author: bank.contact.name || '',
    creator: 'Resume Bank',
  });

  const BODY_SIZE = 10.4;
  const LINE_H = 13.4;
  let y = MARGIN;

  const setFontStyle = (bold = false, italic = false, size = BODY_SIZE) => {
    const style =
      bold && italic ? 'bolditalic' : bold ? 'bold' : italic ? 'italic' : 'normal';
    doc.setFont('times', style);
    doc.setFontSize(size);
  };

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > PAGE_H - MARGIN) {
      doc.addPage('letter', 'portrait');
      y = MARGIN;
    }
  };

  /**
   * Renders rich inline spans with exact word-wrapping and clickable PDF link annotations.
   */
  const drawRichParagraph = (
    spans: RichSpan[],
    startX: number,
    maxWidth: number,
    fontSize = BODY_SIZE,
    lineHeight = LINE_H
  ) => {
    // Break spans into word & space tokens
    const tokens: WordToken[] = [];
    for (const sp of spans) {
      const parts = sp.text.split(/(\s+)/);
      for (const p of parts) {
        if (!p) continue;
        tokens.push({
          text: p,
          bold: Boolean(sp.bold),
          italic: Boolean(sp.italic),
          url: sp.url,
          isSpace: /^\s+$/.test(p),
        });
      }
    }

    // Group tokens into wrapped lines
    const lines: WordToken[][] = [];
    let currentLine: WordToken[] = [];
    let currentWidth = 0;

    for (const tok of tokens) {
      if (tok.isSpace && currentLine.length === 0) continue;
      setFontStyle(tok.bold, tok.italic, fontSize);
      const w = doc.getTextWidth(tok.text);

      if (currentLine.length > 0 && currentWidth + w > maxWidth && !tok.isSpace) {
        // Trim trailing space on line
        while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
          currentLine.pop();
        }
        lines.push(currentLine);
        currentLine = [tok];
        currentWidth = w;
      } else {
        currentLine.push(tok);
        currentWidth += w;
      }
    }
    if (currentLine.length > 0) {
      while (currentLine.length > 0 && currentLine[currentLine.length - 1].isSpace) {
        currentLine.pop();
      }
      if (currentLine.length > 0) lines.push(currentLine);
    }

    // Draw each line
    for (const lineTokens of lines) {
      ensureSpace(lineHeight);
      const baselineY = y + fontSize * 0.85;
      let cursorX = startX;

      for (const tok of lineTokens) {
        setFontStyle(tok.bold, tok.italic, fontSize);
        const w = doc.getTextWidth(tok.text);

        if (tok.url) {
          doc.setTextColor(...LINK_COLOR);
          doc.text(tok.text, cursorX, baselineY);
          doc.link(cursorX, baselineY - fontSize * 0.8, w, fontSize * 1.05, {
            url: tok.url,
          });
          doc.setTextColor(...TEXT_COLOR);
        } else {
          doc.setTextColor(...TEXT_COLOR);
          doc.text(tok.text, cursorX, baselineY);
        }
        cursorX += w;
      }
      y += lineHeight;
    }
  };

  const drawCenteredAddressLine = (items: { text: string; url?: string }[]) => {
    if (items.length === 0) return;
    const fontSize = 10.0;
    const diamondGap = 14;
    setFontStyle(false, false, fontSize);

    const widths = items.map((it) => doc.getTextWidth(it.text));
    const totalW =
      widths.reduce((a, b) => a + b, 0) + Math.max(0, items.length - 1) * diamondGap;

    let cursorX = (PAGE_W - totalW) / 2;
    const baselineY = y + fontSize * 0.85;

    items.forEach((it, idx) => {
      if (idx > 0) {
        drawDiamond(doc, cursorX + diamondGap / 2, baselineY - 3.1, 2.0);
        cursorX += diamondGap;
      }
      const w = widths[idx];
      if (it.url) {
        doc.setTextColor(...LINK_COLOR);
        doc.text(it.text, cursorX, baselineY);
        doc.link(cursorX, baselineY - fontSize * 0.8, w, fontSize * 1.05, {
          url: it.url,
        });
        doc.setTextColor(...TEXT_COLOR);
      } else {
        doc.setTextColor(...TEXT_COLOR);
        doc.text(it.text, cursorX, baselineY);
      }
      cursorX += w;
    });

    y += 13.2;
  };

  const drawSectionHeader = (title: string) => {
    y += 6.5;
    ensureSpace(34);
    const fontSize = 10.8;
    setFontStyle(true, false, fontSize);
    doc.setTextColor(...TEXT_COLOR);
    const baselineY = y + fontSize * 0.85;
    doc.text(sanitizePdfText(title).toUpperCase(), MARGIN, baselineY);
    const ruleY = baselineY + 2.8;
    doc.setDrawColor(...RULE_COLOR);
    doc.setLineWidth(0.75);
    doc.line(MARGIN, ruleY, PAGE_W - MARGIN, ruleY);
    y = ruleY + 5.2;
  };

  const drawBulletItem = (text: string) => {
    const bulletIndent = 14;
    const dotX = MARGIN + 5.5;
    ensureSpace(LINE_H);
    const dotY = y + BODY_SIZE * 0.52;
    doc.setFillColor(...TEXT_COLOR);
    doc.circle(dotX, dotY, 1.45, 'F');
    drawRichParagraph(parseRichText(text), MARGIN + bulletIndent, CONTENT_W - bulletIndent);
    y += 1.5;
  };

  // ==================== HEADER ====================
  const name = sanitizePdfText(bank.contact.name || 'Firstname Lastname').toUpperCase();
  setFontStyle(true, false, 18.5);
  doc.setTextColor(...TEXT_COLOR);
  doc.text(name, PAGE_W / 2, y + 15.5, { align: 'center' });
  y += 20.5;

  const addr1: { text: string; url?: string }[] = [];
  if (variant.showPhone && (bank.contact.phone || '').trim()) {
    addr1.push({ text: sanitizePdfText(bank.contact.phone.trim()) });
  }
  const loc = pickText(bank.contact.location, lang);
  if (loc) {
    addr1.push({ text: sanitizePdfText(loc) });
  }
  drawCenteredAddressLine(addr1);

  const addr2: { text: string; url?: string }[] = [];
  if ((bank.contact.email || '').trim()) {
    const em = bank.contact.email.trim();
    addr2.push({ text: sanitizePdfText(em), url: `mailto:${em}` });
  }
  if (variant.showLinkedin && (bank.contact.linkedinUrl || '').trim()) {
    const url = normalizeUrl(bank.contact.linkedinUrl);
    const display = (bank.contact.linkedinDisplay || '').trim() || bank.contact.linkedinUrl.trim();
    addr2.push({ text: sanitizePdfText(display), url });
  }
  if (variant.showWebsite && (bank.contact.websiteUrl || '').trim()) {
    const url = normalizeUrl(bank.contact.websiteUrl);
    const display = (bank.contact.websiteDisplay || '').trim() || bank.contact.websiteUrl.trim();
    addr2.push({ text: sanitizePdfText(display), url });
  }
  drawCenteredAddressLine(addr2);

  // ==================== SECTIONS ====================
  const renderSection = (key: SectionKey) => {
    if (!variant.visibleSections[key]) return;

    switch (key) {
      case 'objective': {
        let objText = (variant.customObjective || '').trim();
        if (!objText && variant.selectedObjectiveId) {
          const found = bank.objectives.find((o) => o.id === variant.selectedObjectiveId);
          objText = pickText(found?.text, lang);
        }
        if (!objText) return;
        drawSectionHeader(titles.objective);
        drawRichParagraph(parseRichText(objText), MARGIN, CONTENT_W);
        break;
      }

      case 'education': {
        const items = variant.selectedEducationIds
          .map((id) => bank.educations.find((e) => e.id === id))
          .filter((e): e is NonNullable<typeof e> => Boolean(e));
        if (items.length === 0) return;

        drawSectionHeader(titles.education);
        items.forEach((edu, idx) => {
          ensureSpace(LINE_H * 1.6);
          const degree = sanitizePdfText(pickText(edu.degree, lang));
          const inst = sanitizePdfText(edu.institution);
          const period = sanitizePdfText(pickText(edu.period, lang));
          const coursework = pickText(edu.coursework, lang);
          const showCoursework = variant.showCourseworkIds.includes(edu.id) && coursework;

          // Measure right-aligned period so left wraps cleanly before it
          setFontStyle(false, false, BODY_SIZE);
          const periodW = period ? doc.getTextWidth(period) + 12 : 0;
          const lineStartY = y;

          const leftSpans: RichSpan[] = [{ text: degree, bold: true }];
          if (inst) leftSpans.push({ text: `, ${inst}` });
          drawRichParagraph(leftSpans, MARGIN, CONTENT_W - periodW);

          if (period) {
            setFontStyle(false, false, BODY_SIZE);
            doc.setTextColor(...TEXT_COLOR);
            doc.text(period, PAGE_W - MARGIN, lineStartY + BODY_SIZE * 0.85, { align: 'right' });
          }

          if (showCoursework) {
            drawRichParagraph(
              [{ text: `${COURSEWORK_LABEL[lang]}: ` }, ...parseRichText(coursework)],
              MARGIN,
              CONTENT_W
            );
          }

          if (idx < items.length - 1) y += 4;
        });
        break;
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
              catName: sanitizePdfText(pickText(cat.name, lang)),
              value: sanitizePdfText(chosen.join(', ')),
            };
          })
          .filter((r): r is NonNullable<typeof r> => Boolean(r));

        if (rows.length === 0) return;
        drawSectionHeader(titles.skills);

        setFontStyle(true, false, BODY_SIZE);
        const maxCatW = Math.min(
          180,
          Math.max(...rows.map((r) => doc.getTextWidth(r.catName))) + 18
        );
        const valX = MARGIN + maxCatW;
        const valW = CONTENT_W - maxCatW;

        rows.forEach((row) => {
          ensureSpace(LINE_H);
          const rowStartY = y;
          setFontStyle(true, false, BODY_SIZE);
          const catLines = doc.splitTextToSize(row.catName, maxCatW - 12) as string[];
          doc.setTextColor(...TEXT_COLOR);
          catLines.forEach((cl, ci) => {
            doc.text(cl, MARGIN, rowStartY + BODY_SIZE * 0.85 + ci * LINE_H);
          });
          const catEndY = rowStartY + catLines.length * LINE_H;

          drawRichParagraph([{ text: row.value }], valX, valW);
          if (y < catEndY) y = catEndY;
          y += 1.2;
        });
        break;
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

        if (entries.length === 0) return;
        drawSectionHeader(titles.experience);

        entries.forEach(({ exp, bullets }, idx) => {
          ensureSpace(LINE_H * 2.5);
          const role = sanitizePdfText(pickText(exp.role, lang));
          const period = sanitizePdfText(pickText(exp.period, lang));
          const company = sanitizePdfText(exp.company);
          const location = sanitizePdfText(pickText(exp.location, lang));

          // Line 1: Bold Role (left) + Period (right)
          setFontStyle(false, false, BODY_SIZE);
          const periodW = period ? doc.getTextWidth(period) + 12 : 0;
          const row1Y = y;
          drawRichParagraph([{ text: role, bold: true }], MARGIN, CONTENT_W - periodW);
          if (period) {
            setFontStyle(false, false, BODY_SIZE);
            doc.setTextColor(...TEXT_COLOR);
            doc.text(period, PAGE_W - MARGIN, row1Y + BODY_SIZE * 0.85, { align: 'right' });
          }

          // Line 2: Company (left) + Italic Location (right)
          setFontStyle(false, true, BODY_SIZE);
          const locW = location ? doc.getTextWidth(location) + 12 : 0;
          const row2Y = y;
          drawRichParagraph([{ text: company }], MARGIN, CONTENT_W - locW);
          if (location) {
            setFontStyle(false, true, BODY_SIZE);
            doc.setTextColor(...TEXT_COLOR);
            doc.text(location, PAGE_W - MARGIN, row2Y + BODY_SIZE * 0.85, { align: 'right' });
          }

          if (bullets.length > 0) {
            y += 1.5;
            bullets.forEach((b) => {
              const txt = pickText(b.text, lang);
              if (txt) drawBulletItem(txt);
            });
          }

          if (idx < entries.length - 1) y += 4.5;
        });
        break;
      }

      case 'projects': {
        const items = variant.selectedProjectIds
          .map((id) => bank.projects.find((p) => p.id === id))
          .filter((p): p is NonNullable<typeof p> => Boolean(p));
        if (items.length === 0) return;

        drawSectionHeader(titles.projects);
        items.forEach((proj, idx) => {
          const title = sanitizePdfText(pickText(proj.title, lang));
          const desc = pickText(proj.description, lang);
          const spans: RichSpan[] = [{ text: `${title}. `, bold: true }, ...parseRichText(desc)];

          if (proj.linkUrl?.trim()) {
            const rawLbl =
              pickText(proj.linkLabel, lang) || (lang === 'pt' ? '(Ver projeto)' : '(Try it here)');
            const cleanLbl = rawLbl.startsWith('(') ? rawLbl : `(${rawLbl})`;
            spans.push({ text: ' ' });
            spans.push({
              text: sanitizePdfText(cleanLbl),
              url: normalizeUrl(proj.linkUrl),
            });
          }

          drawRichParagraph(spans, MARGIN, CONTENT_W);
          if (idx < items.length - 1) y += 3.5;
        });
        break;
      }

      case 'extraCurricular': {
        const items = variant.selectedExtraCurricularIds
          .map((id) => bank.extraCurriculars.find((e) => e.id === id))
          .filter((e): e is NonNullable<typeof e> => Boolean(e));
        if (items.length === 0) return;

        drawSectionHeader(titles.extraCurricular);
        items.forEach((item) => {
          const txt = pickText(item.text, lang);
          if (txt) drawBulletItem(txt);
        });
        break;
      }

      case 'leadership': {
        const items = variant.selectedLeadershipIds
          .map((id) => bank.leadership.find((l) => l.id === id))
          .filter((l): l is NonNullable<typeof l> => Boolean(l));
        if (items.length === 0) return;

        drawSectionHeader(titles.leadership);
        items.forEach((item) => {
          const txt = pickText(item.text, lang);
          if (txt) drawBulletItem(txt);
        });
        break;
      }
    }
  };

  variant.sectionOrder.forEach(renderSection);

  return doc;
}

export function downloadResumePdf(bank: MasterBank, variant: ResumeVariant): void {
  const doc = buildResumePdf(bank, variant);
  const nameSlug = slugifyFilename(bank.contact.name || '');
  const varSlug = slugifyFilename(variant.name || 'resume');
  const filename =
    nameSlug && !varSlug.includes(nameSlug) ? `${nameSlug}-${varSlug}.pdf` : `${varSlug}.pdf`;
  doc.save(filename);
}
