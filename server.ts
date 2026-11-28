import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { WebSocketServer, WebSocket } from 'ws';
import {
  ActivityHandling,
  EndSensitivity,
  LiveServerMessage,
  Modality,
  StartSensitivity,
  type Session,
} from '@google/genai';
import { applyMutationLocally, createApp, formatGeminiError } from './server/app.ts';
import {
  buildDutchInterviewerInstruction,
  createLiveGeminiClient,
  DossierMutation,
  INTERVIEW_TOOL_DECLARATIONS,
} from './server/interviewAgent';
import {
  createInitialInterviewState,
  normalizeVoiceSettings,
  resolveVoiceName,
} from './src/utils/dossierEngine.ts';
import { runScheduledDossierBackups } from './src/db/repository.ts';
import { BACKUP_INTERVAL_MS } from './src/utils/backupManager.ts';
import type { InterviewState, VoiceSettings } from './src/types/interview';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = createApp();

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const reqUrl = request.url ?? '';
    if (reqUrl.startsWith('/api/live')) {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (clientWs: WebSocket) => {
    let liveSession: Session | null = null;
    let currentState = createInitialInterviewState();
    let currentVoiceSettings = normalizeVoiceSettings(undefined);
    let isClosing = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    clientWs.on('message', async (rawData) => {
      let liveErrorSent = false;
      try {
        const msg = JSON.parse(rawData.toString()) as {
          type:
            | 'start'
            | 'audio'
            | 'text'
            | 'correct_transcript'
            | 'sync_state'
            | 'update_voice_style'
            | 'stop';
          state?: InterviewState;
          voiceName?: string;
          voiceSettings?: Partial<VoiceSettings>;
          audio?: string;
          text?: string;
          previousText?: string;
        };

        if (msg.type === 'sync_state' && msg.state) {
          currentState = msg.state;
          return;
        }

        if (msg.type === 'update_voice_style' && msg.voiceSettings) {
          currentVoiceSettings = normalizeVoiceSettings(msg.voiceSettings);
          return;
        }

        if (msg.type === 'start') {
          if (msg.state) currentState = msg.state;
          currentVoiceSettings = normalizeVoiceSettings({
            ...msg.voiceSettings,
            voiceName: resolveVoiceName(msg.voiceSettings?.voiceName ?? msg.voiceName),
          });

          const ai = createLiveGeminiClient();
          if (!ai) {
            safeSend({
              type: 'error',
              message: 'GEMINI_API_KEY is niet geconfigureerd op de server.',
            });
            return;
          }

          if (liveSession) {
            try {
              liveSession.close();
            } catch {
              // ignore
            }
            liveSession = null;
          }

          const systemInstruction = buildDutchInterviewerInstruction(currentState, {
            includeTranscript: true,
            voiceSettings: currentVoiceSettings,
          });

          liveSession = await ai.live.connect({
            model: 'gemini-3.8-live',
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: {
                    voiceName: ['Kore', 'Zephyr', 'Puck', 'Charon', 'Fenrir'].includes(
                      currentVoiceSettings.voiceName
                    )
                      ? currentVoiceSettings.voiceName
                      : 'Kore',
                  },
                },
              },
              realtimeInputConfig: {
                activityHandling: ActivityHandling.START_OF_ACTIVITY_INTERRUPTS,
                automaticActivityDetection: {
                  startOfSpeechSensitivity: StartSensitivity.START_SENSITIVITY_HIGH,
                  endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_LOW,
                  prefixPaddingMs: 120,
                  silenceDurationMs: 700,
                },
              },
              inputAudioTranscription: {
                languageCodes: ['nl-NL', 'en-US'],
                customVocabulary: [
                  "A Bear's Batch",
                  'De Beer',
                  'handcrafted liquor',
                  'liquor',
                  'likeur',
                  'roomlikeur',
                  'brand',
                  'branding',
                  'batch',
                  'Colkina',
                  'Epilos',
                  'Elipso',
                  'Floreta',
                  'Fragaki',
                  'Haktiri',
                  'Palmusa',
                  'Silkimi',
                  'Teposo',
                  'Smaakmaker',
                  'blend',
                  'smooth',
                  'packaging',
                  'storytelling',
                  'tasting',
                  'pairing',
                  'label',
                  'artwork',
                  'checkout',
                  'Mollie',
                  'Stripe',
                  'PostNL',
                  'DHL',
                ],
              },
              outputAudioTranscription: {
                languageCodes: ['nl-NL', 'en-US'],
              },
              tools: [{ functionDeclarations: INTERVIEW_TOOL_DECLARATIONS }],
              systemInstruction,
            },
            callbacks: {
              onopen: () => {
                // Wait for ai.live.connect() to resolve (setupComplete) before signaling ready
              },
              onmessage: (liveMsg: LiveServerMessage) => {
                const content = liveMsg.serverContent;

                if (content?.inputTranscription?.text) {
                  safeSend({
                    type: 'input_transcript',
                    text: content.inputTranscription.text,
                  });
                }

                if (content?.outputTranscription?.text) {
                  safeSend({
                    type: 'output_transcript',
                    text: content.outputTranscription.text,
                  });
                }

                if (content?.interrupted) {
                  safeSend({ type: 'interrupted' });
                }

                if (content?.turnComplete) {
                  safeSend({ type: 'turn_complete' });
                }

                for (const part of content?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    safeSend({
                      type: 'audio',
                      audio: part.inlineData.data,
                    });
                  }
                }

                const calls = liveMsg.toolCall?.functionCalls ?? [];
                if (calls.length > 0 && liveSession) {
                  const responses = calls.map((call) => {
                    const args = (call.args ?? {}) as Record<string, unknown>;
                    const mutationType = (call.name ?? 'update_requirement') as DossierMutation['type'];
                    currentState = applyMutationLocally(currentState, mutationType, args);
                    safeSend({
                      type: 'mutation',
                      mutation: { type: mutationType, args },
                    });
                    const activeTopicTitle =
                      currentState.requirements.find(
                        (r) => r.id === currentState.activeRequirementId
                      )?.title ?? currentState.activeRequirementId;
                    const openRemaining = currentState.requirements.filter(
                      (r) => r.status !== 'completed'
                    ).length;
                    return {
                      id: call.id,
                      name: call.name,
                      response: {
                        ok: true,
                        saved: true,
                        activeRequirementId: currentState.activeRequirementId,
                        activeTopicTitle,
                        openRemaining,
                      },
                    };
                  });

                  liveSession.sendToolResponse({
                    functionResponses: responses,
                  });
                }
              },
              onerror: (errEvent) => {
                const detail =
                  (errEvent as { message?: string })?.message ||
                  ((errEvent as { error?: unknown })?.error instanceof Error
                    ? ((errEvent as { error: Error }).error.message)
                    : 'Onbekende WebSocket-fout');
                const formatted = formatGeminiError(new Error(detail), 'Spraakverbinding verbroken');
                if (formatted.status === 402) {
                  console.warn('Gemini Live billing/credits notice:', detail);
                } else {
                  console.error('Gemini Live error:', detail);
                }
                if (!liveErrorSent) {
                  liveErrorSent = true;
                  safeSend({
                    type: 'error',
                    message: formatted.message,
                  });
                }
              },
              onclose: (closeEvent) => {
                const reason = (closeEvent as { reason?: string })?.reason;
                const code = (closeEvent as { code?: number })?.code;
                if (code && code !== 1000 && reason && !liveErrorSent && !isClosing) {
                  liveErrorSent = true;
                  const formatted = formatGeminiError(new Error(reason), 'Spraakverbinding gesloten');
                  if (formatted.status === 402) {
                    console.warn('Gemini Live closed due to depleted billing credits');
                  } else {
                    console.error('Gemini Live closed unexpectedly:', code, reason);
                  }
                  safeSend({
                    type: 'error',
                    message: formatted.message,
                  });
                }
                if (!isClosing) {
                  safeSend({ type: 'closed' });
                }
              },
            },
          });

          // Setup completed successfully — notify browser and start spoken opening
          safeSend({ type: 'ready' });
          const activeTopic =
            currentState.requirements.find((r) => r.id === currentState.activeRequirementId)
              ?.title ?? currentState.activeRequirementId;
          const dialogueTurns = currentState.transcript.filter((t) => t.role !== 'system');
          const kickoffText =
            dialogueTurns.length > 1
              ? `De focus staat nu op "${activeTopic}". Pak het gesprek hardop direct, scherp en inhoudelijk op vanaf wat eerder is besproken en haak in op wat we al over de acht flessen weten (roep nu geen tools aan).`
              : `De focus staat op "${activeTopic}". Open het gesprek meteen hardop als een goed voorbereide, scherpe gesprekspartner — zonder loze intro — met een concrete, prikkelende openingsvraag over De Beer, 19% handcrafted liquor en wat smaken als Fragaki, Silkimi en Teposo onder één merk bindt (roep nu geen tools aan).`;
          liveSession.sendRealtimeInput({
            text: kickoffText,
          });
          return;
        }

        if (msg.type === 'audio' && msg.audio && liveSession) {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.audio,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
          return;
        }

        if (msg.type === 'text' && msg.text && liveSession) {
          liveSession.sendRealtimeInput({
            text: msg.text,
          });
          return;
        }

        if (msg.type === 'correct_transcript' && msg.text && liveSession) {
          const prevHint = msg.previousText?.trim()
            ? ` (vervangt de verkeerd verstane tekst: "${msg.previousText.trim()}")`
            : '';
          liveSession.sendRealtimeInput({
            text: `[Spraakherkenning-correctie van de spreker${prevHint}] De spreker zei letterlijk: "${msg.text.trim()}". Reageer direct en inhoudelijk op deze gecorrigeerde zin en sla relevante nieuwe details stil op.`,
          });
          return;
        }

        if (msg.type === 'stop') {
          isClosing = true;
          if (liveSession) {
            liveSession.close();
            liveSession = null;
          }
          safeSend({ type: 'closed' });
        }
      } catch (err) {
        if (!liveErrorSent) {
          liveErrorSent = true;
          const formatted = formatGeminiError(err, 'Fout in spraakverbinding');
          if (formatted.status === 402) {
            console.warn('Gemini Live billing/credits notice');
          } else {
            const msg = err instanceof Error ? err.message : 'Fout in spraakverbinding.';
            console.error('WS message handling error:', msg);
          }
          safeSend({
            type: 'error',
            message: formatted.message,
          });
        }
      }
    });

    clientWs.on('close', () => {
      isClosing = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore
        }
        liveSession = null;
      }
    });
  });

  if (isProduction) {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Bears Batch Studio server running on http://localhost:${PORT}`);
  });

  const backupTimer = setInterval(() => {
    void runScheduledDossierBackups().catch((err) => {
      console.warn(
        'Scheduled 15m cloud backup skipped:',
        err instanceof Error ? err.message : 'unknown error'
      );
    });
  }, BACKUP_INTERVAL_MS);
  backupTimer.unref?.();
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
