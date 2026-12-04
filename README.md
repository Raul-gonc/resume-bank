# Resume Bank

**Modular LaTeX Resume Studio** built around the **FAANGPath `resume.cls`** template, focused on **English** with full **PT-BR** support, **LinkedIn/PDF import**, **direct vector PDF export**, **BYOK / local AI tailoring**, and **dark mode**.

## Core Idea

Store all of your career points once in your **Master Bank** (e.g., 10+ achievement bullets per role, full tech stack, projects, and summaries in EN & PT-BR), then assemble tailored 1-page resumes in seconds by cherry-picking only the most relevant items for each role.

## Key Features

- **Master Bank (`Banco de Dados`)**: Manage contact info, multiple objective presets, educations, tech stack categories, companies with unlimited activity bullets (`#tags` supported), projects, extra-curriculars, and leadership — with optional bilingual **EN / PT-BR** fields.
- **Modular Resume Builder (`Montar Currículo`)**: Create and switch between multiple tailored CV versions (e.g., *Backend Engineer EN*, *Full-Stack Sênior PT-BR*). Toggle individual bullets, filter by `#tag`, click skill chips on/off, customize objectives per role, and reorder sections freely.
- **Direct Vector PDF Export & LaTeX Bundle**:
  - **Save PDF (`Baixar PDF`)**: Generates an ATS-friendly, selectable-text vector PDF with clickable links and exact `0.4in` US Letter margins — no browser print headers or footers.
  - **Live FAANGPath Preview** with automatic 1-page overflow indicator.
  - **LaTeX Export**: Inspect, copy, or download a `.zip` bundle (`main.tex` + `resume.cls`) ready for Overleaf or local TeX compilation.
- **LinkedIn Profile PDF & Base CV Import**: Import directly from a LinkedIn Profile PDF (*Profile → Resources / More → Save to PDF*), any Resume PDF, LaTeX `.tex`, or pasted text — 100% locally in the browser using `pdfjs-dist` with an interactive review checklist.
- **AI Integration (BYOK, Local Models & Copy/Paste External)**:
  - Remote BYOK support for **Google Gemini**, **OpenAI**, **OpenRouter**, and **Anthropic Claude** (API keys stay strictly in `localStorage`).
  - **Local / Custom URL** support for **LM Studio** (both `/api/v1` native & `/v1` OpenAI-compatible), **Ollama**, **vLLM**, **Groq**, and **DeepSeek** — with an automatic local Vite dev proxy to avoid localhost CORS friction.
  - **Copy / Paste External AI** mode for both Import and Job Tailoring (`AI Tailor / Adaptar p/ Vaga`) — zero API key required.
- **Dark Mode & Local Persistence**: Auto-saves to `localStorage`, supports JSON backup export/import, and includes a full dark mode while keeping the resume paper crisp white.

## Getting Started

```bash
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Tech Stack

- **React 19 + TypeScript + Vite 6 + Tailwind CSS v4**
- **`pdfjs-dist`** for client-side coordinate-aware PDF extraction
- **`jsPDF`** for direct ATS-friendly vector PDF generation
- **`JSZip`** for Overleaf-ready LaTeX bundle export
