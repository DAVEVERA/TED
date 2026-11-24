import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConversationProvider, useConversation } from '@elevenlabs/react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Mic,
  MicOff,
  Pencil,
  PhoneOff,
  RefreshCw,
  RotateCcw,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import {
  ElevenLabsVoiceOption,
  InterviewState,
  RequirementItem,
  TranscriptTurn,
  VoiceSettings,
} from '../types/interview';
import { ClientMutation } from '../utils/clientMutations';
import {
  getLatestUserTranscriptTarget,
  VOICE_OPTIONS,
  VOICE_TONE_PRESETS,
} from '../utils/dossierEngine';
import {
  SpeakingBubbleWave,
  SpeakingOrb,
  SpeakingPresenceState,
} from './SpeakingIndicator';

interface CleanInterviewStageProps {
  state: InterviewState;
  activeRequirement: RequirementItem;
  voiceSettings: VoiceSettings;
  isSendingText: boolean;
  onUpdateVoiceSettings: (patch: Partial<VoiceSettings>) => void;
  onSendTextTurn: (text: string) => Promise<void>;
  onApplyLiveMutations: (mutations: ClientMutation[]) => void;
  onAddLiveTranscript: (role: 'agent' | 'client', text: string) => void;
  onUpdateTranscriptTurn: (turnId: string, newText: string) => void;
}

type VoiceStatus = 'idle' | 'connecting' | 'live' | 'error';

interface ElevenLabsSessionResponse {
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

function buildVoiceSignature(v: VoiceSettings): string {
  return `${v.voiceId}|${v.toneStyle}|${v.speakingSpeed.toFixed(2)}|${v.stability.toFixed(2)}|${v.customPrompt}`;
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
  activeRequirement,
  voiceSettings,
  isSendingText,
  onUpdateVoiceSettings,
  onSendTextTurn,
  onApplyLiveMutations,
  onAddLiveTranscript,
  onUpdateTranscriptTurn,
}: CleanInterviewStageProps) {
  const [inputText, setInputText] = useState('');
  const [isVoiceSettingsOpen, setIsVoiceSettingsOpen] = useState(false);
  const [isTranscriptOpen, setIsTranscriptOpen] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<ElevenLabsVoiceOption[]>(VOICE_OPTIONS);
  const [showAllVoices, setShowAllVoices] = useState(false);
  const [isRequestingSession, setIsRequestingSession] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [sessionVoiceSignature, setSessionVoiceSignature] = useState<string | null>(null);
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

  const previewAudioRef = useRef<HTMLAudioElement | null>(null);
  const isEditingTranscriptRef = useRef(false);
  const stateRef = useRef(state);
  const voiceSettingsRef = useRef(voiceSettings);
  const onApplyMutationsRef = useRef(onApplyLiveMutations);
  const onAddTranscriptRef = useRef(onAddLiveTranscript);
  const inputCaptionRef = useRef('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const correctionInputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    voiceSettingsRef.current = voiceSettings;
    if (previewAudioRef.current) {
      previewAudioRef.current.playbackRate = voiceSettings.speakingSpeed;
    }
  }, [voiceSettings]);

  useEffect(() => {
    onApplyMutationsRef.current = onApplyLiveMutations;
  }, [onApplyLiveMutations]);

  useEffect(() => {
    onAddTranscriptRef.current = onAddLiveTranscript;
  }, [onAddLiveTranscript]);

  useEffect(() => {
    isEditingTranscriptRef.current = isEditingTranscript;
  }, [isEditingTranscript]);

  // Load real ElevenLabs account voices (prioritizing Dutch voices)
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/elevenlabs/voices', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) return;
        const data = (await res.json()) as { voices?: ElevenLabsVoiceOption[] };
        if (Array.isArray(data.voices) && data.voices.length > 0) {
          setAvailableVoices(data.voices);
        }
      })
      .catch(() => {
        // Fallback smoothly to curated VOICE_OPTIONS
      });
    return () => controller.abort();
  }, []);

  const makeClientToolResult = useCallback(
    (type: ClientMutation['type'], args: Record<string, unknown>): string => {
      onApplyMutationsRef.current([{ type, args }]);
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
    []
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
    },
    onDisconnect: (details) => {
      setIsRequestingSession(false);
      setIsAgentThinking(false);
      setSessionVoiceSignature(null);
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
      setIsRequestingSession(false);
      setIsAgentThinking(false);
      setVoiceError(message || 'Er ging iets mis met de ElevenLabs-spraakverbinding.');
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

  // Sample real input/output volume for SpeakingOrb animation while live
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

  // Scroll transcript panel smoothly
  useEffect(() => {
    if (!isTranscriptOpen) return;
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [
    isTranscriptOpen,
    state.transcript.length,
    liveInputCaption,
    liveOutputCaption,
    isAgentSpeaking,
    isSendingText,
  ]);

  // Keyboard shortcut: M to mute/unmute during live session
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (voiceStatus !== 'live') return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'INPUT' ||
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
    setSessionVoiceSignature(null);
    setMicLevel(0);
    setAgentLevel(0);
  }

  async function startVoiceSession() {
    setVoiceError(null);
    setIsRequestingSession(true);
    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
      setPreviewingVoiceId(null);
    }

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Deze browser ondersteunt geen microfoonopname. Open eventueel Transcript & tekst hieronder.'
        );
      }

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
      if (!res.ok || !data.signedUrl) {
        throw new Error(
          data.error || 'Kon geen ElevenLabs-gesprekssessie initialiseren.'
        );
      }

      setSessionVoiceSignature(buildVoiceSignature(activeSettings));

      conversation.startSession({
        signedUrl: data.signedUrl,
        connectionType: 'websocket',
        overrides: {
          agent: {
            prompt: data.systemPrompt ? { prompt: data.systemPrompt } : undefined,
            firstMessage: data.firstMessage,
            language: 'nl',
          },
          tts: data.ttsConfig
            ? {
                voiceId: data.ttsConfig.voiceId,
                modelId: data.ttsConfig.modelId ?? 'eleven_flash_v2_5',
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
        },
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microfoontoegang geweigerd of ElevenLabs-verbinding mislukt.';
      setVoiceError(msg);
      setIsRequestingSession(false);
    }
  }

  async function handleSubmitText(e: FormEvent) {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSendingText) return;
    setInputText('');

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

  async function handlePreviewVoice() {
    const selectedVoice =
      availableVoices.find((v) => v.id === voiceSettings.voiceId) ?? availableVoices[0];
    const targetVoiceId = selectedVoice?.id ?? voiceSettings.voiceId;
    setPreviewError(null);

    if (previewAudioRef.current) {
      previewAudioRef.current.pause();
      previewAudioRef.current = null;
      if (previewingVoiceId === targetVoiceId) {
        setPreviewingVoiceId(null);
        return;
      }
    }

    setPreviewingVoiceId(targetVoiceId);
    try {
      const response = await fetch('/api/voice/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...voiceSettings,
          voiceId: targetVoiceId,
          voiceName: selectedVoice?.label ?? voiceSettings.voiceName,
          sampleText: selectedVoice?.sampleLine,
        }),
      });
      const data = (await response.json()) as {
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      };
      if (!response.ok || !data.audioBase64) {
        throw new Error(data.error || 'Kon ElevenLabs-stemvoorbeeld niet ophalen.');
      }

      const audio = new Audio(
        `data:${data.mimeType ?? 'audio/mpeg'};base64,${data.audioBase64}`
      );
      previewAudioRef.current = audio;
      audio.onended = () => {
        if (previewAudioRef.current === audio) {
          previewAudioRef.current = null;
        }
        setPreviewingVoiceId(null);
      };
      audio.onerror = () => {
        setPreviewingVoiceId(null);
        setPreviewError('Browser kon het stemvoorbeeld niet afspelen.');
      };
      await audio.play();
    } catch (err) {
      setPreviewingVoiceId(null);
      setPreviewError(
        err instanceof Error ? err.message : 'Kon stemvoorbeeld niet afspelen.'
      );
    }
  }

  async function handleApplyLiveVoiceChange() {
    await stopVoiceSession();
    window.setTimeout(() => {
      void startVoiceSession();
    }, 150);
  }

  const latestUserTarget = getLatestUserTranscriptTarget(
    liveInputCaption,
    state.transcript
  );
  const currentVoiceSignature = buildVoiceSignature(voiceSettings);
  const hasPendingLiveVoiceChange =
    voiceStatus === 'live' &&
    sessionVoiceSignature !== null &&
    sessionVoiceSignature !== currentVoiceSignature;
  const activeToneMeta =
    VOICE_TONE_PRESETS.find((t) => t.id === voiceSettings.toneStyle) ??
    VOICE_TONE_PRESETS[0];
  const dialogueTurns = state.transcript.filter((t) => t.role !== 'system');
  const isLiveAgentSpeaking =
    voiceStatus === 'live' && (isAgentSpeaking || Boolean(liveOutputCaption));

  const visibleVoices = showAllVoices
    ? availableVoices
    : availableVoices.slice(0, 8);

  const presence: SpeakingPresenceState = isLiveAgentSpeaking
    ? 'speaking'
    : voiceStatus === 'live' && isAgentThinking
      ? 'thinking'
      : isSendingText
        ? 'responding'
        : voiceStatus === 'live'
          ? isMuted
            ? 'muted'
            : 'listening'
          : voiceStatus === 'connecting'
            ? 'connecting'
            : 'idle';

  const isStageElevated =
    presence === 'speaking' || presence === 'thinking' || presence === 'responding';

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 sm:px-6 py-8 sm:py-12">
      {/* Subtle Current Topic Only */}
      <section aria-label="Huidig onderwerp" className="mb-8 text-center">
        <p className="text-xs font-medium text-stone-500">Huidig onderwerp</p>
        <h1 className="mt-1.5 font-editorial text-3xl sm:text-4xl font-semibold text-stone-950 leading-tight text-balance">
          {activeRequirement.title}
        </h1>
      </section>

      {/* Voice-First Conversational Centerpiece */}
      <section
        aria-label="Spraakgesprek"
        className={`rounded-2xl border bg-white px-6 py-10 sm:py-12 transition-colors duration-200 ${
          isStageElevated ? 'border-amber-300' : 'border-stone-200'
        }`}
      >
        <div className="flex flex-col items-center">
          <SpeakingOrb
            presence={presence}
            agentLevel={agentLevel}
            micLevel={micLevel}
          />

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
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
                  onClick={() => void stopVoiceSession()}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-red-700 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-red-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
                >
                  <PhoneOff className="h-4 w-4" aria-hidden="true" />
                  Beëindig gesprek
                </button>
              </>
            ) : (
              <button
                type="button"
                disabled={voiceStatus === 'connecting'}
                onClick={() => void startVoiceSession()}
                className="inline-flex min-h-[48px] items-center gap-2.5 rounded-xl bg-amber-800 px-7 py-3 text-sm font-semibold text-white transition-colors hover:bg-amber-900 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                {voiceStatus === 'connecting' ? 'Verbinden...' : 'Start gesprek'}
              </button>
            )}
          </div>

          {voiceError && (
            <p role="alert" className="mt-5 max-w-md text-center text-xs text-red-800">
              {voiceError}
            </p>
          )}

          {/* Transcriptie Controle Overlay */}
          <section
            aria-label="Transcriptie Controle"
            className="mt-7 w-full rounded-xl border border-stone-200/90 bg-[#FAF9F6] px-4 py-3 text-left"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-stone-900">
                Transcriptie Controle
              </span>
              <span className="text-[11px] text-stone-500">
                {isEditingTranscript
                  ? voiceStatus === 'live'
                    ? 'Aanpassen — microfoon gedempt'
                    : 'Tekst aanpassen'
                  : latestUserTarget
                    ? latestUserTarget.isLiveDraft
                      ? 'Live herkend · klik om te corrigeren'
                      : 'Laatste zin · klik om aan te passen'
                    : 'Wacht op spraak'}
              </span>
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
                aria-label={`Pas laatste zin aan: ${latestUserTarget.text}`}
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
            ) : (
              <p className="mt-1.5 text-xs leading-relaxed text-stone-500">
                Je laatste gesproken zin verschijnt hier direct — klik op de tekst om een woord te corrigeren voordat of nadat de agent reageert.
              </p>
            )}
          </section>
        </div>
      </section>

      {/* Collapsible Voice & Style Panel (Closed by Default) */}
      <section aria-label="Stem en spreekstijl" className="mt-5">
        <button
          type="button"
          aria-expanded={isVoiceSettingsOpen}
          aria-controls="voice-settings-panel"
          onClick={() => setIsVoiceSettingsOpen((open) => !open)}
          className="flex w-full min-h-[44px] items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white px-4 py-3 text-left transition-colors hover:border-stone-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
        >
          <div className="flex flex-wrap items-center gap-2 text-xs text-stone-600">
            <span className="font-medium text-stone-800">Stem &amp; stijl</span>
            <span aria-hidden="true" className="text-stone-300">
              ·
            </span>
            <span className="font-medium text-stone-700">{voiceSettings.voiceName}</span>
            <span aria-hidden="true" className="text-stone-300">
              ·
            </span>
            <span className="text-stone-500">{activeToneMeta.label}</span>
            <span className="inline-flex items-center gap-2 whitespace-nowrap text-stone-500 tabular-nums">
              <span aria-hidden="true" className="text-stone-300">
                ·
              </span>
              {voiceSettings.speakingSpeed.toFixed(2)}×
            </span>
          </div>
          {isVoiceSettingsOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
          )}
        </button>

        {isVoiceSettingsOpen && (
          <div
            id="voice-settings-panel"
            className="mt-2 rounded-xl border border-stone-200 bg-white p-4 space-y-5"
          >
            {/* 1. Kies ElevenLabs stem */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <div>
                  <span className="text-xs font-semibold text-stone-900">
                    ElevenLabs-stem van de interviewer
                  </span>
                  <span className="block text-[11px] text-stone-500">
                    Nederlandse &amp; meertalige stemmen uit jouw ElevenLabs-account
                  </span>
                </div>
                <button
                  type="button"
                  disabled={previewingVoiceId !== null}
                  onClick={() => void handlePreviewVoice()}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-1 text-xs font-medium text-stone-800 transition-colors hover:border-amber-700 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                >
                  <Volume2 className="h-3.5 w-3.5 text-amber-800" aria-hidden="true" />
                  {previewingVoiceId === voiceSettings.voiceId
                    ? 'Afspelen...'
                    : `Beluister ${voiceSettings.voiceName}`}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                {visibleVoices.map((voice) => {
                  const selected = voiceSettings.voiceId === voice.id;
                  return (
                    <button
                      key={voice.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() =>
                        onUpdateVoiceSettings({
                          voiceId: voice.id,
                          voiceName: voice.label,
                        })
                      }
                      className={`flex flex-col justify-between rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${
                        selected
                          ? 'border-amber-800 bg-amber-50/50 ring-1 ring-amber-800'
                          : 'border-stone-200 bg-[#FAF9F6] hover:border-stone-400'
                      }`}
                    >
                      <span className="text-xs font-semibold text-stone-950">
                        {voice.label}
                      </span>
                      <span className="mt-1 text-[11px] leading-snug text-stone-600">
                        {voice.character}
                      </span>
                    </button>
                  );
                })}
              </div>

              {availableVoices.length > 8 && (
                <div className="mt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setShowAllVoices((v) => !v)}
                    className="text-xs font-medium text-amber-900 hover:underline cursor-pointer"
                  >
                    {showAllVoices
                      ? 'Toon minder stemmen'
                      : `Toon alle ${availableVoices.length} stemmen`}
                  </button>
                </div>
              )}

              {previewError && (
                <p role="alert" className="mt-2 text-xs text-red-800">
                  {previewError}
                </p>
              )}
            </div>

            {/* 2. Spreekstijl / Toon */}
            <div className="border-t border-stone-100 pt-4">
              <span className="block text-xs font-semibold text-stone-900 mb-2">
                Spreekstijl &amp; houding
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {VOICE_TONE_PRESETS.map((tone) => {
                  const selected = voiceSettings.toneStyle === tone.id;
                  return (
                    <button
                      key={tone.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => onUpdateVoiceSettings({ toneStyle: tone.id })}
                      className={`rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${
                        selected
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 bg-[#FAF9F6] text-stone-800 hover:border-stone-400'
                      }`}
                    >
                      <span className="block text-xs font-semibold">{tone.label}</span>
                      <span
                        className={`mt-0.5 block text-[11px] ${
                          selected ? 'text-stone-300' : 'text-stone-500'
                        }`}
                      >
                        {tone.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Spreektempo & Stemvastheid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-stone-100 pt-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="voice-speed-slider"
                    className="text-xs font-semibold text-stone-900"
                  >
                    Spreektempo
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-medium text-stone-800 tabular-nums">
                      {voiceSettings.speakingSpeed.toFixed(2)}×
                    </span>
                    {voiceSettings.speakingSpeed !== 1 && (
                      <button
                        type="button"
                        onClick={() => onUpdateVoiceSettings({ speakingSpeed: 1 })}
                        aria-label="Herstel spreektempo naar 1.00×"
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-900 hover:underline cursor-pointer"
                      >
                        <RotateCcw className="h-3 w-3" aria-hidden="true" />
                        1.0×
                      </button>
                    )}
                  </div>
                </div>
                <input
                  id="voice-speed-slider"
                  type="range"
                  min={0.7}
                  max={1.2}
                  step={0.05}
                  value={voiceSettings.speakingSpeed}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ speakingSpeed: Number(e.target.value) })
                  }
                  className="w-full accent-amber-800 cursor-pointer"
                />
                <div className="mt-1 flex justify-between text-[11px] text-stone-500 tabular-nums">
                  <span>Rustiger (0.70×)</span>
                  <span>Normaal</span>
                  <span>Vlotter (1.20×)</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="voice-stability-slider"
                    className="text-xs font-semibold text-stone-900"
                  >
                    Stemvastheid
                  </label>
                  <span className="font-mono text-xs font-medium text-stone-800 tabular-nums">
                    {Math.round(voiceSettings.stability * 100)}%
                  </span>
                </div>
                <input
                  id="voice-stability-slider"
                  type="range"
                  min={0.2}
                  max={0.9}
                  step={0.05}
                  value={voiceSettings.stability}
                  onChange={(e) =>
                    onUpdateVoiceSettings({ stability: Number(e.target.value) })
                  }
                  className="w-full accent-amber-800 cursor-pointer"
                />
                <div className="mt-1 flex justify-between text-[11px] text-stone-500 tabular-nums">
                  <span>Expressiever</span>
                  <span>Gebalanceerd</span>
                  <span>Stabieler</span>
                </div>
              </div>
            </div>

            {/* 4. Extra aanwijzing */}
            <div className="border-t border-stone-100 pt-4">
              <label
                htmlFor="voice-custom-prompt"
                className="block text-xs font-semibold text-stone-900 mb-1.5"
              >
                Extra stem- &amp; stijlaanwijzing (optioneel)
              </label>
              <input
                id="voice-custom-prompt"
                type="text"
                maxLength={240}
                value={voiceSettings.customPrompt}
                onChange={(e) =>
                  onUpdateVoiceSettings({ customPrompt: e.target.value })
                }
                placeholder="Bijv. Korte zinnen, rustiger ritme, iets kritischer..."
                className="w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 py-2 text-xs text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
              />
            </div>

            {hasPendingLiveVoiceChange && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5">
                <p className="text-xs text-amber-950">
                  Je hebt de ElevenLabs-stem of instellingen aangepast tijdens het gesprek.
                </p>
                <button
                  type="button"
                  onClick={() => void handleApplyLiveVoiceChange()}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-900 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Herstart gesprek met {voiceSettings.voiceName}
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Collapsible Transcript & Text Fallback Dropdown (Closed by Default) */}
      <section aria-label="Transcript en tekstinvoer" className="mt-3">
        <button
          type="button"
          aria-expanded={isTranscriptOpen}
          aria-controls="transcript-dropdown-panel"
          onClick={() => setIsTranscriptOpen((open) => !open)}
          className="flex w-full min-h-[44px] items-center justify-between gap-4 rounded-xl border border-stone-200 bg-white px-4 py-3 text-left transition-colors hover:border-stone-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
        >
          <div className="flex items-center gap-2 text-xs text-stone-600">
            <span className="font-medium text-stone-800">Transcript &amp; tekst</span>
            <span aria-hidden="true" className="text-stone-300">
              ·
            </span>
            <span className="tabular-nums text-stone-500">
              {dialogueTurns.length}{' '}
              {dialogueTurns.length === 1 ? 'bericht' : 'berichten'}
            </span>
          </div>
          {isTranscriptOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-stone-500" aria-hidden="true" />
          )}
        </button>

        {isTranscriptOpen && (
          <div
            id="transcript-dropdown-panel"
            className="mt-2 rounded-xl border border-stone-200 bg-white p-4"
          >
            <div
              aria-label="Gesprekstranscript"
              className="max-h-72 space-y-3 overflow-y-auto pr-1"
            >
              {dialogueTurns.map((turn: TranscriptTurn) => {
                const isAgent = turn.role === 'agent';
                return (
                  <article
                    key={turn.id}
                    className={`max-w-[92%] rounded-xl border px-3.5 py-2.5 ${
                      isAgent
                        ? 'mr-auto border-stone-200 bg-[#FAF9F6]'
                        : 'ml-auto border-amber-200/80 bg-amber-50/50'
                    }`}
                  >
                    <div className="mb-1 flex items-center justify-between gap-4 text-[11px] text-stone-500">
                      <span className="font-semibold text-stone-800">
                        {isAgent ? 'Interviewer' : 'Jij'}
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
                <div className="ml-auto max-w-[92%] rounded-xl border border-amber-200/80 bg-amber-50/40 px-3.5 py-2.5 text-sm text-stone-800">
                  <span className="mb-1 block text-[11px] font-medium text-stone-500">
                    Jij (live)...
                  </span>
                  {liveInputCaption}
                </div>
              )}

              {isLiveAgentSpeaking && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mr-auto max-w-[92%] rounded-xl border border-amber-300/90 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-stone-900"
                >
                  <div className="mb-1 flex items-center gap-2 text-[11px] font-medium text-amber-900">
                    <SpeakingBubbleWave mode="speaking" />
                    <span className="font-semibold">Interviewer</span>
                    <span aria-hidden="true" className="text-stone-300">
                      ·
                    </span>
                    <span>Spreekt</span>
                  </div>
                  <p className="leading-relaxed whitespace-pre-wrap">
                    {liveOutputCaption || 'Aan het woord...'}
                  </p>
                </div>
              )}

              {isSendingText && !isLiveAgentSpeaking && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mr-auto max-w-xs rounded-xl border border-amber-200/90 bg-[#FAF9F6] px-3.5 py-2.5 text-xs text-amber-950"
                >
                  <div className="flex items-center gap-2">
                    <SpeakingBubbleWave mode="responding" />
                    <span className="font-medium">Interviewer antwoordt...</span>
                  </div>
                </div>
              )}

              <div ref={transcriptEndRef} />
            </div>

            <form
              onSubmit={handleSubmitText}
              className="mt-4 flex items-end gap-2.5 border-t border-stone-200/80 pt-3.5"
            >
              <div className="flex-1">
                <label htmlFor="interview-chat-input" className="sr-only">
                  Typ eventueel een opmerking
                </label>
                <textarea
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
                  placeholder="Alleen als spreken niet lukt..."
                  className="w-full resize-none rounded-lg border border-stone-200 bg-[#FAF9F6] px-3.5 py-2 text-sm text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!inputText.trim() || isSendingText}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-900 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                Verstuur
              </button>
            </form>
          </div>
        )}
      </section>
    </main>
  );
}
