import { useEffect, useRef, useState } from 'react';
import { MicOff } from 'lucide-react';

export type SpeakingPresenceState =
  | 'speaking'
  | 'thinking'
  | 'responding'
  | 'listening'
  | 'muted'
  | 'connecting'
  | 'idle';

export type BearExpressionId =
  | 'happy'
  | 'friendly'
  | 'listening'
  | 'smiling_talk'
  | 'talking_mid'
  | 'talking_open'
  | 'talking_wide'
  | 'enthusiastic'
  | 'surprised'
  | 'critical'
  | 'unimpressed'
  | 'sleepy'
  | 'stern'
  | 'growling';

export type BearToneCategory =
  | 'warm'
  | 'excited'
  | 'questioning'
  | 'firm'
  | 'calm';

export interface BearExpressionOption {
  id: BearExpressionId;
  label: string;
  src: string;
}

export const BEAR_EXPRESSIONS: readonly BearExpressionOption[] = [
  {
    id: 'happy',
    label: 'Blij',
    src: '/assets/aistudio/Beer__9__1e30370e.jpeg',
  },
  {
    id: 'friendly',
    label: 'Vriendelijk',
    src: '/assets/aistudio/Beer__3__1fe3f188.jpeg',
  },
  {
    id: 'listening',
    label: 'Luisterend',
    src: '/assets/aistudio/Beer__12__74a7dda2.jpeg',
  },
  {
    id: 'smiling_talk',
    label: 'Vertellend',
    src: '/assets/aistudio/Gemini_Generated_Image_d6ea229f.png',
  },
  {
    id: 'talking_mid',
    label: 'Uitleggend',
    src: '/assets/aistudio/Beer__11__15f06115.jpeg',
  },
  {
    id: 'talking_open',
    label: 'Spraakzaam',
    src: '/assets/aistudio/Beer__10__c7174220.jpeg',
  },
  {
    id: 'talking_wide',
    label: 'Uitbundig',
    src: '/assets/aistudio/Beer__13__1fa3aa82.jpeg',
  },
  {
    id: 'enthusiastic',
    label: 'Enthousiast',
    src: '/assets/aistudio/Beer__4__e87df40b.jpeg',
  },
  {
    id: 'surprised',
    label: 'Verbaasd',
    src: '/assets/aistudio/Beer_05f1a750.jpeg',
  },
  {
    id: 'critical',
    label: 'Kritisch',
    src: '/assets/aistudio/Beer__2__286738d3.jpeg',
  },
  {
    id: 'unimpressed',
    label: 'Sceptisch',
    src: '/assets/aistudio/Beer__5__3d033ce8.jpeg',
  },
  {
    id: 'sleepy',
    label: 'Moe',
    src: '/assets/aistudio/Beer__6__1d4a73c6.jpeg',
  },
  {
    id: 'stern',
    label: 'Streng',
    src: '/assets/aistudio/Beer__8__e79b9d95.jpeg',
  },
  {
    id: 'growling',
    label: 'Brullend',
    src: '/assets/aistudio/Beer__7__1d20e413.jpeg',
  },
] as const;

const EXPRESSION_BY_ID: Record<BearExpressionId, BearExpressionOption> =
  BEAR_EXPRESSIONS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<BearExpressionId, BearExpressionOption>
  );

const FIRM_REGEX =
  /\b(streng|scherp|kritisch|probleem|fout|risico|pas op|let op|absoluut|waarschuwing|stop|moet|nee|nooit|niet goed|gevaar)\b/i;
const EXCITED_REGEX =
  /\b(geweldig|fantastisch|wauw|super|top|heerlijk|prachtig|blij|trots|briljant|bijzonder|verrassend|bizar|enthousiast|feest|lekker|gaaf)\b/i;
const CALM_REGEX =
  /\b(rustig|langzaam|zacht|kalm|pauze|stil|ontspannen|moe|slaap|geduld)\b/i;
const QUESTION_REGEX =
  /\b(waarom|hoe|wat|welke|wanneer|twijfel|zeker|eigenlijk|bedoel|leg uit)\b/i;

export function detectBearTone(
  utteranceText?: string,
  toneStyle?: string
): BearToneCategory {
  const text = (utteranceText ?? '').trim();

  if (text.length > 0) {
    if (FIRM_REGEX.test(text)) return 'firm';
    if (EXCITED_REGEX.test(text) || /!/.test(text)) return 'excited';
    if (CALM_REGEX.test(text)) return 'calm';
    if (/\?/.test(text) || QUESTION_REGEX.test(text)) return 'questioning';
  }

  if (toneStyle === 'energetic') return 'excited';
  if (toneStyle === 'calm') return 'calm';
  if (toneStyle === 'executive') return 'questioning';
  return 'warm';
}

const SPEAKING_POOLS: Record<
  BearToneCategory,
  {
    high: readonly BearExpressionId[];
    mid: readonly BearExpressionId[];
    low: readonly BearExpressionId[];
  }
> = {
  warm: {
    high: ['talking_open', 'enthusiastic', 'talking_wide', 'smiling_talk'],
    mid: ['smiling_talk', 'talking_mid', 'friendly', 'talking_open'],
    low: ['friendly', 'happy', 'listening', 'smiling_talk'],
  },
  excited: {
    high: ['enthusiastic', 'surprised', 'talking_wide', 'talking_open'],
    mid: ['enthusiastic', 'smiling_talk', 'talking_open', 'surprised'],
    low: ['happy', 'friendly', 'smiling_talk', 'enthusiastic'],
  },
  questioning: {
    high: ['talking_mid', 'talking_open', 'critical', 'surprised'],
    mid: ['critical', 'talking_mid', 'friendly', 'unimpressed'],
    low: ['critical', 'listening', 'unimpressed', 'friendly'],
  },
  firm: {
    high: ['growling', 'stern', 'talking_wide', 'talking_open'],
    mid: ['stern', 'critical', 'talking_mid', 'growling'],
    low: ['stern', 'critical', 'unimpressed', 'listening'],
  },
  calm: {
    high: ['smiling_talk', 'talking_mid', 'friendly', 'happy'],
    mid: ['friendly', 'smiling_talk', 'happy', 'listening'],
    low: ['happy', 'listening', 'friendly', 'sleepy'],
  },
};

const LISTENING_POOLS: Record<BearToneCategory, readonly BearExpressionId[]> = {
  warm: ['listening', 'friendly', 'happy'],
  excited: ['friendly', 'happy', 'surprised', 'enthusiastic'],
  questioning: ['listening', 'critical', 'friendly'],
  firm: ['critical', 'stern', 'listening'],
  calm: ['listening', 'friendly', 'sleepy'],
};

const THINKING_POOL: readonly BearExpressionId[] = [
  'critical',
  'listening',
  'unimpressed',
  'friendly',
];

const MUTED_POOL: readonly BearExpressionId[] = [
  'unimpressed',
  'sleepy',
  'listening',
];

const IDLE_POOL: readonly BearExpressionId[] = [
  'happy',
  'friendly',
  'listening',
  'smiling_talk',
  'friendly',
  'happy',
];

// Deterministic subtle rhythm modulation (0.85..1.18) so pacing feels natural, not metronomic.
const ORGANIC_RHYTHM = [0.92, 1.12, 0.86, 1.06, 0.95, 1.18, 0.88] as const;

export interface BearFrameStep {
  expressionId: BearExpressionId;
  delayMs: number;
}

export function computeNextBearFrame(params: {
  presence: SpeakingPresenceState;
  agentLevel: number;
  micLevel: number;
  tone: BearToneCategory;
  step: number;
  previousId: BearExpressionId;
}): BearFrameStep {
  const { presence, agentLevel, micLevel, tone, step, previousId } = params;
  const rhythm = ORGANIC_RHYTHM[step % ORGANIC_RHYTHM.length];

  let pool: readonly BearExpressionId[];
  let baseDelayMs: number;

  if (presence === 'speaking') {
    const tonePools = SPEAKING_POOLS[tone];
    if (agentLevel >= 0.28) {
      pool = tonePools.high;
      baseDelayMs = 140;
    } else if (agentLevel >= 0.1) {
      pool = tonePools.mid;
      baseDelayMs = 235;
    } else {
      pool = tonePools.low;
      baseDelayMs = 420;
    }

    if (tone === 'excited') {
      baseDelayMs *= 0.82;
    } else if (tone === 'firm') {
      baseDelayMs *= 0.9;
    } else if (tone === 'calm') {
      baseDelayMs *= 1.4;
    } else if (tone === 'questioning') {
      baseDelayMs *= 1.15;
    }
  } else if (
    presence === 'thinking' ||
    presence === 'responding' ||
    presence === 'connecting'
  ) {
    pool = THINKING_POOL;
    baseDelayMs = 820;
  } else if (presence === 'listening') {
    pool = LISTENING_POOLS[tone];
    baseDelayMs = micLevel > 0.14 ? 680 : 1950;
  } else if (presence === 'muted') {
    pool = MUTED_POOL;
    baseDelayMs = 2500;
  } else {
    pool = IDLE_POOL;
    baseDelayMs = tone === 'calm' ? 2800 : tone === 'excited' ? 1600 : 2100;
  }

  let candidate = pool[step % pool.length];
  if (candidate === previousId && pool.length > 1) {
    candidate = pool[(step + 1) % pool.length];
  }

  return {
    expressionId: candidate,
    delayMs: Math.max(105, Math.round(baseDelayMs * rhythm)),
  };
}

interface SpeakingOrbProps {
  presence: SpeakingPresenceState;
  agentLevel: number;
  micLevel: number;
  utteranceText?: string;
  toneStyle?: string;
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

export function SpeakingOrb({
  presence,
  agentLevel,
  micLevel,
  utteranceText,
  toneStyle,
}: SpeakingOrbProps) {
  const [activeExpressionId, setActiveExpressionId] =
    useState<BearExpressionId>('happy');

  const isSpeaking = presence === 'speaking';
  const isThinkingOrResponding =
    presence === 'thinking' ||
    presence === 'responding' ||
    presence === 'connecting';
  const isListening = presence === 'listening';
  const isMuted = presence === 'muted';
  const label = PRESENCE_LABELS[presence];
  const tone = detectBearTone(utteranceText, toneStyle);

  // Keep latest live audio & tone metrics in a ref so the variable-speed scheduler
  // adapts smoothly on every frame without restarting timers on rapid level ticks.
  const liveRef = useRef({
    presence,
    agentLevel,
    micLevel,
    tone,
  });
  liveRef.current = { presence, agentLevel, micLevel, tone };

  const stepRef = useRef(0);
  const currentIdRef = useRef<BearExpressionId>(activeExpressionId);
  currentIdRef.current = activeExpressionId;

  // Preload all 14 expression images once for zero-flicker sequential playback.
  useEffect(() => {
    BEAR_EXPRESSIONS.forEach((expr) => {
      const img = new Image();
      img.src = expr.src;
    });
  }, []);

  // Immediately react when presence or tone changes, then continue dynamic sequential playback.
  useEffect(() => {
    let cancelled = false;
    let timerId: number | null = null;

    const advanceFrame = () => {
      const snapshot = liveRef.current;
      stepRef.current += 1;
      const next = computeNextBearFrame({
        presence: snapshot.presence,
        agentLevel: snapshot.agentLevel,
        micLevel: snapshot.micLevel,
        tone: snapshot.tone,
        step: stepRef.current,
        previousId: currentIdRef.current,
      });
      currentIdRef.current = next.expressionId;
      setActiveExpressionId(next.expressionId);
      return next.delayMs;
    };

    const loop = (delayMs: number) => {
      if (cancelled) return;
      timerId = window.setTimeout(() => {
        if (cancelled) return;
        const nextDelay = advanceFrame();
        loop(nextDelay);
      }, delayMs);
    };

    if (presence !== 'idle') {
      const initialDelay = advanceFrame();
      loop(initialDelay);
    } else {
      const initialProbe = computeNextBearFrame({
        presence: liveRef.current.presence,
        agentLevel: liveRef.current.agentLevel,
        micLevel: liveRef.current.micLevel,
        tone: liveRef.current.tone,
        step: stepRef.current + 1,
        previousId: currentIdRef.current,
      });
      loop(initialProbe.delayMs);
    }

    return () => {
      cancelled = true;
      if (timerId !== null) {
        window.clearTimeout(timerId);
      }
    };
  }, [presence, tone]);

  const activeExpression = EXPRESSION_BY_ID[activeExpressionId];

  const motionScaleClass =
    isSpeaking && agentLevel > 0.25
      ? 'scale-[1.02]'
      : isListening && micLevel > 0.2
        ? 'scale-[1.01]'
        : 'scale-100';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={`Spraakstatus: ${label}`}
      data-speaking-state={presence}
      data-bear-expression={activeExpression.id}
      data-bear-tone={tone}
      className="flex w-full flex-col items-center"
    >
      {/* Single Dynamic Bear Image Stage */}
      <div
        className={`relative flex h-64 w-68 sm:h-72 sm:w-84 items-end justify-center overflow-hidden rounded-2xl bg-white transition-all duration-200 ${
          isSpeaking
            ? 'ring-2 ring-amber-400/75 shadow-[0_12px_30px_-18px_rgba(180,83,9,0.45)]'
            : isThinkingOrResponding
              ? 'ring-1 ring-amber-300/70'
              : ''
        }`}
      >
        <img
          src={activeExpression.src}
          alt={`Beer interviewer — ${activeExpression.label}`}
          draggable={false}
          className={`h-full w-full select-none object-contain object-bottom mix-blend-multiply transition-transform duration-150 ${motionScaleClass}`}
        />
      </div>

      {/* Live Presence Label */}
      <div className="mt-3 flex items-center gap-2">
        {isMuted && (
          <MicOff className="h-3.5 w-3.5 text-stone-500" aria-hidden="true" />
        )}
        <p
          className={`text-sm font-medium tracking-tight transition-colors duration-150 ${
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
