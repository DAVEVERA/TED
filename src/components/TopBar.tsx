import { WorkspaceTab } from '../types/interview';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onOpenExport: () => void;
}

const NAV_ITEMS: { id: WorkspaceTab; label: string }[] = [
  { id: WorkspaceTab.STUDIO, label: 'Interview Studio' },
  { id: WorkspaceTab.DOSSIER, label: 'Dossier & Eisen' },
  { id: WorkspaceTab.BOTTLES, label: 'Flessen & Smaak' },
  { id: WorkspaceTab.LOGISTICS, label: 'Webshop & Logistiek' },
  { id: WorkspaceTab.MEDIA_3D, label: '3D & Media' },
];

export function TopBar({ activeTab, onSelectTab, onOpenExport }: TopBarProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-[#FAF9F6]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 md:gap-8 px-4 md:px-6 py-3.5">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onSelectTab(WorkspaceTab.STUDIO);
            }}
            className="font-editorial text-lg md:text-xl font-semibold tracking-tight text-stone-950 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 rounded-sm"
          >
            Bears Batch Studio
          </a>

          <nav
            aria-label="Hoofdnavigatie"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 rounded-sm ${
                    isActive
                      ? 'text-stone-950 font-semibold'
                      : 'text-stone-600 hover:text-stone-950'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-amber-800"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={onOpenExport}
              className="rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-stone-50 transition-colors hover:bg-amber-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
            >
              Exporteer Brief
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobiele navigatie"
        className="flex md:hidden items-center gap-4 overflow-x-auto border-b border-stone-200 bg-white px-4 py-2.5 text-xs font-medium"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`whitespace-nowrap shrink-0 pb-0.5 cursor-pointer ${
                isActive
                  ? 'border-b-2 border-amber-800 font-semibold text-stone-950'
                  : 'text-stone-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </>
  );
}
