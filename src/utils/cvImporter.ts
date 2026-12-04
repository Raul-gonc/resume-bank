import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  BilingualText,
  Lang,
  MasterBank,
  ResumeVariant,
} from '../types/cv';
import { createEmptyBank, DEFAULT_SECTION_ORDER } from '../data/defaultData';
import { uid } from './id';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface TextLine {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  page: number;
}

export interface ParsedContact {
  name: string;
  phone: string;
  email: string;
  location: string;
  linkedinUrl: string;
  linkedinDisplay: string;
  websiteUrl: string;
  websiteDisplay: string;
}

export interface ParsedSkillGroup {
  categoryName: string;
  skills: string[];
}

export interface ParsedExperience {
  role: string;
  company: string;
  period: string;
  location: string;
  bullets: string[];
  bulletTags?: string[][];
  // Optional secondary-language translations populated by AI extraction
  altRole?: string;
  altPeriod?: string;
  altLocation?: string;
  altBullets?: string[];
}

export interface ParsedEducation {
  degree: string;
  institution: string;
  period: string;
  coursework: string;
  altDegree?: string;
  altPeriod?: string;
  altCoursework?: string;
}

export interface ParsedProject {
  title: string;
  description: string;
  linkUrl?: string;
  linkLabel?: string;
  altTitle?: string;
  altDescription?: string;
}

export interface ParsedImportData {
  sourceKind: 'linkedin-pdf' | 'general-pdf' | 'latex' | 'text' | 'ai-json';
  detectedLang: Lang;
  hasAltLang?: boolean;
  contact: ParsedContact;
  objectives: { label: string; text: string; altText?: string }[];
  skillGroups: ParsedSkillGroup[];
  experiences: ParsedExperience[];
  educations: ParsedEducation[];
  projects: ParsedProject[];
  extraCurriculars: string[];
  altExtraCurriculars?: string[];
  leadership: string[];
  altLeadership?: string[];
  rawTextPreview: string;
}

export interface ImportSelection {
  targetLang: Lang;
  mode: 'merge' | 'replace';
  createNewVariant: boolean;
  newVariantName: string;
  includeContact: boolean;
  selectedObjectiveIndices: number[];
  selectedSkills: Record<number, number[]>;
  selectedExperiences: Record<number, number[]>;
  selectedEducationIndices: number[];
  selectedProjectIndices: number[];
  selectedExtraIndices: number[];
  selectedLeadershipIndices: number[];
}

// ============================================================================
// REGEX HELPERS (EN + PT-BR)
// ============================================================================

const MONTH_PATTERN =
  '(?:jan(?:uary|eiro)?|feb(?:ruary)?|fev(?:ereiro)?|mar(?:ch|ço|co)?|apr(?:il)?|abr(?:il)?|may|mai(?:o)?|jun(?:e|ho)?|jul(?:y|ho)?|aug(?:ust)?|ago(?:sto)?|sep(?:t|tember)?|set(?:embro)?|oct(?:ober)?|out(?:ubro)?|nov(?:ember|embro)?|dec(?:ember)?|dez(?:embro)?)';

const DATE_TOKEN = `(?:(?:${MONTH_PATTERN}\\.?\\s+(?:de\\s+)?)?(?:19|20)\\d{2})`;
const PRESENT_TOKEN = `(?:present|current|now|atual|atualmente|o\\s+momento|momento)`;

const DATE_RANGE_LINE_RE = new RegExp(
  `^${DATE_TOKEN}\\s*[-–—]\\s*(?:${DATE_TOKEN}|${PRESENT_TOKEN})(?:\\s*\\([^)]+\\))?$`,
  'i'
);

const DATE_RANGE_INLINE_RE = new RegExp(
  `(${DATE_TOKEN}\\s*[-–—]\\s*(?:${DATE_TOKEN}|${PRESENT_TOKEN}))`,
  'i'
);

const DURATION_ONLY_RE =
  /^\d+\s+(?:year|years|yr|yrs|month|months|mo|mos|ano|anos|mês|mes|meses)(?:\s+\d+\s+(?:month|months|mo|mos|mês|mes|meses))?$/i;

const PAGE_FOOTER_RE = /^(?:page|página)\s+\d+\s+(?:of|de)\s+\d+$/i;

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{2,3}\)?[\s.-]?)\d{3,5}[\s.-]?\d{4}/;

const BULLET_PREFIX_RE = /^(?:[•●▪▸▹‣◦–—*-]|\d+[.)])\s+/;

function cleanWhitespace(s: string): string {
  return s.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function stripDurationParen(period: string): string {
  return cleanWhitespace(period.replace(/\s*\([^)]*(?:year|month|yr|mo|ano|mês|mes)[^)]*\)\s*$/i, ''));
}

export function detectLanguage(text: string): Lang {
  const lower = text.toLowerCase();
  const ptSignals = [
    'experiência',
    'formação acadêmica',
    'principais competências',
    'habilidades',
    'resumo',
    'objetivo',
    'idiomas',
    'certificações',
    'o momento',
    'janeiro',
    'fevereiro',
    'março',
    'abril',
    'maio',
    'junho',
    'julho',
    'agosto',
    'setembro',
    'outubro',
    'novembro',
    'dezembro',
    'brasil',
    'são paulo',
    'rio de janeiro',
    'engenheiro',
    'desenvolvedor',
  ];
  const enSignals = [
    'experience',
    'education',
    'top skills',
    'summary',
    'objective',
    'languages',
    'certifications',
    'present',
    'united states',
    'software engineer',
    'bachelor',
    'master',
    'developed',
    'achieved',
    'managed',
  ];

  let ptScore = 0;
  let enScore = 0;
  for (const w of ptSignals) if (lower.includes(w)) ptScore++;
  for (const w of enSignals) if (lower.includes(w)) enScore++;
  return ptScore > enScore ? 'pt' : 'en';
}

// ============================================================================
// PDF COORDINATE-AWARE EXTRACTION
// ============================================================================

interface RawPdfItem {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
  page: number;
}

function buildLinesFromItems(items: RawPdfItem[]): TextLine[] {
  if (items.length === 0) return [];
  // Sort by page ascending, y descending (PDF y goes upward), x ascending
  const sorted = [...items].sort((a, b) => {
    if (a.page !== b.page) return a.page - b.page;
    if (Math.abs(a.y - b.y) > 3.2) return b.y - a.y;
    return a.x - b.x;
  });

  const groups: RawPdfItem[][] = [];
  for (const item of sorted) {
    if (!item.str) continue;
    const lastGroup = groups[groups.length - 1];
    if (
      lastGroup &&
      lastGroup[0].page === item.page &&
      Math.abs(lastGroup[0].y - item.y) <= Math.max(3.2, Math.min(lastGroup[0].fontSize, item.fontSize) * 0.45)
    ) {
      lastGroup.push(item);
    } else {
      groups.push([item]);
    }
  }

  const lines: TextLine[] = [];
  for (const grp of groups) {
    grp.sort((a, b) => a.x - b.x);
    let text = '';
    let maxFont = 0;
    for (let i = 0; i < grp.length; i++) {
      const curr = grp[i];
      if (curr.fontSize > maxFont) maxFont = curr.fontSize;
      if (i === 0) {
        text = curr.str;
      } else {
        const prev = grp[i - 1];
        const gap = curr.x - (prev.x + prev.width);
        // Large horizontal gap (e.g. left text + right-aligned date) -> separate clearly
        if (gap > 25 && !text.endsWith('  ')) {
          text += '   ' + curr.str;
        } else if (gap > 1.4 && !text.endsWith(' ') && !curr.str.startsWith(' ')) {
          text += ' ' + curr.str;
        } else {
          text += curr.str;
        }
      }
    }
    const cleaned = text.replace(/\u00a0/g, ' ').trim();
    if (cleaned && !PAGE_FOOTER_RE.test(cleaned)) {
      lines.push({
        text: cleaned,
        x: grp[0].x,
        y: grp[0].y,
        fontSize: maxFont,
        page: grp[0].page,
      });
    }
  }
  return lines;
}

/**
 * Extracts clean, layout-aware raw text from a PDF file (reusing LinkedIn 2-column detection
 * so sidebar & main column don't get jumbled when sent to an LLM!).
 */
export async function extractRawTextFromPdfFile(file: File): Promise<string> {
  const parsed = await parsePdfFile(file);
  return parsed.rawTextPreview;
}

export async function parsePdfFile(file: File): Promise<ParsedImportData> {
  const buffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buffer }).promise;

  const allItems: RawPdfItem[] = [];
  let pageWidth = 612;

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    if (p === 1) pageWidth = viewport.width;

    const textContent = await page.getTextContent();
    for (const raw of textContent.items) {
      if (!('str' in raw)) continue;
      const str = raw.str;
      if (!str || !str.trim()) continue;
      const tr = raw.transform; // [scaleX, skewY, skewX, scaleY, x, y]
      const fontSize = Math.hypot(tr[0], tr[1]) || Math.abs(tr[3]) || 10;
      allItems.push({
        str,
        x: tr[4],
        y: tr[5],
        width: raw.width || 0,
        fontSize,
        page: p,
      });
    }
  }

  // Detect TRUE LinkedIn 2-column layout:
  // Real LinkedIn PDFs ALWAYS have standalone sidebar headings on the left (Contact/Top Skills/Languages)
  // AND standalone main-column headings on the right (Experience/Summary/Education), with substantial
  // main-column content (avoiding single-column resumes that merely have right-aligned dates!).
  const splitX = pageWidth * 0.355;
  const leftItems = allItems.filter((it) => it.x < splitX);
  const rightItems = allItems.filter((it) => it.x >= splitX);

  const leftLines = buildLinesFromItems(leftItems);
  const rightLines = buildLinesFromItems(rightItems);

  const leftText = leftLines.map((l) => l.text).join('\n');
  const rightText = rightLines.map((l) => l.text).join('\n');

  const hasLinkedinSidebarHeaders =
    /(?:^|\n)\s*(?:contact|contato|top skills|principais competências|principais competencias|languages|idiomas|certifications|certificações)\s*(?:\n|$)/i.test(
      leftText
    );
  const hasLinkedinRightHeaders =
    /(?:^|\n)\s*(?:experience|experiência|experiencia|summary|resumo|education|formação acadêmica|formacao academica)\s*(?:\n|$)/i.test(
      rightText
    );

  // Guard: right column must hold actual multi-section body text (not just 4-5 right-aligned date stamps)
  const rightNonDateLines = rightLines.filter((l) => !DATE_RANGE_LINE_RE.test(l.text));

  if (
    hasLinkedinSidebarHeaders &&
    hasLinkedinRightHeaders &&
    leftLines.length >= 3 &&
    rightNonDateLines.length >= 6 &&
    rightText.length >= 160
  ) {
    return parseLinkedinColumns(leftLines, rightLines);
  }

  // Fallback: single-column / general resume PDF
  const fullLines = buildLinesFromItems(allItems);
  return parseGeneralLines(fullLines, 'general-pdf');
}

// ============================================================================
// LINKEDIN 2-COLUMN PARSER (EN + PT-BR)
// ============================================================================

type LeftSec = 'none' | 'contact' | 'skills' | 'languages' | 'certifications' | 'honors' | 'publications';
type RightSec = 'header' | 'summary' | 'experience' | 'education' | 'projects' | 'volunteering' | 'other';

function classifyLinkedinLeftHeader(line: string): LeftSec | null {
  const s = cleanWhitespace(line).toLowerCase();
  if (/^(contact|contato)$/.test(s)) return 'contact';
  if (/^(top skills|principais competências|competências|skills)$/.test(s)) return 'skills';
  if (/^(languages|idiomas)$/.test(s)) return 'languages';
  if (/^(certifications|certificações|licenses & certifications|licenças e certificados)$/.test(s))
    return 'certifications';
  if (/^(honors-awards|honors & awards|prêmios e reconhecimentos|prêmios)$/.test(s)) return 'honors';
  if (/^(publications|publicações)$/.test(s)) return 'publications';
  return null;
}

function classifyLinkedinRightHeader(line: string): RightSec | null {
  const s = cleanWhitespace(line).toLowerCase();
  if (/^(summary|resumo|about|sobre)$/.test(s)) return 'summary';
  if (/^(experience|experiência)$/.test(s)) return 'experience';
  if (/^(education|formação acadêmica|educação)$/.test(s)) return 'education';
  if (/^(projects|projetos)$/.test(s)) return 'projects';
  if (/^(volunteering|volunteer experience|trabalho voluntário|voluntariado)$/.test(s))
    return 'volunteering';
  return null;
}

function splitDescriptionIntoBullets(rawLines: string[], harvestedSkills: string[]): string[] {
  const cleanedLines: string[] = [];
  for (const raw of rawLines) {
    const line = cleanWhitespace(raw);
    if (!line) continue;
    // Harvest LinkedIn "Skills: React · Node.js" lines if present
    const skillsMatch = line.match(/^(?:skills|competências)\s*:\s*(.+)$/i);
    if (skillsMatch) {
      skillsMatch[1]
        .split(/[·•,|]/)
        .map((s) => s.trim())
        .filter((s) => s.length > 1 && s.length < 45)
        .forEach((s) => harvestedSkills.push(s));
      continue;
    }
    cleanedLines.push(line);
  }

  if (cleanedLines.length === 0) return [];

  const hasExplicitBullets = cleanedLines.some((l) => BULLET_PREFIX_RE.test(l));

  if (hasExplicitBullets) {
    const bullets: string[] = [];
    for (const line of cleanedLines) {
      if (BULLET_PREFIX_RE.test(line)) {
        bullets.push(line.replace(BULLET_PREFIX_RE, '').trim());
      } else if (bullets.length > 0) {
        // Continuation of previous wrapped bullet line
        const prev = bullets[bullets.length - 1];
        if (prev.endsWith('-')) {
          bullets[bullets.length - 1] = prev.slice(0, -1) + line;
        } else {
          bullets[bullets.length - 1] = `${prev} ${line}`;
        }
      } else {
        // Intro line before bullets
        bullets.push(line);
      }
    }
    return bullets.map(cleanWhitespace).filter((b) => b.length > 3);
  }

  // No explicit bullet symbols: merge wrapped lines into paragraphs/sentences
  const paragraphs: string[] = [];
  let current = '';
  for (const line of cleanedLines) {
    if (!current) {
      current = line;
      continue;
    }
    // If previous line ended a sentence and this starts with an uppercase verb/letter,
    // treat as a new paragraph/point if the current one is already substantive
    const prevEndedSentence = /[.!?;]$/.test(current);
    const startsCapital = /^[A-ZÀ-Ú]/.test(line);
    if (prevEndedSentence && startsCapital && current.length >= 45) {
      paragraphs.push(current);
      current = line;
    } else if (current.endsWith('-')) {
      current = current.slice(0, -1) + line;
    } else {
      current = `${current} ${line}`;
    }
  }
  if (current) paragraphs.push(current);

  // If everything merged into 1 huge paragraph with 3+ sentences, split into individual sentences so the user can cherry-pick!
  if (paragraphs.length === 1 && paragraphs[0].length > 220) {
    const sentences = paragraphs[0]
      .split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú])/)
      .map(cleanWhitespace)
      .filter((s) => s.length > 15);
    if (sentences.length >= 2) return sentences;
  }

  return paragraphs.map(cleanWhitespace).filter((p) => p.length > 3);
}

const ROLE_TITLE_RE =
  /\b(?:engineer|developer|architect|lead|manager|director|intern|estagi[áa]rio|desenvolvedor|engenheiro|analyst|analista|consultant|consultor|specialist|especialista|designer|scientist|cientista|devops|sre|qa|tester|founder|cto|ceo|vp|staff|principal|senior|s[êe]nior|junior|j[úu]nior|pleno|freelance|tech\s+lead|backend|frontend|full-?stack|mobile|data)\b/i;

function looksLikeRoleTitle(line: string): boolean {
  const s = cleanWhitespace(line);
  if (!s || s.length > 85) return false;
  if (/[.!?]$/.test(s)) return false;
  return ROLE_TITLE_RE.test(s);
}

function splitTopLevelSkills(raw: string): string[] {
  const results: string[] = [];
  let buf = '';
  let depth = 0;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '(' || ch === '[') {
      depth++;
      buf += ch;
    } else if (ch === ')' || ch === ']') {
      depth = Math.max(0, depth - 1);
      buf += ch;
    } else if (depth === 0 && (ch === ',' || ch === ';' || ch === '|' || ch === '•')) {
      const cleaned = cleanWhitespace(buf);
      if (cleaned) results.push(cleaned);
      buf = '';
    } else {
      buf += ch;
    }
  }
  const last = cleanWhitespace(buf);
  if (last) results.push(last);
  return results;
}

function looksLikeLocationLine(line: string): boolean {
  const s = cleanWhitespace(line);
  if (!s || s.length > 75) return false;
  if (BULLET_PREFIX_RE.test(s)) return false;
  if (/[.!?]$/.test(s)) return false;
  if (DATE_RANGE_LINE_RE.test(s) || DURATION_ONLY_RE.test(s)) return false;
  if (EMAIL_RE.test(s) || PHONE_RE.test(s) || /linkedin\.com|github\.com|https?:\/\//i.test(s)) {
    return false;
  }
  // Reject job headlines like "Backend Software Engineer — Java, Kafka & Distributed Systems"
  if (looksLikeRoleTitle(s) && !/\b(remote|remoto|brazil|brasil|united states|usa)\b/i.test(s)) {
    return false;
  }
  if (/[—–]/.test(s) && looksLikeRoleTitle(s)) return false;
  // Common location patterns: "City, State, Country", "Remote", "Remoto", "Area", "Brasil", "Brazil", "United States"
  if (
    /,/.test(s) ||
    /\b(remote|remoto|híbrido|hybrid|brazil|brasil|united states|usa|uk|canada|germany|portugal|spain|area|região|metropolitana)\b/i.test(
      s
    )
  ) {
    return s.split(/\s+/).length <= 9;
  }
  return false;
}

export function parseLinkedinColumns(
  leftLines: TextLine[],
  rightLines: TextLine[]
): ParsedImportData {
  const rawTextPreview =
    '=== LEFT SIDEBAR ===\n' +
    leftLines.map((l) => l.text).join('\n') +
    '\n\n=== MAIN COLUMN ===\n' +
    rightLines.map((l) => l.text).join('\n');

  const detectedLang = detectLanguage(rawTextPreview);

  const contact: ParsedContact = {
    name: '',
    phone: '',
    email: '',
    location: '',
    linkedinUrl: '',
    linkedinDisplay: '',
    websiteUrl: '',
    websiteDisplay: '',
  };

  // --- Parse Left Column ---
  const leftBuckets: Record<LeftSec, string[]> = {
    none: [],
    contact: [],
    skills: [],
    languages: [],
    certifications: [],
    honors: [],
    publications: [],
  };
  let currLeft: LeftSec = 'none';
  for (const line of leftLines) {
    const hdr = classifyLinkedinLeftHeader(line.text);
    if (hdr) {
      currLeft = hdr;
      continue;
    }
    leftBuckets[currLeft].push(line.text);
  }

  // Contact lines: join wrapped URLs (LinkedIn wraps long URLs across lines without spaces)
  const contactJoined: string[] = [];
  for (const raw of leftBuckets.contact) {
    const s = cleanWhitespace(raw);
    if (!s) continue;
    const prev = contactJoined[contactJoined.length - 1];
    if (
      prev &&
      (/(?:linkedin\.com|https?:\/\/|www\.)/i.test(prev) && !/\((?:linkedin|personal|portfolio|other|company|blog|pessoal|outro)\)$/i.test(prev)) &&
      !EMAIL_RE.test(s) &&
      !PHONE_RE.test(s)
    ) {
      contactJoined[contactJoined.length - 1] = prev + (prev.endsWith('-') || prev.endsWith('/') ? '' : '') + s;
    } else {
      contactJoined.push(s);
    }
  }

  for (const line of contactJoined) {
    const emailMatch = line.match(EMAIL_RE);
    if (emailMatch && !contact.email) {
      contact.email = emailMatch[0];
      continue;
    }
    if (/linkedin\.com\/in\//i.test(line)) {
      const cleaned = line
        .replace(/\s*\(linkedin\)\s*/i, '')
        .replace(/\s+/g, '')
        .trim();
      const display = cleaned.replace(/^https?:\/\/(www\.)?/i, '');
      contact.linkedinDisplay = display;
      contact.linkedinUrl = `https://${display}`;
      continue;
    }
    if (
      /(?:https?:\/\/|www\.|github\.com|\.dev\b|\.io\b|\.com\b|\((?:personal|portfolio|blog|company|other|pessoal|portfólio|outro)\))/i.test(
        line
      ) &&
      !contact.websiteUrl
    ) {
      const cleaned = line
        .replace(/\s*\((?:personal|portfolio|blog|company|other|pessoal|portfólio|outro)\)\s*/i, '')
        .trim();
      const display = cleaned.replace(/^https?:\/\/(www\.)?/i, '');
      if (display && !display.includes('@')) {
        contact.websiteDisplay = display;
        contact.websiteUrl = /^https?:\/\//i.test(cleaned) ? cleaned : `https://${display}`;
        continue;
      }
    }
    const phoneMatch = line.match(PHONE_RE);
    if (phoneMatch && !contact.phone) {
      contact.phone = cleanWhitespace(
        line.replace(/\s*\((?:mobile|celular|work|home|trabalho|residencial)\)\s*/i, '')
      );
    }
  }

  const skillGroups: ParsedSkillGroup[] = [];
  const topSkills = leftBuckets.skills
    .map((s) => cleanWhitespace(s.replace(BULLET_PREFIX_RE, '')))
    .filter((s) => s.length > 0 && s.length < 60);
  if (topSkills.length > 0) {
    skillGroups.push({
      categoryName: detectedLang === 'pt' ? 'Principais Competências' : 'Top Skills',
      skills: Array.from(new Set(topSkills)),
    });
  }

  const langsList = leftBuckets.languages
    .map((s) => cleanWhitespace(s.replace(BULLET_PREFIX_RE, '')))
    .filter(Boolean);
  if (langsList.length > 0) {
    skillGroups.push({
      categoryName: detectedLang === 'pt' ? 'Idiomas' : 'Languages',
      skills: langsList,
    });
  }

  const extraCurriculars: string[] = [];
  const leadership: string[] = [];

  if (leftBuckets.certifications.length > 0) {
    leftBuckets.certifications.forEach((c) => {
      const cleaned = cleanWhitespace(c);
      if (cleaned) {
        extraCurriculars.push(
          detectedLang === 'pt' ? `Certificação: ${cleaned}` : `Certification: ${cleaned}`
        );
      }
    });
  }
  if (leftBuckets.honors.length > 0) {
    leftBuckets.honors.forEach((h) => {
      const cleaned = cleanWhitespace(h);
      if (cleaned) leadership.push(cleaned);
    });
  }
  if (leftBuckets.publications.length > 0) {
    leftBuckets.publications.forEach((p) => {
      const cleaned = cleanWhitespace(p);
      if (cleaned) extraCurriculars.push(cleaned);
    });
  }

  // --- Parse Right Column ---
  const rightBuckets: Record<RightSec, TextLine[]> = {
    header: [],
    summary: [],
    experience: [],
    education: [],
    projects: [],
    volunteering: [],
    other: [],
  };
  let currRight: RightSec = 'header';
  for (const line of rightLines) {
    const hdr = classifyLinkedinRightHeader(line.text);
    // Section headers in LinkedIn right column are typically larger font (>= 13pt) or standalone exact match
    if (hdr && line.text.length <= 32) {
      currRight = hdr;
      continue;
    }
    rightBuckets[currRight].push(line);
  }

  // Header: Name, Headline, Location
  const objectives: { label: string; text: string }[] = [];
  if (rightBuckets.header.length > 0) {
    contact.name = cleanWhitespace(rightBuckets.header[0].text);
    const restHeader = rightBuckets.header.slice(1);
    if (restHeader.length >= 2 && looksLikeLocationLine(restHeader[restHeader.length - 1].text)) {
      contact.location = cleanWhitespace(restHeader[restHeader.length - 1].text);
      const headline = cleanWhitespace(
        restHeader
          .slice(0, -1)
          .map((l) => l.text)
          .join(' ')
      );
      if (headline) {
        objectives.push({ label: 'LinkedIn Headline', text: headline });
      }
    } else if (restHeader.length === 1) {
      if (looksLikeLocationLine(restHeader[0].text)) {
        contact.location = cleanWhitespace(restHeader[0].text);
      } else {
        objectives.push({ label: 'LinkedIn Headline', text: cleanWhitespace(restHeader[0].text) });
      }
    } else if (restHeader.length > 1) {
      objectives.push({
        label: 'LinkedIn Headline',
        text: cleanWhitespace(restHeader.map((l) => l.text).join(' ')),
      });
    }
  }

  // Summary
  if (rightBuckets.summary.length > 0) {
    const sumText = cleanWhitespace(rightBuckets.summary.map((l) => l.text).join(' '));
    if (sumText) {
      // Put LinkedIn Summary FIRST (better than headline as an Objective)
      objectives.unshift({
        label: detectedLang === 'pt' ? 'Resumo do LinkedIn' : 'LinkedIn Summary',
        text: sumText,
      });
    }
  }

  // Experience
  const expLines = rightBuckets.experience;
  const dateIndices: number[] = [];
  expLines.forEach((l, idx) => {
    if (DATE_RANGE_LINE_RE.test(cleanWhitespace(l.text))) {
      dateIndices.push(idx);
    }
  });

  const experiences: ParsedExperience[] = [];
  const harvestedSkills: string[] = [];
  let activeCompanyGroup = '';

  // Estimate font sizes in experience section to help distinguish company headers
  const expFonts = expLines.map((l) => l.fontSize);
  const medianExpFont =
    expFonts.length > 0
      ? [...expFonts].sort((a, b) => a - b)[Math.floor(expFonts.length / 2)]
      : 10.5;

  // For each date-range line, identify its role, company, location, and description slice
  interface ExpAnchor {
    dateIdx: number;
    headerStartIdx: number;
    company: string;
    role: string;
    period: string;
  }
  const anchors: ExpAnchor[] = [];

  for (let d = 0; d < dateIndices.length; d++) {
    const dateIdx = dateIndices[d];
    const prevAnchorDateIdx = d > 0 ? dateIndices[d - 1] : -1;
    const roleIdx = dateIdx - 1;
    const role = roleIdx > prevAnchorDateIdx ? cleanWhitespace(expLines[roleIdx].text) : '';

    let company = activeCompanyGroup;
    let headerStartIdx = Math.max(0, roleIdx);

    const beforeRoleIdx = roleIdx - 1;
    if (beforeRoleIdx > prevAnchorDateIdx) {
      const beforeText = cleanWhitespace(expLines[beforeRoleIdx].text);
      if (DURATION_ONLY_RE.test(beforeText)) {
        // Multi-role company header! Company is at beforeRoleIdx - 1
        const compIdx = beforeRoleIdx - 1;
        if (compIdx > prevAnchorDateIdx) {
          company = cleanWhitespace(expLines[compIdx].text);
          activeCompanyGroup = company;
          headerStartIdx = compIdx;
        }
      } else {
        // Determine if `beforeRoleIdx` is a new Company name or part of the previous role's description!
        const beforeLine = expLines[beforeRoleIdx];
        const isClearlyCompany =
          d === 0 ||
          beforeLine.fontSize >= medianExpFont + 0.8 ||
          (!BULLET_PREFIX_RE.test(beforeText) &&
            !/[.!?]$/.test(beforeText) &&
            beforeText.length <= 65 &&
            beforeText.split(/\s+/).length <= 8 &&
            !looksLikeLocationLine(beforeText));

        if (isClearlyCompany) {
          company = beforeText;
          activeCompanyGroup = company;
          headerStartIdx = beforeRoleIdx;
        }
      }
    }

    anchors.push({
      dateIdx,
      headerStartIdx,
      company: company || 'Company',
      role: role || 'Role',
      period: stripDurationParen(expLines[dateIdx].text),
    });
  }

  for (let a = 0; a < anchors.length; a++) {
    const curr = anchors[a];
    const nextStart = a + 1 < anchors.length ? anchors[a + 1].headerStartIdx : expLines.length;
    let descStart = curr.dateIdx + 1;
    let location = '';

    if (descStart < nextStart && looksLikeLocationLine(expLines[descStart].text)) {
      location = cleanWhitespace(expLines[descStart].text);
      descStart++;
    }

    const descRaw = expLines.slice(descStart, nextStart).map((l) => l.text);
    const bullets = splitDescriptionIntoBullets(descRaw, harvestedSkills);

    experiences.push({
      role: curr.role,
      company: curr.company,
      period: curr.period,
      location,
      bullets,
    });
  }

  if (harvestedSkills.length > 0) {
    const existing = skillGroups[0];
    const uniqueNew = Array.from(new Set(harvestedSkills));
    if (existing) {
      const existingLower = new Set(existing.skills.map((s) => s.toLowerCase()));
      uniqueNew.forEach((s) => {
        if (!existingLower.has(s.toLowerCase())) existing.skills.push(s);
      });
    } else {
      skillGroups.push({
        categoryName: detectedLang === 'pt' ? 'Habilidades Técnicas' : 'Technical Skills',
        skills: uniqueNew,
      });
    }
  }

  // Education
  const educations: ParsedEducation[] = [];
  const eduLines = rightBuckets.education;
  if (eduLines.length > 0) {
    // Group education entries: an entry ends when a line contains a parenthesized year/period like `(2017 - 2021)` or starts a new institution with larger font
    const eduFonts = eduLines.map((l) => l.fontSize);
    const maxEduFont = Math.max(...eduFonts);
    const minEduFont = Math.min(...eduFonts);
    const hasFontDiff = maxEduFont - minEduFont >= 0.8;

    const groups: string[][] = [];
    for (const l of eduLines) {
      const txt = cleanWhitespace(l.text);
      if (!txt) continue;
      if (
        groups.length === 0 ||
        (hasFontDiff && l.fontSize >= maxEduFont - 0.3 && groups[groups.length - 1].length >= 1)
      ) {
        groups.push([txt]);
      } else {
        groups[groups.length - 1].push(txt);
        // If no font diff, break after a line ending with a year in parens `(2017 - 2021)`
        if (!hasFontDiff && /\((?:[^)]*(?:19|20)\d{2}[^)]*)\)\s*$/.test(txt)) {
          groups.push([]);
        }
      }
    }

    for (const grp of groups) {
      if (grp.length === 0) continue;
      const institution = grp[0];
      const rest = cleanWhitespace(grp.slice(1).join(' '));
      let period = '';
      let degree = rest;
      const periodMatch = rest.match(/[·•-]?\s*\(([^)]*(?:19|20)\d{2}[^)]*)\)\s*$/);
      if (periodMatch) {
        period = cleanWhitespace(periodMatch[1]);
        degree = cleanWhitespace(rest.slice(0, periodMatch.index).replace(/[·•,\s-]+$/, ''));
      }
      if (institution || degree) {
        educations.push({
          institution,
          degree: degree || institution,
          period,
          coursework: '',
        });
      }
    }
  }

  // Projects (if present in LinkedIn PDF)
  const projects: ParsedProject[] = [];
  if (rightBuckets.projects.length > 0) {
    const pBullets = splitDescriptionIntoBullets(
      rightBuckets.projects.map((l) => l.text),
      []
    );
    pBullets.forEach((txt) => {
      const sepIdx = txt.indexOf(':');
      if (sepIdx > 2 && sepIdx < 50) {
        projects.push({
          title: txt.slice(0, sepIdx).trim(),
          description: txt.slice(sepIdx + 1).trim(),
        });
      } else {
        projects.push({ title: 'Project', description: txt });
      }
    });
  }

  // Volunteering -> Leadership
  if (rightBuckets.volunteering.length > 0) {
    const vItems = splitDescriptionIntoBullets(
      rightBuckets.volunteering.map((l) => l.text),
      []
    );
    leadership.push(...vItems);
  }

  return {
    sourceKind: 'linkedin-pdf',
    detectedLang,
    contact,
    objectives,
    skillGroups,
    experiences,
    educations,
    projects,
    extraCurriculars,
    leadership,
    rawTextPreview,
  };
}

// ============================================================================
// GENERAL RESUME PDF / PLAIN TEXT PARSER (EN + PT-BR)
// ============================================================================

type GenSec =
  | 'header'
  | 'objective'
  | 'education'
  | 'skills'
  | 'experience'
  | 'projects'
  | 'extra'
  | 'leadership';

function classifyGeneralSectionHeader(line: string): GenSec | null {
  const cleaned = cleanWhitespace(line).replace(/[:\-_•|]+$/, '').trim();
  if (cleaned.length > 42 || cleaned.length < 3) return null;
  const s = cleaned.toLowerCase();

  if (/^(?:objective|summary|professional summary|profile|about me|objetivo|resumo|resumo profissional|perfil|sobre)$/.test(s))
    return 'objective';
  if (/^(?:education|academic background|formação|formação acadêmica|educação|escolaridade)$/.test(s))
    return 'education';
  if (
    /^(?:skills|technical skills|technical strengths|core competencies|technologies|tech stack|habilidades|habilidades técnicas|competências|tecnologias|conhecimentos)$/.test(
      s
    )
  )
    return 'skills';
  if (
    /^(?:experience|work experience|professional experience|employment|employment history|experiência|experiência profissional|experiências)$/.test(
      s
    )
  )
    return 'experience';
  if (/^(?:projects|personal projects|selected projects|key projects|projetos|projetos pessoais)$/.test(s))
    return 'projects';
  if (
    /^(?:extra-?curricular(?: activities)?|activities|certifications|courses|courses & certifications|atividades extracurriculares|certificações|cursos)$/.test(
      s
    )
  )
    return 'extra';
  if (/^(?:leadership|awards|honors|volunteering|liderança|prêmios|voluntariado)$/.test(s))
    return 'leadership';

  return null;
}

export function parseGeneralLines(
  lines: TextLine[],
  sourceKind: 'general-pdf' | 'text'
): ParsedImportData {
  const rawTextPreview = lines.map((l) => l.text).join('\n');
  const detectedLang = detectLanguage(rawTextPreview);

  const buckets: Record<GenSec, string[]> = {
    header: [],
    objective: [],
    education: [],
    skills: [],
    experience: [],
    projects: [],
    extra: [],
    leadership: [],
  };

  let curr: GenSec = 'header';
  for (const line of lines) {
    const hdr = classifyGeneralSectionHeader(line.text);
    if (hdr) {
      curr = hdr;
      continue;
    }
    buckets[curr].push(line.text);
  }

  // Contact from header
  const contact: ParsedContact = {
    name: '',
    phone: '',
    email: '',
    location: '',
    linkedinUrl: '',
    linkedinDisplay: '',
    websiteUrl: '',
    websiteDisplay: '',
  };

  let headerHeadline = '';
  if (buckets.header.length > 0) {
    contact.name = cleanWhitespace(buckets.header[0].replace(/[◇♦|•].*$/, ''));
    const otherHeaderLines = buckets.header.slice(1);
    const contactLines: string[] = [];

    for (const hl of otherHeaderLines) {
      const hasContactMarker =
        EMAIL_RE.test(hl) ||
        PHONE_RE.test(hl) ||
        /linkedin\.com|github\.com|https?:\/\/|www\./i.test(hl) ||
        /[◇♦|•]/.test(hl) ||
        looksLikeLocationLine(hl);
      if (!hasContactMarker && !headerHeadline && hl.length <= 120) {
        headerHeadline = cleanWhitespace(hl);
      } else {
        contactLines.push(hl);
      }
    }

    const headerAll = contactLines.join(' | ');
    const tokens = headerAll
      .split(/\s*[◇♦|•]\s*|\s{3,}/)
      .map(cleanWhitespace)
      .filter(Boolean);

    for (const tok of tokens) {
      const em = tok.match(EMAIL_RE);
      if (em && !contact.email) {
        contact.email = em[0];
        continue;
      }
      if (/linkedin\.com/i.test(tok)) {
        const display = tok.replace(/^https?:\/\/(www\.)?/i, '').trim();
        contact.linkedinDisplay = display;
        contact.linkedinUrl = `https://${display}`;
        continue;
      }
      if (/(?:github\.com|https?:\/\/|www\.|\.(?:dev|io|me|com|net|org)\b)/i.test(tok) && !tok.includes('@')) {
        if (!contact.websiteUrl) {
          const display = tok.replace(/^https?:\/\/(www\.)?/i, '').trim();
          contact.websiteDisplay = display;
          contact.websiteUrl = `https://${display}`;
        }
        continue;
      }
      const ph = tok.match(PHONE_RE);
      if (ph && !contact.phone) {
        contact.phone = ph[0].trim();
        continue;
      }
      if (!contact.location && looksLikeLocationLine(tok)) {
        contact.location = tok;
      }
    }
  }

  // Objective
  const objectives: { label: string; text: string }[] = [];
  if (buckets.objective.length > 0) {
    const text = cleanWhitespace(buckets.objective.join(' '));
    if (text) {
      objectives.push({
        label: detectedLang === 'pt' ? 'Resumo Importado' : 'Imported Summary',
        text,
      });
    }
  }
  if (headerHeadline) {
    objectives.push({
      label: detectedLang === 'pt' ? 'Título do Cabeçalho' : 'Header Headline',
      text: headerHeadline,
    });
  }

  // Skills — merge wrapped continuation lines first, then split on top-level separators!
  const mergedSkillLines: string[] = [];
  for (const rawLine of buckets.skills) {
    const cleaned = cleanWhitespace(rawLine);
    if (!cleaned) continue;
    const startsNew =
      BULLET_PREFIX_RE.test(cleaned) ||
      /^[^:]{2,36}:\s+/.test(cleaned) ||
      /^.{2,32}?\s{3,}.+$/.test(rawLine);

    if (mergedSkillLines.length === 0 || startsNew) {
      mergedSkillLines.push(rawLine);
    } else {
      const prev = mergedSkillLines[mergedSkillLines.length - 1];
      mergedSkillLines[mergedSkillLines.length - 1] = `${prev} ${cleaned}`;
    }
  }

  const skillGroups: ParsedSkillGroup[] = [];
  const looseSkills: string[] = [];
  for (const line of mergedSkillLines) {
    const strippedBullet = line.replace(/^\s*[•●▪▸▹‣◦–—*-]\s+/, '');
    const cleaned = cleanWhitespace(strippedBullet);
    if (!cleaned) continue;
    // Check "Category: A, B, C" or "Category   A, B, C" (from tabular layout!)
    const colonMatch = cleaned.match(/^([^:]{2,38}):\s*(.+)$/);
    const gapMatch = strippedBullet.match(/^(.{2,32}?)\s{3,}(.+)$/);
    if (colonMatch) {
      const skills = splitTopLevelSkills(colonMatch[2]);
      if (skills.length > 0) {
        skillGroups.push({ categoryName: cleanWhitespace(colonMatch[1]), skills });
      }
    } else if (gapMatch) {
      const skills = splitTopLevelSkills(gapMatch[2]);
      if (skills.length > 0) {
        skillGroups.push({ categoryName: cleanWhitespace(gapMatch[1]), skills });
      }
    } else {
      splitTopLevelSkills(cleaned).forEach((s) => looseSkills.push(s));
    }
  }
  if (looseSkills.length > 0) {
    skillGroups.push({
      categoryName: detectedLang === 'pt' ? 'Habilidades Técnicas' : 'Technical Skills',
      skills: Array.from(new Set(looseSkills)),
    });
  }

  // Experience (general layout: look for lines containing a date range!)
  const experiences: ParsedExperience[] = [];
  const expLines = buckets.experience;
  let currentExp: { role: string; company: string; period: string; location: string; rawDesc: string[] } | null = null;

  for (let i = 0; i < expLines.length; i++) {
    const line = expLines[i];
    const dateMatch = line.match(DATE_RANGE_INLINE_RE);
    const isBullet = BULLET_PREFIX_RE.test(cleanWhitespace(line));

    if (dateMatch && !isBullet) {
      if (currentExp) {
        experiences.push({
          role: currentExp.role,
          company: currentExp.company,
          period: currentExp.period,
          location: currentExp.location,
          bullets: splitDescriptionIntoBullets(currentExp.rawDesc, []),
        });
      }
      const period = stripDurationParen(dateMatch[1]);
      const line1Left = cleanWhitespace(line.replace(dateMatch[0], '').replace(/[|–—-]+$/, ''));
      let role = line1Left;
      let company = '';
      let location = '';

      // Check next line (could be Role if line1 was Company, OR Company + Location if line1 was Role)
      const nextLine = expLines[i + 1];
      if (nextLine && !BULLET_PREFIX_RE.test(cleanWhitespace(nextLine)) && !DATE_RANGE_INLINE_RE.test(nextLine)) {
        const nextClean = cleanWhitespace(nextLine);
        const gapParts = nextLine.split(/\s{3,}|\s+\|\s+/).map(cleanWhitespace).filter(Boolean);

        if (gapParts.length >= 2) {
          const leftPart = gapParts[0];
          const rightPart = gapParts.slice(1).join(', ');
          if (looksLikeRoleTitle(leftPart) && !looksLikeRoleTitle(line1Left)) {
            company = line1Left;
            role = leftPart;
            location = rightPart;
          } else {
            company = leftPart;
            location = rightPart;
          }
          i++;
        } else if (nextClean.length < 75 && !/[.!?]$/.test(nextClean)) {
          // Decide whether line1 is Company and line2 is Role (e.g. "Avanade" / "Software Engineer")
          if (
            line1Left &&
            looksLikeRoleTitle(nextClean) &&
            (!looksLikeRoleTitle(line1Left) || /^independent\b/i.test(line1Left))
          ) {
            company = line1Left;
            role = nextClean;
          } else if (!line1Left) {
            role = nextClean;
          } else {
            company = nextClean;
          }
          i++;
        }
      }

      if (!role && company) {
        role = company;
        company = '';
      }

      currentExp = {
        role: role || 'Role',
        company: company || 'Company',
        period,
        location,
        rawDesc: [],
      };
    } else if (currentExp) {
      currentExp.rawDesc.push(line);
    }
  }
  if (currentExp) {
    experiences.push({
      role: currentExp.role,
      company: currentExp.company,
      period: currentExp.period,
      location: currentExp.location,
      bullets: splitDescriptionIntoBullets(currentExp.rawDesc, []),
    });
  }

  // Education
  const expectedDateRe = new RegExp(
    `((?:expected\\s+|previs[ãa]o\\s+(?:de\\s+)?)?(?:${MONTH_PATTERN}\\s+(?:de\\s+)?)?(?:19|20)\\d{2})`,
    'i'
  );
  const educations: ParsedEducation[] = [];
  for (let i = 0; i < buckets.education.length; i++) {
    const line = buckets.education[i];
    if (/^(?:relevant coursework|disciplinas relevantes)\s*:/i.test(cleanWhitespace(line))) {
      if (educations.length > 0) {
        educations[educations.length - 1].coursework = cleanWhitespace(
          line.replace(/^(?:relevant coursework|disciplinas relevantes)\s*:/i, '')
        );
      }
      continue;
    }
    const dateMatch = line.match(DATE_RANGE_INLINE_RE) || line.match(expectedDateRe);
    const period = dateMatch ? cleanWhitespace(dateMatch[1]) : '';
    const left = cleanWhitespace(
      (dateMatch ? line.replace(dateMatch[0], '') : line).replace(/[|—–,\s-]+$/, '')
    );
    if (!left) continue;

    // Split degree and institution on " — ", " – ", " | ", or ", "
    const sepMatch = left.match(/\s+[—–|]\s+|,\s+/);
    if (sepMatch && sepMatch.index !== undefined && sepMatch.index > 2) {
      educations.push({
        degree: left.slice(0, sepMatch.index).trim(),
        institution: left.slice(sepMatch.index + sepMatch[0].length).trim(),
        period,
        coursework: '',
      });
    } else {
      educations.push({
        degree: left,
        institution: '',
        period,
        coursework: '',
      });
    }
  }

  // Projects
  const projects: ParsedProject[] = [];
  const projItems = splitDescriptionIntoBullets(buckets.projects, []);
  for (const item of projItems) {
    const match = item.match(/^([^.:]{2,55})[.:]\s+(.+)$/);
    if (match) {
      projects.push({ title: match[1].trim(), description: match[2].trim() });
    } else {
      projects.push({ title: 'Project', description: item });
    }
  }

  const extraCurriculars = splitDescriptionIntoBullets(buckets.extra, []);
  const leadership = splitDescriptionIntoBullets(buckets.leadership, []);

  return {
    sourceKind,
    detectedLang,
    contact,
    objectives,
    skillGroups,
    experiences,
    educations,
    projects,
    extraCurriculars,
    leadership,
    rawTextPreview,
  };
}

export function parsePlainTextResume(text: string): ParsedImportData {
  const lines: TextLine[] = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\u00a0/g, ' ').trimEnd())
    .filter((l) => l.trim().length > 0 && !PAGE_FOOTER_RE.test(l.trim()))
    .map((l, idx) => ({
      text: l.trim(),
      x: 0,
      y: 1000 - idx * 12,
      fontSize: 11,
      page: 1,
    }));
  return parseGeneralLines(lines, 'text');
}

// ============================================================================
// LATEX (.tex) RESUME PARSER
// ============================================================================

function unescapeLatex(s: string): string {
  return cleanWhitespace(
    s
      .replace(/\\href\{([^}]+)\}\{([^}]+)\}/g, '[$2]($1)')
      .replace(/\\(?:textbf|textit|emph|bf|em)\{([^}]+)\}/g, '$1')
      .replace(/\{\\(?:bf|em|it)\s+([^}]+)\}/g, '$1')
      .replace(/\\([&%$#_{}])/g, '$1')
      .replace(/\\textbackslash\{\}/g, '\\')
      .replace(/\\(?:vspace|hspace|smallskip|medskip|bigskip)\{?[^}\s]*\}?/g, '')
      .replace(/[{}]/g, '')
  );
}

export function parseLatexResume(tex: string): ParsedImportData {
  const noComments = tex.replace(/(^|[^\\])%.*$/gm, '$1');
  const detectedLang = detectLanguage(noComments);

  const contact: ParsedContact = {
    name: '',
    phone: '',
    email: '',
    location: '',
    linkedinUrl: '',
    linkedinDisplay: '',
    websiteUrl: '',
    websiteDisplay: '',
  };

  const nameMatch = noComments.match(/\\name\{([^}]+)\}/);
  if (nameMatch) contact.name = unescapeLatex(nameMatch[1]);

  const addrMatches = [...noComments.matchAll(/\\address\{([\s\S]*?)\}(?=\s*(?:\\address|\\begin\{document\}|\n))/g)];
  for (const m of addrMatches) {
    const parts = m[1].split('\\\\').map((p) => p.trim());
    for (const part of parts) {
      const href = part.match(/\\href\{([^}]+)\}\{([^}]+)\}/);
      if (href) {
        const url = href[1].trim();
        const disp = unescapeLatex(href[2]);
        if (url.startsWith('mailto:') || disp.includes('@')) {
          contact.email = url.replace(/^mailto:/i, '');
        } else if (/linkedin\.com/i.test(url)) {
          contact.linkedinUrl = url;
          contact.linkedinDisplay = disp;
        } else {
          contact.websiteUrl = url;
          contact.websiteDisplay = disp;
        }
      } else {
        const plain = unescapeLatex(part);
        if (PHONE_RE.test(plain) && !contact.phone) {
          contact.phone = plain;
        } else if (plain && !contact.location) {
          contact.location = plain;
        }
      }
    }
  }

  const objectives: { label: string; text: string }[] = [];
  const skillGroups: ParsedSkillGroup[] = [];
  const experiences: ParsedExperience[] = [];
  const educations: ParsedEducation[] = [];
  const projects: ParsedProject[] = [];
  const extraCurriculars: string[] = [];
  const leadership: string[] = [];

  const secRegex = /\\begin\{rSection\}\{([^}]+)\}([\s\S]*?)\\end\{rSection\}/g;
  let secMatch: RegExpExecArray | null;

  while ((secMatch = secRegex.exec(noComments)) !== null) {
    const secTitle = secMatch[1].trim();
    const body = secMatch[2];
    const kind = classifyGeneralSectionHeader(secTitle);

    if (kind === 'objective') {
      const txt = unescapeLatex(body);
      if (txt) objectives.push({ label: secTitle, text: txt });
    } else if (kind === 'skills') {
      const rowLines = body
        .replace(/\\begin\{tabular\}[^\n]*/g, '')
        .replace(/\\end\{tabular\}/g, '')
        .split('\\\\');
      for (const r of rowLines) {
        const amp = r.indexOf('&');
        if (amp > 0) {
          const cat = unescapeLatex(r.slice(0, amp));
          const list = unescapeLatex(r.slice(amp + 1))
            .split(',')
            .map(cleanWhitespace)
            .filter(Boolean);
          if (cat && list.length > 0) skillGroups.push({ categoryName: cat, skills: list });
        }
      }
    } else if (kind === 'education') {
      const blocks = body.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
      for (const b of blocks) {
        const lines = b.split('\\\\').map((x) => x.trim()).filter(Boolean);
        if (lines.length === 0) continue;
        const first = lines[0];
        const [leftRaw, periodRaw] = first.split('\\hfill');
        const left = unescapeLatex(leftRaw || '');
        const period = unescapeLatex(periodRaw || '');
        const comma = left.indexOf(',');
        const degree = comma > 0 ? left.slice(0, comma).trim() : left;
        const institution = comma > 0 ? left.slice(comma + 1).trim() : '';
        let coursework = '';
        if (lines[1]) {
          coursework = unescapeLatex(lines[1]).replace(/^(?:relevant coursework|disciplinas relevantes)\s*:\s*/i, '');
        }
        if (degree) educations.push({ degree, institution, period, coursework });
      }
    } else if (kind === 'experience') {
      // Split by \textbf{Role} \hfill Period
      const roleRe = /\\textbf\{([^}]+)\}\s*\\hfill\s*([^\n\\]+)(?:\\\\)?\s*\n\s*([^\n\\]+?)\s*\\hfill\s*\\textit\{([^}]+)\}([\s\S]*?)(?=\\textbf\{[^}]+\}\s*\\hfill|$)/g;
      let rm: RegExpExecArray | null;
      while ((rm = roleRe.exec(body)) !== null) {
        const role = unescapeLatex(rm[1]);
        const period = unescapeLatex(rm[2]);
        const company = unescapeLatex(rm[3]);
        const location = unescapeLatex(rm[4]);
        const rest = rm[5];
        const bullets = [...rest.matchAll(/\\item\s+([^\n]+(?:\n(?!\s*\\item|\s*\\end\{itemize\})[^\n]+)*)/g)]
          .map((bm) => unescapeLatex(bm[1]))
          .filter(Boolean);
        experiences.push({ role, company, period, location, bullets });
      }
    } else if (kind === 'projects') {
      const items = [...body.matchAll(/\\item\s+\\textbf\{([^}]+)\}\s*\{([\s\S]*?)\}(?=\s*(?:\\item|$))/g)];
      for (const im of items) {
        const title = unescapeLatex(im[1]).replace(/\.$/, '');
        let descRaw = im[2];
        let linkUrl: string | undefined;
        let linkLabel: string | undefined;
        const href = descRaw.match(/\\href\{([^}]+)\}\{([^}]+)\}\s*$/);
        if (href) {
          linkUrl = href[1];
          linkLabel = unescapeLatex(href[2]);
          descRaw = descRaw.slice(0, href.index);
        }
        projects.push({ title, description: unescapeLatex(descRaw), linkUrl, linkLabel });
      }
    } else if (kind === 'extra') {
      const items = [...body.matchAll(/\\item\s+([\s\S]*?)(?=\\item|\\end\{itemize\}|$)/g)]
        .map((m) => unescapeLatex(m[1]))
        .filter(Boolean);
      extraCurriculars.push(...items);
    } else if (kind === 'leadership') {
      const items = [...body.matchAll(/\\item\s+([\s\S]*?)(?=\\item|\\end\{itemize\}|$)/g)]
        .map((m) => unescapeLatex(m[1]))
        .filter(Boolean);
      leadership.push(...items);
    }
  }

  return {
    sourceKind: 'latex',
    detectedLang,
    contact,
    objectives,
    skillGroups,
    experiences,
    educations,
    projects,
    extraCurriculars,
    leadership,
    rawTextPreview: tex,
  };
}

// ============================================================================
// MERGE / REPLACE INTO MASTER BANK + CREATE VARIANT
// ============================================================================

function makeBilingual(text: string, lang: Lang, altText?: string): BilingualText {
  const cleanAlt = altText?.trim() || '';
  return lang === 'en' ? { en: text, pt: cleanAlt } : { en: cleanAlt, pt: text };
}

export function applyImportToState(
  currentBank: MasterBank,
  parsed: ParsedImportData,
  sel: ImportSelection
): { nextBank: MasterBank; newVariant: ResumeVariant | null } {
  const lang = sel.targetLang;
  const nextBank: MasterBank =
    sel.mode === 'replace'
      ? createEmptyBank()
      : JSON.parse(JSON.stringify(currentBank));

  // Track newly added/matched IDs so we can build a tailored CV variant cleanly
  let primaryObjectiveId: string | null = null;
  const variantEducationIds: string[] = [];
  const variantCourseworkIds: string[] = [];
  const variantSkills: { categoryId: string; skillIds: string[] }[] = [];
  const variantExperiences: { experienceId: string; bulletIds: string[] }[] = [];
  const variantProjectIds: string[] = [];
  const variantExtraIds: string[] = [];
  const variantLeadershipIds: string[] = [];

  // 1. Contact
  if (sel.includeContact) {
    if (parsed.contact.name) nextBank.contact.name = parsed.contact.name;
    if (parsed.contact.email) nextBank.contact.email = parsed.contact.email;
    if (parsed.contact.phone) nextBank.contact.phone = parsed.contact.phone;
    if (parsed.contact.linkedinUrl) nextBank.contact.linkedinUrl = parsed.contact.linkedinUrl;
    if (parsed.contact.linkedinDisplay) nextBank.contact.linkedinDisplay = parsed.contact.linkedinDisplay;
    if (parsed.contact.websiteUrl) nextBank.contact.websiteUrl = parsed.contact.websiteUrl;
    if (parsed.contact.websiteDisplay) nextBank.contact.websiteDisplay = parsed.contact.websiteDisplay;
    if (parsed.contact.location) {
      nextBank.contact.location = {
        ...nextBank.contact.location,
        [lang]: parsed.contact.location,
      };
    }
  }

  // 2. Objectives
  sel.selectedObjectiveIndices.forEach((idx) => {
    const obj = parsed.objectives[idx];
    if (!obj) return;
    const id = uid('obj');
    nextBank.objectives.push({
      id,
      label: obj.label,
      text: makeBilingual(obj.text, lang, obj.altText),
    });
    if (!primaryObjectiveId) primaryObjectiveId = id;
  });

  // 3. Skills (merge by category name if exists, deduplicating skill names)
  parsed.skillGroups.forEach((grp, gIdx) => {
    const chosenIndices = sel.selectedSkills[gIdx] || [];
    if (chosenIndices.length === 0) return;

    const chosenNames = chosenIndices
      .map((i) => grp.skills[i])
      .filter(Boolean);
    if (chosenNames.length === 0) return;

    let existingCat = nextBank.skillCategories.find(
      (c) =>
        c.name.en.toLowerCase() === grp.categoryName.toLowerCase() ||
        c.name.pt.toLowerCase() === grp.categoryName.toLowerCase()
    );

    if (!existingCat) {
      existingCat = {
        id: uid('cat'),
        name: makeBilingual(grp.categoryName, lang),
        skills: [],
      };
      nextBank.skillCategories.push(existingCat);
    }

    const pickedSkillIds: string[] = [];
    for (const skName of chosenNames) {
      let existingSk = existingCat.skills.find(
        (s) => s.name.toLowerCase() === skName.toLowerCase()
      );
      if (!existingSk) {
        existingSk = { id: uid('sk'), name: skName };
        existingCat.skills.push(existingSk);
      }
      pickedSkillIds.push(existingSk.id);
    }

    variantSkills.push({ categoryId: existingCat.id, skillIds: pickedSkillIds });
  });

  // 4. Experiences
  parsed.experiences.forEach((exp, eIdx) => {
    if (!(eIdx in sel.selectedExperiences)) return;
    const chosenBulletIndices = sel.selectedExperiences[eIdx] || [];
    const bullets = chosenBulletIndices
      .map((bi) => ({
        txt: exp.bullets[bi],
        altTxt: exp.altBullets?.[bi],
        tags: exp.bulletTags?.[bi] || [],
      }))
      .filter((item) => Boolean(item.txt))
      .map((item) => ({
        id: uid('b'),
        text: makeBilingual(item.txt, lang, item.altTxt),
        tags: item.tags,
      }));

    const expId = uid('exp');
    nextBank.experiences.push({
      id: expId,
      role: makeBilingual(exp.role, lang, exp.altRole),
      company: exp.company,
      period: makeBilingual(exp.period, lang, exp.altPeriod),
      location: makeBilingual(exp.location, lang, exp.altLocation),
      bullets,
    });

    // In the newly created CV, select up to first 4 bullets per experience (user can toggle the rest!)
    variantExperiences.push({
      experienceId: expId,
      bulletIds: bullets.slice(0, 4).map((b) => b.id),
    });
  });

  // 5. Education
  sel.selectedEducationIndices.forEach((idx) => {
    const ed = parsed.educations[idx];
    if (!ed) return;
    const id = uid('edu');
    nextBank.educations.push({
      id,
      degree: makeBilingual(ed.degree, lang, ed.altDegree),
      institution: ed.institution,
      period: makeBilingual(ed.period, lang, ed.altPeriod),
      coursework: makeBilingual(ed.coursework, lang, ed.altCoursework),
    });
    variantEducationIds.push(id);
    if (ed.coursework) variantCourseworkIds.push(id);
  });

  // 6. Projects
  sel.selectedProjectIndices.forEach((idx) => {
    const p = parsed.projects[idx];
    if (!p) return;
    const id = uid('proj');
    nextBank.projects.push({
      id,
      title: makeBilingual(p.title, lang, p.altTitle),
      description: makeBilingual(p.description, lang, p.altDescription),
      linkUrl: p.linkUrl || '',
      linkLabel: p.linkLabel ? makeBilingual(p.linkLabel, lang) : { en: '', pt: '' },
    });
    variantProjectIds.push(id);
  });

  // 7. Extra-Curriculars
  sel.selectedExtraIndices.forEach((idx) => {
    const txt = parsed.extraCurriculars[idx];
    if (!txt) return;
    const id = uid('ext');
    nextBank.extraCurriculars.push({
      id,
      text: makeBilingual(txt, lang, parsed.altExtraCurriculars?.[idx]),
    });
    variantExtraIds.push(id);
  });

  // 8. Leadership
  sel.selectedLeadershipIndices.forEach((idx) => {
    const txt = parsed.leadership[idx];
    if (!txt) return;
    const id = uid('lead');
    nextBank.leadership.push({
      id,
      text: makeBilingual(txt, lang, parsed.altLeadership?.[idx]),
    });
    variantLeadershipIds.push(id);
  });

  let newVariant: ResumeVariant | null = null;
  if (sel.createNewVariant || sel.mode === 'replace') {
    newVariant = {
      id: uid('cv'),
      name: sel.newVariantName.trim() || `Imported CV (${lang.toUpperCase()})`,
      language: lang,
      updatedAt: new Date().toISOString(),
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      visibleSections: {
        objective: Boolean(primaryObjectiveId),
        education: variantEducationIds.length > 0,
        skills: variantSkills.length > 0,
        experience: variantExperiences.length > 0,
        projects: variantProjectIds.length > 0,
        extraCurricular: variantExtraIds.length > 0,
        leadership: variantLeadershipIds.length > 0,
      },
      showPhone: Boolean(nextBank.contact.phone),
      showLinkedin: Boolean(nextBank.contact.linkedinUrl),
      showWebsite: Boolean(nextBank.contact.websiteUrl),
      selectedObjectiveId: primaryObjectiveId,
      customObjective: '',
      selectedEducationIds: variantEducationIds,
      showCourseworkIds: variantCourseworkIds,
      selectedSkills: variantSkills,
      selectedExperiences: variantExperiences,
      selectedProjectIds: variantProjectIds,
      selectedExtraCurricularIds: variantExtraIds,
      selectedLeadershipIds: variantLeadershipIds,
    };
  }

  return { nextBank, newVariant };
}
