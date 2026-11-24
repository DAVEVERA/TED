import { useState } from 'react';
import { PenLine, Wine } from 'lucide-react';
import { BottleProfile } from '../types/interview';
import { AVAILABLE_TASTE_TAGS } from '../utils/dossierEngine';

interface BottleProfilesViewProps {
  bottles: BottleProfile[];
  onUpdateBottle: (bottleId: string, patch: Partial<BottleProfile>) => void;
  onExpandBottleCopy: (bottle: BottleProfile) => Promise<void>;
  onAddBottle: (name: string) => void;
}

export function BottleProfilesView({
  bottles,
  onUpdateBottle,
  onExpandBottleCopy,
  onAddBottle,
}: BottleProfilesViewProps) {
  const [selectedId, setSelectedId] = useState(bottles[0]?.id ?? '');
  const [expandingId, setExpandingId] = useState<string | null>(null);
  const [newBottleName, setNewBottleName] = useState('');
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  const activeBottle = bottles.find((b) => b.id === selectedId) ?? bottles[0];

  if (!activeBottle) return null;

  const toggleTag = (tag: string) => {
    const exists = activeBottle.tasteTags.includes(tag);
    const nextTags = exists
      ? activeBottle.tasteTags.filter((t) => t !== tag)
      : [...activeBottle.tasteTags, tag];
    onUpdateBottle(activeBottle.id, { tasteTags: nextTags });
  };

  const handleParagraphsChange = (raw: string) => {
    const paragraphs = raw.split(/\n\n+/);
    onUpdateBottle(activeBottle.id, { storyParagraphs: paragraphs });
  };

  return (
    <main className="mx-auto max-w-[1200px] px-6 py-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-6">
        <div>
          <h1 className="font-editorial text-3xl font-semibold text-stone-950">
            Flessen, Smaakprofielen & Etiketverhaal
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            Alle productcopy per fles: subtitel, taste tags, 3–4 alinea’s, ingrediënten, Smaakmaker en serveertips.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-stone-100 p-1">
            {bottles.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedId(b.id)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  b.id === activeBottle.id
                    ? 'bg-white text-stone-950 shadow-xs'
                    : 'text-stone-600 hover:text-stone-950'
                }`}
              >
                {b.name}
                {b.alias ? ` (${b.alias})` : ''}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newBottleName.trim()) return;
              onAddBottle(newBottleName.trim());
              setNewBottleName('');
            }}
            className="flex items-center gap-1.5"
          >
            <label htmlFor="new-bottle-input" className="sr-only">
              Extra expressie toevoegen
            </label>
            <input
              id="new-bottle-input"
              type="text"
              value={newBottleName}
              onChange={(e) => setNewBottleName(e.target.value)}
              placeholder="Nieuwe smaak..."
              className="w-32 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-amber-800 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 hover:bg-stone-50 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Toevoegen
            </button>
          </form>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Visual & Core Identity */}
        <div className="lg:col-span-4 space-y-5">
          <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
            <div className="aspect-[3/4] w-full bg-stone-900 relative overflow-hidden">
              {!imgFailed[activeBottle.id] && activeBottle.imageUrl ? (
                <img
                  src={activeBottle.imageUrl}
                  alt={`Etiket en flesimpressie van ${activeBottle.name}`}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setImgFailed((prev) => ({ ...prev, [activeBottle.id]: true }))
                  }
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-stone-900 via-stone-800 to-amber-950 p-6 text-center text-stone-200">
                  <Wine className="h-10 w-10 text-amber-400 mb-3" aria-hidden="true" />
                  <span className="font-editorial text-2xl font-semibold">
                    {activeBottle.name}
                  </span>
                  <span className="mt-1 text-xs text-stone-400">
                    A Bears Batch · Visuele referentie
                  </span>
                </div>
              )}
            </div>
            <div className="p-4 border-t border-stone-200">
              <h2 className="font-editorial text-xl font-semibold text-stone-950">
                {activeBottle.name}
                {activeBottle.alias ? ` / ${activeBottle.alias}` : ''}
              </h2>
              <p className="mt-1 text-xs text-stone-600">
                {activeBottle.subtitle || 'Voeg een krachtige subtitel toe'}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <label
              htmlFor="bottle-label-symbolism"
              className="block text-xs font-semibold text-stone-900 mb-1.5"
            >
              Etiket-afbeelding & Symboliek
            </label>
            <p className="text-xs text-stone-500 mb-2">
              Hoe verbeeldt de afbeelding op het etiket het thema en de essentie van deze blend?
            </p>
            <textarea
              id="bottle-label-symbolism"
              rows={4}
              value={activeBottle.labelSymbolism}
              onChange={(e) =>
                onUpdateBottle(activeBottle.id, { labelSymbolism: e.target.value })
              }
              placeholder="Beschrijf de visuele elementen op het etiket en de gedachte erachter..."
              className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Right Structured Copy & Smaakmaker */}
        <div className="lg:col-span-8 space-y-6">
          <div className="rounded-xl border border-stone-200 bg-white p-6 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="bottle-subtitle"
                  className="block text-xs font-semibold text-stone-900 mb-1.5"
                >
                  Krachtige subtitel onder titel
                </label>
                <input
                  id="bottle-subtitle"
                  type="text"
                  value={activeBottle.subtitle}
                  onChange={(e) =>
                    onUpdateBottle(activeBottle.id, { subtitle: e.target.value })
                  }
                  placeholder="Bijv. Vol, donker en verleidelijk"
                  className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-sm text-stone-950 focus:border-amber-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-stone-900 mb-1.5">
                  Taste tags (klik om te selecteren)
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {AVAILABLE_TASTE_TAGS.map((tag) => {
                    const selected = activeBottle.tasteTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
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
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="bottle-story-paragraphs"
                  className="text-xs font-semibold text-stone-900"
                >
                  Flesverhaal — Minimaal 3 tot 4 alinea’s (Storytellers per smaak)
                </label>
                <button
                  type="button"
                  disabled={expandingId === activeBottle.id}
                  onClick={async () => {
                    setExpandingId(activeBottle.id);
                    try {
                      await onExpandBottleCopy(activeBottle);
                    } finally {
                      setExpandingId(null);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-800/30 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-100 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PenLine className="h-3.5 w-3.5" aria-hidden="true" />
                  {expandingId === activeBottle.id
                    ? 'Alinea’s schrijven...'
                    : 'Werk 4 alinea’s uit op basis van notities'}
                </button>
              </div>
              <textarea
                id="bottle-story-paragraphs"
                rows={8}
                value={activeBottle.storyParagraphs.join('\n\n')}
                onChange={(e) => handleParagraphsChange(e.target.value)}
                placeholder="Scheid alinea’s met een lege regel. Streef naar 3 tot 4 rijke alinea’s over herkomst, karakter en beleving."
                className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm leading-relaxed text-stone-950 focus:border-amber-800 focus:bg-white focus:outline-none"
              />
              <p className="mt-1 text-xs text-stone-500 font-mono tabular-nums">
                Aantal alinea’s: {activeBottle.storyParagraphs.filter((p) => p.trim()).length} / 3–4 aanbevolen
              </p>
            </div>
          </div>

          {/* Ingredients & Distillation */}
          <div className="rounded-xl border border-stone-200 bg-white p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="bottle-ingredients"
                className="block text-xs font-semibold text-stone-900 mb-1.5"
              >
                Ingrediëntenlijst
              </label>
              <textarea
                id="bottle-ingredients"
                rows={4}
                value={activeBottle.ingredients}
                onChange={(e) =>
                  onUpdateBottle(activeBottle.id, { ingredients: e.target.value })
                }
                placeholder="Specifieke granen, waterbron, botanicals of vat-invloeden..."
                className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="bottle-distillation"
                className="block text-xs font-semibold text-stone-900 mb-1.5"
              >
                Distillatie- en rijpingsmethode
              </label>
              <textarea
                id="bottle-distillation"
                rows={4}
                value={activeBottle.distillationMethod}
                onChange={(e) =>
                  onUpdateBottle(activeBottle.id, { distillationMethod: e.target.value })
                }
                placeholder="Keteltype, aantal distillaties, vatsoorten en rijpingsduur..."
                className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Smaakmaker & Serveertips */}
          <div className="rounded-xl border border-stone-200 bg-white p-6 space-y-4">
            <h3 className="font-editorial text-lg font-semibold text-stone-950">
              Smaakmaker & Serveeradvies
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="bottle-aroma"
                  className="block text-xs font-semibold text-stone-900 mb-1.5"
                >
                  Geur (Neus)
                </label>
                <textarea
                  id="bottle-aroma"
                  rows={3}
                  value={activeBottle.aromaNotes}
                  onChange={(e) =>
                    onUpdateBottle(activeBottle.id, { aromaNotes: e.target.value })
                  }
                  placeholder="Eerste indruk in de neus..."
                  className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="bottle-palate"
                  className="block text-xs font-semibold text-stone-900 mb-1.5"
                >
                  Smaak (Palet)
                </label>
                <textarea
                  id="bottle-palate"
                  rows={3}
                  value={activeBottle.palateNotes}
                  onChange={(e) =>
                    onUpdateBottle(activeBottle.id, { palateNotes: e.target.value })
                  }
                  placeholder="Mondgevoel, balans en tonen..."
                  className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="bottle-finish"
                  className="block text-xs font-semibold text-stone-900 mb-1.5"
                >
                  Afdronk
                </label>
                <textarea
                  id="bottle-finish"
                  rows={3}
                  value={activeBottle.finishNotes}
                  onChange={(e) =>
                    onUpdateBottle(activeBottle.id, { finishNotes: e.target.value })
                  }
                  placeholder="Lengte, warmte en nasmaak..."
                  className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 border-t border-stone-100">
              <div>
                <label
                  htmlFor="bottle-glass"
                  className="block text-xs font-semibold text-stone-900 mb-1.5"
                >
                  Welk glas
                </label>
                <input
                  id="bottle-glass"
                  type="text"
                  value={activeBottle.servingGlass}
                  onChange={(e) =>
                    onUpdateBottle(activeBottle.id, { servingGlass: e.target.value })
                  }
                  placeholder="Bijv. Glencairn of zware tumbler"
                  className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="bottle-occasion"
                  className="block text-xs font-semibold text-stone-900 mb-1.5"
                >
                  Welk moment / gelegenheid
                </label>
                <input
                  id="bottle-occasion"
                  type="text"
                  value={activeBottle.occasionMoment}
                  onChange={(e) =>
                    onUpdateBottle(activeBottle.id, { occasionMoment: e.target.value })
                  }
                  placeholder="Bijv. Na het diner bij het haardvuur"
                  className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="bottle-pairings"
                  className="block text-xs font-semibold text-stone-900 mb-1.5"
                >
                  Serveer- & combinatietips
                </label>
                <input
                  id="bottle-pairings"
                  type="text"
                  value={activeBottle.pairingTips}
                  onChange={(e) =>
                    onUpdateBottle(activeBottle.id, { pairingTips: e.target.value })
                  }
                  placeholder="Pure chocolade 75%, gerookte amandelen..."
                  className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
