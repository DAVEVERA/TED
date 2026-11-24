import { useState } from 'react';
import { AlertCircle, CheckCircle2, Circle, Search } from 'lucide-react';
import {
  InterviewModule,
  ProgressMetrics,
  RequirementItem,
  RequirementStatus,
} from '../types/interview';
import { filterRequirements } from '../utils/dossierEngine';

interface DossierOverviewProps {
  modules: InterviewModule[];
  requirements: RequirementItem[];
  metrics: ProgressMetrics;
  onFocusInStudio: (requirementId: string) => void;
  onUpdateStatus: (requirementId: string, status: RequirementStatus) => void;
}

const FILTER_TABS: { id: RequirementStatus | 'all'; label: string }[] = [
  { id: 'all', label: 'Alle eisen' },
  { id: RequirementStatus.OPEN, label: 'Openstaand' },
  { id: RequirementStatus.NEEDS_CLARIFICATION, label: 'Verduidelijking nodig' },
  { id: RequirementStatus.COMPLETED, label: 'Afgerond' },
];

export function DossierOverview({
  modules,
  requirements,
  metrics,
  onFocusInStudio,
  onUpdateStatus,
}: DossierOverviewProps) {
  const [statusFilter, setStatusFilter] = useState<RequirementStatus | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = filterRequirements(requirements, statusFilter, searchQuery);
  const moduleMap = new Map(modules.map((m) => [m.id, m]));

  return (
    <main className="mx-auto max-w-[1200px] px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-stone-950">
            Dossier & Developer Eisen
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            Compleet overzicht van alle verhaal-, product- en integratie-eisen voor A Bears Batch.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-stone-600 font-mono tabular-nums">
          <span>{metrics.completed} afgerond</span>
          <span aria-hidden="true">·</span>
          <span>{metrics.needsClarification} ter verduidelijking</span>
          <span aria-hidden="true">·</span>
          <span>{metrics.open} open</span>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-stone-100 p-1">
          {FILTER_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white text-stone-950 shadow-xs'
                    : 'text-stone-600 hover:text-stone-950'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <label htmlFor="dossier-search" className="sr-only">
            Zoek in eisen en antwoorden
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400"
            aria-hidden="true"
          />
          <input
            id="dossier-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Zoek op onderwerp of trefwoord..."
            className="w-full rounded-lg border border-stone-200 bg-white pl-9 pr-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-amber-800 focus:outline-none"
          />
        </div>
      </div>

      {/* Structured List */}
      {filtered.length === 0 ? (
        <div className="mt-8 rounded-xl border border-stone-200 bg-white p-10 text-center">
          <p className="text-sm font-medium text-stone-900">
            Geen onderdelen gevonden voor deze filter.
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Pas je zoekterm aan of schakel terug naar alle eisen.
          </p>
          <button
            type="button"
            onClick={() => {
              setStatusFilter('all');
              setSearchQuery('');
            }}
            className="mt-4 rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 cursor-pointer"
          >
            Toon alle eisen
          </button>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl border border-stone-200 bg-white divide-y divide-stone-200">
          {filtered.map((req) => {
            const mod = moduleMap.get(req.moduleId);
            return (
              <div
                key={req.id}
                className="flex flex-col md:flex-row md:items-start justify-between gap-4 p-5 hover:bg-[#FAF9F6]/60 transition-colors"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500">
                    <span className="font-mono font-medium text-stone-800 tabular-nums">
                      {req.code}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{mod?.title}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-medium text-stone-700">
                      {req.status === RequirementStatus.COMPLETED ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                          Afgerond
                        </>
                      ) : req.status === RequirementStatus.NEEDS_CLARIFICATION ? (
                        <>
                          <AlertCircle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                          Verduidelijking nodig
                        </>
                      ) : (
                        <>
                          <Circle className="h-3.5 w-3.5 text-stone-400" aria-hidden="true" />
                          Openstaand
                        </>
                      )}
                    </span>
                  </div>

                  <h2 className="mt-1.5 text-base font-semibold text-stone-950">{req.title}</h2>
                  <p className="mt-1 text-xs text-stone-600 leading-relaxed">
                    {req.developerQuestion}
                  </p>

                  {req.capturedAnswer.trim() ? (
                    <div className="mt-3 rounded-lg border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-xs leading-relaxed text-stone-800 whitespace-pre-wrap">
                      {req.capturedAnswer}
                    </div>
                  ) : (
                    <p className="mt-2.5 text-xs italic text-stone-400">
                      Nog geen antwoord vastgelegd.
                    </p>
                  )}

                  {req.clarificationNote.trim() && (
                    <p className="mt-2 text-xs text-amber-900">
                      Verduidelijking: {req.clarificationNote}
                    </p>
                  )}
                </div>

                <div className="flex sm:flex-row md:flex-col items-stretch sm:items-center md:items-end gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onFocusInStudio(req.id)}
                    className="rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Bespreek in Studio
                  </button>
                  <select
                    aria-label={`Status voor ${req.title}`}
                    value={req.status}
                    onChange={(e) =>
                      onUpdateStatus(req.id, e.target.value as RequirementStatus)
                    }
                    className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-700 focus:border-amber-800 focus:outline-none"
                  >
                    <option value={RequirementStatus.OPEN}>Open</option>
                    <option value={RequirementStatus.NEEDS_CLARIFICATION}>
                      Verduidelijking
                    </option>
                    <option value={RequirementStatus.COMPLETED}>Afgerond</option>
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
