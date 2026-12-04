import { MasterBank, ResumeVariant, SectionKey } from '../types/cv';
import { COURSEWORK_LABEL, DEFAULT_SECTION_TITLES, pickText } from './i18n';

/**
 * Standard FAANGPath resume.cls compatible with the exact user LaTeX template.
 */
export const RESUME_CLS_CONTENT = `%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%
% Medium Length Professional CV - RESUME CLASS FILE
%
% Based on Trey Hunner's resume.cls and the FAANGPath Simple Template
%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%%

\\ProvidesClass{resume}[2010/07/10 v0.9 Resume class]

\\LoadClass[11pt,letterpaper]{article} % Font size and paper type

\\usepackage[parfill]{parskip} % Remove paragraph indentation
\\usepackage{array} % Required for boldface (\\bf and \\bfseries) tabular columns
\\usepackage{ifthen} % Required for ifthenelse statements
\\usepackage{hyperref}
\\hypersetup{
    colorlinks=true,
    linkcolor=blue,
    filecolor=magenta,
    urlcolor=cyan,
}

\\pagestyle{empty} % Suppress page numbers

%----------------------------------------------------------------------------------------
%	HEADINGS COMMANDS: Commands for printing name and address
%----------------------------------------------------------------------------------------

\\def \\name#1{\\def\\@name{#1}} % Defines the \\name command to set name
\\def \\@name {} % Sets \\@name to empty by default

\\def \\addressSep {$\\diamond$} % Set default address separator to a diamond

% One, two or three address lines can be specified
\\let \\@addressone \\relax
\\let \\@addresstwo \\relax
\\let \\@addressthree \\relax

% \\address command can be used to set the first, second, and third address (last 2 optional)
\\def \\address #1{
  \\@ifundefined{@addresstwo}{
    \\def \\@addresstwo {#1}
  }{
  \\@ifundefined{@addressthree}{
  \\def \\@addressthree {#1}
  }{
     \\def \\@addressone {#1}
  }}
}

% \\printaddress is used to style an address line (given as input)
\\def \\printaddress #1{
  \\begingroup
    \\def \\\\ {\\addressSep\\ }
    \\centerline{#1}
  \\endgroup
  \\par
  \\addressskip
}

% \\printname is used to print the name as a page header
\\def \\printname {
  \\begingroup
    \\hfil{\\MakeUppercase{\\namesize\\bf \\@name}}\\hfil
    \\nameskip\\break
  \\endgroup
}

%----------------------------------------------------------------------------------------
%	PRINT THE HEADING LINES
%----------------------------------------------------------------------------------------

\\let\\ori@document=\\document
\\renewcommand{\\document}{
  \\ori@document  % Begin document
  \\printname % Print the name specified with \\name
  \\@ifundefined{@addressone}{}{ % Print the first address if specified
    \\printaddress{\\@addressone}}
  \\@ifundefined{@addresstwo}{}{ % Print the second address if specified
    \\printaddress{\\@addresstwo}}
     \\@ifundefined{@addressthree}{}{ % Print the third address if specified
    \\printaddress{\\@addressthree}}
}

%----------------------------------------------------------------------------------------
%	SECTION FORMATTING
%----------------------------------------------------------------------------------------

% Defines the rSection environment for the large sections within the CV
\\newenvironment{rSection}[1]{ % 1 input argument - section name
  \\sectionskip
  \\MakeUppercase{\\bf #1} % Section title
  \\sectionlineskip
  \\hrule % Horizontal line
  \\begin{list}{}{ % List for each individual item in the section
    \\setlength{\\leftmargin}{0em} % Margin within the section
  }
  \\item[]
}{
  \\end{list}
}

%----------------------------------------------------------------------------------------
%	WORK EXPERIENCE FORMATTING
%----------------------------------------------------------------------------------------

\\newenvironment{rSubsection}[4]{ % 4 input arguments - company name, year(s) employed, job title and location
 {\\bf #1} \\hfill {#2} % Bold company name and date on the right
 \\ifthenelse{\\equal{#3}{}}{}{ % If the third argument is not specified, don't print the job title and location line
  \\\\
  {\\em #3} \\hfill {\\em #4} % Italic job title and location
  }\\smallskip
  \\begin{list}{$\\cdot$}{\\leftmargin=0em} % \\cdot used for bullets, no indentation
   \\itemsep -0.5em \\vspace{-0.5em} % Compress items in list together for aesthetics
  }{
  \\end{list}
  \\vspace{0.5em} % Some space after the list of bullet points
}

% The below commands define the whitespace after certain things in the document - they can be \\smallskip, \\medskip or \\bigskip
\\def\\namesize{\\LARGE} % Size of the name at the top of the document
\\def\\addressskip{\\smallskip} % The space between the two address lines
\\def\\sectionlineskip{\\medskip} % The space above the horizontal line for each section
\\def\\nameskip{\\medskip} % The space after your name at the top
\\def\\sectionskip{\\medskip} % The space after the heading section
`;

/**
 * Escapes special LaTeX characters in plain text.
 */
export function escapeLatex(text: string): string {
  return text
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([&%$#_{}])/g, '\\$1')
    .replace(/~/g, '\\textasciitilde{}')
    .replace(/\^/g, '\\textasciicircum{}');
}

/**
 * Escapes text while preserving inline markdown links: [label](url) -> \href{url}{escaped label}
 * Also supports **bold** -> \textbf{...} for convenience.
 */
export function formatRichLatex(text: string): string {
  const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g;
  const parts: string[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const formatSegment = (seg: string) => {
    // Support **bold** segments
    const boldRegex = /\*\*([^*]+)\*\*/g;
    let bLast = 0;
    let bMatch: RegExpExecArray | null;
    let out = '';
    while ((bMatch = boldRegex.exec(seg)) !== null) {
      if (bMatch.index > bLast) {
        out += escapeLatex(seg.slice(bLast, bMatch.index));
      }
      out += `\\textbf{${escapeLatex(bMatch[1])}}`;
      bLast = boldRegex.lastIndex;
    }
    if (bLast < seg.length) {
      out += escapeLatex(seg.slice(bLast));
    }
    return out;
  };

  while ((match = linkRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(formatSegment(text.slice(lastIndex, match.index)));
    }
    const label = escapeLatex(match[1]);
    const url = match[2].replace(/%/g, '\\%').replace(/#/g, '\\#');
    parts.push(`\\href{${url}}{${label}}`);
    lastIndex = linkRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(formatSegment(text.slice(lastIndex)));
  }

  return parts.join('');
}

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function generateLatex(bank: MasterBank, variant: ResumeVariant): string {
  const lang = variant.language;
  const titles = DEFAULT_SECTION_TITLES[lang];
  const lines: string[] = [];

  lines.push(`\\documentclass{resume} % Use the custom resume.cls style`);
  lines.push('');
  lines.push(`\\usepackage[left=0.4 in,top=0.4in,right=0.4 in,bottom=0.4in]{geometry} % Document margins`);
  if (lang === 'pt') {
    lines.push(`\\usepackage[utf8]{inputenc}`);
    lines.push(`\\usepackage[T1]{fontenc}`);
  }
  lines.push(`\\newcommand{\\tab}[1]{\\hspace{.2667\\textwidth}\\rlap{#1}}`);
  lines.push(`\\newcommand{\\itab}[1]{\\hspace{0em}\\rlap{#1}}`);
  lines.push(`\\name{${escapeLatex(bank.contact.name || 'Your Name')}} % Your name`);

  // Address line 1: Phone \\ Location
  const addr1Parts: string[] = [];
  if (variant.showPhone && (bank.contact.phone || '').trim()) {
    addr1Parts.push(escapeLatex(bank.contact.phone.trim()));
  }
  const loc = pickText(bank.contact.location, lang);
  if (loc) {
    addr1Parts.push(escapeLatex(loc));
  }
  if (addr1Parts.length > 0) {
    lines.push(`\\address{${addr1Parts.join(' \\\\ ')}}`);
  }

  // Address line 2: Email \\ LinkedIn \\ Website
  const addr2Parts: string[] = [];
  if ((bank.contact.email || '').trim()) {
    const email = bank.contact.email.trim();
    addr2Parts.push(`\\href{mailto:${email}}{${escapeLatex(email)}}`);
  }
  if (variant.showLinkedin && (bank.contact.linkedinUrl || '').trim()) {
    const url = normalizeUrl(bank.contact.linkedinUrl);
    const display = (bank.contact.linkedinDisplay || '').trim() || bank.contact.linkedinUrl.trim();
    addr2Parts.push(`\\href{${url}}{${escapeLatex(display)}}`);
  }
  if (variant.showWebsite && (bank.contact.websiteUrl || '').trim()) {
    const url = normalizeUrl(bank.contact.websiteUrl);
    const display = (bank.contact.websiteDisplay || '').trim() || bank.contact.websiteUrl.trim();
    addr2Parts.push(`\\href{${url}}{${escapeLatex(display)}}`);
  }
  if (addr2Parts.length > 0) {
    lines.push(`\\address{${addr2Parts.join(' \\\\ ')}}`);
  }

  lines.push('');
  lines.push(`\\begin{document}`);

  const renderSection = (key: SectionKey) => {
    if (!variant.visibleSections[key]) return;

    switch (key) {
      case 'objective': {
        let objText = variant.customObjective.trim();
        if (!objText && variant.selectedObjectiveId) {
          const found = bank.objectives.find((o) => o.id === variant.selectedObjectiveId);
          objText = pickText(found?.text, lang);
        }
        if (!objText) return;
        lines.push('');
        lines.push(`%----------------------------------------------------------------------------------------`);
        lines.push(`%\t${titles.objective.toUpperCase()}`);
        lines.push(`%----------------------------------------------------------------------------------------`);
        lines.push(`\\begin{rSection}{${escapeLatex(titles.objective)}}`);
        lines.push('');
        lines.push(`{${formatRichLatex(objText)}}`);
        lines.push('');
        lines.push(`\\end{rSection}`);
        break;
      }

      case 'education': {
        const items = variant.selectedEducationIds
          .map((id) => bank.educations.find((e) => e.id === id))
          .filter((e): e is NonNullable<typeof e> => Boolean(e));
        if (items.length === 0) return;

        lines.push('');
        lines.push(`%----------------------------------------------------------------------------------------`);
        lines.push(`%\t${titles.education.toUpperCase()}`);
        lines.push(`%----------------------------------------------------------------------------------------`);
        lines.push(`\\begin{rSection}{${escapeLatex(titles.education)}}`);
        lines.push('');
        items.forEach((edu, idx) => {
          const degree = escapeLatex(pickText(edu.degree, lang));
          const inst = escapeLatex(edu.institution);
          const period = escapeLatex(pickText(edu.period, lang));
          const coursework = pickText(edu.coursework, lang);
          const showCoursework = variant.showCourseworkIds.includes(edu.id) && coursework;

          if (showCoursework) {
            lines.push(`{\\bf ${degree}}, ${inst} \\hfill {${period}}\\\\`);
            lines.push(`${escapeLatex(COURSEWORK_LABEL[lang])}: ${formatRichLatex(coursework)}`);
          } else {
            lines.push(`{\\bf ${degree}}, ${inst} \\hfill {${period}}`);
          }
          if (idx < items.length - 1) {
            lines.push('');
          }
        });
        lines.push('');
        lines.push(`\\end{rSection}`);
        break;
      }

      case 'skills': {
        const rows: { catName: string; skillsList: string }[] = [];
        for (const sel of variant.selectedSkills) {
          const cat = bank.skillCategories.find((c) => c.id === sel.categoryId);
          if (!cat) continue;
          const chosenSkills = sel.skillIds
            .map((sid) => cat.skills.find((s) => s.id === sid))
            .filter((s): s is NonNullable<typeof s> => Boolean(s))
            .map((s) => (lang === 'pt' && s.ptName?.trim() ? s.ptName.trim() : s.name.trim()))
            .filter(Boolean);
          if (chosenSkills.length === 0) continue;
          rows.push({
            catName: pickText(cat.name, lang),
            skillsList: chosenSkills.join(', '),
          });
        }
        if (rows.length === 0) return;

        lines.push('');
        lines.push(`%----------------------------------------------------------------------------------------`);
        lines.push(`%\t${titles.skills.toUpperCase()}`);
        lines.push(`%----------------------------------------------------------------------------------------`);
        lines.push(`\\begin{rSection}{${escapeLatex(titles.skills)}}`);
        lines.push('');
        lines.push(`\\begin{tabular}{ @{} >{\\bfseries}l @{\\hspace{6ex}} l }`);
        rows.forEach((row) => {
          lines.push(`${escapeLatex(row.catName)} & ${escapeLatex(row.skillsList)}\\\\`);
        });
        lines.push(`\\end{tabular}\\\\`);
        lines.push(`\\end{rSection}`);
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

        lines.push('');
        lines.push(`%----------------------------------------------------------------------------------------`);
        lines.push(`%\t${titles.experience.toUpperCase()}`);
        lines.push(`%----------------------------------------------------------------------------------------`);
        lines.push(`\\begin{rSection}{${escapeLatex(titles.experience)}}`);
        lines.push('');
        entries.forEach(({ exp, bullets }, idx) => {
          const role = escapeLatex(pickText(exp.role, lang));
          const period = escapeLatex(pickText(exp.period, lang));
          const company = escapeLatex(exp.company);
          const location = escapeLatex(pickText(exp.location, lang));

          lines.push(`\\textbf{${role}} \\hfill ${period}\\\\`);
          lines.push(`${company} \\hfill \\textit{${location}}`);
          if (bullets.length > 0) {
            lines.push(` \\begin{itemize}`);
            lines.push(`    \\itemsep -3pt {}`);
            bullets.forEach((b) => {
              const txt = pickText(b.text, lang);
              if (txt) {
                lines.push(`     \\item ${formatRichLatex(txt)}`);
              }
            });
            lines.push(` \\end{itemize}`);
          }
          if (idx < entries.length - 1) {
            lines.push('');
          }
        });
        lines.push('');
        lines.push(`\\end{rSection}`);
        break;
      }

      case 'projects': {
        const items = variant.selectedProjectIds
          .map((id) => bank.projects.find((p) => p.id === id))
          .filter((p): p is NonNullable<typeof p> => Boolean(p));
        if (items.length === 0) return;

        lines.push('');
        lines.push(`%----------------------------------------------------------------------------------------`);
        lines.push(`%\t${titles.projects.toUpperCase()}`);
        lines.push(`%----------------------------------------------------------------------------------------`);
        lines.push(`\\begin{rSection}{${escapeLatex(titles.projects)}}`);
        lines.push(`\\vspace{-1.25em}`);
        items.forEach((proj) => {
          const title = escapeLatex(pickText(proj.title, lang));
          const desc = formatRichLatex(pickText(proj.description, lang));
          let linkStr = '';
          if (proj.linkUrl?.trim()) {
            const label = pickText(proj.linkLabel, lang) || (lang === 'pt' ? '(Ver projeto)' : '(Try it here)');
            const cleanLabel = label.startsWith('(') ? label : `(${label})`;
            linkStr = ` \\href{${normalizeUrl(proj.linkUrl)}}{${escapeLatex(cleanLabel)}}`;
          }
          lines.push(`\\item \\textbf{${title}.} {${desc}${linkStr}}`);
        });
        lines.push(`\\end{rSection}`);
        break;
      }

      case 'extraCurricular': {
        const items = variant.selectedExtraCurricularIds
          .map((id) => bank.extraCurriculars.find((e) => e.id === id))
          .filter((e): e is NonNullable<typeof e> => Boolean(e));
        if (items.length === 0) return;

        lines.push('');
        lines.push(`%----------------------------------------------------------------------------------------`);
        lines.push(`\\begin{rSection}{${escapeLatex(titles.extraCurricular)}}`);
        lines.push(`\\begin{itemize}`);
        items.forEach((item) => {
          const txt = pickText(item.text, lang);
          if (txt) lines.push(`    \\item ${formatRichLatex(txt)}`);
        });
        lines.push(`\\end{itemize}`);
        lines.push(`\\end{rSection}`);
        break;
      }

      case 'leadership': {
        const items = variant.selectedLeadershipIds
          .map((id) => bank.leadership.find((l) => l.id === id))
          .filter((l): l is NonNullable<typeof l> => Boolean(l));
        if (items.length === 0) return;

        lines.push('');
        lines.push(`%----------------------------------------------------------------------------------------`);
        lines.push(`\\begin{rSection}{${escapeLatex(titles.leadership)}}`);
        lines.push(`\\begin{itemize}`);
        items.forEach((item) => {
          const txt = pickText(item.text, lang);
          if (txt) lines.push(`    \\item ${formatRichLatex(txt)}`);
        });
        lines.push(`\\end{itemize}`);
        lines.push(`\\end{rSection}`);
        break;
      }
    }
  };

  variant.sectionOrder.forEach(renderSection);

  lines.push('');
  lines.push(`\\end{document}`);
  lines.push('');

  return lines.join('\n');
}
