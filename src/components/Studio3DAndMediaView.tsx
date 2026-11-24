import { useState } from 'react';
import { Box, Film } from 'lucide-react';
import { BottleProfile, MediaAssetRecord } from '../types/interview';
import { Bottle3DStudio } from './Bottle3DStudio';
import { MediaStudioView } from './MediaStudioView';

interface Studio3DAndMediaViewProps {
  bottles: BottleProfile[];
  savedAssets: MediaAssetRecord[];
  isSignedIn: boolean;
  onSaveAsset: (asset: Omit<MediaAssetRecord, 'id'>) => Promise<void>;
  onDeleteAsset: (id: number | string) => Promise<void>;
}

export function Studio3DAndMediaView({
  bottles,
  savedAssets,
  isSignedIn,
  onSaveAsset,
  onDeleteAsset,
}: Studio3DAndMediaViewProps) {
  const [subTab, setSubTab] = useState<'3d' | 'media'>('3d');

  return (
    <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 md:px-6 py-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <h1 className="font-editorial text-2xl md:text-3xl font-semibold text-stone-950">
            3D Showcase & Media Studio
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Inspecteer de Colkina- en Elipso-flessen in interactief 3D of maak direct nieuwe productbeelden en video’s.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="3D en Media subsecties"
          className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white p-1 self-start sm:self-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === '3d'}
            onClick={() => setSubTab('3d')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === '3d'
                ? 'bg-amber-800 text-white'
                : 'text-stone-700 hover:text-stone-950'
            }`}
          >
            <Box className="h-3.5 w-3.5" aria-hidden="true" />
            3D Fles & Etiket
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'media'}
            onClick={() => setSubTab('media')}
            className={`inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'media'
                ? 'bg-amber-800 text-white'
                : 'text-stone-700 hover:text-stone-950'
            }`}
          >
            <Film className="h-3.5 w-3.5" aria-hidden="true" />
            Afbeelding & Video Studio
          </button>
        </div>
      </div>

      {subTab === '3d' ? (
        <Bottle3DStudio bottles={bottles} />
      ) : (
        <MediaStudioView
          bottles={bottles}
          savedAssets={savedAssets}
          isSignedIn={isSignedIn}
          onSaveAsset={onSaveAsset}
          onDeleteAsset={onDeleteAsset}
        />
      )}
    </main>
  );
}
