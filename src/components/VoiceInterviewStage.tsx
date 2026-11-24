import { FormEvent, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Send, Volume2 } from 'lucide-react';
import {
  ChatModelTier,
  InterviewModule,
  InterviewState,
  RequirementItem,
  TranscriptTurn,
} from '../types/interview';
import {
  computeRmsLevel,
  float32ToPcm16Base64,
  GaplessPcmPlayer,
} from '../utils/audioPcm';
import { ClientMutation } from '../utils/clientMutations';
import { CHAT_MODEL_OPTIONS } from '../utils/dossierEngine';

interface VoiceInterviewStageProps {
  state: InterviewState;
  activeRequirement: RequirementItem;
  activeModule?: InterviewModule;
  isSendingText: boolean;
  selectedModel: ChatModelTier;
  onSelectModel: (model: ChatModelTier) => void;
  onSendTextTurn: (text: string) => Promise<void>;
  onApplyLiveMutations: (mutations: ClientMutation[]) => void;
  onAddLiveTranscript: (role: 'agent' | 'client' | 'system', text: string) => void;
  onNextRequirement: () => void;
}

type VoiceStatus = 'idle' | 'connecting' | 'live' | 'error';

const VOICE_OPTIONS = [
  { id: 'Zephyr', label: 'Zephyr (Helder & warm)' },
  { id: 'Kore', label: 'Kore (Kalm & onderzoekend)' },
  { id: 'Charon', label: 'Charon (Diep & rustig)' },
];

export function VoiceInterviewStage({
  state,
  activeRequirement,
  activeModule,
  isSendingText,
  selectedModel,
  onSelectModel,
  onSendTextTurn,
  onApplyLiveMutations,
  onAddLiveTranscript,
  onNextRequirement,
}: VoiceInterviewStageProps) {
  const [inputText, setInputText] = useState('');
  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>('idle');
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceName, setVoiceName] = useState<string>('Zephyr');
  const [isMuted, setIsMuted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [liveInputCaption, setLiveInputCaption] = useState('');
  const [liveOutputCaption, setLiveOutputCaption] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const playerRef = useRef<GaplessPcmPlayer | null>(null);
  const isMutedRef = useRef(false);
  const stateRef = useRef(state);
  const inputCaptionRef = useRef('');
  const outputCaptionRef = useRef('');
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    stateRef.current = state;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'sync_state', state }));
    }
  }, [state]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [state.transcript.length, liveInputCaption, liveOutputCaption]);

  useEffect(() => {
    return () => {
      void stopVoiceSession();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function stopVoiceSession() {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }
    if (inputCtxRef.current && inputCtxRef.current.state !== 'closed') {
      await inputCtxRef.current.close();
      inputCtxRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (playerRef.current) {
      await playerRef.current.dispose();
      playerRef.current = null;
    }
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'stop' }));
        }
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }
    inputCaptionRef.current = '';
    outputCaptionRef.current = '';
    setLiveInputCaption('');
    setLiveOutputCaption('');
    setAudioLevel(0);
    setVoiceStatus('idle');
  }

  async function startVoiceSession() {
    setVoiceError(null);
    setVoiceStatus('connecting');

    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error(
          'Deze browser ondersteunt geen microfoonopname. Gebruik gerust het tekstveld hieronder.'
        );
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      inputCtxRef.current = inputCtx;
      playerRef.current = new GaplessPcmPlayer();

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'start',
            voiceName,
            state: stateRef.current,
          })
        );
      };

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data as string) as {
          type: string;
          audio?: string;
          text?: string;
          message?: string;
          mutation?: ClientMutation;
        };

        if (msg.type === 'ready') {
          setVoiceStatus('live');
          const source = inputCtx.createMediaStreamSource(stream);
          const processor = inputCtx.createScriptProcessor(4096, 1, 1);
          processorRef.current = processor;

          processor.onaudioprocess = (e) => {
            if (isMutedRef.current) {
              setAudioLevel(0);
              return;
            }
            const channelData = e.inputBuffer.getChannelData(0);
            const level = computeRmsLevel(channelData);
            setAudioLevel(level);
            if (ws.readyState === WebSocket.OPEN) {
              const base64 = float32ToPcm16Base64(channelData);
              ws.send(JSON.stringify({ type: 'audio', audio: base64 }));
            }
          };

          source.connect(processor);
          processor.connect(inputCtx.destination);
        }

        if (msg.type === 'audio' && msg.audio && playerRef.current) {
          playerRef.current.enqueueBase64(msg.audio, (lvl) => {
            if (lvl > 0) setAudioLevel(lvl);
          });
        }

        if (msg.type === 'interrupted' && playerRef.current) {
          playerRef.current.interrupt();
        }

        if (msg.type === 'input_transcript' && msg.text) {
          if (outputCaptionRef.current.trim()) {
            onAddLiveTranscript('agent', outputCaptionRef.current.trim());
            outputCaptionRef.current = '';
            setLiveOutputCaption('');
          }
          inputCaptionRef.current += msg.text;
          setLiveInputCaption(inputCaptionRef.current);
        }

        if (msg.type === 'output_transcript' && msg.text) {
          if (inputCaptionRef.current.trim()) {
            onAddLiveTranscript('client', inputCaptionRef.current.trim());
            inputCaptionRef.current = '';
            setLiveInputCaption('');
          }
          outputCaptionRef.current += msg.text;
          setLiveOutputCaption(outputCaptionRef.current);
        }

        if (msg.type === 'turn_complete') {
          if (inputCaptionRef.current.trim()) {
            onAddLiveTranscript('client', inputCaptionRef.current.trim());
            inputCaptionRef.current = '';
            setLiveInputCaption('');
          }
          if (outputCaptionRef.current.trim()) {
            onAddLiveTranscript('agent', outputCaptionRef.current.trim());
            outputCaptionRef.current = '';
            setLiveOutputCaption('');
          }
        }

        if (msg.type === 'mutation' && msg.mutation) {
          onApplyLiveMutations([msg.mutation]);
        }

        if (msg.type === 'error') {
          setVoiceError(msg.message ?? 'Er ging iets mis met de spraakverbinding.');
          setVoiceStatus('error');
        }

        if (msg.type === 'closed') {
          void stopVoiceSession();
        }
      };

      ws.onerror = () => {
        setVoiceError(
          'Kon geen WebSocket-verbinding maken met de spraakserver. Gebruik het tekstgesprek hieronder als alternatief.'
        );
        setVoiceStatus('error');
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Microfoontoegang geweigerd of niet beschikbaar.';
      setVoiceError(msg);
      setVoiceStatus('error');
      await stopVoiceSession();
    }
  }

  async function handleSubmitText(e: FormEvent) {
    e.preventDefault();
    const trimmed = inputText.trim();
    if (!trimmed || isSendingText) return;
    setInputText('');

    if (voiceStatus === 'live' && wsRef.current?.readyState === WebSocket.OPEN) {
      onAddLiveTranscript('client', trimmed);
      wsRef.current.send(JSON.stringify({ type: 'text', text: trimmed }));
    } else {
      await onSendTextTurn(trimmed);
    }
  }

  const quickPrompts = [
    'Waarom vraagt de developer dit?',
    'Geef een voorbeeld voor Colkina',
    'Ga door naar de volgende vraag',
  ];

  return (
    <main className="flex-1 min-w-0 flex flex-col bg-[#FAF9F6]">
      {/* Active Topic & Voice Bar */}
      <section className="border-b border-stone-200 bg-white px-5 md:px-6 py-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs text-stone-500">
              <span className="font-mono tabular-nums">Onderwerp {activeRequirement.code}</span>
              {activeModule && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{activeModule.title}</span>
                </>
              )}
            </div>
            <h1 className="mt-1 font-editorial text-2xl font-semibold text-stone-950 leading-tight text-balance">
              {activeRequirement.title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-stone-700">
              {activeRequirement.developerQuestion}
            </p>
          </div>

          <button
            type="button"
            onClick={onNextRequirement}
            className="self-start rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 transition-colors hover:border-stone-400 hover:text-stone-950 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
          >
            Volgende open vraag
          </button>
        </div>

        {/* Real-time Dutch Voice Agent Console */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-stone-200 bg-[#FAF9F6] px-4 py-3">
          <div className="flex flex-wrap items-center gap-3">
            {voiceStatus === 'live' ? (
              <button
                type="button"
                onClick={() => void stopVoiceSession()}
                className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
              >
                <PhoneOff className="h-3.5 w-3.5" aria-hidden="true" />
                Stop Spraakgesprek
              </button>
            ) : (
              <button
                type="button"
                disabled={voiceStatus === 'connecting'}
                onClick={() => void startVoiceSession()}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-800 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-900 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                {voiceStatus === 'connecting'
                  ? 'Verbinden met spraakagent...'
                  : 'Start Nederlands Spraakinterview'}
              </button>
            )}

            {voiceStatus === 'live' && (
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                aria-label={isMuted ? 'Microfoon inschakelen' : 'Microfoon dempen'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isMuted ? (
                  <MicOff className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
                ) : (
                  <Mic className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                )}
                {isMuted ? 'Gedempt' : 'Microfoon actief'}
              </button>
            )}

            <div className="flex items-center gap-2">
              <label htmlFor="voice-select" className="text-xs text-stone-600 whitespace-nowrap">
                Stem:
              </label>
              <select
                id="voice-select"
                value={voiceName}
                disabled={voiceStatus === 'live'}
                onChange={(e) => setVoiceName(e.target.value)}
                className="rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-amber-800 focus:outline-none disabled:opacity-60"
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Volume2 className="h-4 w-4 text-stone-400" aria-hidden="true" />
            <div
              aria-label="Geluidsniveau"
              className="flex items-end gap-0.5 h-5 w-20"
            >
              {Array.from({ length: 10 }).map((_, idx) => {
                const threshold = (idx + 1) / 10;
                const active = voiceStatus === 'live' && audioLevel >= threshold * 0.65;
                return (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-xs transition-colors duration-100 ${
                      active ? 'bg-amber-700' : 'bg-stone-200'
                    }`}
                    style={{ height: `${35 + ((idx * 17) % 65)}%` }}
                  />
                );
              })}
            </div>
            <span className="text-xs text-stone-600">
              {voiceStatus === 'live'
                ? 'Live spraakverbinding actief'
                : voiceStatus === 'connecting'
                  ? 'Sessie opzetten...'
                  : 'Klaar voor spraak of tekst'}
            </span>
          </div>
        </div>

        {voiceError && (
          <p
            role="alert"
            className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-900"
          >
            {voiceError}
          </p>
        )}
      </section>

      {/* Conversational Transcript Feed */}
      <section
        aria-label="Gespreksverloop"
        className="flex-1 overflow-y-auto px-6 py-4 space-y-3 min-h-[240px] max-h-[calc(100vh-445px)]"
      >
        {state.transcript.map((turn: TranscriptTurn) => {
          if (turn.role === 'system') {
            return (
              <div
                key={turn.id}
                className="flex items-center gap-2 text-xs text-stone-500 py-1"
              >
                <span className="font-mono tabular-nums">{turn.timestamp}</span>
                <span aria-hidden="true">·</span>
                <span>{turn.text}</span>
              </div>
            );
          }

          const isAgent = turn.role === 'agent';
          return (
            <article
              key={turn.id}
              className={`max-w-2xl rounded-xl border px-4 py-3.5 ${
                isAgent
                  ? 'border-stone-200 bg-white mr-auto'
                  : 'border-amber-200 bg-amber-50/60 ml-auto'
              }`}
            >
              <div className="flex items-center justify-between gap-4 text-[11px] text-stone-500 mb-1.5">
                <span className="font-semibold text-stone-800">
                  {isAgent ? 'Bears Batch Interviewer' : state.clientName}
                </span>
                <span className="font-mono tabular-nums">
                  {turn.mode === 'voice' ? 'Spraak' : 'Tekst'} · {turn.timestamp}
                </span>
              </div>
              <p className="text-sm leading-relaxed text-stone-900 whitespace-pre-wrap">
                {turn.text}
              </p>
            </article>
          );
        })}

        {liveInputCaption && (
          <div className="max-w-2xl rounded-xl border border-amber-200 bg-amber-50/40 ml-auto px-4 py-3 text-sm text-stone-800">
            <span className="block text-[11px] font-medium text-stone-500 mb-1">
              Spraakherkenning (jij)...
            </span>
            {liveInputCaption}
          </div>
        )}

        {liveOutputCaption && (
          <div className="max-w-2xl rounded-xl border border-stone-200 bg-white mr-auto px-4 py-3 text-sm text-stone-800">
            <span className="block text-[11px] font-medium text-stone-500 mb-1">
              Interviewer spreekt...
            </span>
            {liveOutputCaption}
          </div>
        )}

        {isSendingText && (
          <div className="max-w-md rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs text-stone-600">
            Interviewer verwerkt je antwoord en werkt het dossier bij...
          </div>
        )}

        <div ref={transcriptEndRef} />
      </section>

      {/* Text & Real-time Clarification Input */}
      <section className="border-t border-stone-200 bg-white px-5 md:px-6 py-3.5">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {quickPrompts.map((promptText) => (
              <button
                key={promptText}
                type="button"
                disabled={isSendingText}
                onClick={() => {
                  if (voiceStatus === 'live' && wsRef.current?.readyState === WebSocket.OPEN) {
                    onAddLiveTranscript('client', promptText);
                    wsRef.current.send(JSON.stringify({ type: 'text', text: promptText }));
                  } else {
                    void onSendTextTurn(promptText);
                  }
                }}
                className="rounded-lg border border-stone-200 bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-stone-700 transition-colors hover:border-amber-800 hover:text-stone-950 disabled:opacity-50 cursor-pointer"
              >
                {promptText}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <label
              htmlFor="chat-model-select"
              className="text-[11px] text-stone-500 whitespace-nowrap"
            >
              Diepte:
            </label>
            <select
              id="chat-model-select"
              value={selectedModel}
              onChange={(e) => onSelectModel(e.target.value as ChatModelTier)}
              disabled={isSendingText}
              className="rounded-lg border border-stone-200 bg-[#FAF9F6] px-2 py-1 text-[11px] font-medium text-stone-900 focus:border-amber-800 focus:bg-white focus:outline-none disabled:opacity-60"
            >
              {CHAT_MODEL_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id} title={opt.description}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <form onSubmit={handleSubmitText} className="flex items-end gap-3">
          <div className="flex-1">
            <label htmlFor="interview-chat-input" className="sr-only">
              Typ je antwoord of vraag om verduidelijking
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
              placeholder="Typ je antwoord in het Nederlands, of stel een verduidelijkingsvraag (bijv. 'Wat bedoel je met Smaakmaker?')..."
              className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] px-4 py-2.5 text-sm text-stone-950 placeholder:text-stone-400 focus:border-amber-800 focus:bg-white focus:outline-none resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={!inputText.trim() || isSendingText}
            className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-3 text-xs font-semibold text-white transition-colors hover:bg-amber-900 disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
          >
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
            Verstuur
          </button>
        </form>
      </section>
    </main>
  );
}
