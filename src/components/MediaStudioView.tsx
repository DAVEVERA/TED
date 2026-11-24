import { ChangeEvent, useState } from 'react';
import {
  Camera,
  Download,
  Film,
  ImagePlus,
  Play,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BottleProfile, MediaAssetRecord } from '../types/interview';
import {
  IMAGE_ASPECT_RATIOS,
  ImageAspectRatio,
  VIDEO_ASPECT_RATIOS,
  VideoAspectRatio,
} from '../utils/dossierEngine';

interface MediaStudioViewProps {
  bottles: BottleProfile[];
  savedAssets: MediaAssetRecord[];
  isSignedIn: boolean;
  onSaveAsset: (asset: Omit<MediaAssetRecord, 'id'>) => Promise<void>;
  onDeleteAsset: (id: number | string) => Promise<void>;
}

type MediaMode = 'image' | 'video';

async function urlToDataUrl(url: string): Promise<string> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Kon voorbeeldfoto niet laden.');
  }
  const blob = await response.blob();
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Kon afbeelding niet converteren.'));
    };
    reader.onerror = () => reject(new Error('Kon afbeelding niet lezen.'));
    reader.readAsDataURL(blob);
  });
}

async function fileToDataUrl(file: File): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Bestand kon niet worden gelezen.'));
    };
    reader.onerror = () => reject(new Error('Fout bij lezen van bestand.'));
    reader.readAsDataURL(file);
  });
}

export function MediaStudioView({
  bottles,
  savedAssets,
  isSignedIn,
  onSaveAsset,
  onDeleteAsset,
}: MediaStudioViewProps) {
  const [mode, setMode] = useState<MediaMode>('image');

  // Image mode state
  const [imagePrompt, setImagePrompt] = useState(
    'Redactionele studiofoto van de A Bears Batch Colkina whiskeyfles op verweerd donker eikenhout met warm amberkleurig licht en subtiele koperaccenten.'
  );
  const [imageAspect, setImageAspect] = useState<ImageAspectRatio>('3:4');
  const [imageSourceDataUrl, setImageSourceDataUrl] = useState<string | null>(null);
  const [imageSourceLabel, setImageSourceLabel] = useState<string>('');
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [generatedImageText, setGeneratedImageText] = useState<string>('');
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);

  // Video mode state
  const [videoPrompt, setVideoPrompt] = useState(
    'Langzame filmische camerabeweging rond de amberkleurige whiskeyfles en het Glencairn-proefglas terwijl warm haardlicht over het etiket strijkt.'
  );
  const [videoAspect, setVideoAspect] = useState<VideoAspectRatio>('16:9');
  const [videoDuration, setVideoDuration] = useState<'6s' | '10s'>('6s');
  const [videoSourceDataUrl, setVideoSourceDataUrl] = useState<string | null>(null);
  const [videoSourceLabel, setVideoSourceLabel] = useState<string>('');
  const [generatedVideoUrl, setGeneratedVideoUrl] = useState<string | null>(null);
  const [generatedVideoMime, setGeneratedVideoMime] = useState<string>('video/mp4');
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);

  const [studioError, setStudioError] = useState<string | null>(null);
  const [isSavingAsset, setIsSavingAsset] = useState(false);

  async function handleSelectBottleRef(bottle: BottleProfile, target: MediaMode) {
    if (!bottle.imageUrl) return;
    setStudioError(null);
    try {
      const dataUrl = await urlToDataUrl(bottle.imageUrl);
      if (target === 'image') {
        setImageSourceDataUrl(dataUrl);
        setImageSourceLabel(`Flesreferentie: ${bottle.name}`);
      } else {
        setVideoSourceDataUrl(dataUrl);
        setVideoSourceLabel(`Startframe: ${bottle.name}`);
      }
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : 'Kon referentiefoto niet inladen.'
      );
    }
  }

  async function handleUploadSource(e: ChangeEvent<HTMLInputElement>, target: MediaMode) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setStudioError(null);
    try {
      const dataUrl = await fileToDataUrl(file);
      if (target === 'image') {
        setImageSourceDataUrl(dataUrl);
        setImageSourceLabel(`Geüpload: ${file.name}`);
      } else {
        setVideoSourceDataUrl(dataUrl);
        setVideoSourceLabel(`Geüpload frame: ${file.name}`);
      }
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : 'Kon bestand niet uploaden.'
      );
    }
  }

  async function handleGenerateImage() {
    if (!imagePrompt.trim() || isGeneratingImage) return;
    setStudioError(null);
    setIsGeneratingImage(true);
    try {
      const response = await fetch('/api/media/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: imagePrompt.trim(),
          aspectRatio: imageAspect,
          sourceDataUrl: imageSourceDataUrl ?? undefined,
        }),
      });
      const data = (await response.json()) as {
        dataUrl?: string;
        text?: string;
        error?: string;
      };
      if (!response.ok || !data.dataUrl) {
        throw new Error(data.error || 'Afbeelding genereren mislukt.');
      }
      setGeneratedImageUrl(data.dataUrl);
      setGeneratedImageText(data.text ?? '');
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : 'Fout bij genereren van afbeelding.'
      );
    } finally {
      setIsGeneratingImage(false);
    }
  }

  async function handleGenerateVideo() {
    if (!videoPrompt.trim() || isGeneratingVideo) return;
    setStudioError(null);
    setIsGeneratingVideo(true);
    try {
      const response = await fetch('/api/media/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: videoPrompt.trim(),
          aspectRatio: videoAspect,
          duration: videoDuration,
          sourceDataUrl: videoSourceDataUrl ?? undefined,
        }),
      });
      const data = (await response.json()) as {
        dataUrl?: string;
        uri?: string;
        mimeType?: string;
        error?: string;
      };
      const videoPlayableUrl = data.dataUrl || data.uri;
      if (!response.ok || !videoPlayableUrl) {
        throw new Error(data.error || 'Video genereren mislukt.');
      }
      setGeneratedVideoUrl(videoPlayableUrl);
      setGeneratedVideoMime(data.mimeType || 'video/mp4');
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : 'Fout bij genereren van video.'
      );
    } finally {
      setIsGeneratingVideo(false);
    }
  }

  async function handleSaveCurrent(kind: 'image' | 'video') {
    const dataUrl = kind === 'image' ? generatedImageUrl : generatedVideoUrl;
    if (!dataUrl || isSavingAsset) return;
    setIsSavingAsset(true);
    setStudioError(null);
    try {
      await onSaveAsset({
        kind,
        title:
          kind === 'image'
            ? `Campagnebeeld (${imageAspect})`
            : `Productvideo (${videoAspect}, ${videoDuration})`,
        prompt: kind === 'image' ? imagePrompt.trim() : videoPrompt.trim(),
        aspectRatio: kind === 'image' ? imageAspect : videoAspect,
        mimeType: kind === 'image' ? 'image/png' : generatedVideoMime,
        dataUrl,
      });
    } catch (err) {
      setStudioError(
        err instanceof Error ? err.message : 'Kon item niet bewaren.'
      );
    } finally {
      setIsSavingAsset(false);
    }
  }

  function handleUseImageForVideo(dataUrl: string, label: string) {
    setVideoSourceDataUrl(dataUrl);
    setVideoSourceLabel(label);
    setMode('video');
  }

  return (
    <div className="space-y-6">
      {/* Studio Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div className="flex w-full sm:w-auto flex-wrap items-center gap-1.5 rounded-lg border border-stone-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setMode('image')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'image'
                ? 'bg-stone-900 text-white'
                : 'text-stone-700 hover:text-stone-950'
            }`}
          >
            <Camera className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Afbeelding Maken & Bewerken
          </button>
          <button
            type="button"
            onClick={() => setMode('video')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 rounded-md px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'video'
                ? 'bg-stone-900 text-white'
                : 'text-stone-700 hover:text-stone-950'
            }`}
          >
            <Film className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            Video Genereren & Animeren
          </button>
        </div>

        <span className="text-xs text-stone-500">
          {isSignedIn
            ? 'Opgeslagen beelden en video’s worden bewaard in je bibliotheek'
            : 'Log in via de zijbalk om gemaakte beelden en video’s blijvend te bewaren'}
        </span>
      </div>

      {studioError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-900 flex items-center justify-between gap-3"
        >
          <span>{studioError}</span>
          <button
            type="button"
            onClick={() => setStudioError(null)}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Sluiten
          </button>
        </div>
      )}

      {/* MODE 1: IMAGE CREATION & EDITING */}
      {mode === 'image' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 rounded-xl border border-stone-200 bg-white p-5 space-y-4">
            <div>
              <h2 className="font-editorial text-lg font-semibold text-stone-950">
                Beeldstudio voor Flessen & Etiketten
              </h2>
              <p className="mt-1 text-xs text-stone-600 leading-relaxed">
                Maak nieuw campagnemateriaal of bewerk een bestaande flesfoto (zoals Colkina of Elipso) met een Nederlandse omschrijving.
              </p>
            </div>

            <div>
              <label
                htmlFor="image-prompt-input"
                className="block text-xs font-semibold text-stone-800 mb-1.5"
              >
                Beschrijving of bewerkingsinstructie
              </label>
              <textarea
                id="image-prompt-input"
                rows={4}
                value={imagePrompt}
                onChange={(e) => setImagePrompt(e.target.value)}
                placeholder="Beschrijf de scène, belichting of aanpassing aan het etiket..."
                className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2.5 text-sm text-stone-950 focus:border-amber-800 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-semibold text-stone-800">
                Beeldverhouding
              </span>
              <div className="flex flex-wrap gap-1.5">
                {IMAGE_ASPECT_RATIOS.map((ratio) => (
                  <button
                    key={ratio}
                    type="button"
                    onClick={() => setImageAspect(ratio)}
                    className={`rounded-md border px-2.5 py-1 font-mono text-xs transition-colors cursor-pointer ${
                      imageAspect === ratio
                        ? 'border-amber-800 bg-amber-800 text-white'
                        : 'border-stone-200 bg-[#FAF9F6] text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    {ratio}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t border-stone-100 pt-4">
              <span className="block text-xs font-semibold text-stone-800">
                Optioneel: startfoto om te bewerken
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload afbeelding
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleUploadSource(e, 'image')}
                    className="sr-only"
                  />
                </label>

                {bottles
                  .filter((b) => Boolean(b.imageUrl))
                  .map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => void handleSelectBottleRef(b, 'image')}
                      className="rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-amber-800 hover:text-stone-950 cursor-pointer"
                    >
                      Gebruik {b.name}
                    </button>
                  ))}
              </div>

              {imageSourceDataUrl && (
                <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/50 p-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={imageSourceDataUrl}
                      alt="Geselecteerde bronafbeelding"
                      className="h-11 w-11 rounded object-cover border border-stone-200 shrink-0"
                    />
                    <span className="text-xs font-medium text-stone-800 truncate">
                      {imageSourceLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Verwijder bronafbeelding"
                    onClick={() => {
                      setImageSourceDataUrl(null);
                      setImageSourceLabel('');
                    }}
                    className="rounded p-1 text-stone-500 hover:text-stone-900 cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={isGeneratingImage || !imagePrompt.trim()}
              onClick={() => void handleGenerateImage()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-800 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-amber-900 disabled:opacity-50 cursor-pointer"
            >
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
              {isGeneratingImage
                ? 'Afbeelding genereren...'
                : imageSourceDataUrl
                  ? 'Afbeelding bewerken'
                  : 'Genereer afbeelding'}
            </button>
          </section>

          <section className="lg:col-span-7 rounded-xl border border-stone-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="text-sm font-semibold text-stone-950">
                Voorvertoning beeldresultaat
              </h3>
              {generatedImageUrl && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      handleUseImageForVideo(generatedImageUrl, 'Gegenereerd beeld')
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 text-amber-800" aria-hidden="true" />
                    Gebruik als animatieframe
                  </button>
                  <button
                    type="button"
                    disabled={isSavingAsset}
                    onClick={() => void handleSaveCurrent('image')}
                    className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-900 disabled:opacity-50 cursor-pointer"
                  >
                    {isSavingAsset ? 'Bewaren...' : 'Bewaar in bibliotheek'}
                  </button>
                  <a
                    href={generatedImageUrl}
                    download="bears-batch-beeld.png"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-stone-700 hover:text-stone-950"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download
                  </a>
                </div>
              )}
            </div>

            {generatedImageUrl ? (
              <div className="space-y-3">
                <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-950 flex items-center justify-center max-h-[500px]">
                  <img
                    src={generatedImageUrl}
                    alt="Gegenereerd Bears Batch campagnebeeld"
                    className="max-h-[500px] w-auto object-contain"
                  />
                </div>
                {generatedImageText && (
                  <p className="text-xs text-stone-600 leading-relaxed">
                    {generatedImageText}
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-[#FAF9F6] py-20 px-6 text-center">
                <Camera className="h-8 w-8 text-stone-400 mb-3" aria-hidden="true" />
                <p className="text-sm font-medium text-stone-800">
                  Nog geen campagnebeeld gegenereerd
                </p>
                <p className="mt-1 max-w-md text-xs text-stone-500">
                  Schrijf een scènebeschrijving of kies een flesfoto van Colkina of Elipso om direct visuele variaties voor de webshop te maken.
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* MODE 2: VIDEO GENERATION & IMAGE-TO-VIDEO ANIMATION */}
      {mode === 'video' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 rounded-xl border border-stone-200 bg-white p-5 space-y-4">
            <div>
              <h2 className="font-editorial text-lg font-semibold text-stone-950">
                Videostudio & Foto-animatie
              </h2>
              <p className="mt-1 text-xs text-stone-600 leading-relaxed">
                Genereer korte sfeerbeelden uit tekst of animeer een productfoto van Colkina of Elipso naar een vloeiende video in 16:9 of 9:16.
              </p>
            </div>

            <div>
              <label
                htmlFor="video-prompt-input"
                className="block text-xs font-semibold text-stone-800 mb-1.5"
              >
                Scène- en bewegingsomschrijving
              </label>
              <textarea
                id="video-prompt-input"
                rows={4}
                value={videoPrompt}
                onChange={(e) => setVideoPrompt(e.target.value)}
                placeholder="Beschrijf de camerabeweging, het lichtspel en de sfeer..."
                className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2.5 text-sm text-stone-950 focus:border-amber-800 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="block text-xs font-semibold text-stone-800 mb-1.5">
                  Videoformaat
                </span>
                <div className="flex gap-1.5">
                  {VIDEO_ASPECT_RATIOS.map((ratio) => (
                    <button
                      key={ratio}
                      type="button"
                      onClick={() => setVideoAspect(ratio)}
                      className={`flex-1 rounded-md border py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                        videoAspect === ratio
                          ? 'border-amber-800 bg-amber-800 text-white'
                          : 'border-stone-200 bg-[#FAF9F6] text-stone-700 hover:border-stone-400'
                      }`}
                    >
                      {ratio}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-semibold text-stone-800 mb-1.5">
                  Speelduur
                </span>
                <div className="flex gap-1.5">
                  {(['6s', '10s'] as const).map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setVideoDuration(dur)}
                      className={`flex-1 rounded-md border py-1.5 font-mono text-xs transition-colors cursor-pointer ${
                        videoDuration === dur
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 bg-[#FAF9F6] text-stone-700 hover:border-stone-400'
                      }`}
                    >
                      {dur}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2 border-t border-stone-100 pt-4">
              <span className="block text-xs font-semibold text-stone-800">
                Optioneel: startframe om te animeren
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800 hover:bg-stone-50 cursor-pointer">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload startframe
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleUploadSource(e, 'video')}
                    className="sr-only"
                  />
                </label>

                {bottles
                  .filter((b) => Boolean(b.imageUrl))
                  .map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => void handleSelectBottleRef(b, 'video')}
                      className="rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-amber-800 hover:text-stone-950 cursor-pointer"
                    >
                      Animeer {b.name}
                    </button>
                  ))}
              </div>

              {videoSourceDataUrl && (
                <div className="mt-2 flex items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/50 p-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={videoSourceDataUrl}
                      alt="Geselecteerd startframe voor video"
                      className="h-11 w-11 rounded object-cover border border-stone-200 shrink-0"
                    />
                    <span className="text-xs font-medium text-stone-800 truncate">
                      {videoSourceLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Verwijder startframe"
                    onClick={() => {
                      setVideoSourceDataUrl(null);
                      setVideoSourceLabel('');
                    }}
                    className="rounded p-1 text-stone-500 hover:text-stone-900 cursor-pointer"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={isGeneratingVideo || !videoPrompt.trim()}
              onClick={() => void handleGenerateVideo()}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-800 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-amber-900 disabled:opacity-50 cursor-pointer"
            >
              <Film className="h-4 w-4" aria-hidden="true" />
              {isGeneratingVideo
                ? 'Video wordt gerenderd (dit kan 30–90s duren)...'
                : videoSourceDataUrl
                  ? 'Animeer foto naar video'
                  : 'Genereer video uit tekst'}
            </button>
          </section>

          <section className="lg:col-span-7 rounded-xl border border-stone-200 bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="text-sm font-semibold text-stone-950">
                Voorvertoning videoresultaat
              </h3>
              {generatedVideoUrl && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isSavingAsset}
                    onClick={() => void handleSaveCurrent('video')}
                    className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-900 disabled:opacity-50 cursor-pointer"
                  >
                    {isSavingAsset ? 'Bewaren...' : 'Bewaar in bibliotheek'}
                  </button>
                  <a
                    href={generatedVideoUrl}
                    download="bears-batch-video.mp4"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-stone-700 hover:text-stone-950"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download
                  </a>
                </div>
              )}
            </div>

            {generatedVideoUrl ? (
              <div className="overflow-hidden rounded-xl border border-stone-200 bg-stone-950">
                <video
                  src={generatedVideoUrl}
                  controls
                  playsInline
                  className="w-full max-h-[500px] mx-auto"
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-stone-300 bg-[#FAF9F6] py-20 px-6 text-center">
                <Film className="h-8 w-8 text-stone-400 mb-3" aria-hidden="true" />
                <p className="text-sm font-medium text-stone-800">
                  Nog geen productvideo gegenereerd
                </p>
                <p className="mt-1 max-w-md text-xs text-stone-500">
                  Kies 16:9 voor de webshop-banner of 9:16 voor sociale media, en voeg optioneel een flesfoto toe als startframe.
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* MEDIA LIBRARY */}
      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <div>
            <h3 className="font-editorial text-lg font-semibold text-stone-950">
              Mediabibliotheek ({savedAssets.length})
            </h3>
            <p className="text-xs text-stone-600">
              Bewaarde campagnebeelden en geanimeerde productvideo’s voor A Bears Batch.
            </p>
          </div>
        </div>

        {savedAssets.length === 0 ? (
          <p className="rounded-lg border border-stone-200 bg-[#FAF9F6] px-4 py-6 text-center text-xs text-stone-500">
            Nog geen opgeslagen media-items. Genereer een beeld of video hierboven en klik op ‘Bewaar in bibliotheek’.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedAssets.map((asset) => (
              <article
                key={asset.id}
                className="rounded-xl border border-stone-200 bg-[#FAF9F6] overflow-hidden flex flex-col"
              >
                <div className="h-48 bg-stone-950 flex items-center justify-center overflow-hidden">
                  {asset.kind === 'image' ? (
                    <img
                      src={asset.dataUrl}
                      alt={asset.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <video
                      src={asset.dataUrl}
                      controls
                      playsInline
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-[11px] font-mono text-stone-500">
                      <span>{asset.kind === 'image' ? 'Afbeelding' : 'Video'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{asset.aspectRatio}</span>
                    </div>
                    <h4 className="mt-0.5 text-sm font-semibold text-stone-950">
                      {asset.title}
                    </h4>
                    <p className="mt-1 text-xs text-stone-600 line-clamp-2">
                      {asset.prompt}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-200">
                    {asset.kind === 'image' ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleUseImageForVideo(asset.dataUrl, asset.title)
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-amber-800 hover:text-amber-950 cursor-pointer"
                      >
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        Animeer
                      </button>
                    ) : (
                      <a
                        href={asset.dataUrl}
                        download={`${asset.title.toLowerCase().replace(/\s+/g, '-')}.mp4`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-stone-700 hover:text-stone-950"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Download
                      </a>
                    )}
                    <button
                      type="button"
                      aria-label={`Verwijder ${asset.title}`}
                      onClick={() => void onDeleteAsset(asset.id)}
                      className="inline-flex items-center gap-1 text-xs text-stone-500 hover:text-red-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Verwijder
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
