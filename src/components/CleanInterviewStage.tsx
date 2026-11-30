import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConversationProvider, useConversation } from '@elevenlabs/react';
import {
  Check,
  MessageSquare,
  Mic,
  MicOff,
  Pencil,
  PhoneOff,
  Send,
  X,
} from 'lucide-react';
import {
  ElevenLabsVoiceOption,
  InterviewState,
  TranscriptTurn,
  VoiceSettings,
} from '../types/interview';
import { ClientMutation } from '../utils/clientMutations';
import {
  getLatestUserTranscriptTarget,
  VOICE_OPTIONS,
} from '../utils/dossierEngine';
import {
  ANCHOR_BEAR_FRAMES,
  BEAR_EXPRESSIONS,
  BEAR_EXPRESSION_BY_ID,
  DEFAULT_BEAR_EXPRESSION_ID,
  computeNextBearFrame,
  detectBearTone,
  getBearSequenceForState,
  resolveBearAgentState,
  type BearAgentState,
  type BearExpressionId,
  type BearExpressionOption,
  type BearToneCategory,
} from '../utils/bearExpressions';
import {
  SpeakingBubbleWave,
  SpeakingOrb,
  SpeakingPresenceState,
} from './SpeakingIndicator';

interface CleanInterviewStageProps {
  state: InterviewState;
  voiceSettings: VoiceSettings;
  isSendingText: boolean;
  onUpdateVoiceSettings: (patch: Partial<VoiceSettings>) => void;
  onSendTextTurn: (text: string) => Promise<void>;
  onApplyLiveMutations: (mutations: ClientMutation[]) => void;
  onAddLiveTranscript: (role: 'agent' | 'client', text: string) => void;
  onUpdateTranscriptTurn: (turnId: string, newText: string) => void;
}

type VoiceStatus = 'idle' | 'connecting' | 'live' | 'error';
type InteractionMode = 'voice' | 'text';

interface ElevenLabsSessionResponse {
  conversationToken?: string;
  signedUrl?: string;
  agentId?: string;
  systemPrompt?: string;
  firstMessage?: string;
  asrKeywords?: string[];
  ttsConfig?: {
    voiceId?: string;
    modelId?: string;
    speed?: number;
    stability?: number;
    similarityBoost?: number;
  };
  voiceName?: string;
  error?: string;
}

interface AudioInputOption {
  deviceId: string;
  label: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0?: { transcript?: string };
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface BrowserSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface BearAnimationSequenceState {
  agentState: BearAgentState;
  activeExpression: BearExpressionOption<BearExpressionId>;
  previousExpression: BearExpressionOption<BearExpressionId>;
  transitionDurationMs: number;
  tone: BearToneCategory;
  sequence: readonly BearExpressionId[];
  frameIndex: number;
}

export function useBearAnimationSequence(params: {
  presence: SpeakingPresenceState;
  agentLevel: number;
  micLevel: number;
  utteranceText?: string;
  toneStyle?: string;
}): BearAnimationSequenceState {
  const { presence, agentLevel, micLevel, utteranceText, toneStyle } = params;
  const agentState = resolveBearAgentState(presence);
  const tone = detectBearTone(utteranceText, toneStyle);
  const sequence = useMemo(
    () => getBearSequenceForState({ presence, tone, agentLevel }),
    [presence, tone, agentLevel]
  );

  const [frameState, setFrameState] = useState<{
    currentId: BearExpressionId;
    previousId: BearExpressionId;
    transitionDurationMs: number;
    frameIndex: number;
  }>({
    currentId: DEFAULT_BEAR_EXPRESSION_ID,
    previousId: DEFAULT_BEAR_EXPRESSION_ID,
    transitionDurationMs: 420,
    frameIndex: 0,
  });

  const liveRef = useRef({ presence, agentLevel, micLevel, tone });
  liveRef.current = { presence, agentLevel, micLevel, tone };

  const currentIdRef = useRef<BearExpressionId>(frameState.currentId);
  currentIdRef.current = frameState.currentId;

  const stepRef = useRef(0);
  const preloadedRef = useRef<Set<string>>(new Set());

  const warmSrc = useCallback((src: string) => {
    if (preloadedRef.current.has(src)) return;
    preloadedRef.current.add(src);
    const img = new Image();
    img.src = src;
  }, []);

  useEffect(() => {
    for (const id of ANCHOR_BEAR_FRAMES) {
      warmSrc(BEAR_EXPRESSION_BY_ID[id].src);
    }

    let cancelled = false;
    let timerId: number | null = null;
    let index = 0;

    const preloadBatch = () => {
      if (cancelled || index >= BEAR_EXPRESSIONS.length) return;
      const end = Math.min(index + 8, BEAR_EXPRESSIONS.length);
      for (let i = index; i < end; i++) {
        warmSrc(BEAR_EXPRESSIONS[i].src);
      }
      index = end;
      if (index < BEAR_EXPRESSIONS.length) {
        timerId = window.setTimeout(preloadBatch, 80);
      }
    };

    preloadBatch();
    return () => {
      cancelled = true;
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [warmSrc]);

  useEffect(() => {
    let cancelled = false;
    let rafId: number | null = null;
    let lastSwitchAt = performance.now();
    let targetDelayMs = 0;

    const warmLookahead = (baseStep: number, fromId: BearExpressionId) => {
      const snapshot = liveRef.current;
      let prev = fromId;
      for (let offset = 1; offset <= 3; offset++) {
        const probe = computeNextBearFrame({
          presence: snapshot.presence,
          agentLevel: snapshot.agentLevel,
          micLevel: snapshot.micLevel,
          tone: snapshot.tone,
          step: baseStep + offset,
          previousId: prev,
        });
        warmSrc(BEAR_EXPRESSION_BY_ID[probe.expressionId].src);
        prev = probe.expressionId;
      }
    };

    const advance = (now: number) => {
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
      const prevId = currentIdRef.current;
      currentIdRef.current = next.expressionId;
      setFrameState({
        currentId: next.expressionId,
        previousId: prevId,
        transitionDurationMs: next.transitionDurationMs,
        frameIndex: stepRef.current,
      });
      warmLookahead(stepRef.current, next.expressionId);
      lastSwitchAt = now;
      targetDelayMs = next.delayMs;
    };

    if (agentState === 'saved') {
      stepRef.current = 0;
      advance(lastSwitchAt);
    } else if (agentState === 'speaking' || agentState === 'thinking') {
      advance(lastSwitchAt);
    } else {
      const initialProbe = computeNextBearFrame({
        presence: liveRef.current.presence,
        agentLevel: liveRef.current.agentLevel,
        micLevel: liveRef.current.micLevel,
        tone: liveRef.current.tone,
        step: stepRef.current + 1,
        previousId: currentIdRef.current,
      });
      warmLookahead(stepRef.current, currentIdRef.current);
      targetDelayMs = initialProbe.delayMs;
    }

    const tick = (now: number) => {
      if (cancelled) return;
      if (now - lastSwitchAt >= targetDelayMs) {
        advance(now);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [agentState, warmSrc]);

  return {
    agentState,
    activeExpression: BEAR_EXPRESSION_BY_ID[frameState.currentId],
    previousExpression: BEAR_EXPRESSION_BY_ID[frameState.previousId],
    transitionDurationMs: frameState.transitionDurationMs,
    tone,
    sequence,
    frameIndex: frameState.frameIndex,
  };
}

export function CleanInterviewStage(props: CleanInterviewStageProps) {
  return (
    <ConversationProvider>
      <CleanInterviewStageInner {...props} />
    </ConversationProvider>
  );
}

function CleanInterviewStageInner({
  state,
  voiceSettings,
  isSendingText,
  onUpdateVoiceSettings,
  onSendTextTurn,
  onApplyLiveMutations,
  onAddLiveTranscript,
  onUpdateTranscriptTurn,
}: CleanInterviewStageProps) {
  const [interactionMode, setInteractionMode] = useState<InteractionMode>('voice');
  const [inputText, setInputText] = useState('');
  const [isRequestingSession, setIsRequestingSession] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isAgentThinking, setIsAgentThinking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [agentLevel, setAgentLevel] = useState(0);
  const [liveInputCaption, setLiveInputCaption] = useState('');
  const [liveOutputCaption, setLiveOutputCaption] = useState('');
  const [isEditingTranscript, setIsEditingTranscript] = useState(false);
  const [transcriptDraft, setTranscriptDraft] = useState('');
  const [editingTurnId, setEditingTurnId] = useState<string | null>(null);
  const [restoreLiveCaption, setRestoreLiveCaption] = useState('');
  const [audioInputs, setAudioInputs] = useState<AudioInputOption[]>([]);
  const [selectedInputDeviceId, setSelectedInputDeviceId] = useState('');
  const [isDictating, setIsDictating] = useState(false);
  const [isSavedPulse, setIsSavedPulse] = useState(false);

  const savedPulseTimerRef = useRef<number | null>(null);
  const isEditingTranscriptRef = useRef(false);
  const stateRef = useRef(state);
  const voiceSettingsRef = useRef(voiceSettings);
  const onApplyMutationsRef = useRef(onApplyLiveMutations);
  const onAddTranscriptRef = useRef(onAddLiveTranscript);
  const onUpdateVoiceSettingsRef = useRef(onUpdateVoiceSettings);
  const inputCaptionRef = useRef('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLTextAreaElement | null>(null);
  const correctionInputRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const fallbackSessionRef = useRef<{
    signedUrl: string;
    overrides: {
      agent: {
        prompt: { prompt: string } | undefined;
        firstMessage: string | undefined;
        language: 'nl';
      };
      tts:
        | {
            voiceId: string | undefined;
            modelId: string;
            speed: number | undefined;
            stability: number | undefined;
            similarityBoost: number | undefined;
          }
        | undefined;
      asr: { keywords: string[] } | undefined;
    };
    inputDeviceId?: string;
  } | null>(null);
  const didFallbackWsRef = useRef(false);

  const supportsBrowserDictation = useMemo(
    () => getSpeechRecognitionCtor() !== null,
    []
  );

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    voiceSettingsRef.current = voiceSettings;
  }, [voiceSettings]);

  useEffect(() => {
    onApplyMutationsRef.current = onApplyLiveMutations;
  }, [onApplyLiveMutations]);

  useEffect(() => {
    onAddTranscriptRef.current = onAddLiveTranscript;
  }, [onAddLiveTranscript]);

  useEffect(() => {
    onUpdateVoiceSettingsRef.current = onUpdateVoiceSettings;
  }, [onUpdateVoiceSettings]);

  useEffect(() => {
    isEditingTranscriptRef.current = isEditingTranscript;
  }, [isEditingTranscript]);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/elevenlabs/voices', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { voices?: ElevenLabsVoiceOption[] };
        if (Array.isArray(data.voices) && data.voices.length > 0) {
          const soleVoice = data.voices[0] ?? VOICE_OPTIONS[0];
          if (
            voiceSettingsRef.current.voiceId !== soleVoice.id ||
            voiceSettingsRef.current.voiceName !== soleVoice.label
          ) {
            onUpdateVoiceSettingsRef.current({
              voiceId: soleVoice.id,
              voiceName: soleVoice.label,
            });
          }
        }
      })
      .catch(() => {
        // Fallback to local locked voice metadata
      });
    return () => controller.abort();
  }, []);

  const refreshAudioInputs = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const inputs = devices
        .filter((d) => d.kind === 'audioinput' && d.deviceId)
        .map((d, idx) => ({
          deviceId: d.deviceId,
          label: d.label || `Microfoon ${idx + 1}`,
        }));
      setAudioInputs(inputs);
      setSelectedInputDeviceId((current) => {
        if (current && inputs.some((i) => i.deviceId === current)) return current;
        const preferred =
          inputs.find((i) => i.deviceId === 'default') ?? inputs[0];
        return preferred?.deviceId ?? '';
      });
    } catch {
      // ignore enumeration errors
    }
  }, []);

  useEffect(() => {
    void refreshAudioInputs();
    const mediaDevices = navigator.mediaDevices;
    if (!mediaDevices?.addEventListener) return;
    const handleDeviceChange = () => {
      void refreshAudioInputs();
    };
    mediaDevices.addEventListener('devicechange', handleDeviceChange);
    return () => {
      mediaDevices.removeEventListener('devicechange', handleDeviceChange);
    };
  }, [refreshAudioInputs]);

  const stopDictation = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setIsDictating(false);
  }, []);

  const triggerSavedPulse = useCallback(() => {
    setIsSavedPulse(true);
    if (savedPulseTimerRef.current !== null) {
      window.clearTimeout(savedPulseTimerRef.current);
    }
    savedPulseTimerRef.current = window.setTimeout(() => {
      setIsSavedPulse(false);
      savedPulseTimerRef.current = null;
    }, 2200);
  }, []);

  const dossierSaveSignature = useMemo(() => {
    const reqSig = state.requirements
      .map(
        (r) =>
          `${r.id}:${r.status}:${r.capturedAnswer.length}:${r.clarificationNote.length}`
      )
      .join('|');
    const bottleSig = state.bottles
      .map(
        (b) =>
          `${b.id}:${b.tasteTags.length}:${b.storyParagraphs.length}:${b.ingredients.length}:${b.aromaNotes.length}:${b.palateNotes.length}:${b.finishNotes.length}:${(b.baseSpiritAndAllergens ?? '').length}`
      )
      .join('|');
    const annCount = state.annotations?.length ?? 0;
    const storyCount = state.storylines?.length ?? 0;
    return `${reqSig}::${bottleSig}::${annCount}::${storyCount}::${state.logistics.paymentProvider}:${state.logistics.shippingCostStandard}:${state.logistics.deliveryTimeframe}`;
  }, [
    state.requirements,
    state.bottles,
    state.annotations,
    state.storylines,
    state.logistics.paymentProvider,
    state.logistics.shippingCostStandard,
    state.logistics.deliveryTimeframe,
  ]);

  const prevDossierSaveSignatureRef = useRef<string | null>(null);
  useEffect(() => {
    if (prevDossierSaveSignatureRef.current === null) {
      prevDossierSaveSignatureRef.current = dossierSaveSignature;
      return;
    }
    if (prevDossierSaveSignatureRef.current !== dossierSaveSignature) {
      prevDossierSaveSignatureRef.current = dossierSaveSignature;
      triggerSavedPulse();
    }
  }, [dossierSaveSignature, triggerSavedPulse]);

  useEffect(() => {
    return () => {
      stopDictation();
      if (savedPulseTimerRef.current !== null) {
        window.clearTimeout(savedPulseTimerRef.current);
      }
    };
  }, [stopDictation]);

  const makeClientToolResult = useCallback(
    (type: ClientMutation['type'], args: Record<string, unknown>): string => {
      onApplyMutationsRef.current([{ type, args }]);
      if (type !== 'focus_requirement') {
        triggerSavedPulse();
      }
      const snapshot = stateRef.current;
      const activeTitle =
        snapshot.requirements.find((r) => r.id === snapshot.activeRequirementId)?.title ??
        snapshot.activeRequirementId;
      return JSON.stringify({
        ok: true,
        saved: true,
        activeRequirementId: snapshot.activeRequirementId,
        activeTopicTitle: activeTitle,
      });
    },
    [triggerSavedPulse]
  );

  const clientTools = useMemo(
    () => ({
      update_requirement: (params: Record<string, unknown>) =>
        makeClientToolResult('update_requirement', params),
      update_bottle_profile: (params: Record<string, unknown>) =>
        makeClientToolResult('update_bottle_profile', params),
      update_logistics_spec: (params: Record<string, unknown>) =>
        makeClientToolResult('update_logistics_spec', params),
      focus_requirement: (params: Record<string, unknown>) =>
        makeClientToolResult('focus_requirement', params),
      add_annotation: (params: Record<string, unknown>) =>
        makeClientToolResult('add_annotation', params),
      upsert_storyline: (params: Record<string, unknown>) =>
        makeClientToolResult('upsert_storyline', params),
    }),
    [makeClientToolResult]
  );

  const conversation = useConversation({
    micMuted: isMuted || isEditingTranscript,
    clientTools,
    onConnect: () => {
      setVoiceError(null);
      setIsRequestingSession(false);
      fallbackSessionRef.current = null;
      didFallbackWsRef.current = false;
      void refreshAudioInputs();
    },
    onDisconnect: (details) => {
      setIsRequestingSession(false);
      setIsAgentThinking(false);
      setLiveOutputCaption('');
      setLiveInputCaption('');
      inputCaptionRef.current = '';
      setMicLevel(0);
      setAgentLevel(0);
      if (details.reason === 'error' && details.message) {
        setVoiceError(`Spraakverbinding gesloten: ${details.message}`);
      }
    },
    onError: (message) => {
      const pendingFallback = fallbackSessionRef.current;
      if (pendingFallback && !didFallbackWsRef.current) {
        didFallbackWsRef.current = true;
        fallbackSessionRef.current = null;
        setVoiceError(null);
        conversation.startSession({
          signedUrl: pendingFallback.signedUrl,
          connectionType: 'websocket',
          inputDeviceId: pendingFallback.inputDeviceId,
          overrides: pendingFallback.overrides,
        });
        return;
      }
      setIsRequestingSession(false);
      setIsAgentThinking(false);
      setVoiceError(message || 'Spraakverbinding mislukt.');
    },
    onMessage: (payload) => {
      const text = payload.message?.trim();
      if (!text) return;

      if (payload.role === 'user') {
        if (isEditingTranscriptRef.current) return;
        inputCaptionRef.current = '';
        setLiveInputCaption('');
        onAddTranscriptRef.current('client', text);
        setIsAgentThinking(true);
      } else {
        setIsAgentThinking(false);
        setLiveOutputCaption('');
        onAddTranscriptRef.current('agent', text);
      }
    },
    onIncomingEvent: (event) => {
      if (!event || typeof event !== 'object') return;
      const evt = event as Record<string, unknown>;
      if (evt.type === 'user_transcript') {
        const nested = evt.user_transcription_event as
          | { user_transcript?: string }
          | undefined;
        const transcript = nested?.user_transcript?.trim();
        if (transcript && !isEditingTranscriptRef.current) {
          inputCaptionRef.current = transcript;
          setLiveInputCaption(transcript);
        }
      } else if (evt.type === 'tentative_user_transcript') {
        const nested = evt.tentative_user_transcription_event as
          | { user_transcript?: string; tentative_user_transcript?: string }
          | undefined;
        const transcript = (
          nested?.tentative_user_transcript ??
          nested?.user_transcript ??
          ''
        ).trim();
        if (transcript && !isEditingTranscriptRef.current) {
          inputCaptionRef.current = transcript;
          setLiveInputCaption(transcript);
        }
      }
    },
    onAgentTyping: () => {
      setIsAgentThinking(true);
    },
    onAgentToolRequest: () => {
      setIsAgentThinking(true);
    },
    onAgentToolResponse: () => {
      setIsAgentThinking(false);
    },
    onInterruption: () => {
      setIsAgentThinking(false);
      setLiveOutputCaption('');
    },
    onDebug: (info) => {
      if (
        info &&
        typeof info === 'object' &&
        (info as { type?: string }).type === 'tentative_agent_response'
      ) {
        const resp = (info as { response?: string }).response;
        if (typeof resp === 'string' && resp.trim()) {
          setLiveOutputCaption(resp.trim());
        }
      }
    },
    onUnhandledClientToolCall: (call) => {
      const type = call.tool_name as ClientMutation['type'];
      const validTypes = new Set<ClientMutation['type']>([
        'update_requirement',
        'update_bottle_profile',
        'update_logistics_spec',
        'focus_requirement',
        'add_annotation',
        'upsert_storyline',
      ]);
      if (validTypes.has(type)) {
        onApplyMutationsRef.current([
          { type, args: (call.parameters ?? {}) as Record<string, unknown> },
        ]);
        if (type !== 'focus_requirement') {
          triggerSavedPulse();
        }
      }
    },
  });

  const voiceStatus: VoiceStatus =
    conversation.status === 'connected'
      ? 'live'
      : isRequestingSession || conversation.status === 'connecting'
        ? 'connecting'
        : voiceError
          ? 'error'
          : 'idle';

  const isAgentSpeaking = voiceStatus === 'live' && conversation.isSpeaking;

  useEffect(() => {
    if (isAgentSpeaking) {
      setIsAgentThinking(false);
    }
  }, [isAgentSpeaking]);

  useEffect(() => {
    if (voiceStatus !== 'live') {
      setMicLevel(0);
      setAgentLevel(0);
      return;
    }

    let rafId = 0;
    let lastTick = 0;
    const sampleLevels = (ts: number) => {
      if (ts - lastTick >= 75) {
        lastTick = ts;
        try {
          const outVol = conversation.getOutputVolume();
          const inVol =
            isMuted || isEditingTranscript ? 0 : conversation.getInputVolume();
          setAgentLevel(Number.isFinite(outVol) ? Math.min(1, outVol) : 0);
          setMicLevel(Number.isFinite(inVol) ? Math.min(1, inVol) : 0);
        } catch {
          // ignore if session just closed
        }
      }
      rafId = window.requestAnimationFrame(sampleLevels);
    };

    rafId = window.requestAnimationFrame(sampleLevels);
    return () => window.cancelAnimationFrame(rafId);
  }, [voiceStatus, isMuted, isEditingTranscript, conversation]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [
    state.transcript.length,
    liveInputCaption,
    liveOutputCaption,
    isAgentSpeaking,
    isSendingText,
  ]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (voiceStatus !== 'live') return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'INPUT' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isTyping) return;
      if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setIsMuted((m) => !m);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [voiceStatus]);

  async function stopVoiceSession() {
    setIsRequestingSession(false);
    fallbackSessionRef.current = null;
    didFallbackWsRef.current = false;
    try {
      conversation.endSession();
    } catch {
      // ignore
    }
    inputCaptionRef.current = '';
    isEditingTranscriptRef.current = false;
    setLiveInputCaption('');
    setLiveOutputCaption('');
    setIsEditingTranscript(false);
    setTranscriptDraft('');
    setEditingTurnId(null);
    setRestoreLiveCaption('');
    setIsAgentThinking(false);
    setMicLevel(0);
    setAgentLevel(0);
  }

  async function startVoiceSession() {
    stopDictation();
    setInteractionMode('voice');
    setVoiceError(null);
    setIsRequestingSession(true);
    fallbackSessionRef.current = null;
    didFallbackWsRef.current = false;

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Deze browser ondersteunt geen microfoonopname. Gebruik de chat om verder te werken.'
        );
      }

      const probeStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId:
            selectedInputDeviceId && selectedInputDeviceId !== 'default'
              ? { ideal: selectedInputDeviceId }
              : undefined,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      probeStream.getTracks().forEach((track) => track.stop());
      await refreshAudioInputs();

      const activeSettings = voiceSettingsRef.current;
      const res = await fetch('/api/elevenlabs/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          state: stateRef.current,
          voiceSettings: activeSettings,
        }),
      });

      const data = (await res.json()) as ElevenLabsSessionResponse;
      if (!res.ok || (!data.conversationToken && !data.signedUrl)) {
        throw new Error(
          data.error || 'Kon geen gesprekssessie initialiseren.'
        );
      }

      const overrides = {
        agent: {
          prompt: data.systemPrompt ? { prompt: data.systemPrompt } : undefined,
          firstMessage: data.firstMessage,
          language: 'nl' as const,
        },
        tts: data.ttsConfig
          ? {
              voiceId: data.ttsConfig.voiceId,
              modelId: data.ttsConfig.modelId ?? 'eleven_v4',
              speed: data.ttsConfig.speed,
              stability: data.ttsConfig.stability,
              similarityBoost: data.ttsConfig.similarityBoost,
            }
          : undefined,
        asr: data.asrKeywords
          ? {
              keywords: data.asrKeywords,
            }
          : undefined,
      };

      const inputDeviceId =
        selectedInputDeviceId && selectedInputDeviceId !== 'default'
          ? selectedInputDeviceId
          : undefined;

      if (data.conversationToken) {
        if (data.signedUrl) {
          fallbackSessionRef.current = {
            signedUrl: data.signedUrl,
            overrides,
            inputDeviceId,
          };
        }
        conversation.startSession({
          conversationToken: data.conversationToken,
          connectionType: 'webrtc',
          inputDeviceId,
          overrides,
        });
      } else if (data.signedUrl) {
        conversation.startSession({
          signedUrl: data.signedUrl,
          connectionType: 'websocket',
          inputDeviceId,
          overrides,
        });
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microfoontoegang geweigerd of verbinding mislukt.';
      setVoiceError(msg);
      setIsRequestingSession(false);
    }
  }

  async function handleSwitchToTextOnly() {
    stopDictation();
    if (voiceStatus === 'live' || voiceStatus === 'connecting') {
      await stopVoiceSession();
    }
    setVoiceError(null);
    setInteractionMode('text');
    window.setTimeout(() => {
      chatInputRef.current?.focus();
    }, 0);
  }

  async function handleInputDeviceChange(deviceId: string) {
    setSelectedInputDeviceId(deviceId);
    if (voiceStatus === 'live') {
      try {
        await conversation.changeInputDevice({
          inputDeviceId: deviceId === 'default' ? undefined : deviceId,
        });
      } catch {
        setVoiceError('Kon microfoon niet wisselen tijdens het gesprek.');
      }
    }
  }

  function handleToggleDictation() {
    if (isDictating) {
      stopDictation();
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.lang = 'nl-NL';
    recognition.continuous = true;
    recognition.interimResults = true;

    const basePrefix = inputText.trim();
    let finalTranscript = '';

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const piece = res?.[0]?.transcript ?? '';
        if (!piece) continue;
        if (res.isFinal) {
          finalTranscript += `${piece} `;
        } else {
          interim += piece;
        }
      }
      const combined = [basePrefix, `${finalTranscript}${interim}`.trim()]
        .filter(Boolean)
        .join(' ');
      setInputText(combined);
      if (combined && !isEditingTranscriptRef.current) {
        inputCaptionRef.current = combined;
        setLiveInputCaption(combined);
      }
    };

    recognition.onerror = () => {
      stopDictation();
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setIsDictating(false);
    };

    recognitionRef.current = recognition;
    setIsDictating(true);
    try {
      recognition.start();
    } catch {
      stopDictation();
    }
  }

  async function handleSubmitText(e: FormEvent) {
    e.preventDefault();
    stopDictation();
    const trimmed = inputText.trim();
    if (!trimmed || isSendingText) return;
    setInputText('');
    inputCaptionRef.current = '';
    setLiveInputCaption('');

    if (voiceStatus === 'live') {
      onAddLiveTranscript('client', trimmed);
      setIsAgentThinking(true);
      try {
        conversation.sendUserMessage(trimmed);
      } catch {
        setIsAgentThinking(false);
        await onSendTextTurn(trimmed);
      }
    } else {
      await onSendTextTurn(trimmed);
    }
  }

  function handleStartTranscriptEdit() {
    const target = getLatestUserTranscriptTarget(liveInputCaption, state.transcript);
    if (!target) return;

    isEditingTranscriptRef.current = true;
    setIsEditingTranscript(true);
    setTranscriptDraft(target.text);
    setEditingTurnId(target.turnId);
    setRestoreLiveCaption(target.isLiveDraft ? target.text : '');

    if (target.isLiveDraft) {
      inputCaptionRef.current = '';
      setLiveInputCaption('');
    }

    window.setTimeout(() => {
      correctionInputRef.current?.focus();
      correctionInputRef.current?.select();
    }, 0);
  }

  function handleCancelTranscriptEdit() {
    isEditingTranscriptRef.current = false;
    setIsEditingTranscript(false);
    if (restoreLiveCaption && !editingTurnId) {
      inputCaptionRef.current = restoreLiveCaption;
      setLiveInputCaption(restoreLiveCaption);
    }
    setEditingTurnId(null);
    setTranscriptDraft('');
    setRestoreLiveCaption('');
  }

  function handleConfirmTranscriptEdit(e?: FormEvent) {
    e?.preventDefault();
    const trimmed = transcriptDraft.trim();
    if (!trimmed) {
      handleCancelTranscriptEdit();
      return;
    }

    const previousText =
      restoreLiveCaption ||
      (editingTurnId
        ? state.transcript.find((t) => t.id === editingTurnId)?.text ?? ''
        : '');

    if (editingTurnId) {
      onUpdateTranscriptTurn(editingTurnId, trimmed);
    } else {
      onAddLiveTranscript('client', trimmed);
    }

    inputCaptionRef.current = '';
    setLiveInputCaption('');
    setRestoreLiveCaption('');
    setEditingTurnId(null);
    setTranscriptDraft('');
    isEditingTranscriptRef.current = false;
    setIsEditingTranscript(false);

    if (voiceStatus === 'live') {
      const prevHint =
        previousText && previousText !== trimmed
          ? ` (vervangt de verkeerd verstane tekst: "${previousText}")`
          : '';
      setIsAgentThinking(true);
      try {
        conversation.sendUserMessage(
          `[Spraakherkenning-correctie van de spreker${prevHint}] De spreker zei letterlijk: "${trimmed}". Reageer direct en inhoudelijk op deze gecorrigeerde zin en sla relevante nieuwe details stil op.`
        );
      } catch {
        setIsAgentThinking(false);
      }
    }
  }

  const latestUserTarget = getLatestUserTranscriptTarget(
    liveInputCaption,
    state.transcript
  );
  const dialogueTurns = state.transcript.filter((t) => t.role !== 'system');
  const isLiveAgentSpeaking =
    voiceStatus === 'live' && (isAgentSpeaking || Boolean(liveOutputCaption));

  const presence: SpeakingPresenceState = isLiveAgentSpeaking
    ? 'speaking'
    : voiceStatus === 'live' && isAgentThinking
      ? 'thinking'
      : isSendingText
        ? 'responding'
        : isSavedPulse
          ? 'saved'
          : voiceStatus === 'live'
            ? isMuted
              ? 'muted'
              : 'listening'
            : voiceStatus === 'connecting'
              ? 'connecting'
              : 'idle';

  const isStageElevated =
    presence === 'speaking' ||
    presence === 'thinking' ||
    presence === 'responding' ||
    presence === 'saved';

  const activeUtteranceText =
    presence === 'speaking'
      ? liveOutputCaption ||
        [...dialogueTurns].reverse().find((t) => t.role === 'agent')?.text ||
        ''
      : presence === 'listening'
        ? liveInputCaption || latestUserTarget?.text || ''
        : [...dialogueTurns].reverse().find((t) => t.role === 'agent')?.text || '';

  const bearAnimation = useBearAnimationSequence({
    presence,
    agentLevel,
    micLevel,
    utteranceText: activeUtteranceText,
    toneStyle: voiceSettings.toneStyle,
  });

  const micMeterWidth = `${Math.min(100, Math.round(micLevel * 180))}%`;

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 sm:px-6 py-8 sm:py-10">
      <section
        aria-label="Gesprek"
        className={`rounded-2xl border bg-white px-5 sm:px-6 py-8 sm:py-10 transition-colors duration-200 ${
          isStageElevated ? 'border-amber-300' : 'border-stone-200'
        }`}
      >
        <div className="flex flex-col items-center">
          <SpeakingOrb
            presence={presence}
            agentLevel={agentLevel}
            micLevel={micLevel}
            expression={bearAnimation.activeExpression}
            previousExpression={bearAnimation.previousExpression}
            transitionDurationMs={bearAnimation.transitionDurationMs}
            agentState={bearAnimation.agentState}
            tone={bearAnimation.tone}
          />

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {voiceStatus === 'live' ? (
              <>
                <button
                  type="button"
                  onClick={() => setIsMuted((m) => !m)}
                  aria-label={isMuted ? 'Microfoon inschakelen' : 'Microfoon dempen'}
                  title="Sneltoets: M"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-300 bg-[#FAF9F6] px-4 py-2.5 text-xs font-semibold text-stone-800 transition-colors hover:bg-stone-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                >
                  {isMuted ? (
                    <MicOff className="h-4 w-4 text-red-700" aria-hidden="true" />
                  ) : (
                    <Mic className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  )}
                  {isMuted ? 'Gedempt' : 'Dempen'}
                </button>

                <button
                  type="button"
                  onClick={() => void handleSwitchToTextOnly()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  Verder zonder spraak
                </button>

                <button
                  type="button"
                  onClick={() => void stopVoiceSession()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-red-700 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-red-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
                >
                  <PhoneOff className="h-4 w-4" aria-hidden="true" />
                  Beëindig gesprek
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  disabled={voiceStatus === 'connecting'}
                  onClick={() => void startVoiceSession()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-800 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-amber-900 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2"
                >
                  <Mic className="h-4 w-4" aria-hidden="true" />
                  {voiceStatus === 'connecting'
                    ? 'Verbinden...'
                    : interactionMode === 'text'
                      ? 'Schakel spraak in'
                      : 'Start gesprek'}
                </button>

                {interactionMode !== 'text' && (
                  <button
                    type="button"
                    onClick={() => void handleSwitchToTextOnly()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-300 bg-[#FAF9F6] px-5 py-2.5 text-sm font-semibold text-stone-800 transition-colors hover:border-stone-400 hover:bg-stone-100 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                  >
                    <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    Zonder spraak
                  </button>
                )}
              </>
            )}
          </div>

          {voiceStatus === 'live' && (
            <div className="mt-4 flex w-full flex-wrap items-center justify-center gap-3">
              <div
                aria-label="Microfoonniveau"
                className="h-1.5 w-28 overflow-hidden rounded-full bg-stone-200"
              >
                <div
                  className="h-full rounded-full bg-emerald-600 transition-[width] duration-75"
                  style={{ width: isMuted ? '0%' : micMeterWidth }}
                />
              </div>

              {audioInputs.length > 1 && (
                <select
                  aria-label="Microfoon kiezen"
                  value={selectedInputDeviceId}
                  onChange={(e) => void handleInputDeviceChange(e.target.value)}
                  className="max-w-[240px] truncate rounded-lg border border-stone-200 bg-[#FAF9F6] px-2.5 py-1 text-xs text-stone-700 focus:border-amber-800 focus:outline-none"
                >
                  {audioInputs.map((device) => (
                    <option key={device.deviceId} value={device.deviceId}>
                      {device.label}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {voiceError && (
            <p role="alert" className="mt-4 max-w-md text-center text-xs text-red-800">
              {voiceError}
            </p>
          )}

          {/* Chatfunctie boven Transcriptie Controle */}
          <section
            aria-label="Chat"
            className="mt-6 w-full rounded-xl border border-stone-200 bg-[#FAF9F6] p-3.5 text-left"
          >
            <div
              aria-label="Berichten"
              className="max-h-64 space-y-2.5 overflow-y-auto pr-1"
            >
              {dialogueTurns.map((turn: TranscriptTurn) => {
                const isAgent = turn.role === 'agent';
                return (
                  <article
                    key={turn.id}
                    className={`max-w-[92%] rounded-xl border px-3.5 py-2 ${
                      isAgent
                        ? 'mr-auto border-stone-200 bg-white'
                        : 'ml-auto border-amber-200/80 bg-amber-50/70'
                    }`}
                  >
                    <div className="mb-0.5 flex items-center justify-between gap-4 text-[11px] text-stone-500">
                      <span className="font-semibold text-stone-800">
                        {isAgent ? 'D.A.V.E.' : 'Jij'}
                      </span>
                      <span className="font-mono tabular-nums">{turn.timestamp}</span>
                    </div>
                    <p className="text-sm leading-relaxed text-stone-900 whitespace-pre-wrap">
                      {turn.text}
                    </p>
                  </article>
                );
              })}

              {liveInputCaption && (
                <div className="ml-auto max-w-[92%] rounded-xl border border-amber-200/80 bg-amber-50/50 px-3.5 py-2 text-sm text-stone-800">
                  {liveInputCaption}
                </div>
              )}

              {isLiveAgentSpeaking && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mr-auto max-w-[92%] rounded-xl border border-amber-300/90 bg-white px-3.5 py-2 text-sm text-stone-900"
                >
                  <div className="mb-0.5 flex items-center gap-2 text-[11px] font-medium text-amber-900">
                    <SpeakingBubbleWave mode="speaking" />
                    <span className="font-semibold">D.A.V.E.</span>
                  </div>
                  <p className="leading-relaxed whitespace-pre-wrap">
                    {liveOutputCaption || '...'}
                  </p>
                </div>
              )}

              {isSendingText && !isLiveAgentSpeaking && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mr-auto max-w-xs rounded-xl border border-amber-200/90 bg-white px-3.5 py-2 text-xs text-amber-950"
                >
                  <div className="flex items-center gap-2">
                    <SpeakingBubbleWave mode="responding" />
                    <span className="font-medium">Antwoordt...</span>
                  </div>
                </div>
              )}

              <div ref={transcriptEndRef} />
            </div>

            <form
              onSubmit={handleSubmitText}
              className="mt-3 flex items-end gap-2 border-t border-stone-200/80 pt-3"
            >
              <div className="flex-1">
                <label htmlFor="interview-chat-input" className="sr-only">
                  Typ je antwoord
                </label>
                <textarea
                  ref={chatInputRef}
                  id="interview-chat-input"
                  rows={2}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSubmitText(e);
                    }
                  }}
                  placeholder="Typ je antwoord..."
                  className="w-full resize-none rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:outline-none"
                />
              </div>

              {supportsBrowserDictation && voiceStatus !== 'live' && (
                <button
                  type="button"
                  onClick={handleToggleDictation}
                  aria-label={isDictating ? 'Stop dicteren' : 'Dicteer naar tekst'}
                  className={`inline-flex min-h-[44px] items-center justify-center rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${
                    isDictating
                      ? 'border-red-300 bg-red-50 text-red-800'
                      : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                  }`}
                >
                  {isDictating ? (
                    <MicOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              )}

              <button
                type="submit"
                disabled={!inputText.trim() || isSendingText}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-900 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Verstuur
              </button>
            </form>
          </section>

          {/* Transcriptie Controle */}
          <section
            aria-label="Transcriptie Controle"
            className="mt-4 w-full rounded-xl border border-stone-200/90 bg-[#FAF9F6] px-4 py-3 text-left"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stone-900">
                Transcriptie Controle
              </span>
              {isEditingTranscript ? (
                <span className="text-[11px] text-stone-500">
                  {voiceStatus === 'live'
                    ? 'Aanpassen — microfoon gedempt'
                    : 'Tekst aanpassen'}
                </span>
              ) : latestUserTarget?.isLiveDraft ? (
                <span className="text-[11px] text-stone-500">Live herkend</span>
              ) : null}
            </div>

            {isEditingTranscript ? (
              <form
                onSubmit={handleConfirmTranscriptEdit}
                className="mt-2.5 space-y-2.5"
              >
                <label htmlFor="transcript-correction-input" className="sr-only">
                  Pas laatste zin aan
                </label>
                <textarea
                  ref={correctionInputRef}
                  id="transcript-correction-input"
                  rows={2}
                  value={transcriptDraft}
                  onChange={(e) => setTranscriptDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleConfirmTranscriptEdit();
                    } else if (e.key === 'Escape') {
                      e.preventDefault();
                      handleCancelTranscriptEdit();
                    }
                  }}
                  className="w-full resize-none rounded-lg border border-amber-700 bg-white px-3 py-2 text-sm leading-relaxed text-stone-950 focus:outline-none focus:ring-2 focus:ring-amber-700/30"
                />
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={handleCancelTranscriptEdit}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-stone-400 hover:text-stone-950 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                    Annuleer
                  </button>
                  <button
                    type="submit"
                    disabled={!transcriptDraft.trim()}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-900 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    {voiceStatus === 'live' ? 'Bevestig & verstuur' : 'Bevestig'}
                  </button>
                </div>
              </form>
            ) : latestUserTarget ? (
              <button
                type="button"
                onClick={handleStartTranscriptEdit}
                aria-label={`Pas aan: ${latestUserTarget.text}`}
                className="group mt-2 flex w-full items-start justify-between gap-3 rounded-lg border border-stone-200/80 bg-white px-3.5 py-2.5 text-left transition-colors hover:border-amber-700/70 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                <span className="text-sm leading-relaxed text-stone-900 break-words">
                  {latestUserTarget.text}
                </span>
                <Pencil
                  className="mt-1 h-3.5 w-3.5 shrink-0 text-stone-400 transition-colors group-hover:text-amber-800"
                  aria-hidden="true"
                />
              </button>
            ) : null}
          </section>
        </div>
      </section>
    </main>
  );
}
