# CV Maker — Modular LaTeX Resume Studio

A clean, modular resume builder powered by the **FAANGPath `resume.cls` LaTeX template**, focused on **English** with full **PT-BR** support.

## Core Idea
1. **Import from LinkedIn Profile PDF or Base CV**: Drop your LinkedIn Profile PDF (*Profile → Resources / More → Save to PDF*), any Resume PDF, LaTeX `.tex`, or pasted text — using the instant **Local Parser**, **AI Extraction** (remote BYOK or local LLM URL), or **Copy / Paste External AI** (no API key required).
2. **AI Integration (BYOK, Local LLMs & Copy/Paste External)**:
   - Supports **Google Gemini**, **OpenAI**, **OpenRouter**, **Anthropic Claude**, and **Local / Custom OpenAI-Compatible URLs** (Ollama, LM Studio, vLLM, Groq, DeepSeek) — API keys stay strictly in `localStorage`.
   - **AI Extraction** with optional automatic **EN ↔ PT-BR translation** and `#tag` generation.
   - **AI Tailor for Job (`Adaptar p/ Vaga`)**: paste a job description and let AI cherry-pick the best bullets, skills, projects, and objective from your Master Bank — works via API/Local LLM OR via **Copy/Paste External AI** (ChatGPT/Gemini/Claude web).
3. **Master Bank (`Banco de Dados`)**: Register all your career points once — contact info, multiple objective presets, educations, tech stack categories, companies with 10+ activity bullets (with optional tags), projects, extra-curriculars, and leadership — with optional English & PT-BR versions.
4. **Build Resume (`Montar Currículo`)**: Create multiple tailored CV versions (e.g., *Full-Stack Engineer EN*, *Frontend Sênior PT-BR*) and cherry-pick:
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
