import express from 'express';
import {
  ActivityHandling,
  EndSensitivity,
  type LiveServerMessage,
  Modality,
  StartSensitivity,
  type Session,
} from '@google/genai';
import {
  buildAgentFirstMessage,
  createElevenLabsClient,
  ELEVENLABS_ASR_KEYWORDS,
  ELEVENLABS_DEFAULT_TTS_MODEL,
  ensureBearsBatchElevenLabsAgent,
  formatElevenLabsError,
  isElevenLabsConfigured,
  listElevenLabsVoices,
  resolveWorkingDaveVoice,
} from './elevenlabsAgent.ts';
import {
  buildDutchInterviewerInstruction,
  createGeminiClient,
  createLiveGeminiClient,
  type DossierMutation,
  INTERVIEW_TOOL_DECLARATIONS,
} from './interviewAgent.ts';
import {
  applyAnnotationAdd,
  applyBottleUpdate,
  applyLogisticsUpdate,
  applyRequirementUpdate,
  applyStorylineUpsert,
  buildDeveloperJsonExport,
  createInitialInterviewState,
  LOCKED_ELEVENLABS_VOICE_NAME,
  normalizeVoiceSettings,
  parseDataUrl,
  resolveChatModel,
  resolveImageAspectRatio,
  resolveVideoAspectRatio,
  resolveVoiceName,
  VOICE_OPTIONS,
  VOICE_TONE_PRESETS,
} from '../src/utils/dossierEngine.ts';
import {
  createUserDossierBackup,
  createUserMediaAsset,
  deleteUserDossierBackup,
  deleteUserMediaAsset,
  getUserDossier,
  listUserDossierBackups,
  listUserMediaAssets,
  runScheduledDossierBackups,
  saveUserDossier,
} from '../src/db/repository.ts';
import { BACKUP_INTERVAL_MS } from '../src/utils/backupManager.ts';
import { type AuthRequest, requireAuth } from '../src/middleware/auth.ts';
import type {
  AnnotationKind,
  BackupTriggerReason,
  InterviewState,
  RequirementStatus,
  VoiceSettings,
} from '../src/types/interview.ts';

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    const ai = createGeminiClient();
    res.json({
      ok: true,
      geminiConfigured: Boolean(ai),
      elevenLabsConfigured: isElevenLabsConfigured(),
      liveEngine: 'elevenlabs-agents',
      ttsModel: ELEVENLABS_DEFAULT_TTS_MODEL,
      chatModel: 'gemini-4-hydrogen',
      imageModel: 'gemini-nano-banana-2.1',
      videoModel: 'gemini-omni-1.2-flash',
    });
  });

  app.get('/api/elevenlabs/voices', async (_req, res) => {
    const el = await createElevenLabsClient();
    if (!el) {
      res.json({
        configured: false,
        voices: VOICE_OPTIONS,
      });
      return;
    }

    try {
      const voices = await listElevenLabsVoices(el);
      res.json({
        configured: true,
        voices: voices.length > 0 ? voices : VOICE_OPTIONS,
      });
    } catch (err) {
      console.error('Error in GET /api/elevenlabs/voices:', err);
      res.json({
        configured: true,
        voices: VOICE_OPTIONS,
        fallback: true,
      });
    }
  });

  app.post('/api/elevenlabs/session', async (req, res) => {
    try {
      const el = await createElevenLabsClient();
      if (!el) {
        res.status(503).json({
          error:
            'ELEVENLABS_API_KEY ontbreekt op de server. Voeg de sleutel toe aan .env.local en probeer opnieuw.',
        });
        return;
      }

      const body = req.body as
        | {
            state?: InterviewState;
            voiceSettings?: Partial<VoiceSettings>;
          }
        | undefined;

      const currentState = body?.state ?? createInitialInterviewState();
      const normalizedVoice = normalizeVoiceSettings(body?.voiceSettings);
      const activeVoice = await resolveWorkingDaveVoice(el);
      const agentId = await ensureBearsBatchElevenLabsAgent(el, activeVoice);
      const [webrtcResult, signedResult] = await Promise.allSettled([
        el.conversationalAi.conversations.getWebrtcToken({ agentId }),
        el.conversationalAi.conversations.getSignedUrl({ agentId }),
      ]);
      const conversationToken =
        webrtcResult.status === 'fulfilled' ? webrtcResult.value.token : undefined;
      const signedUrl =
        signedResult.status === 'fulfilled' ? signedResult.value.signedUrl : undefined;

      if (!conversationToken && !signedUrl) {
        const firstErr =
          signedResult.status === 'rejected'
            ? signedResult.reason
            : webrtcResult.status === 'rejected'
              ? webrtcResult.reason
              : new Error('Kon geen sessietoken of signed URL ophalen.');
        throw firstErr;
      }

      const systemPrompt = buildDutchInterviewerInstruction(currentState, {
        includeTranscript: true,
        voiceSettings: normalizedVoice,
      });
      const firstMessage = buildAgentFirstMessage(currentState);

      res.json({
        conversationToken,
        signedUrl,
        agentId,
        systemPrompt,
        firstMessage,
        asrKeywords: ELEVENLABS_ASR_KEYWORDS,
        ttsConfig: {
          voiceId: activeVoice.voiceId,
          modelId: activeVoice.modelId,
          speed: normalizedVoice.speakingSpeed,
          stability: normalizedVoice.stability,
          similarityBoost: normalizedVoice.similarityBoost,
        },
        voiceName: LOCKED_ELEVENLABS_VOICE_NAME,
      });
    } catch (err) {
      const formatted = formatElevenLabsError(err, 'Kon ElevenLabs-gesprek niet starten');
      console.error('Error in POST /api/elevenlabs/session:', err);
      res.status(formatted.status).json({
        error: formatted.message,
      });
    }
  });

  app.post('/api/interview/turn', async (req, res) => {
    try {
      const { message, state, model } = req.body as {
        message?: string;
        state?: InterviewState;
        model?: string;
      };

      if (!message || !message.trim()) {
        res.status(400).json({ error: 'Bericht mag niet leeg zijn.' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY is nog niet geconfigureerd op de server. Voeg de sleutel toe via Settings > Secrets.',
        });
        return;
      }

      const selectedModel = resolveChatModel(model);
      const currentState = state ?? createInitialInterviewState();
      const systemInstruction = buildDutchInterviewerInstruction(currentState);

      const recentHistory = currentState.transcript
        .filter((t) => t.role !== 'system')
        .slice(-10)
        .map((t) => `${t.role === 'agent' ? 'Jij' : 'Klant'}: ${t.text}`)
        .join('\n');

      const prompt = recentHistory
        ? `Recent gesprek:\n${recentHistory}\n\nNieuwe reactie:\n${message.trim()}\n\nInstructie: Sla alle nieuwe info stil op via de tools. Reageer daarna serieus, nuchter en zakelijk zonder enthousiasme, lof of uitroeptekens, en stel een gerichte vervolgvraag.`
        : `Reactie van de klant: ${message.trim()}`;

      let workingState = currentState;
      const mutations: DossierMutation[] = [];

      const response1 = await ai.models.generateContent({
        model: selectedModel,
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: INTERVIEW_TOOL_DECLARATIONS }],
        },
      });

      const calls = response1.functionCalls ?? [];
      let replyText = (response1.text ?? '').trim();

      if (calls.length > 0) {
        const toolResponses = calls.map((call) => {
          const args = (call.args ?? {}) as Record<string, unknown>;
          const mutationType = call.name as DossierMutation['type'];
          mutations.push({ type: mutationType, args });
          workingState = applyMutationLocally(workingState, mutationType, args);
          return {
            functionResponse: {
              id: call.id,
              name: call.name,
              response: {
                ok: true,
                saved: true,
                activeRequirementId: workingState.activeRequirementId,
              },
            },
          };
        });

        const previousContent = response1.candidates?.[0]?.content;
        if (previousContent) {
          const response2 = await ai.models.generateContent({
            model: selectedModel,
            contents: [
              { role: 'user', parts: [{ text: prompt }] },
              previousContent,
              { role: 'user', parts: toolResponses },
            ],
            config: {
              systemInstruction: buildDutchInterviewerInstruction(workingState),
              tools: [{ functionDeclarations: INTERVIEW_TOOL_DECLARATIONS }],
            },
          });
          if (response2.text?.trim()) {
            replyText = response2.text.trim();
          }
        }
      }

      if (!replyText) {
        replyText = 'Helder. Hoe zit dat bij het volgende stuk verder in elkaar?';
      }

      res.json({
        reply: replyText,
        mutations,
        modelUsed: selectedModel,
      });
    } catch (err) {
      const formatted = formatGeminiError(err, 'Kon geen reactie ophalen van Gemini');
      if (formatted.status === 402) {
        console.warn('Gemini billing/credits notice in /api/interview/turn');
      } else {
        console.error('Error in /api/interview/turn:', err);
      }
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/interview/expand-copy', async (req, res) => {
    try {
      const { bottleName, rawNotes, state } = req.body as {
        bottleName?: string;
        rawNotes?: string;
        state?: InterviewState;
      };

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'GEMINI_API_KEY ontbreekt op de server.',
        });
        return;
      }

      const targetBottle = state?.bottles.find(
        (b) =>
          b.name.toLowerCase() === (bottleName ?? '').toLowerCase() ||
          b.alias?.toLowerCase() === (bottleName ?? '').toLowerCase()
      );

      const prompt = `Schrijf voor de Nederlandse handcrafted liquor webshop "A Bear's Batch" (-Liquor handcrafted by De Beer-, 0,5 L · 19%) exact 4 rijke, onderscheidende Nederlandse alinea's voor de fles "${bottleName ?? 'Expressie'}".
Gebruik uitsluitend feiten en sfeer uit onderstaande gegevens en visuele observaties (verzin geen nepprijzen of verzonnen ingrediënten als die nog open staan):
- Specificatie: ${targetBottle?.volume ?? '0,5 L'} · ${targetBottle?.abv ?? '19%'} · ${targetBottle?.liquidAppearance ?? ''}
- Subtitel: ${targetBottle?.subtitle ?? ''}
- Taste tags: ${targetBottle?.tasteTags.join(', ') ?? ''}
- Waargenomen op etiket: ${targetBottle?.labelObservations ?? ''}
- Etiket-symboliek (klantverhaal): ${targetBottle?.labelSymbolism ?? ''}
- Basis & allergenen: ${targetBottle?.baseSpiritAndAllergens ?? ''}
- Ingrediënten & bereiding: ${targetBottle?.ingredients ?? ''} / ${targetBottle?.distillationMethod ?? ''}
- Smaakmaker: Geur (${targetBottle?.aromaNotes ?? ''}), Smaak (${targetBottle?.palateNotes ?? ''}), Afdronk (${targetBottle?.finishNotes ?? ''})
- Serveeradvies: ${targetBottle?.servingGlass ?? ''} · ${targetBottle?.occasionMoment ?? ''} · ${targetBottle?.pairingTips ?? ''}
- Extra notities: ${rawNotes ?? ''}

Geef uitsluitend de 4 alinea's terug als JSON-array van 4 strings.`;

      const result = await ai.models.generateContent({
        model: 'gemini-4-argon',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
        },
      });

      const rawJson = (result.text ?? '[]').trim();
      let paragraphs: string[] = [];
      try {
        const parsed = JSON.parse(rawJson);
        if (Array.isArray(parsed)) {
          paragraphs = parsed.map((p) => String(p)).filter(Boolean);
        }
      } catch {
        paragraphs = rawJson
          .split(/\n\n+/)
          .map((s) => s.trim())
          .filter(Boolean);
      }

      res.json({ paragraphs });
    } catch (err) {
      const formatted = formatGeminiError(err, 'Kon copy niet uitwerken');
      if (formatted.status === 402) {
        console.warn('Gemini billing/credits notice in /api/interview/expand-copy');
      } else {
        console.error('Error in /api/interview/expand-copy:', err);
      }
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/voice/preview', async (req, res) => {
    try {
      const body = req.body as
        | (Partial<VoiceSettings> & { sampleText?: string })
        | undefined;
      const normalized = normalizeVoiceSettings(body);

      const el = await createElevenLabsClient();
      if (!el) {
        res.status(503).json({
          error: 'ELEVENLABS_API_KEY ontbreekt op de server.',
        });
        return;
      }

      const activeVoice = await resolveWorkingDaveVoice(el);
      const voiceMeta = VOICE_OPTIONS[0];
      const text =
        typeof body?.sampleText === 'string' && body.sampleText.trim().length > 0
          ? body.sampleText.trim().slice(0, 320)
          : voiceMeta.sampleLine;

      const audioStream = await el.textToSpeech.convert(activeVoice.voiceId, {
        text,
        modelId: activeVoice.modelId,
        languageCode: 'nl',
        outputFormat: 'mp3_44100_128',
        voiceSettings: {
          stability: normalized.stability,
          similarityBoost: normalized.similarityBoost,
          speed: normalized.speakingSpeed,
          style: 0,
          useSpeakerBoost: true,
        },
      });

      const reader = audioStream.getReader();
      const chunks: Uint8Array[] = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) chunks.push(value);
      }

      const audioBuffer = Buffer.concat(chunks.map((c) => Buffer.from(c)));
      if (audioBuffer.length === 0) {
        res.status(502).json({
          error: 'Geen stemvoorbeeld ontvangen van ElevenLabs.',
        });
        return;
      }

      res.json({
        audioBase64: audioBuffer.toString('base64'),
        mimeType: 'audio/mpeg',
        voiceId: activeVoice.voiceId,
        modelId: activeVoice.modelId,
        voiceName: LOCKED_ELEVENLABS_VOICE_NAME,
      });
    } catch (err) {
      const formatted = formatElevenLabsError(err, 'Kon ElevenLabs-stemvoorbeeld niet afspelen');
      console.error('Error in /api/voice/preview:', err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/media/image', async (req, res) => {
    try {
      const { prompt, aspectRatio, sourceDataUrl, imageBase64, mimeType } =
        req.body as {
          prompt?: string;
          aspectRatio?: string;
          sourceDataUrl?: string;
          imageBase64?: string;
          mimeType?: string;
        };

      if (!prompt || !prompt.trim()) {
        res.status(400).json({ error: 'Geef een beschrijving op voor de afbeelding.' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({ error: 'GEMINI_API_KEY ontbreekt op de server.' });
        return;
      }

      let inlineSource: { data: string; mimeType: string } | null = null;
      if (sourceDataUrl) {
        const parsed = parseDataUrl(sourceDataUrl);
        if (parsed) {
          inlineSource = { data: parsed.base64, mimeType: parsed.mimeType };
        }
      } else if (imageBase64 && mimeType) {
        inlineSource = { data: imageBase64, mimeType };
      }

      const safeAspect = resolveImageAspectRatio(aspectRatio);
      const parts = inlineSource
        ? [
            { inlineData: inlineSource },
            { text: prompt.trim() },
          ]
        : [{ text: prompt.trim() }];

      const response = await ai.models.generateContent({
        model: 'gemini-nano-banana-2.1',
        contents: { parts },
        config: {
          imageConfig: {
            aspectRatio: safeAspect,
            imageSize: '1K',
          },
        },
      });

      let resultDataUrl = '';
      let resultMimeType = 'image/png';
      let resultText = '';

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          resultMimeType = part.inlineData.mimeType ?? 'image/png';
          resultDataUrl = `data:${resultMimeType};base64,${part.inlineData.data}`;
        } else if (part.text) {
          resultText += part.text;
        }
      }

      if (!resultDataUrl) {
        res.status(502).json({
          error:
            resultText || 'Er is geen afbeelding geretourneerd door het beeldmodel.',
        });
        return;
      }

      res.json({
        dataUrl: resultDataUrl,
        mimeType: resultMimeType,
        aspectRatio: safeAspect,
        text: resultText.trim(),
      });
    } catch (err) {
      console.error('Error in /api/media/image:', err);
      const formatted = formatGeminiError(err, 'Kon afbeelding niet genereren');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/media/video', async (req, res) => {
    try {
      const { prompt, aspectRatio, duration, sourceDataUrl, imageBase64, mimeType } =
        req.body as {
          prompt?: string;
          aspectRatio?: string;
          duration?: string;
          sourceDataUrl?: string;
          imageBase64?: string;
          mimeType?: string;
        };

      if (!prompt || !prompt.trim()) {
        res.status(400).json({ error: 'Geef een beweging- of scènebeschrijving op.' });
        return;
      }

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({ error: 'GEMINI_API_KEY ontbreekt op de server.' });
        return;
      }

      let inlineSource: { data: string; mimeType: string } | null = null;
      if (sourceDataUrl) {
        const parsed = parseDataUrl(sourceDataUrl);
        if (parsed) {
          inlineSource = { data: parsed.base64, mimeType: parsed.mimeType };
        }
      } else if (imageBase64 && mimeType) {
        inlineSource = { data: imageBase64, mimeType };
      }

      const safeAspect = resolveVideoAspectRatio(aspectRatio);
      const safeDuration = duration === '10s' ? '10s' : '6s';

      const interactionInput = inlineSource
        ? [
            {
              type: 'image' as const,
              mime_type: inlineSource.mimeType,
              data: inlineSource.data,
            },
            {
              type: 'text' as const,
              text: prompt.trim(),
            },
          ]
        : prompt.trim();

      const interaction = await ai.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          input: interactionInput,
          background: false,
          store: false,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: safeAspect,
            duration: safeDuration,
          },
        },
        { timeout: 300000 }
      );

      const videoPart = interaction.output_video;
      if (!videoPart?.data && !videoPart?.uri) {
        res.status(502).json({
          error: 'Videomodel heeft geen videobestand opgeleverd.',
        });
        return;
      }

      const outMime = videoPart.mime_type ?? 'video/mp4';
      const dataUrl = videoPart.data
        ? `data:${outMime};base64,${videoPart.data}`
        : undefined;

      res.json({
        dataUrl,
        uri: videoPart.uri,
        mimeType: outMime,
        aspectRatio: safeAspect,
        duration: safeDuration,
      });
    } catch (err) {
      console.error('Error in /api/media/video:', err);
      const formatted = formatGeminiError(err, 'Kon video niet genereren');
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.get('/api/dossier', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const row = await getUserDossier(uid, email);
      res.json({
        dossier: row?.stateJson ?? null,
        updatedAt: row?.updatedAt ?? null,
      });
    } catch (err) {
      console.error('GET /api/dossier failed:', err);
      res.status(500).json({ error: 'Kon opgeslagen dossier niet laden.' });
    }
  });

  app.get('/api/developer/dossier', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const row = await getUserDossier(uid, email);
      const state = (row?.stateJson as InterviewState | undefined) ?? createInitialInterviewState();
      res.json(buildDeveloperJsonExport(state));
    } catch (err) {
      console.error('GET /api/developer/dossier failed:', err);
      res.status(500).json({ error: 'Kon developer-dossier niet ophalen.' });
    }
  });

  app.put('/api/dossier', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const { state } = req.body as { state?: InterviewState };
      if (!state || !Array.isArray(state.requirements) || !Array.isArray(state.bottles)) {
        res.status(400).json({ error: 'Ongeldig dossier-formaat.' });
        return;
      }
      const saved = await saveUserDossier(uid, email, state);
      res.json({ ok: true, updatedAt: saved.updatedAt });
    } catch (err) {
      console.error('PUT /api/dossier failed:', err);
      res.status(500).json({ error: 'Kon dossier niet opslaan.' });
    }
  });

  app.get('/api/dossier/backups', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const backups = await listUserDossierBackups(uid, email);
      res.json({ backups, intervalMinutes: 15 });
    } catch (err) {
      console.error('GET /api/dossier/backups failed:', err);
      res.status(500).json({ error: 'Kon dossier-backups niet ophalen.' });
    }
  });

  app.post('/api/dossier/backups', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const { state, reason } = req.body as {
        state?: InterviewState;
        reason?: BackupTriggerReason;
      };
      if (!state || !Array.isArray(state.requirements) || !Array.isArray(state.bottles)) {
        res.status(400).json({ error: 'Ongeldig dossier-formaat voor backup.' });
        return;
      }
      const safeReason: BackupTriggerReason =
        reason === 'manual' || reason === 'pre_restore' ? reason : 'scheduled';
      const backup = await createUserDossierBackup(uid, email, state, safeReason);
      res.json({ backup });
    } catch (err) {
      console.error('POST /api/dossier/backups failed:', err);
      res.status(500).json({ error: 'Kon dossier-backup niet opslaan.' });
    }
  });

  app.delete('/api/dossier/backups/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const rawId = String(req.params.id ?? '').replace(/^cloud-/, '');
      const backupId = Number(rawId);
      if (!Number.isFinite(backupId)) {
        res.status(400).json({ error: 'Ongeldig backup-ID.' });
        return;
      }
      await deleteUserDossierBackup(uid, email, backupId);
      res.json({ ok: true });
    } catch (err) {
      console.error('DELETE /api/dossier/backups/:id failed:', err);
      res.status(500).json({ error: 'Kon dossier-backup niet verwijderen.' });
    }
  });

  app.get('/api/media', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const assets = await listUserMediaAssets(uid, email);
      res.json({ assets });
    } catch (err) {
      console.error('GET /api/media failed:', err);
      res.status(500).json({ error: 'Kon mediabibliotheek niet ophalen.' });
    }
  });

  app.post('/api/media/save', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const { kind, title, prompt, aspectRatio, mimeType, dataUrl } =
        req.body as {
          kind?: 'image' | 'video';
          title?: string;
          prompt?: string;
          aspectRatio?: string;
          mimeType?: string;
          dataUrl?: string;
        };
      if (
        (kind !== 'image' && kind !== 'video') ||
        !title?.trim() ||
        !prompt?.trim() ||
        !dataUrl?.trim()
      ) {
        res.status(400).json({ error: 'Ontbrekende gegevens om media op te slaan.' });
        return;
      }
      const asset = await createUserMediaAsset(uid, email, {
        kind,
        title: title.trim(),
        prompt: prompt.trim(),
        aspectRatio: aspectRatio ?? '16:9',
        mimeType: mimeType ?? (kind === 'image' ? 'image/png' : 'video/mp4'),
        dataUrl,
      });
      res.json({ asset });
    } catch (err) {
      console.error('POST /api/media/save failed:', err);
      res.status(500).json({ error: 'Kon media-item niet bewaren.' });
    }
  });

  app.delete('/api/media/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const assetId = Number(req.params.id);
      if (!Number.isFinite(assetId)) {
        res.status(400).json({ error: 'Ongeldig media-ID.' });
        return;
      }
      await deleteUserMediaAsset(uid, email, assetId);
      res.json({ ok: true });
    } catch (err) {
      console.error('DELETE /api/media/:id failed:', err);
      res.status(500).json({ error: 'Kon media-item niet verwijderen.' });
    }
  });

  return app;
}

export function applyMutationLocally(
  state: InterviewState,
  type: DossierMutation['type'],
  args: Record<string, unknown>
): InterviewState {
  if (type === 'focus_requirement' && typeof args.requirementId === 'string') {
    return { ...state, activeRequirementId: args.requirementId };
  }

  if (type === 'update_requirement' && typeof args.requirementId === 'string') {
    return applyRequirementUpdate(state, {
      requirementId: args.requirementId,
      status: args.status as RequirementStatus | undefined,
      capturedAnswer: typeof args.capturedAnswer === 'string' ? args.capturedAnswer : undefined,
      clarificationNote:
        typeof args.clarificationNote === 'string' ? args.clarificationNote : undefined,
      appendAnswer: Boolean(args.appendAnswer),
    });
  }

  if (type === 'update_bottle_profile' && typeof args.bottleName === 'string') {
    return applyBottleUpdate(state, args.bottleName, {
      subtitle: typeof args.subtitle === 'string' ? args.subtitle : undefined,
      tasteTags: Array.isArray(args.tasteTags)
        ? args.tasteTags.map((t) => String(t))
        : undefined,
      storyParagraphs: Array.isArray(args.storyParagraphs)
        ? args.storyParagraphs.map((p) => String(p))
        : undefined,
      labelSymbolism:
        typeof args.labelSymbolism === 'string' ? args.labelSymbolism : undefined,
      baseSpiritAndAllergens:
        typeof args.baseSpiritAndAllergens === 'string'
          ? args.baseSpiritAndAllergens
          : undefined,
      liquidAppearance:
        typeof args.liquidAppearance === 'string' ? args.liquidAppearance : undefined,
      ingredients: typeof args.ingredients === 'string' ? args.ingredients : undefined,
      distillationMethod:
        typeof args.distillationMethod === 'string' ? args.distillationMethod : undefined,
      aromaNotes: typeof args.aromaNotes === 'string' ? args.aromaNotes : undefined,
      palateNotes: typeof args.palateNotes === 'string' ? args.palateNotes : undefined,
      finishNotes: typeof args.finishNotes === 'string' ? args.finishNotes : undefined,
      flavorProfileSummary:
        typeof args.flavorProfileSummary === 'string'
          ? args.flavorProfileSummary
          : undefined,
      servingGlass: typeof args.servingGlass === 'string' ? args.servingGlass : undefined,
      occasionMoment:
        typeof args.occasionMoment === 'string' ? args.occasionMoment : undefined,
      pairingTips: typeof args.pairingTips === 'string' ? args.pairingTips : undefined,
    });
  }

  if (type === 'update_logistics_spec') {
    return applyLogisticsUpdate(state, {
      tastingSetsOffered:
        typeof args.tastingSetsOffered === 'string' ? args.tastingSetsOffered : undefined,
      bottleAndPackagingSpec:
        typeof args.bottleAndPackagingSpec === 'string'
          ? args.bottleAndPackagingSpec
          : undefined,
      paymentProvider:
        args.paymentProvider === 'Mollie' ||
        args.paymentProvider === 'Stripe' ||
        args.paymentProvider === 'Nog te bepalen'
          ? args.paymentProvider
          : undefined,
      paymentAccountReady:
        typeof args.paymentAccountReady === 'boolean'
          ? args.paymentAccountReady
          : undefined,
      paymentHandoverNote:
        typeof args.paymentHandoverNote === 'string'
          ? args.paymentHandoverNote
          : undefined,
      shippingCostStandard:
        typeof args.shippingCostStandard === 'string'
          ? args.shippingCostStandard
          : undefined,
      freeShippingThreshold:
        typeof args.freeShippingThreshold === 'string'
          ? args.freeShippingThreshold
          : undefined,
      deliveryTimeframe:
        typeof args.deliveryTimeframe === 'string' ? args.deliveryTimeframe : undefined,
      postNlReady: typeof args.postNlReady === 'boolean' ? args.postNlReady : undefined,
      dhlReady: typeof args.dhlReady === 'boolean' ? args.dhlReady : undefined,
      carrierHandoverNote:
        typeof args.carrierHandoverNote === 'string'
          ? args.carrierHandoverNote
          : undefined,
    });
  }

  if (type === 'add_annotation' && typeof args.content === 'string') {
    const kindVal = args.kind;
    const kind: AnnotationKind =
      kindVal === 'clarification' ||
      kindVal === 'storyline' ||
      kindVal === 'dev_action'
        ? kindVal
        : 'insight';
    return applyAnnotationAdd(state, {
      kind,
      topic: typeof args.topic === 'string' ? args.topic : 'Algemeen',
      content: args.content,
      linkedRequirementId:
        typeof args.linkedRequirementId === 'string'
          ? args.linkedRequirementId
          : undefined,
    });
  }

  if (type === 'upsert_storyline' && typeof args.subject === 'string') {
    return applyStorylineUpsert(state, {
      subject: args.subject,
      narrativeHook:
        typeof args.narrativeHook === 'string' ? args.narrativeHook : undefined,
      keyThemes: Array.isArray(args.keyThemes)
        ? args.keyThemes.map((t) => String(t))
        : undefined,
      draftParagraphs: Array.isArray(args.draftParagraphs)
        ? args.draftParagraphs.map((p) => String(p))
        : undefined,
    });
  }

  return state;
}

export function formatGeminiError(
  err: unknown,
  fallbackPrefix: string
): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : 'Onbekende fout';

  if (
    raw.includes('"code":402') ||
    raw.includes('RESOURCE_EXHAUSTED') ||
    raw.toLowerCase().includes('prepayment credits are depleted')
  ) {
    return {
      status: 402,
      message:
        'De gekoppelde Gemini API-credits of het vooruitbetaalde tegoed zijn opgebruikt. Controleer de facturatie in Google AI Studio en probeer het daarna opnieuw.',
    };
  }

  try {
    const parsed = JSON.parse(raw) as {
      error?: { code?: number; message?: string };
    };
    if (parsed?.error?.message) {
      const code = parsed.error.code;
      return {
        status: code && code >= 400 && code < 600 ? code : 500,
        message: `${fallbackPrefix}: ${parsed.error.message}`,
      };
    }
  } catch {
    // Not raw JSON
  }

  return {
    status: 500,
    message: `${fallbackPrefix}: ${raw}`,
  };
}
