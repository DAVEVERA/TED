import { MicOff } from 'lucide-react';

export type SpeakingPresenceState =
  | 'speaking'
  | 'thinking'
  | 'responding'
  | 'listening'
  | 'muted'
  | 'connecting'
  | 'idle';

interface SpeakingOrbProps {
  presence: SpeakingPresenceState;
  agentLevel: number;
  micLevel: number;
}

const PRESENCE_LABELS: Record<SpeakingPresenceState, string> = {
  speaking: 'Spreekt',
  thinking: 'Denkt mee...',
  responding: 'Antwoordt...',
  listening: 'Luistert mee',
  muted: 'Microfoon gedempt',
  connecting: 'Verbinden...',
  idle: 'Klaar om te spreken',
};

const ORB_BAR_HEIGHTS = [
  'h-3',
  'h-5',
  'h-7',
  'h-9',
  'h-7',
  'h-5',
  'h-3',
] as const;

const ORB_WAVE_CLASSES = [
  'speaking-wave-active-1',
  'speaking-wave-active-2',
  'speaking-wave-active-3',
  'speaking-wave-active-4',
  'speaking-wave-active-5',
  'speaking-wave-active-2',
  'speaking-wave-active-1',
] as const;

function getOrbBarScaleClass(level: number, barIndex: number): string {
  const weights = [0.55, 0.78, 0.94, 1, 0.9, 0.72, 0.5];
  const weighted = level * weights[barIndex];
  if (weighted >= 0.42) return 'scale-y-100';
  if (weighted >= 0.24) return 'scale-y-75';
  if (weighted >= 0.09) return 'scale-y-50';
  return 'scale-y-30';
}

export function SpeakingOrb({
  presence,
  agentLevel,
  micLevel,
}: SpeakingOrbProps) {
  const isSpeaking = presence === 'speaking';
  const isThinkingOrResponding =
    presence === 'thinking' || presence === 'responding' || presence === 'connecting';
  const isListening = presence === 'listening';
  const isMuted = presence === 'muted';
  const label = PRESENCE_LABELS[presence];

  const coreScaleClass =
    isSpeaking && agentLevel > 0.3
      ? 'scale-105'
      : isListening && micLevel > 0.22
        ? 'scale-105'
        : 'scale-100';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Spraakstatus: ${label}`}
      data-speaking-state={presence}
      className="flex flex-col items-center"
    >
      <div className="relative flex h-36 w-36 items-center justify-center">
        {/* Dual Concentric Pulsing Rings when Agent Speaks */}
        {isSpeaking && (
          <>
            <span
              aria-hidden="true"
              className="speaking-ring-outer pointer-events-none absolute inset-3 rounded-full border-2 border-amber-600/65"
            />
            <span
              aria-hidden="true"
              className="speaking-ring-inner pointer-events-none absolute inset-3 rounded-full bg-amber-500/18"
            />
          </>
        )}

        {/* Calm Breathing Halo while Thinking / Connecting / Responding */}
        {isThinkingOrResponding && (
          <span
            aria-hidden="true"
            className="responding-ring pointer-events-none absolute inset-4 rounded-full border-2 border-amber-700/45"
          />
        )}

        {/* Subtle Acoustic Halo when User Speaks into Mic */}
        {isListening && micLevel > 0.12 && (
          <span
            aria-hidden="true"
            className="responding-ring pointer-events-none absolute inset-4 rounded-full border border-stone-400/60"
          />
        )}

        {/* Core Acoustic Emblem */}
        <div
          className={`relative flex h-24 w-24 items-center justify-center rounded-full border transition-all duration-200 ${coreScaleClass} ${
            isSpeaking
              ? 'border-amber-700 bg-amber-800 text-white'
              : isThinkingOrResponding
                ? 'border-amber-500 bg-amber-50 text-amber-900'
                : isListening
                  ? 'border-stone-300 bg-[#FAF9F6] text-stone-800'
                  : isMuted
                    ? 'border-stone-200 bg-stone-100 text-stone-500'
                    : 'border-stone-200 bg-[#FAF9F6] text-stone-400'
          }`}
        >
          {isMuted ? (
            <MicOff className="h-6 w-6 text-stone-500" aria-hidden="true" />
          ) : (
            <div aria-hidden="true" className="flex items-center gap-1">
              {ORB_BAR_HEIGHTS.map((heightClass, idx) => {
                const barTone = isSpeaking
                  ? 'bg-amber-50'
                  : isThinkingOrResponding
                    ? 'bg-amber-800/85'
                    : isListening && micLevel > 0.08
                      ? 'bg-stone-800'
                      : 'bg-stone-300';

                const barMotion =
                  isSpeaking || isThinkingOrResponding
                    ? ORB_WAVE_CLASSES[idx]
                    : isListening
                      ? getOrbBarScaleClass(micLevel, idx)
                      : 'scale-y-30';

                return (
                  <span
                    key={idx}
                    className={`speaking-wave-bar w-1 rounded-full transition-transform duration-100 ${heightClass} ${barTone} ${barMotion}`}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      <p
        className={`mt-2 text-sm font-medium tracking-tight transition-colors duration-150 ${
          isSpeaking || isThinkingOrResponding
            ? 'text-amber-900'
            : isListening
              ? 'text-stone-800'
              : 'text-stone-500'
        }`}
      >
        {label}
      </p>
    </div>
  );
}

interface SpeakingBubbleWaveProps {
  mode: 'speaking' | 'responding';
}

export function SpeakingBubbleWave({ mode }: SpeakingBubbleWaveProps) {
  const isSpeaking = mode === 'speaking';
  return (
    <span aria-hidden="true" className="inline-flex items-center gap-1.5">
      <span className="relative flex h-3.5 w-3.5 items-center justify-center">
        <span
          className={`pointer-events-none absolute inset-0 rounded-full ${
            isSpeaking
              ? 'speaking-ring-outer border border-amber-700/75'
              : 'responding-ring border border-amber-700/50'
          }`}
        />
        <span className="h-1.5 w-1.5 rounded-full bg-amber-800" />
      </span>
      <span className="inline-flex h-3 items-center gap-0.5">
        <span className="speaking-wave-bar speaking-wave-active-1 h-2 w-0.5 rounded-full bg-amber-800" />
        <span className="speaking-wave-bar speaking-wave-active-2 h-3 w-0.5 rounded-full bg-amber-800" />
        <span className="speaking-wave-bar speaking-wave-active-3 h-2.5 w-0.5 rounded-full bg-amber-800" />
        <span className="speaking-wave-bar speaking-wave-active-4 h-2 w-0.5 rounded-full bg-amber-800" />
      </span>
    </span>
  );
}
