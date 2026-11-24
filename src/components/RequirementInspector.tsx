import { RequirementItem, RequirementStatus } from '../types/interview';

interface RequirementInspectorProps {
  requirement: RequirementItem;
  onUpdateRequirement: (
    id: string,
    patch: {
      status?: RequirementStatus;
      capturedAnswer?: string;
      clarificationNote?: string;
    }
  ) => void;
  onAskAgentToDeepen: (requirement: RequirementItem) => void;
}

const STATUS_OPTIONS: { value: RequirementStatus; label: string }[] = [
  { value: RequirementStatus.OPEN, label: 'Open' },
  { value: RequirementStatus.NEEDS_CLARIFICATION, label: 'Verduidelijking' },
  { value: RequirementStatus.COMPLETED, label: 'Afgerond' },
];

export function RequirementInspector({
  requirement,
  onUpdateRequirement,
  onAskAgentToDeepen,
}: RequirementInspectorProps) {
  return (
    <aside
      aria-label="Actieve eis en notities"
      className="w-full xl:w-[360px] shrink-0 border-t xl:border-t-0 xl:border-l border-stone-200 bg-white flex flex-col"
    >
      <div className="p-5 border-b border-stone-200">
        <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
          <span className="font-mono tabular-nums">Eis {requirement.code}</span>
          {requirement.updatedAt && (
            <span className="font-mono tabular-nums">Bijgewerkt {requirement.updatedAt}</span>
          )}
        </div>
        <h2 className="mt-1.5 font-editorial text-lg font-semibold text-stone-950 leading-snug">
          {requirement.title}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-stone-600">{requirement.whyNeeded}</p>

        <div className="mt-4">
          <span className="block text-xs font-medium text-stone-700 mb-1.5">Status</span>
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-stone-100 p-1">
            {STATUS_OPTIONS.map((opt) => {
              const active = requirement.status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onUpdateRequirement(requirement.id, { status: opt.value })}
                  className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${
                    active
                      ? 'bg-white text-stone-950 shadow-xs'
                      : 'text-stone-600 hover:text-stone-950'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="p-5 space-y-5 flex-1 overflow-y-auto">
        <div>
          <h3 className="text-xs font-semibold text-stone-900 mb-2">
            Wat de developer nodig heeft
          </h3>
          <ul className="space-y-1.5 text-xs text-stone-600">
            {requirement.checklist.map((point, idx) => (
              <li key={idx} className="flex items-start gap-2 leading-relaxed">
                <span aria-hidden="true" className="text-amber-800 font-semibold">
                  –
                </span>
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <label
            htmlFor="inspector-captured-answer"
            className="block text-xs font-semibold text-stone-900 mb-1.5"
          >
            Vastgelegd antwoord in dossier
          </label>
          <textarea
            id="inspector-captured-answer"
            rows={5}
            value={requirement.capturedAnswer}
            onChange={(e) =>
              onUpdateRequirement(requirement.id, { capturedAnswer: e.target.value })
            }
            placeholder="Wordt automatisch aangevuld tijdens het spraak- of tekstgesprek, of typ hier direct bij..."
            className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="inspector-clarification-note"
            className="block text-xs font-semibold text-stone-900 mb-1.5"
          >
            Verduidelijking of openstaand actiepunt
          </label>
          <textarea
            id="inspector-clarification-note"
            rows={3}
            value={requirement.clarificationNote}
            onChange={(e) =>
              onUpdateRequirement(requirement.id, { clarificationNote: e.target.value })
            }
            placeholder="Bijv. nog aanleveren van Mollie API-sleutel via kluis of proefset-prijs bepalen..."
            className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-900 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => onAskAgentToDeepen(requirement)}
          className="w-full rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-900 transition-colors hover:border-amber-800 hover:text-amber-900 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
        >
          Vraag agent om dit punt uit te diepen
        </button>
      </div>
    </aside>
  );
}
