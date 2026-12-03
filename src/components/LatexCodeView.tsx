import React, { useState } from 'react';
import { Check, Copy, Download, FileArchive, Info } from 'lucide-react';
import { RESUME_CLS_CONTENT } from '../utils/latexGenerator';
import { downloadLatexBundleZip, downloadTextFile, slugifyFilename } from '../utils/id';
import { UI_STRINGS } from '../utils/i18n';

interface Props {
  texCode: string;
  cvName: string;
  mode: 'tex' | 'cls';
  uiLang: 'en' | 'pt';
}

export const LatexCodeView: React.FC<Props> = ({ texCode, cvName, mode, uiLang }) => {
  const [copied, setCopied] = useState(false);
  const t = UI_STRINGS[uiLang];
  const content = mode === 'tex' ? texCode : RESUME_CLS_CONTENT;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback
      const ta = document.createElement('textarea');
      ta.value = content;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-2 text-xs text-slate-300 font-mono">
          <span className="px-2 py-0.5 rounded bg-slate-800 text-indigo-300">
            {mode === 'tex' ? `${slugifyFilename(cvName)}.tex` : 'resume.cls'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 transition"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? t.copied : t.copyLatex}
          </button>
          <button
            type="button"
            onClick={() =>
              downloadTextFile(
                mode === 'tex' ? `${slugifyFilename(cvName)}.tex` : 'resume.cls',
                content
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 transition"
          >
            <Download className="w-3.5 h-3.5" />
            {mode === 'tex' ? t.downloadTex : 'Download resume.cls'}
          </button>
          <button
            type="button"
            onClick={() => downloadLatexBundleZip(cvName, texCode)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-500 text-white transition"
          >
            <FileArchive className="w-3.5 h-3.5" />
            {t.downloadZip}
          </button>
        </div>
      </div>

      <div className="px-4 py-2 bg-indigo-950/50 border-b border-indigo-900/50 text-xs text-indigo-200 flex items-center gap-2">
        <Info className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
        <span>{t.overleafTip}</span>
      </div>

      <pre
        className="flex-1 overflow-auto p-4 text-[12.5px] leading-relaxed text-slate-200 selection:bg-indigo-500/40"
        style={{ fontFamily: "'JetBrains Mono', ui-monospace, monospace" }}
      >
        <code>{content}</code>
      </pre>
    </div>
  );
};
