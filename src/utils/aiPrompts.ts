import { Lang, MasterBank, ResumeVariant, SelectedExperience, SelectedSkillCategory } from '../types/cv';
import { extractJsonFromLlmOutput } from './aiClient';
import { detectLanguage, ParsedImportData } from './cvImporter';
import { pickText } from './i18n';

export interface PromptBundle {
  systemPrompt: string;
  userPrompt: string;
  fullCopyPastePrompt: string;
}

// ============================================================================
// 1. AI RESUME EXTRACTION (PDF / LinkedIn / Text -> Structured JSON)
// ============================================================================

export function buildExtractionPrompt(
  rawText: string,
  options: { bilingual: boolean }
): PromptBundle {
  const bilingualInstructions = options.bilingual
    ? `
BILINGUAL TRANSLATION ENABLED:
- Detect the source language ("en" or "pt").
- For EVERY text field (summary, role, period, location, bullets, degree, coursework, project title/description, extraCurriculars, leadership), ALSO provide the translated counterpart in the other language using the "alt..." fields (e.g. if source is "en", put PT-BR in "altText"/"altRole"/"altBullets"; if source is "pt", put English in "alt...").
- Keep proper nouns, company names, and technical terms (Java, Kafka, React, AWS) untranslated.`
    : `
- Keep all text in the resume's original language (omit "alt..." fields).`;

  const schemaExample = options.bilingual
    ? `{
  "language": "en",
  "contact": {
    "name": "Full Name",
    "phone": "+1 ...",
    "email": "name@example.com",
    "location": "City, Country",
    "linkedinUrl": "https://linkedin.com/in/...",
    "linkedinDisplay": "linkedin.com/in/...",
    "websiteUrl": "https://github.com/...",
    "websiteDisplay": "github.com/..."
  },
  "objectives": [
    { "label": "Professional Summary", "text": "...", "altText": "Translated summary..." }
  ],
  "skillGroups": [
    { "categoryName": "Programming Languages", "skills": ["Java", "Python", "SQL"] }
  ],
  "experiences": [
    {
      "company": "Company Name",
      "role": "Role Title",
      "altRole": "Translated Role Title",
      "period": "Jan 2023 - Present",
      "altPeriod": "Jan 2023 - Atual",
      "location": "Remote",
      "altLocation": "Remoto",
      "bullets": [
        { "text": "Concise achievement bullet...", "altText": "Translated bullet...", "tags": ["backend", "kafka"] }
      ]
    }
  ],
  "educations": [
    {
      "degree": "B.S. in Computer Science",
      "altDegree": "Bacharelado em Ciência da Computação",
      "institution": "University Name",
      "period": "2018 - 2022",
      "altPeriod": "2018 - 2022",
      "coursework": "",
      "altCoursework": ""
    }
  ],
  "projects": [
    { "title": "Project Name", "altTitle": "Project Name", "description": "...", "altDescription": "...", "linkUrl": "", "linkLabel": "" }
  ],
  "extraCurriculars": [
    { "text": "Certification or activity...", "altText": "Translated..." }
  ],
  "leadership": [
    { "text": "Leadership or award...", "altText": "Translated..." }
  ]
}`
    : `{
  "language": "en",
  "contact": {
    "name": "Full Name",
    "phone": "+1 ...",
    "email": "name@example.com",
    "location": "City, Country",
    "linkedinUrl": "https://linkedin.com/in/...",
    "linkedinDisplay": "linkedin.com/in/...",
    "websiteUrl": "https://github.com/...",
    "websiteDisplay": "github.com/..."
  },
  "objectives": [
    { "label": "Professional Summary", "text": "..." }
  ],
  "skillGroups": [
    { "categoryName": "Programming Languages", "skills": ["Java", "Python", "SQL"] }
  ],
  "experiences": [
    {
      "company": "Company Name",
      "role": "Role Title",
      "period": "Jan 2023 - Present",
      "location": "Remote",
      "bullets": [
        { "text": "Concise achievement bullet...", "tags": ["backend", "kafka"] }
      ]
    }
  ],
  "educations": [
    {
      "degree": "B.S. in Computer Science",
      "institution": "University Name",
      "period": "2018 - 2022",
      "coursework": ""
    }
  ],
  "projects": [
    { "title": "Project Name", "description": "...", "linkUrl": "", "linkLabel": "" }
  ],
  "extraCurriculars": ["Certification or activity..."],
  "leadership": ["Leadership or award..."]
}`;

  const systemPrompt = [
    'You are a precise resume/CV parser that converts raw resume or LinkedIn PDF text into clean, structured JSON.',
    'RULES:',
    '- Return ONLY a valid JSON object matching the requested schema. No markdown commentary outside JSON.',
    '- Do NOT invent facts, metrics, dates, or roles that are not present in the source text.',
    '- Keep ALL experiences and ALL distinct achievements/bullets (do not summarize away details; preserve metrics like percentages, numbers, revenue, scale).',
    '- For each bullet, assign 1 to 3 short lowercase tags (e.g. "backend", "frontend", "kafka", "cloud", "leadership", "sql", "ai").',
    '- Group skills into logical categories and keep parenthetical notes attached to their parent skill rather than splitting inside parentheses.',
    '- Strip LinkedIn duration parentheses from periods (e.g. "Jan 2023 - Present (2 years)" -> "Jan 2023 - Present").',
    bilingualInstructions,
  ].join('\n');

  const userPrompt = [
    'Extract the following resume/LinkedIn text into this exact JSON schema:',
    schemaExample,
    '',
    '=== RESUME TEXT START ===',
    rawText.trim(),
    '=== RESUME TEXT END ===',
  ].join('\n');

  const fullCopyPastePrompt = `${systemPrompt}\n\n${userPrompt}`;

  return { systemPrompt, userPrompt, fullCopyPastePrompt };
}

function asStr(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

function asStrArr(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => (typeof x === 'string' ? x.trim() : '')).filter(Boolean);
}

function normalizeUrl(url: string): { url: string; display: string } {
  const clean = url.trim();
  if (!clean) return { url: '', display: '' };
  const display = clean.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/+$/, '');
  const full = /^https?:\/\//i.test(clean) ? clean : `https://${display}`;
  return { url: full, display };
}

/**
 * Safely converts an AI JSON response (from API or external copy-paste) into ParsedImportData.
 */
export function parseAiExtractionResponse(
  rawJsonOutput: string,
  rawSourceText = ''
): ParsedImportData {
  const obj = extractJsonFromLlmOutput(rawJsonOutput) as Record<string, unknown>;
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new Error('Expected a top-level JSON object.');
  }

  const rawLang = asStr(obj.language).toLowerCase();
  const detectedLang: Lang =
    rawLang.startsWith('pt')
      ? 'pt'
      : rawLang.startsWith('en')
      ? 'en'
      : detectLanguage(rawSourceText || rawJsonOutput);

  const cRaw = (obj.contact && typeof obj.contact === 'object' ? obj.contact : {}) as Record<
    string,
    unknown
  >;
  const li = normalizeUrl(asStr(cRaw.linkedinUrl) || asStr(cRaw.linkedinDisplay));
  const web = normalizeUrl(asStr(cRaw.websiteUrl) || asStr(cRaw.websiteDisplay));

  const contact = {
    name: asStr(cRaw.name),
    phone: asStr(cRaw.phone),
    email: asStr(cRaw.email),
    location: asStr(cRaw.location),
    linkedinUrl: li.url,
    linkedinDisplay: asStr(cRaw.linkedinDisplay) || li.display,
    websiteUrl: web.url,
    websiteDisplay: asStr(cRaw.websiteDisplay) || web.display,
  };

  let hasAltLang = false;

  // Objectives
  const objectives: ParsedImportData['objectives'] = [];
  if (Array.isArray(obj.objectives)) {
    for (const item of obj.objectives) {
      if (typeof item === 'string' && item.trim()) {
        objectives.push({ label: 'Summary', text: item.trim() });
      } else if (item && typeof item === 'object') {
        const o = item as Record<string, unknown>;
        const text = asStr(o.text);
        const altText = asStr(o.altText);
        if (altText) hasAltLang = true;
        if (text) {
          objectives.push({
            label: asStr(o.label) || 'Summary',
            text,
            altText: altText || undefined,
          });
        }
      }
    }
  } else if (typeof obj.summary === 'string' && obj.summary.trim()) {
    objectives.push({ label: 'Summary', text: obj.summary.trim() });
  }

  // Skills
  const skillGroups: ParsedImportData['skillGroups'] = [];
  const rawSkills = obj.skillGroups ?? obj.skills;
  if (Array.isArray(rawSkills)) {
    for (const grp of rawSkills) {
      if (grp && typeof grp === 'object') {
        const g = grp as Record<string, unknown>;
        const categoryName = asStr(g.categoryName) || asStr(g.category) || asStr(g.name) || 'Skills';
        const skills = asStrArr(g.skills ?? g.items);
        if (skills.length > 0) {
          skillGroups.push({ categoryName, skills: Array.from(new Set(skills)) });
        }
      }
    }
  }

  // Experiences
  const experiences: ParsedImportData['experiences'] = [];
  if (Array.isArray(obj.experiences)) {
    for (const rawExp of obj.experiences) {
      if (!rawExp || typeof rawExp !== 'object') continue;
      const e = rawExp as Record<string, unknown>;
      const role = asStr(e.role) || asStr(e.title) || 'Role';
      const company = asStr(e.company) || 'Company';
      const period = asStr(e.period) || asStr(e.dates);
      const location = asStr(e.location);
      const altRole = asStr(e.altRole) || undefined;
      const altPeriod = asStr(e.altPeriod) || undefined;
      const altLocation = asStr(e.altLocation) || undefined;
      if (altRole || altPeriod || altLocation) hasAltLang = true;

      const bullets: string[] = [];
      const altBullets: string[] = [];
      const bulletTags: string[][] = [];

      if (Array.isArray(e.bullets)) {
        for (const b of e.bullets) {
          if (typeof b === 'string' && b.trim()) {
            bullets.push(b.trim());
            altBullets.push('');
            bulletTags.push([]);
          } else if (b && typeof b === 'object') {
            const bo = b as Record<string, unknown>;
            const txt = asStr(bo.text);
            if (!txt) continue;
            const altTxt = asStr(bo.altText);
            if (altTxt) hasAltLang = true;
            bullets.push(txt);
            altBullets.push(altTxt);
            bulletTags.push(
              asStrArr(bo.tags).map((tg) => tg.toLowerCase().replace(/^#/, ''))
            );
          }
        }
      }

      experiences.push({
        role,
        company,
        period,
        location,
        bullets,
        bulletTags,
        altRole,
        altPeriod,
        altLocation,
        altBullets: altBullets.some(Boolean) ? altBullets : undefined,
      });
    }
  }

  // Education
  const educations: ParsedImportData['educations'] = [];
  if (Array.isArray(obj.educations)) {
    for (const rawEd of obj.educations) {
      if (!rawEd || typeof rawEd !== 'object') continue;
      const ed = rawEd as Record<string, unknown>;
      const degree = asStr(ed.degree);
      const institution = asStr(ed.institution) || asStr(ed.school);
      if (!degree && !institution) continue;
      const altDegree = asStr(ed.altDegree) || undefined;
      const altPeriod = asStr(ed.altPeriod) || undefined;
      const altCoursework = asStr(ed.altCoursework) || undefined;
      if (altDegree || altPeriod || altCoursework) hasAltLang = true;

      educations.push({
        degree: degree || institution,
        institution,
        period: asStr(ed.period),
        coursework: asStr(ed.coursework),
        altDegree,
        altPeriod,
        altCoursework,
      });
    }
  }

  // Projects
  const projects: ParsedImportData['projects'] = [];
  if (Array.isArray(obj.projects)) {
    for (const rawP of obj.projects) {
      if (!rawP || typeof rawP !== 'object') continue;
      const p = rawP as Record<string, unknown>;
      const title = asStr(p.title) || asStr(p.name);
      const description = asStr(p.description);
      if (!title && !description) continue;
      const altTitle = asStr(p.altTitle) || undefined;
      const altDescription = asStr(p.altDescription) || undefined;
      if (altTitle || altDescription) hasAltLang = true;
      projects.push({
        title: title || 'Project',
        description,
        linkUrl: asStr(p.linkUrl) || undefined,
        linkLabel: asStr(p.linkLabel) || undefined,
        altTitle,
        altDescription,
      });
    }
  }

  // Extra-Curriculars & Leadership (support string[] or {text, altText}[])
  const parseListWithAlt = (rawList: unknown) => {
    const items: string[] = [];
    const alts: string[] = [];
    if (Array.isArray(rawList)) {
      for (const x of rawList) {
        if (typeof x === 'string' && x.trim()) {
          items.push(x.trim());
          alts.push('');
        } else if (x && typeof x === 'object') {
          const xo = x as Record<string, unknown>;
          const txt = asStr(xo.text);
          if (!txt) continue;
          const alt = asStr(xo.altText);
          if (alt) hasAltLang = true;
          items.push(txt);
          alts.push(alt);
        }
      }
    }
    return { items, alts: alts.some(Boolean) ? alts : undefined };
  };

  const extraParsed = parseListWithAlt(obj.extraCurriculars);
  const leadParsed = parseListWithAlt(obj.leadership);

  return {
    sourceKind: 'ai-json',
    detectedLang,
    hasAltLang,
    contact,
    objectives,
    skillGroups,
    experiences,
    educations,
    projects,
    extraCurriculars: extraParsed.items,
    altExtraCurriculars: extraParsed.alts,
    leadership: leadParsed.items,
    altLeadership: leadParsed.alts,
    rawTextPreview: rawSourceText || rawJsonOutput,
  };
}

// ============================================================================
// 2. AI JOB TAILOR (Master Bank + Job Description -> Best Bullets, Skills & Objective)
// ============================================================================

export interface AiTailorRecommendation {
  suggestedName: string;
  customObjective: string;
  selectedExperiences: SelectedExperience[];
  selectedSkills: SelectedSkillCategory[];
  selectedProjectIds: string[];
  rationale: string;
}

export function buildTailorPrompt(
  bank: MasterBank,
  variant: ResumeVariant,
  jobDescription: string
): PromptBundle {
  const lang = variant.language;
  const langName = lang === 'pt' ? 'Brazilian Portuguese (PT-BR)' : 'English';

  const compactBank = {
    experiences: bank.experiences.map((exp) => ({
      experienceId: exp.id,
      company: exp.company,
      role: pickText(exp.role, lang),
      period: pickText(exp.period, lang),
      bullets: exp.bullets.map((b) => ({
        bulletId: b.id,
        text: pickText(b.text, lang),
        tags: b.tags || [],
      })),
    })),
    skillCategories: bank.skillCategories.map((cat) => ({
      categoryId: cat.id,
      name: pickText(cat.name, lang),
      skills: cat.skills.map((s) => ({
        skillId: s.id,
        name: lang === 'pt' && s.ptName ? s.ptName : s.name,
      })),
    })),
    projects: bank.projects.map((p) => ({
      projectId: p.id,
      title: pickText(p.title, lang),
      description: pickText(p.description, lang),
    })),
  };

  const schemaExample = `{
  "suggestedName": "Role Name - Company (EN)",
  "customObjective": "1-2 concise sentences tailored to this job description in ${langName}...",
  "selectedExperiences": [
    { "experienceId": "exp-id-from-bank", "bulletIds": ["b-id-1", "b-id-2", "b-id-3"] }
  ],
  "selectedSkills": [
    { "categoryId": "cat-id-from-bank", "skillIds": ["sk-id-1", "sk-id-2"] }
  ],
  "selectedProjectIds": ["proj-id-from-bank"],
  "rationale": "Brief 2-3 sentence explanation of why these bullets and skills best match the job."
}`;

  const systemPrompt = [
    'You are an expert technical recruiter and resume strategist helping tailor a 1-page FAANG-style LaTeX resume.',
    'RULES:',
    '- Return ONLY a valid JSON object matching the exact schema below.',
    '- Use ONLY exact IDs (experienceId, bulletId, categoryId, skillId, projectId) present in the candidate Master Bank. NEVER invent IDs.',
    '- Cherry-pick the most relevant bullets per experience (typically 2-4 strongest bullets per recent role, 1-2 for older roles) so the final resume stays crisp and fits 1 page.',
    '- Prioritize skills explicitly mentioned or closely related to the Job Description.',
    `- Write "customObjective" and "rationale" in ${langName}.`,
  ].join('\n');

  const userPrompt = [
    'Expected JSON output schema:',
    schemaExample,
    '',
    '=== CANDIDATE MASTER BANK (JSON) ===',
    JSON.stringify(compactBank, null, 2),
    '',
    '=== TARGET JOB DESCRIPTION ===',
    jobDescription.trim(),
  ].join('\n');

  return {
    systemPrompt,
    userPrompt,
    fullCopyPastePrompt: `${systemPrompt}\n\n${userPrompt}`,
  };
}

export function parseAiTailorResponse(
  rawJsonOutput: string,
  bank: MasterBank
): AiTailorRecommendation {
  const obj = extractJsonFromLlmOutput(rawJsonOutput) as Record<string, unknown>;
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    throw new Error('Expected a JSON object from AI.');
  }

  // Validate experiences & bulletIds against Master Bank
  const selectedExperiences: SelectedExperience[] = [];
  if (Array.isArray(obj.selectedExperiences)) {
    for (const item of obj.selectedExperiences) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Record<string, unknown>;
      const expId = asStr(e.experienceId);
      const bankExp = bank.experiences.find((x) => x.id === expId);
      if (!bankExp) continue;
      const validBulletSet = new Set(bankExp.bullets.map((b) => b.id));
      const bulletIds = asStrArr(e.bulletIds).filter((id) => validBulletSet.has(id));
      selectedExperiences.push({
        experienceId: expId,
        bulletIds: Array.from(new Set(bulletIds)),
      });
    }
  }

  // Validate skill categories & skillIds against Master Bank
  const selectedSkills: SelectedSkillCategory[] = [];
  if (Array.isArray(obj.selectedSkills)) {
    for (const item of obj.selectedSkills) {
      if (!item || typeof item !== 'object') continue;
      const s = item as Record<string, unknown>;
      const catId = asStr(s.categoryId);
      const bankCat = bank.skillCategories.find((x) => x.id === catId);
      if (!bankCat) continue;
      const validSkillSet = new Set(bankCat.skills.map((sk) => sk.id));
      const skillIds = asStrArr(s.skillIds).filter((id) => validSkillSet.has(id));
      if (skillIds.length > 0) {
        selectedSkills.push({
          categoryId: catId,
          skillIds: Array.from(new Set(skillIds)),
        });
      }
    }
  }

  // Validate projectIds against Master Bank
  const validProjSet = new Set(bank.projects.map((p) => p.id));
  const selectedProjectIds = Array.from(
    new Set(asStrArr(obj.selectedProjectIds).filter((id) => validProjSet.has(id)))
  );

  return {
    suggestedName: asStr(obj.suggestedName) || 'AI Tailored CV',
    customObjective: asStr(obj.customObjective),
    selectedExperiences,
    selectedSkills,
    selectedProjectIds,
    rationale: asStr(obj.rationale),
  };
}
