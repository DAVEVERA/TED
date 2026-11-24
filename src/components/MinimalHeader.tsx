import { LogIn, LogOut } from 'lucide-react';

interface MinimalHeaderProps {
  userEmail: string | null;
  isAuthBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenDeveloperDossier: () => void;
}

export function MinimalHeader({
  userEmail,
  isAuthBusy,
  onSignIn,
  onSignOut,
  onOpenDeveloperDossier,
}: MinimalHeaderProps) {
  return (
    <header className="border-b border-stone-200/80 bg-[#FAF9F6]">
      <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 sm:px-6 py-3.5">
        <span className="font-editorial text-xl font-semibold tracking-tight text-stone-950 whitespace-nowrap shrink-0">
          A Bear&apos;s Batch
        </span>

        <div className="flex items-center gap-3 shrink-0">
          {userEmail ? (
            <div className="flex items-center gap-2.5">
              <span className="hidden sm:inline max-w-[180px] truncate text-xs text-stone-500">
                {userEmail}
              </span>
              <button
                type="button"
                disabled={isAuthBusy}
                onClick={onSignOut}
                className="inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-950 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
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
              className="inline-flex min-h-[40px] sm:min-h-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-stone-950 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
            >
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              Inloggen
            </button>
          )}

          <button
            type="button"
            onClick={onOpenDeveloperDossier}
            className="inline-flex min-h-[40px] sm:min-h-0 items-center rounded-lg border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-stone-400 hover:text-stone-950 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
          >
            Productdossier
          </button>
        </div>
      </div>
    </header>
  );
}
