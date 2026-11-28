import { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  Download,
  History,
  Mic,
  PenLine,
  RotateCcw,
  Trash2,
  Wine,
  X,
} from 'lucide-react';
import {
  BottleProfile,
  DossierBackupRecord,
  InterviewState,
  RequirementStatus,
} from '../types/interview';
import {
  buildBackupDownloadFilename,
  getNextBackupIso,
} from '../utils/backupManager';
import {
  AVAILABLE_TASTE_TAGS,
  buildDeveloperJsonExport,
  buildMarkdownBrief,
  computeBottleCompleteness,
  computeOverallBottleIntake,
  computeProgressMetrics,
} from '../utils/dossierEngine';

interface DeveloperDossierModalProps {
  isOpen: boolean;
  state: InterviewState;
  backups: DossierBackupRecord[];
  isBackupBusy: boolean;
  isCloudBackupEnabled: boolean;
  onClose: () => void;
  onFocusRequirement: (requirementId: string) => void;
  onUpdateBottle: (bottleId: string, patch: Partial<BottleProfile>) => void;
  onExpandBottleCopy: (bottle: BottleProfile) => Promise<void>;
  onCreateBackupNow: () => Promise<void>;
  onRestoreBackup: (backup: DossierBackupRecord) => Promise<void>;
  onDeleteBackup: (backup: DossierBackupRecord) => Promise<void>;
  onResetDossier: () => void;
}

type DossierTab =
  | 'bottles'
  | 'storylines'
  | 'logistics'
  | 'requirements'
  | 'export';

function formatAnnotationKind(kind: string): string {
  switch (kind) {
    case 'clarification':
      return 'Verduidelijking';
    case 'storyline':
      return 'Verhaallijn';
    case 'dev_action':
      return 'Actiepunt';
    default:
      return 'Inzicht';
  }
}

function formatBackupTimestamp(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return iso;
  return date.toLocaleString('nl-NL', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatBackupTimeOnly(iso: string): string {
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return '';
  return date.toLocaleTimeString('nl-NL', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatBackupReason(reason: DossierBackupRecord['reason']): string {
  if (reason === 'manual') return 'Handmatig';
  if (reason === 'pre_restore') return 'Voor herstel';
  return 'Auto (15 min)';
}

export function DeveloperDossierModal({
  isOpen,
  state,
  backups,
  isBackupBusy,
  isCloudBackupEnabled,
  onClose,
  onFocusRequirement,
  onUpdateBottle,
  onExpandBottleCopy,
  onCreateBackupNow,
  onRestoreBackup,
  onDeleteBackup,
  onResetDossier,
}: DeveloperDossierModalProps) {
  const [activeTab, setActiveTab] = useState<DossierTab>('bottles');
  const [selectedBottleId, setSelectedBottleId] = useState<string>(
    state.bottles[0]?.id ?? 'bottle-colkina'
  );
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [confirmingRestoreId, setConfirmingRestoreId] = useState<string | null>(null);
  const [restoredNotice, setRestoredNotice] = useState<string | null>(null);
  const [expandingBottleId, setExpandingBottleId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const metrics = useMemo(() => computeProgressMetrics(state), [state]);
  const bottleIntake = useMemo(
    () => computeOverallBottleIntake(state.bottles),
    [state.bottles]
  );
  const markdown = useMemo(() => buildMarkdownBrief(state), [state]);
  const jsonExport = useMemo(() => buildDeveloperJsonExport(state), [state]);

  const activeBottle = useMemo(
    () => state.bottles.find((b) => b.id === selectedBottleId) ?? state.bottles[0],
    [state.bottles, selectedBottleId]
  );

  const activeCompleteness = useMemo(
    () => (activeBottle ? computeBottleCompleteness(activeBottle) : null),
    [activeBottle]
  );

  if (!isOpen) return null;

  const storylines = state.storylines ?? [];
  const annotations = state.annotations ?? [];
  const dialogueTurns = state.transcript.filter((t) => t.role !== 'system');

  async function handleCopyMarkdown() {
    await navigator.clipboard.writeText(markdown);
    setCopiedMarkdown(true);
    window.setTimeout(() => setCopiedMarkdown(false), 2000);
  }

  function handleDownloadMarkdown() {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'a-bears-batch-productdossier.md';
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadJson() {
    const blob = new Blob([JSON.stringify(jsonExport, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'a-bears-batch-productdossier.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadBackupJson(backup: DossierBackupRecord) {
    const payload = {
      backupId: backup.id,
      createdAt: backup.createdAt,
      reason: backup.reason,
      summary: backup.summary,
      snapshot: backup.snapshot,
      developerExport: backup.jsonExport,
      markdownExport: backup.markdownExport,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = buildBackupDownloadFilename(backup.createdAt, 'json');
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadBackupMarkdown(backup: DossierBackupRecord) {
    const blob = new Blob([backup.markdownExport], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = buildBackupDownloadFilename(backup.createdAt, 'md');
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleConfirmRestore(backup: DossierBackupRecord) {
    await onRestoreBackup(backup);
    setConfirmingRestoreId(null);
    setRestoredNotice(`Backup van ${formatBackupTimestamp(backup.createdAt)} hersteld.`);
    window.setTimeout(() => setRestoredNotice(null), 4000);
  }

  async function handleGenerateCopy(bottle: BottleProfile) {
    setExpandingBottleId(bottle.id);
    try {
      await onExpandBottleCopy(bottle);
    } finally {
      setExpandingBottleId(null);
    }
  }

  function toggleBottleTag(bottle: BottleProfile, tag: string) {
    const exists = bottle.tasteTags.includes(tag);
    const nextTags = exists
      ? bottle.tasteTags.filter((t) => t !== tag)
      : [...bottle.tasteTags, tag];
    onUpdateBottle(bottle.id, { tasteTags: nextTags });
  }

  const tabs: { id: DossierTab; label: string }[] = [
    { id: 'bottles', label: `Flesprofielen (${state.bottles.length})` },
    { id: 'storylines', label: 'Verhaallijnen & Notities' },
    { id: 'logistics', label: 'Logistiek & Webshop' },
    { id: 'requirements', label: `Onderwerpen (${state.requirements.length})` },
    { id: 'export', label: 'Export & Transcript' },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-dossier-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-3 sm:p-6"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-stone-200 bg-[#FAF9F6] shadow-xl">
        {/* Modal Header */}
        <div className="shrink-0 border-b border-stone-200 bg-white px-5 sm:px-6 py-4 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h2
                id="product-dossier-title"
                className="font-editorial text-xl sm:text-2xl font-semibold text-stone-950"
              >
                Productdossier
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500 tabular-nums">
                <span>{state.bottles.length} flessen (0,5 L · 19%)</span>
                <span aria-hidden="true">·</span>
                <span>
                  {metrics.completed}/{metrics.total} onderwerpen afgerond
                </span>
                <span aria-hidden="true">·</span>
                <span>{storylines.length} verhaallijnen</span>
                <span aria-hidden="true">·</span>
                <span>{annotations.length} notities</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Sluit Productdossier"
              className="inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-stone-400 hover:text-stone-950 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Sluiten
            </button>
          </div>

          {/* Visual Product-Intake Progress Indicator */}
          <div
            aria-label="Voortgang product-intake"
            className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 rounded-lg border border-stone-200/80 bg-[#FAF9F6] px-3.5 py-2.5"
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <span className="text-xs font-semibold text-stone-900 whitespace-nowrap shrink-0">
                Product-intake
              </span>
              <progress
                aria-label="Voortgang product-intake alle flessen"
                value={bottleIntake.filledFields}
                max={Math.max(bottleIntake.totalFields, 1)}
                className={`h-2 flex-1 min-w-[96px] appearance-none overflow-hidden rounded-full bg-stone-200 [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-stone-200 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:transition-all [&::-webkit-progress-value]:duration-200 ${
                  bottleIntake.percent === 100
                    ? '[&::-webkit-progress-value]:bg-emerald-700 [&::-moz-progress-bar]:bg-emerald-700'
                    : '[&::-webkit-progress-value]:bg-amber-800 [&::-moz-progress-bar]:bg-amber-800'
                }`}
              />
              <span className="text-xs font-semibold text-stone-950 tabular-nums whitespace-nowrap shrink-0">
                {bottleIntake.percent}%
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-stone-600 tabular-nums shrink-0">
              <span>
                {bottleIntake.filledFields}/{bottleIntake.totalFields} flesvelden
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {bottleIntake.completeBottles}/{bottleIntake.totalBottles} flessen compleet
              </span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  bottleIntake.remainingFields === 0
                    ? 'font-medium text-emerald-800'
                    : 'font-medium text-amber-900'
                }
              >
                {bottleIntake.remainingFields === 0
                  ? 'Volledig besproken'
                  : `Nog ${bottleIntake.remainingFields} te bespreken`}
              </span>
            </div>
          </div>
        </div>

        {/* Segmented Tab Bar */}
        <div className="shrink-0 border-b border-stone-200 bg-white px-5 sm:px-6 py-2.5 overflow-x-auto">
          <div role="tablist" className="flex items-center gap-1.5">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[36px] rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${
                    active
                      ? 'bg-stone-900 text-white'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-stone-950'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
          {activeTab === 'bottles' && activeBottle && (
            <div className="space-y-6">
              {/* 8-Bottle Visual Catalog Strip */}
              <section aria-label="Alle flessen">
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
                  {state.bottles.map((bottle) => {
                    const selected = bottle.id === activeBottle.id;
                    const completeness = computeBottleCompleteness(bottle);
                    const statusLabel =
                      completeness.status === 'complete'
                        ? 'Compleet'
                        : completeness.status === 'partial'
                          ? 'Bezig'
                          : 'Open';
                    const statusTextColor =
                      completeness.status === 'complete'
                        ? 'text-emerald-800'
                        : completeness.status === 'partial'
                          ? 'text-amber-900'
                          : 'text-stone-500';
                    const missingSummary =
                      completeness.status === 'complete'
                        ? 'Volledig besproken'
                        : completeness.status === 'open'
                          ? '6 onderdelen open'
                          : `Mist: ${completeness.missingFields.map((f) => f.label).join(', ')}`;

                    return (
                      <button
                        key={bottle.id}
                        type="button"
                        onClick={() => setSelectedBottleId(bottle.id)}
                        aria-pressed={selected}
                        title={missingSummary}
                        className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${
                          selected
                            ? 'border-amber-800 bg-white ring-1 ring-amber-800'
                            : 'border-stone-200 bg-white hover:border-stone-400'
                        }`}
                      >
                        <div className="aspect-[3/4] w-full bg-black p-2 flex items-center justify-center overflow-hidden">
                          {!failedImages[bottle.id] && bottle.imageUrl ? (
                            <img
                              src={bottle.imageUrl}
                              alt={`${bottle.name} fles (A Bear's Batch)`}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) => ({ ...prev, [bottle.id]: true }))
                              }
                              className="h-full w-full object-contain transition-transform duration-200 group-hover:scale-[1.03]"
                            />
                          ) : (
                            <Wine className="h-7 w-7 text-amber-400" aria-hidden="true" />
                          )}
                        </div>
                        <div className="px-2.5 py-2 border-t border-stone-100 space-y-1.5">
                          <div className="flex items-center justify-between gap-1">
                            <p className="text-xs font-semibold text-stone-950 truncate">
                              {bottle.name}
                            </p>
                            {completeness.status === 'complete' && (
                              <Check
                                className="h-3.5 w-3.5 shrink-0 text-emerald-700"
                                aria-hidden="true"
                              />
                            )}
                          </div>

                          {/* 6-segment per-bottle completeness bar */}
                          <div
                            aria-hidden="true"
                            className="grid grid-cols-6 gap-1"
                          >
                            {completeness.fields.map((field) => (
                              <span
                                key={field.key}
                                className={`h-1.5 rounded-sm transition-colors ${
                                  field.done
                                    ? completeness.status === 'complete'
                                      ? 'bg-emerald-700'
                                      : 'bg-amber-700'
                                    : 'bg-stone-200'
                                }`}
                              />
                            ))}
                          </div>

                          <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums whitespace-nowrap">
                            <span className="font-medium text-stone-700">
                              {completeness.filled}/{completeness.total}
                            </span>
                            <span className={`font-medium ${statusTextColor}`}>
                              {statusLabel}
                            </span>
                          </div>

                          <p className="text-[10px] leading-tight text-stone-500 truncate">
                            {missingSummary}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Active Bottle Detailed Productdossier Sheet */}
              <section
                aria-label={`Profiel van ${activeBottle.name}`}
                className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
              >
                {/* Left Column: Studio Photo, Hard Specs, Label Analysis, Quick Focus */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
                    <div className="h-64 sm:h-72 w-full bg-black p-4 flex items-center justify-center">
                      {!failedImages[activeBottle.id] && activeBottle.imageUrl ? (
                        <img
                          src={activeBottle.imageUrl}
                          alt={`Productfoto van ${activeBottle.name} — A Bear's Batch`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({
                              ...prev,
                              [activeBottle.id]: true,
                            }))
                          }
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex flex-col items-center text-center text-stone-200">
                          <Wine className="h-10 w-10 text-amber-400 mb-2" aria-hidden="true" />
                          <span className="font-editorial text-xl font-semibold">
                            {activeBottle.name}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-4 border-t border-stone-200 space-y-2">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="font-editorial text-2xl font-semibold text-stone-950">
                            {activeBottle.name}
                          </h3>
                          <p className="mt-0.5 text-xs text-stone-500 tabular-nums">
                            {activeBottle.volume ?? '0,5 L'} · {activeBottle.abv ?? '19%'} ·{' '}
                            {activeBottle.category ?? 'Liquor handcrafted by De Beer'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onFocusRequirement('req-naming-story');
                            onClose();
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-amber-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                        >
                          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                          Bespreek fles
                        </button>
                      </div>

                      {activeBottle.liquidAppearance && (
                        <p className="text-xs text-stone-700">
                          <span className="font-medium text-stone-500">Kleur &amp; vloeistof: </span>
                          {activeBottle.liquidAppearance}
                        </p>
                      )}
                    </div>
                  </div>

                  {activeBottle.labelObservations && (
                    <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-1.5">
                      <h4 className="text-xs font-semibold text-stone-950">
                        Beeldanalyse etiket
                      </h4>
                      <p className="text-xs leading-relaxed text-stone-700">
                        {activeBottle.labelObservations}
                      </p>
                    </div>
                  )}

                  {activeBottle.keyQuestions && activeBottle.keyQuestions.length > 0 && (
                    <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-2">
                      <h4 className="text-xs font-semibold text-stone-950">
                        Scherpe openstaande vragen voor {activeBottle.name}
                      </h4>
                      <ul className="space-y-1.5 text-xs leading-relaxed text-stone-700 list-disc pl-4">
                        {activeBottle.keyQuestions.map((q, idx) => (
                          <li key={idx}>{q}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Right Column: Editable & Voice-Synced Profile Fields */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-4">
                    {activeCompleteness && (
                      <div className="border-b border-stone-100 pb-4 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2 tabular-nums">
                            <span className="font-semibold text-stone-950">
                              Intake-voortgang {activeBottle.name}
                            </span>
                            <span aria-hidden="true" className="text-stone-300">
                              ·
                            </span>
                            <span className="font-medium text-stone-700">
                              {activeCompleteness.filled}/{activeCompleteness.total} onderdelen ({activeCompleteness.percent}%)
                            </span>
                          </div>
                          <span
                            className={`text-[11px] font-medium tabular-nums ${
                              activeCompleteness.missingFields.length === 0
                                ? 'text-emerald-800'
                                : 'text-amber-900'
                            }`}
                          >
                            {activeCompleteness.missingFields.length === 0
                              ? 'Alle onderdelen besproken'
                              : `Nog ${activeCompleteness.missingFields.length} te bespreken`}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                          {activeCompleteness.fields.map((field) => (
                            <button
                              key={field.key}
                              type="button"
                              onClick={() => {
                                const target = document.getElementById(
                                  `${field.targetFieldPrefix}-${activeBottle.id}`
                                );
                                target?.focus();
                                target?.scrollIntoView({
                                  behavior: 'smooth',
                                  block: 'center',
                                });
                              }}
                              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${
                                field.done
                                  ? 'border-emerald-200 bg-emerald-50/50 text-stone-800 hover:border-emerald-400'
                                  : 'border-stone-200 bg-[#FAF9F6] text-stone-700 hover:border-amber-700'
                              }`}
                            >
                              {field.done ? (
                                <CheckCircle2
                                  className="h-3.5 w-3.5 shrink-0 text-emerald-700"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Circle
                                  className="h-3.5 w-3.5 shrink-0 text-amber-700"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="truncate font-medium">{field.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor={`bottle-subtitle-${activeBottle.id}`}
                          className="block text-xs font-semibold text-stone-900 mb-1"
                        >
                          Krachtige subtitel
                        </label>
                        <input
                          id={`bottle-subtitle-${activeBottle.id}`}
                          type="text"
                          value={activeBottle.subtitle}
                          onChange={(e) =>
                            onUpdateBottle(activeBottle.id, { subtitle: e.target.value })
                          }
                          placeholder="Bijv. Friszuur kiwi met rijpe aardbei"
                          className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <span className="block text-xs font-semibold text-stone-900 mb-1">
                          Taste tags
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {AVAILABLE_TASTE_TAGS.map((tag) => {
                            const selected = activeBottle.tasteTags.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => toggleBottleTag(activeBottle, tag)}
                                className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                                  selected
                                    ? 'border-amber-800 bg-amber-800 text-white'
                                    : 'border-stone-200 bg-[#FAF9F6] text-stone-700 hover:border-stone-400'
                                }`}
                              >
                                {tag}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor={`bottle-symbolism-${activeBottle.id}`}
                        className="block text-xs font-semibold text-stone-900 mb-1"
                      >
                        Etiket-symboliek &amp; verhaal achter de illustratie
                      </label>
                      <textarea
                        id={`bottle-symbolism-${activeBottle.id}`}
                        rows={2}
                        value={activeBottle.labelSymbolism}
                        onChange={(e) =>
                          onUpdateBottle(activeBottle.id, {
                            labelSymbolism: e.target.value,
                          })
                        }
                        placeholder="Wat verbeelden het landschap en de details op dit etiket?"
                        className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-stone-100 pt-4">
                      <div>
                        <label
                          htmlFor={`bottle-base-${activeBottle.id}`}
                          className="block text-xs font-semibold text-stone-900 mb-1"
                        >
                          Basis &amp; allergenen
                        </label>
                        <textarea
                          id={`bottle-base-${activeBottle.id}`}
                          rows={3}
                          value={activeBottle.baseSpiritAndAllergens ?? ''}
                          onChange={(e) =>
                            onUpdateBottle(activeBottle.id, {
                              baseSpiritAndAllergens: e.target.value,
                            })
                          }
                          placeholder="Drager (spirit/room), allergenen, schudden/bewaren..."
                          className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`bottle-ingredients-${activeBottle.id}`}
                          className="block text-xs font-semibold text-stone-900 mb-1"
                        >
                          Ingrediënten
                        </label>
                        <textarea
                          id={`bottle-ingredients-${activeBottle.id}`}
                          rows={3}
                          value={activeBottle.ingredients}
                          onChange={(e) =>
                            onUpdateBottle(activeBottle.id, {
                              ingredients: e.target.value,
                            })
                          }
                          placeholder="Vruchten, kruiden, specerijen, extracten..."
                          className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`bottle-method-${activeBottle.id}`}
                          className="block text-xs font-semibold text-stone-900 mb-1"
                        >
                          Bereiding &amp; rijping
                        </label>
                        <textarea
                          id={`bottle-method-${activeBottle.id}`}
                          rows={3}
                          value={activeBottle.distillationMethod}
                          onChange={(e) =>
                            onUpdateBottle(activeBottle.id, {
                              distillationMethod: e.target.value,
                            })
                          }
                          placeholder="Maceratie, vatrijping, filtering..."
                          className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-stone-100 pt-4">
                      <div>
                        <label
                          htmlFor={`bottle-aroma-${activeBottle.id}`}
                          className="block text-xs font-semibold text-stone-900 mb-1"
                        >
                          Geur (Neus)
                        </label>
                        <textarea
                          id={`bottle-aroma-${activeBottle.id}`}
                          rows={2}
                          value={activeBottle.aromaNotes}
                          onChange={(e) =>
                            onUpdateBottle(activeBottle.id, { aromaNotes: e.target.value })
                          }
                          placeholder="Eerste indruk..."
                          className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`bottle-palate-${activeBottle.id}`}
                          className="block text-xs font-semibold text-stone-900 mb-1"
                        >
                          Smaak (Palet)
                        </label>
                        <textarea
                          id={`bottle-palate-${activeBottle.id}`}
                          rows={2}
                          value={activeBottle.palateNotes}
                          onChange={(e) =>
                            onUpdateBottle(activeBottle.id, {
                              palateNotes: e.target.value,
                            })
                          }
                          placeholder="Mondgevoel en balans..."
                          className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`bottle-finish-${activeBottle.id}`}
                          className="block text-xs font-semibold text-stone-900 mb-1"
                        >
                          Afdronk
                        </label>
                        <textarea
                          id={`bottle-finish-${activeBottle.id}`}
                          rows={2}
                          value={activeBottle.finishNotes}
                          onChange={(e) =>
                            onUpdateBottle(activeBottle.id, {
                              finishNotes: e.target.value,
                            })
                          }
                          placeholder="Lengte en nasmaak..."
                          className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-stone-100 pt-4">
                      <div>
                        <label
                          htmlFor={`bottle-glass-${activeBottle.id}`}
                          className="block text-xs font-semibold text-stone-900 mb-1"
                        >
                          Glas &amp; temperatuur
                        </label>
                        <input
                          id={`bottle-glass-${activeBottle.id}`}
                          type="text"
                          value={activeBottle.servingGlass}
                          onChange={(e) =>
                            onUpdateBottle(activeBottle.id, {
                              servingGlass: e.target.value,
                            })
                          }
                          placeholder="Gekoeld likeurglas, tumbler + ijs..."
                          className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`bottle-moment-${activeBottle.id}`}
                          className="block text-xs font-semibold text-stone-900 mb-1"
                        >
                          Moment / gelegenheid
                        </label>
                        <input
                          id={`bottle-moment-${activeBottle.id}`}
                          type="text"
                          value={activeBottle.occasionMoment}
                          onChange={(e) =>
                            onUpdateBottle(activeBottle.id, {
                              occasionMoment: e.target.value,
                            })
                          }
                          placeholder="Aperitief, na het diner, terras..."
                          className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`bottle-pairing-${activeBottle.id}`}
                          className="block text-xs font-semibold text-stone-900 mb-1"
                        >
                          Mix &amp; combinatietips
                        </label>
                        <input
                          id={`bottle-pairing-${activeBottle.id}`}
                          type="text"
                          value={activeBottle.pairingTips}
                          onChange={(e) =>
                            onUpdateBottle(activeBottle.id, {
                              pairingTips: e.target.value,
                            })
                          }
                          placeholder="Prosecco, tonic, espresso, dessert..."
                          className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="border-t border-stone-100 pt-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <label
                          htmlFor={`bottle-story-${activeBottle.id}`}
                          className="text-xs font-semibold text-stone-900"
                        >
                          Productverhaal (3–4 alinea’s)
                        </label>
                        <button
                          type="button"
                          disabled={expandingBottleId === activeBottle.id}
                          onClick={() => void handleGenerateCopy(activeBottle)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-1.5 text-[11px] font-medium text-stone-800 hover:border-stone-400 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <PenLine className="h-3 w-3" aria-hidden="true" />
                          {expandingBottleId === activeBottle.id
                            ? 'Schrijven...'
                            : 'Genereer 4 alinea’s'}
                        </button>
                      </div>
                      <textarea
                        id={`bottle-story-${activeBottle.id}`}
                        rows={6}
                        value={activeBottle.storyParagraphs.join('\n\n')}
                        onChange={(e) =>
                          onUpdateBottle(activeBottle.id, {
                            storyParagraphs: e.target.value.split(/\n\n+/),
                          })
                        }
                        placeholder="Scheid alinea's met een lege regel..."
                        className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                      />
                      <p className="mt-1 text-[11px] text-stone-500 font-mono tabular-nums">
                        {activeBottle.storyParagraphs.filter((p) => p.trim()).length} / 3–4
                        alinea’s
                      </p>
                    </div>
                  </div>
                </div>
              </section>
            </div>
          )}

          {activeTab === 'storylines' && (
            <div className="space-y-6">
              <section>
                <h3 className="text-sm font-semibold text-stone-950">Verhaallijnen</h3>
                {storylines.length === 0 ? (
                  <p className="mt-2 rounded-xl border border-stone-200 bg-white px-4 py-4 text-xs text-stone-500">
                    Nog geen verhaallijnen vastgelegd. Deze groeien automatisch mee tijdens het gesprek.
                  </p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {storylines.map((story) => (
                      <article
                        key={story.id}
                        className="rounded-xl border border-stone-200 bg-white px-4 py-3.5"
                      >
                        <div className="flex items-baseline justify-between gap-3">
                          <h4 className="font-editorial text-base font-semibold text-stone-950">
                            {story.subject}
                          </h4>
                          <span className="font-mono text-[11px] text-stone-500 tabular-nums shrink-0">
                            {story.updatedAt}
                          </span>
                        </div>
                        {story.narrativeHook && (
                          <p className="mt-1.5 text-xs font-medium text-amber-900">
                            {story.narrativeHook}
                          </p>
                        )}
                        {story.keyThemes.length > 0 && (
                          <p className="mt-1.5 text-xs text-stone-500">
                            {story.keyThemes.join(' · ')}
                          </p>
                        )}
                        {story.draftParagraphs.length > 0 && (
                          <div className="mt-2.5 space-y-2 border-t border-stone-100 pt-2.5">
                            {story.draftParagraphs.map((p, idx) => (
                              <p key={idx} className="text-xs leading-relaxed text-stone-700">
                                {p}
                              </p>
                            ))}
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section>
                <h3 className="text-sm font-semibold text-stone-950">Notities &amp; Actiepunten</h3>
                {annotations.length === 0 ? (
                  <p className="mt-2 rounded-xl border border-stone-200 bg-white px-4 py-4 text-xs text-stone-500">
                    Nog geen notities vastgelegd.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
                    {annotations.map((ann) => (
                      <div key={ann.id} className="px-4 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-stone-900">{ann.topic}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatAnnotationKind(ann.kind)}</span>
                          </div>
                          <span className="font-mono tabular-nums">{ann.timestamp}</span>
                        </div>
                        <p className="mt-1 text-xs leading-relaxed text-stone-700">
                          {ann.content}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {activeTab === 'logistics' && (
            <section className="rounded-xl border border-stone-200 bg-white p-5">
              <h3 className="text-sm font-semibold text-stone-950">
                Webshop, Proefsets, Betaling &amp; Verzending
              </h3>
              <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 text-xs">
                <div>
                  <dt className="font-medium text-stone-500">Proefsets</dt>
                  <dd className="mt-1 text-stone-900">
                    {state.logistics.tastingSetsOffered || 'Nog open'}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-stone-500">Fles &amp; verpakking</dt>
                  <dd className="mt-1 text-stone-900">
                    {state.logistics.bottleAndPackagingSpec || 'Nog open'}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-stone-500">Betaalprovider</dt>
                  <dd className="mt-1 text-stone-900">
                    {state.logistics.paymentProvider} · Account gereed:{' '}
                    {state.logistics.paymentAccountReady ? 'Ja' : 'Nee'}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-stone-500">Verzendtarief &amp; gratis drempel</dt>
                  <dd className="mt-1 text-stone-900">
                    {state.logistics.shippingCostStandard || '—'} · Gratis vanaf:{' '}
                    {state.logistics.freeShippingThreshold || '—'}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-stone-500">Levertijd</dt>
                  <dd className="mt-1 text-stone-900">
                    {state.logistics.deliveryTimeframe || 'Nog open'}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-stone-500">Vervoerders API</dt>
                  <dd className="mt-1 text-stone-900">
                    PostNL: {state.logistics.postNlReady ? 'Gereed' : 'Open'} · DHL:{' '}
                    {state.logistics.dhlReady ? 'Gereed' : 'Open'}
                  </dd>
                </div>
              </dl>
            </section>
          )}

          {activeTab === 'requirements' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 rounded-xl border border-stone-200 bg-white px-4 py-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <span className="text-xs font-semibold text-stone-900 whitespace-nowrap shrink-0">
                    Onderwerpen-voortgang
                  </span>
                  <progress
                    aria-label="Voortgang interviewonderwerpen"
                    value={metrics.completed}
                    max={Math.max(metrics.total, 1)}
                    className={`h-2 flex-1 min-w-[96px] appearance-none overflow-hidden rounded-full bg-stone-200 [&::-webkit-progress-bar]:rounded-full [&::-webkit-progress-bar]:bg-stone-200 [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:transition-all [&::-webkit-progress-value]:duration-200 ${
                      metrics.percentComplete === 100
                        ? '[&::-webkit-progress-value]:bg-emerald-700 [&::-moz-progress-bar]:bg-emerald-700'
                        : '[&::-webkit-progress-value]:bg-amber-800 [&::-moz-progress-bar]:bg-amber-800'
                    }`}
                  />
                  <span className="text-xs font-semibold text-stone-950 tabular-nums whitespace-nowrap shrink-0">
                    {metrics.percentComplete}%
                  </span>
                </div>
                <div className="text-[11px] text-stone-600 tabular-nums shrink-0">
                  {metrics.completed}/{metrics.total} afgerond · {metrics.open} open
                  {metrics.needsClarification > 0
                    ? ` · ${metrics.needsClarification} ter verduidelijking`
                    : ''}
                </div>
              </div>

              <div className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
                {state.requirements.map((req) => {
                const statusLabel =
                  req.status === RequirementStatus.COMPLETED
                    ? 'Afgerond'
                    : req.status === RequirementStatus.NEEDS_CLARIFICATION
                      ? 'Verduidelijking nodig'
                      : 'Open';
                const statusColor =
                  req.status === RequirementStatus.COMPLETED
                    ? 'text-emerald-800'
                    : req.status === RequirementStatus.NEEDS_CLARIFICATION
                      ? 'text-amber-800'
                      : 'text-stone-500';
                const isFocused = state.activeRequirementId === req.id;

                return (
                  <div key={req.id} className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono text-stone-500 tabular-nums">
                          {req.code}
                        </span>
                        <span className="font-semibold text-stone-950">{req.title}</span>
                        <span aria-hidden="true">·</span>
                        <span className={`font-medium ${statusColor}`}>{statusLabel}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          onFocusRequirement(req.id);
                          onClose();
                        }}
                        className="rounded-lg border border-stone-200 px-2.5 py-1 text-[11px] font-medium text-stone-700 hover:border-stone-400 hover:text-stone-950 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {isFocused ? 'Actief onderwerp' : 'Bespreek onderwerp'}
                      </button>
                    </div>

                    <p className="mt-1.5 text-xs text-stone-700 leading-relaxed">
                      {req.capturedAnswer.trim() || req.developerQuestion}
                    </p>
                    {req.clarificationNote.trim() && (
                      <p className="mt-1 text-xs text-amber-900">
                        Open punt: {req.clarificationNote}
                      </p>
                    )}
                  </div>
                );
              })}
              </div>
            </div>
          )}

          {activeTab === 'export' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyMarkdown()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-900 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedMarkdown ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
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
                    onClick={handleDownloadMarkdown}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:border-stone-500 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download .md
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:border-stone-500 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download JSON
                  </button>
                </div>

                {!confirmingReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reset dossier
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onResetDossier();
                        setConfirmingReset(false);
                      }}
                      className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Bevestig reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(false)}
                      className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Annuleer
                    </button>
                  </div>
                )}
              </div>

              {/* Automatic 15-Minute Backup Archive */}
              <section
                aria-label="Automatische backups"
                className="rounded-xl border border-stone-200 bg-white p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-1.5 text-xs font-semibold text-stone-950">
                      <History className="h-3.5 w-3.5 text-amber-800" aria-hidden="true" />
                      Automatische backups (elke 15 min)
                    </h3>
                    <p className="mt-1 text-[11px] leading-relaxed text-stone-500">
                      Bewaard elke 15 minuten: volledig transcript, gegevens, Flesprofielen (8), Verhaallijnen &amp; Notities, Logistiek &amp; Webshop, Onderwerpen (14) en Export.
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-stone-600 tabular-nums">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3 text-stone-400" aria-hidden="true" />
                        {backups[0]
                          ? `Laatste: ${formatBackupTimestamp(backups[0].createdAt)}`
                          : 'Eerste backup wordt aangemaakt'}
                      </span>
                      <span aria-hidden="true" className="text-stone-300">
                        ·
                      </span>
                      <span>
                        Volgende rond {formatBackupTimeOnly(getNextBackupIso(backups[0]?.createdAt))}
                      </span>
                      <span aria-hidden="true" className="text-stone-300">
                        ·
                      </span>
                      <span>
                        {isCloudBackupEnabled ? 'Cloud & lokaal' : 'Lokaal in browser'}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={isBackupBusy}
                    onClick={() => void onCreateBackupNow()}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-stone-300 bg-[#FAF9F6] px-3 py-1.5 text-xs font-semibold text-stone-900 transition-colors hover:border-amber-800 hover:bg-white disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <History className="h-3.5 w-3.5 text-amber-800" aria-hidden="true" />
                    {isBackupBusy ? 'Backup maken...' : 'Nu backup maken'}
                  </button>
                </div>

                {restoredNotice && (
                  <p
                    role="status"
                    className="rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs font-medium text-emerald-900"
                  >
                    {restoredNotice}
                  </p>
                )}

                {backups.length === 0 ? (
                  <p className="border-t border-stone-100 pt-3 text-xs text-stone-500">
                    Nog geen backups opgeslagen. Klik op &ldquo;Nu backup maken&rdquo; of wacht op de automatische cyclus van 15 minuten.
                  </p>
                ) : (
                  <div className="max-h-56 overflow-y-auto divide-y divide-stone-100 border-t border-stone-100">
                    {backups.map((backup) => {
                      const isConfirmingRestore = confirmingRestoreId === backup.id;
                      return (
                        <div
                          key={backup.id}
                          className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-semibold text-stone-900 tabular-nums">
                                {formatBackupTimestamp(backup.createdAt)}
                              </span>
                              <span aria-hidden="true" className="text-stone-300">
                                ·
                              </span>
                              <span className="text-[11px] font-medium text-amber-900">
                                {formatBackupReason(backup.reason)}
                              </span>
                              <span aria-hidden="true" className="text-stone-300">
                                ·
                              </span>
                              <span className="text-[11px] text-stone-500">
                                {backup.source === 'cloud' ? 'Cloud' : 'Lokaal'}
                              </span>
                            </div>
                            <p className="mt-0.5 text-[11px] text-stone-500 tabular-nums">
                              {backup.summary.transcriptCount} berichten ·{' '}
                              {backup.summary.filledBottleFields}/{backup.summary.totalBottleFields} flesvelden ({backup.summary.bottlesCount} flessen) ·{' '}
                              {backup.summary.completedRequirements}/{backup.summary.totalRequirements} onderwerpen ·{' '}
                              {backup.summary.storylinesCount} verhaallijnen ·{' '}
                              {backup.summary.annotationsCount} notities
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleDownloadBackupJson(backup)}
                              className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-[#FAF9F6] px-2 py-1 text-[11px] font-medium text-stone-700 hover:border-stone-400 hover:text-stone-950 whitespace-nowrap cursor-pointer"
                            >
                              <Download className="h-3 w-3" aria-hidden="true" />
                              JSON
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDownloadBackupMarkdown(backup)}
                              className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-[#FAF9F6] px-2 py-1 text-[11px] font-medium text-stone-700 hover:border-stone-400 hover:text-stone-950 whitespace-nowrap cursor-pointer"
                            >
                              <Download className="h-3 w-3" aria-hidden="true" />
                              .md
                            </button>
                            {isConfirmingRestore ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => void handleConfirmRestore(backup)}
                                  className="rounded-md bg-amber-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-900 whitespace-nowrap cursor-pointer"
                                >
                                  Bevestig herstel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmingRestoreId(null)}
                                  className="rounded-md border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium text-stone-600 hover:text-stone-950 whitespace-nowrap cursor-pointer"
                                >
                                  Annuleer
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmingRestoreId(backup.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2 py-1 text-[11px] font-medium text-stone-700 hover:border-amber-700 hover:text-amber-900 whitespace-nowrap cursor-pointer"
                              >
                                <RotateCcw className="h-3 w-3" aria-hidden="true" />
                                Herstel
                              </button>
                            )}
                            <button
                              type="button"
                              aria-label={`Verwijder backup van ${formatBackupTimestamp(backup.createdAt)}`}
                              onClick={() => void onDeleteBackup(backup)}
                              className="inline-flex items-center rounded-md p-1 text-stone-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <div className="rounded-xl border border-stone-200 bg-white p-4">
                <h3 className="text-xs font-semibold text-stone-900">
                  Volledig gesprek ({dialogueTurns.length} berichten)
                </h3>
                <div className="mt-2.5 max-h-48 overflow-y-auto space-y-2 border-t border-stone-100 pt-2.5">
                  {dialogueTurns.map((turn) => (
                    <div key={turn.id} className="text-xs leading-relaxed text-stone-700">
                      <span className="font-mono text-[11px] text-stone-400 mr-2">
                        {turn.timestamp}
                      </span>
                      <strong className="text-stone-900 mr-1.5">
                        {turn.role === 'agent' ? 'Interviewer:' : 'Klant:'}
                      </strong>
                      <span>{turn.text}</span>
                    </div>
                  ))}
                </div>
              </div>

              <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-stone-200 bg-white p-4 font-mono text-[11px] leading-relaxed text-stone-800">
                {markdown}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
