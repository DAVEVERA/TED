import { useState } from 'react';
import { Check, Copy, Download, RotateCcw, X } from 'lucide-react';
import { InterviewState } from '../types/interview';
import { buildMarkdownBrief, computeProgressMetrics } from '../utils/dossierEngine';

interface ExportBriefModalProps {
  isOpen: boolean;
  state: InterviewState;
  onClose: () => void;
  onResetDossier: () => void;
}

export function ExportBriefModal({
  isOpen,
  state,
  onClose,
  onResetDossier,
}: ExportBriefModalProps) {
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  const markdown = buildMarkdownBrief(state);
  const metrics = computeProgressMetrics(state);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored if clipboard blocked in headless context
    }
  }

  function handleDownload(filename: string, content: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-[1px]"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 px-6 py-4">
          <div>
            <h2 id="export-modal-title" className="font-editorial text-xl font-semibold text-stone-950">
              Developer Handover Brief — A Bears Batch
            </h2>
            <p className="mt-1 text-xs text-stone-600 font-mono tabular-nums">
              {metrics.completed}/{metrics.total} eisen afgerond · {metrics.needsClarification} ter verduidelijking
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Sluit exportvenster"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-950 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto bg-[#FAF9F6] p-6">
          <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-stone-800">
            {markdown}
          </pre>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-white px-6 py-4">
          <div className="flex items-center gap-2">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-600 hover:border-red-300 hover:text-red-700 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Nieuw gesprek starten
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetDossier();
                    setConfirmReset(false);
                    onClose();
                  }}
                  className="rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white hover:bg-red-800 cursor-pointer"
                >
                  Bevestig reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-medium text-stone-700 cursor-pointer"
                >
                  Annuleer
                </button>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                  Gekopieerd
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Kopieer Markdown
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() =>
                handleDownload(
                  'a-bears-batch-dossier.md',
                  markdown,
                  'text/markdown;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download .md
            </button>
            <button
              type="button"
              onClick={() =>
                handleDownload(
                  'a-bears-batch-dossier.json',
                  JSON.stringify(state, null, 2),
                  'application/json;charset=utf-8'
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-900 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download .json
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
