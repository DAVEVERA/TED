import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  LogIn,
  LogOut,
} from 'lucide-react';
import {
  InterviewModule,
  ProgressMetrics,
  RequirementItem,
  RequirementStatus,
} from '../types/interview';

interface ModuleSidebarProps {
  modules: InterviewModule[];
  requirements: RequirementItem[];
  activeRequirementId: string;
  metrics: ProgressMetrics;
  onSelectRequirement: (id: string) => void;
  userEmail: string | null;
  isAuthBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function ModuleSidebar({
  modules,
  requirements,
  activeRequirementId,
  metrics,
  onSelectRequirement,
  userEmail,
  isAuthBusy,
  onSignIn,
  onSignOut,
}: ModuleSidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <aside
      aria-label="Voortgang en onderwerpen"
      className="w-full lg:w-[296px] shrink-0 border-b lg:border-b-0 lg:border-r border-stone-200 bg-white flex flex-col lg:h-[calc(100vh-61px)] lg:sticky lg:top-[61px]"
    >
      <div className="p-4 lg:p-5 border-b border-stone-200">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-medium text-stone-500">Voortgang dossier</span>
          <span className="font-mono text-xs font-medium text-stone-900 tabular-nums">
            {metrics.completed}/{metrics.total} afgerond · {metrics.percentComplete}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={metrics.percentComplete}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Dossier compleetheid"
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-100"
        >
          <div
            className="h-full bg-amber-800 transition-transform duration-300 origin-left"
            style={{ transform: `scaleX(${Math.max(0.02, metrics.percentComplete / 100)})` }}
          />
        </div>
        <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-stone-500 tabular-nums">
          <div className="flex items-center gap-2">
            <span>{metrics.open} open</span>
            <span aria-hidden="true">·</span>
            <span>{metrics.needsClarification} ter verduidelijking</span>
          </div>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            className="inline-flex lg:hidden items-center gap-1 text-xs font-semibold text-stone-800 cursor-pointer"
          >
            Onderwerpen
            {mobileOpen ? (
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div
        className={`${
          mobileOpen ? 'block' : 'hidden'
        } lg:block lg:flex-1 divide-y divide-stone-100 max-h-[320px] lg:max-h-none overflow-y-auto`}
      >
        {modules.map((mod) => {
          const modReqs = requirements.filter((r) => r.moduleId === mod.id);
          const modStats = metrics.byModule[mod.id];

          return (
            <section key={mod.id} className="p-4">
              <div className="flex items-baseline justify-between gap-2 mb-2.5">
                <h2 className="text-xs font-semibold text-stone-900">
                  {mod.order}. {mod.title}
                </h2>
                <span className="font-mono text-[11px] text-stone-500 tabular-nums shrink-0">
                  {modStats.completed}/{modStats.total}
                </span>
              </div>
              <ul className="space-y-1">
                {modReqs.map((req) => {
                  const isSelected = req.id === activeRequirementId;
                  return (
                    <li key={req.id}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectRequirement(req.id);
                          setMobileOpen(false);
                        }}
                        className={`w-full flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${
                          isSelected
                            ? 'bg-amber-50/90 text-stone-950 font-semibold'
                            : 'text-stone-700 hover:bg-stone-50 hover:text-stone-950'
                        }`}
                      >
                        <span className="mt-0.5 shrink-0">
                          {req.status === RequirementStatus.COMPLETED ? (
                            <CheckCircle2
                              className="h-3.5 w-3.5 text-emerald-700"
                              aria-label="Afgerond"
                            />
                          ) : req.status === RequirementStatus.NEEDS_CLARIFICATION ? (
                            <AlertCircle
                              className="h-3.5 w-3.5 text-amber-700"
                              aria-label="Verduidelijking nodig"
                            />
                          ) : (
                            <Circle
                              className="h-3.5 w-3.5 text-stone-300"
                              aria-label="Openstaand"
                            />
                          )}
                        </span>
                        <span className="min-w-0 flex-1 leading-snug">
                          <span className="font-mono text-[11px] text-stone-400 mr-1.5 tabular-nums">
                            {req.code}
                          </span>
                          {req.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="border-t border-stone-200 bg-[#FAF9F6] p-4">
        {userEmail ? (
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-stone-500">
                Ingelogd account
              </div>
              <div className="truncate text-xs font-semibold text-stone-900">
                {userEmail}
              </div>
            </div>
            <button
              type="button"
              disabled={isAuthBusy}
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:text-stone-950 disabled:opacity-50 shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Uitloggen
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={isAuthBusy}
            onClick={onSignIn}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-900 transition-colors hover:border-amber-800 hover:bg-amber-50/40 disabled:opacity-50 cursor-pointer"
          >
            <LogIn className="h-3.5 w-3.5 text-amber-800" aria-hidden="true" />
            {isAuthBusy ? 'Bezig met inloggen...' : 'Inloggen met Google'}
          </button>
        )}
      </div>
    </aside>
  );
}
