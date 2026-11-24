import { ShieldCheck } from 'lucide-react';
import { LogisticsSpec } from '../types/interview';

interface LogisticsPaymentsViewProps {
  logistics: LogisticsSpec;
  onUpdateLogistics: (patch: Partial<LogisticsSpec>) => void;
}

export function LogisticsPaymentsView({
  logistics,
  onUpdateLogistics,
}: LogisticsPaymentsViewProps) {
  return (
    <main className="mx-auto max-w-[1100px] px-6 py-8 space-y-8">
      <div className="border-b border-stone-200 pb-6">
        <h1 className="font-editorial text-3xl font-semibold text-stone-950">
          Webshop, Verpakking, Betaling & Verzending
        </h1>
        <p className="mt-1.5 text-sm text-stone-600">
          Technische en logistieke afspraken voor proefsets, Mollie/Stripe en de PostNL & DHL API-koppelingen.
        </p>
      </div>

      {/* Proefsets & Packaging */}
      <section className="rounded-xl border border-stone-200 bg-white p-6 space-y-4">
        <h2 className="font-editorial text-xl font-semibold text-stone-950">
          Proefsets, Flesformaten & Verpakking
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label
              htmlFor="logistics-tasting-sets"
              className="block text-xs font-semibold text-stone-900 mb-1.5"
            >
              Proefsets in de webshop
            </label>
            <textarea
              id="logistics-tasting-sets"
              rows={4}
              value={logistics.tastingSetsOffered}
              onChange={(e) =>
                onUpdateLogistics({ tastingSetsOffered: e.target.value })
              }
              placeholder="Bijv. Tasting Trio 3x 50ml in luxe doos of Duo Colkina & Elipso..."
              className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="logistics-packaging"
              className="block text-xs font-semibold text-stone-900 mb-1.5"
            >
              Fles & Verpakkingsspecificaties
            </label>
            <textarea
              id="logistics-packaging"
              rows={4}
              value={logistics.bottleAndPackagingSpec}
              onChange={(e) =>
                onUpdateLogistics({ bottleAndPackagingSpec: e.target.value })
              }
              placeholder="700ml fles, koker/giftbox, breukvrije verzenddoos, merkkaartje..."
              className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Payments: Mollie or Stripe */}
      <section className="rounded-xl border border-stone-200 bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-editorial text-xl font-semibold text-stone-950">
              Betaalprovider (Mollie of Stripe)
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              Nodig voor iDEAL, creditcard en Bancontact. Deel live API-sleutels nooit via chat of e-mail, maar via een veilige sleutelkluis.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-800">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Alleen status & afspraak (geen geheime sleutels hier)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          <div>
            <span className="block text-xs font-semibold text-stone-900 mb-2">
              Gekozen betaalprovider
            </span>
            <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-stone-100 p-1">
              {(['Mollie', 'Stripe', 'Nog te bepalen'] as const).map((provider) => {
                const active = logistics.paymentProvider === provider;
                return (
                  <button
                    key={provider}
                    type="button"
                    onClick={() => onUpdateLogistics({ paymentProvider: provider })}
                    className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-white text-stone-950 shadow-xs'
                        : 'text-stone-600 hover:text-stone-950'
                    }`}
                  >
                    {provider}
                  </button>
                );
              })}
            </div>

            <label className="mt-4 flex items-center gap-2.5 text-xs font-medium text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={logistics.paymentAccountReady}
                onChange={(e) =>
                  onUpdateLogistics({ paymentAccountReady: e.target.checked })
                }
                className="h-4 w-4 rounded border-stone-300 accent-amber-800"
              />
              Zakelijk account is aangemaakt en geverifieerd
            </label>
          </div>

          <div>
            <label
              htmlFor="payment-handover-note"
              className="block text-xs font-semibold text-stone-900 mb-1.5"
            >
              Afspraak overdracht API-sleutel
            </label>
            <textarea
              id="payment-handover-note"
              rows={3}
              value={logistics.paymentHandoverNote}
              onChange={(e) =>
                onUpdateLogistics({ paymentHandoverNote: e.target.value })
              }
              placeholder="Bijv. Klant maakt deze week Mollie-account aan en deelt Live + Test API-sleutel via 1Password..."
              className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Shipping & PostNL / DHL */}
      <section className="rounded-xl border border-stone-200 bg-white p-6 space-y-5">
        <h2 className="font-editorial text-xl font-semibold text-stone-950">
          Verzending, PostNL & DHL Integratie
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="shipping-cost-std"
              className="block text-xs font-semibold text-stone-900 mb-1.5"
            >
              Standaard verzendkosten
            </label>
            <input
              id="shipping-cost-std"
              type="text"
              value={logistics.shippingCostStandard}
              onChange={(e) =>
                onUpdateLogistics({ shippingCostStandard: e.target.value })
              }
              placeholder="Bijv. €6,95 (NL) / €9,95 (BE)"
              className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="shipping-threshold"
              className="block text-xs font-semibold text-stone-900 mb-1.5"
            >
              Gratis verzonden vanaf
            </label>
            <input
              id="shipping-threshold"
              type="text"
              value={logistics.freeShippingThreshold}
              onChange={(e) =>
                onUpdateLogistics({ freeShippingThreshold: e.target.value })
              }
              placeholder="Bijv. €75,00"
              className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="shipping-delivery-time"
              className="block text-xs font-semibold text-stone-900 mb-1.5"
            >
              Levertijden
            </label>
            <input
              id="shipping-delivery-time"
              type="text"
              value={logistics.deliveryTimeframe}
              onChange={(e) =>
                onUpdateLogistics({ deliveryTimeframe: e.target.value })
              }
              placeholder="Bijv. Voor 16:00 besteld, 1–2 werkdagen"
              className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-stone-100 grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          <div className="space-y-3">
            <span className="block text-xs font-semibold text-stone-900">
              Vervoerders API-gereedheid
            </span>
            <label className="flex items-center gap-2.5 text-xs font-medium text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={logistics.postNlReady}
                onChange={(e) => onUpdateLogistics({ postNlReady: e.target.checked })}
                className="h-4 w-4 rounded border-stone-300 accent-amber-800"
              />
              PostNL zakelijk account + API-sleutel aangevraagd / gereed
            </label>
            <label className="flex items-center gap-2.5 text-xs font-medium text-stone-800 cursor-pointer">
              <input
                type="checkbox"
                checked={logistics.dhlReady}
                onChange={(e) => onUpdateLogistics({ dhlReady: e.target.checked })}
                className="h-4 w-4 rounded border-stone-300 accent-amber-800"
              />
              DHL Parcel zakelijk account + API-sleutel aangevraagd / gereed
            </label>
          </div>

          <div>
            <label
              htmlFor="carrier-handover-note"
              className="block text-xs font-semibold text-stone-900 mb-1.5"
            >
              Notitie PostNL & DHL API-sleuteloverdracht & 18+ check
            </label>
            <textarea
              id="carrier-handover-note"
              rows={3}
              value={logistics.carrierHandoverNote}
              onChange={(e) =>
                onUpdateLogistics({ carrierHandoverNote: e.target.value })
              }
              placeholder="Bijv. PostNL-klantcode aanwezig, DHL-account wordt vrijdag aangemaakt, 18+ handtekening vereist..."
              className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs leading-relaxed text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </section>
    </main>
  );
}
