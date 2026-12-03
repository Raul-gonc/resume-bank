# CV Maker — Modular LaTeX Resume Studio

A clean, modular resume builder powered by the **FAANGPath `resume.cls` LaTeX template**, focused on **English** with full **PT-BR** support.

## Core Idea
1. **Import from LinkedIn Profile PDF or Base CV**: Drop your LinkedIn Profile PDF (*Profile → Resources / More → Save to PDF*), any Resume PDF, LaTeX `.tex`, or pasted text — parsed 100% locally in the browser with an interactive review checklist before importing (supports both **EN** and **PT-BR**).
2. **Master Bank (`Banco de Dados`)**: Register all your career points once — contact info, multiple objective presets, educations, tech stack categories, companies with 10+ activity bullets (with optional tags), projects, extra-curriculars, and leadership — with optional English & PT-BR versions.
3. **Build Resume (`Montar Currículo`)**: Create multiple tailored CV versions (e.g., *Full-Stack Engineer EN*, *Frontend Sênior PT-BR*) and cherry-pick:
   - Exact bullet points per company (e.g., pick 3 of 10 activities, filter by `#tag`, and reorder).
   - Individual skills/tech stack chips in one click (plus quick-add inline).
   - Saved Objective presets or a custom per-CV objective override.
   - Section visibility and section ordering.
3. **Export**:
   - **Live FAANGPath Preview** with 1-page overflow detection.
   - **Print / Save as PDF** with exact `0.4in` US Letter margins.
   - **LaTeX `.tex` + `resume.cls` Bundle (`.zip`)** ready to upload directly to Overleaf or compile locally.
   - **JSON Backup** export/import + automatic `localStorage` persistence.

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.
