import { useEffect, useRef, useState } from 'react';
import { MicOff } from 'lucide-react';
import {
  BEAR_EXPRESSIONS,
  BEAR_EXPRESSION_BY_ID,
  DEFAULT_BEAR_EXPRESSION_ID,
  computeNextBearFrame,
  detectBearTone,
  resolveBearAgentState,
  type BearAgentState,
  type BearExpressionId,
  type BearExpressionOption,
  type BearFrameStep,
  type BearToneCategory,
  type SpeakingPresenceState,
} from '../utils/bearExpressions';

export {
  BEAR_EXPRESSIONS,
  computeNextBearFrame,
  detectBearTone,
  resolveBearAgentState,
  type BearAgentState,
  type BearExpressionId,
  type BearExpressionOption,
  type BearFrameStep,
  type BearToneCategory,
  type SpeakingPresenceState,
};

interface SpeakingOrbProps {
  presence: SpeakingPresenceState;
  agentLevel: number;
  micLevel: number;
  expression?: BearExpressionOption<BearExpressionId>;
  previousExpression?: BearExpressionOption<BearExpressionId>;
  transitionDurationMs?: number;
  agentState?: BearAgentState;
  tone?: BearToneCategory;
  utteranceText?: string;
  toneStyle?: string;
}

const PRESENCE_LABELS: Record<SpeakingPresenceState, string> = {
  speaking: 'Spreekt',
  thinking: 'Denkt mee...',
  responding: 'Antwoordt...',
  listening: 'Luistert mee',
  saved: 'Opgeslagen',
  muted: 'Microfoon gedempt',
  connecting: 'Verbinden...',
  idle: 'Klaar',
};

interface LayerBufferState {
  slotA: BearExpressionOption<BearExpressionId>;
  slotB: BearExpressionOption<BearExpressionId>;
  activeSlot: 'A' | 'B';
}

export function SpeakingOrb({
  presence,
  agentLevel,
  micLevel,
  expression,
  transitionDurationMs = 420,
  agentState,
  tone,
  utteranceText,
  toneStyle,
}: SpeakingOrbProps) {
  const resolvedAgentState = agentState ?? resolveBearAgentState(presence);
  const resolvedTone = tone ?? detectBearTone(utteranceText, toneStyle);
  const activeExpression =
    expression ?? BEAR_EXPRESSION_BY_ID[DEFAULT_BEAR_EXPRESSION_ID];

  // Double-buffered image slots so frames crossfade smoothly without DOM remount flash
  const [buffer, setBuffer] = useState<LayerBufferState>(() => ({
    slotA: activeExpression,
    slotB: activeExpression,
    activeSlot: 'A',
  }));
  const displayedIdRef = useRef<BearExpressionId>(activeExpression.id);

  useEffect(() => {
    if (activeExpression.id === displayedIdRef.current) return;
    let cancelled = false;

    const commitSwap = () => {
      if (cancelled) return;
      displayedIdRef.current = activeExpression.id;
      setBuffer((prev) =>
        prev.activeSlot === 'A'
          ? { slotA: prev.slotA, slotB: activeExpression, activeSlot: 'B' }
          : { slotA: activeExpression, slotB: prev.slotB, activeSlot: 'A' }
      );
    };

    const preloader = new Image();
    preloader.src = activeExpression.src;
    if (preloader.complete) {
      commitSwap();
    } else if (typeof preloader.decode === 'function') {
      preloader
        .decode()
        .then(commitSwap)
        .catch(commitSwap);
    } else {
      preloader.onload = commitSwap;
      preloader.onerror = commitSwap;
    }

    return () => {
      cancelled = true;
    };
  }, [activeExpression]);

  const isSpeaking = resolvedAgentState === 'speaking';
  const isThinking = resolvedAgentState === 'thinking';
  const isSaved = resolvedAgentState === 'saved';
  const isListening = presence === 'listening';
  const isMuted = presence === 'muted';
  const label = PRESENCE_LABELS[presence];

  const motionScaleClass =
    isSpeaking && agentLevel > 0.25
      ? 'scale-[1.012]'
      : isListening && micLevel > 0.2
        ? 'scale-[1.006]'
        : 'scale-100';

  const durationClass =
    transitionDurationMs <= 200
      ? 'duration-150'
      : transitionDurationMs <= 340
        ? 'duration-300'
        : 'duration-500';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Spraakstatus: ${label}`}
      data-speaking-state={presence}
      data-agent-state={resolvedAgentState}
      data-bear-expression={activeExpression.id}
      data-bear-tone={resolvedTone}
      className="flex w-full flex-col items-center"
    >
      <div
        className={`relative flex h-64 w-64 sm:h-72 sm:w-72 items-end justify-center overflow-hidden rounded-2xl bg-[#F2DFC4] transition-all duration-300 ${
          isSpeaking
            ? 'ring-2 ring-amber-400/75 shadow-[0_12px_30px_-18px_rgba(180,83,9,0.45)]'
            : isSaved
              ? 'ring-2 ring-emerald-500/65 shadow-[0_12px_30px_-18px_rgba(16,185,129,0.35)]'
              : isThinking
                ? 'ring-1 ring-amber-300/70'
                : ''
        }`}
      >
        <img
          src={buffer.slotA.src}
          alt={
            buffer.activeSlot === 'A'
              ? `Beer interviewer — ${buffer.slotA.label}`
              : ''
          }
          aria-hidden={buffer.activeSlot !== 'A'}
          draggable={false}
          decoding="async"
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-bottom will-change-[opacity,transform] transition-[opacity,transform] ease-in-out ${durationClass} ${motionScaleClass} ${
            buffer.activeSlot === 'A' ? 'z-10 opacity-100' : 'z-0 opacity-0'
          }`}
        />
        <img
          src={buffer.slotB.src}
          alt={
            buffer.activeSlot === 'B'
              ? `Beer interviewer — ${buffer.slotB.label}`
              : ''
          }
          aria-hidden={buffer.activeSlot !== 'B'}
          draggable={false}
          decoding="async"
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute inset-0 h-full w-full select-none object-cover object-bottom will-change-[opacity,transform] transition-[opacity,transform] ease-in-out ${durationClass} ${motionScaleClass} ${
            buffer.activeSlot === 'B' ? 'z-10 opacity-100' : 'z-0 opacity-0'
          }`}
        />
      </div>

      <div className="mt-3 flex items-center gap-2">
        {isMuted && (
          <MicOff className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
        )}
        <p
          className={`text-sm font-medium tracking-tight transition-colors duration-200 ${
            isSaved
              ? 'text-emerald-800'
              : isSpeaking || isThinking
                ? 'text-amber-900'
                : isListening
                  ? 'text-stone-800'
                  : 'text-stone-500'
          }`}
        >
          {label}
        </p>
      </div>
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
