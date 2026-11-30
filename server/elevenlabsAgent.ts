import type { ElevenLabs, ElevenLabsClient } from '@elevenlabs/elevenlabs-js';
import type { ElevenLabsVoiceOption, InterviewState } from '../src/types/interview.ts';
import {
  createInitialInterviewState,
  LOCKED_ELEVENLABS_VOICE_ID,
  VOICE_OPTIONS,
} from '../src/utils/dossierEngine.ts';
import { buildDutchInterviewerInstruction } from './interviewAgent.ts';

export const ELEVENLABS_AGENT_NAME = "A Bear's Batch Product-Interviewer";

export const ELEVENLABS_ASR_KEYWORDS: string[] = [
  "A Bear's Batch",
  'De Beer',
  'handcrafted liquor',
  'Colkina',
  'Epilos',
  'Elipso',
  'Floreta',
  'Fragaki',
  'Haktiri',
  'Palmusa',
  'Silkimi',
  'Teposo',
  'maceratie',
  'Smaakmaker',
  'proefset',
  'Mollie',
  'Stripe',
  'PostNL',
  'DHL',
];

export const FALLBACK_WORKING_DAVE_VOICE_ID = 'svbwrxqlv89QWnaAW0fU';
export const ELEVENLABS_DEFAULT_TTS_MODEL: ElevenLabs.TtsConversationalModel = 'eleven_v4';
const AGENT_CONFIG_VERSION = 'v3-webrtc-reliable-stt';

let cachedAgentId: string | null = null;
let cachedAgentVoiceKey: string | null = null;
let cachedResolvedVoice: {
  voiceId: string;
  modelId: ElevenLabs.TtsConversationalModel;
  expiresAt: number;
} | null = null;

let cachedElevenLabsClientCtor: (new () => ElevenLabsClient) | null = null;

export function isElevenLabsConfigured(): boolean {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  return Boolean(apiKey && apiKey.trim() !== '');
}

export async function createElevenLabsClient(): Promise<ElevenLabsClient | null> {
  if (!isElevenLabsConfigured()) {
    return null;
  }
  if (!cachedElevenLabsClientCtor) {
    const mod = await import('@elevenlabs/elevenlabs-js');
    cachedElevenLabsClientCtor = mod.ElevenLabsClient;
  }
  return new cachedElevenLabsClientCtor();
}

export const ELEVENLABS_CLIENT_TOOLS: ElevenLabs.PromptAgentApiModelOutputToolsItem[] = [
  {
    type: 'client',
    name: 'update_requirement',
    description:
      'Slaat een vastgelegd antwoord, statuswijziging of openstaande verduidelijkingsvraag op voor een specifiek dossier-onderdeel uit het interview.',
    expectsResponse: true,
    responseTimeoutSecs: 10,
    parameters: {
      type: 'object',
      required: ['requirementId', 'status'],
      properties: {
        requirementId: {
          type: 'string',
          description:
            'Het ID van het dossier-onderdeel, bijv. req-brand-origin, req-brand-vision-5yr, req-brand-colors, req-naming-story, req-label-artwork, req-ingredients-distillation, req-subtitles-tags, req-bottle-paragraphs, req-tasting-maker, req-serving-pairings, req-tasting-sets-packaging, req-payment-provider, req-shipping-rules, req-carrier-apis.',
        },
        status: {
          type: 'string',
          description: "Status van de eis: 'open', 'needs_clarification', of 'completed'.",
        },
        capturedAnswer: {
          type: 'string',
          description: 'Heldere, gestructureerde samenvatting van het antwoord van de klant in het Nederlands.',
        },
        clarificationNote: {
          type: 'string',
          description: 'Eventuele openstaande vraag of actiepunt voor klant/developer als nog iets ontbreekt.',
        },
        appendAnswer: {
          type: 'boolean',
          description: 'Zet op true om aan te vullen op het bestaande antwoord in plaats van te overschrijven.',
        },
      },
    },
  },
  {
    type: 'client',
    name: 'update_bottle_profile',
    description:
      'Werkt het flesprofiel bij voor één van de 8 flessen (Colkina, Epilos/Elipso, Floreta, Fragaki, Haktiri, Palmusa, Silkimi, Teposo) met subtitel, taste tags, verhaal-alinea’s, etiket-symboliek, basisspiritus/allergenen, ingrediënten, bereiding, Smaakmaker (geur, smaak, afdronk) en serveertips.',
    expectsResponse: true,
    responseTimeoutSecs: 10,
    parameters: {
      type: 'object',
      required: ['bottleName'],
      properties: {
        bottleName: {
          type: 'string',
          description:
            "Naam van de fles: 'Colkina', 'Epilos' (of 'Elipso'), 'Floreta', 'Fragaki', 'Haktiri', 'Palmusa', 'Silkimi' of 'Teposo'.",
        },
        subtitle: {
          type: 'string',
          description: 'Krachtige, onderscheidende subtitel onder de flesnaam.',
        },
        tasteTags: {
          type: 'array',
          description:
            "Kies relevante tags uit: 'Vol', 'Donker', 'Krachtig', 'Zacht', 'Fruitig', 'Tropisch', 'Bloemig', 'Kruidig', 'Friszuur', 'Zoet', 'Romig'.",
          items: {
            type: 'string',
            description: 'Een enkele smaak-tag in het Nederlands.',
          },
        },
        storyParagraphs: {
          type: 'array',
          description: 'Minimaal 3 tot 4 verhalende alinea’s tekst over achtergrond en beleving van deze fles.',
          items: {
            type: 'string',
            description: 'Één volledige verhaallijn-alinea over deze fles.',
          },
        },
        labelSymbolism: {
          type: 'string',
          description: 'Hoe de etiket-illustratie het thema en verhaal van deze fles verbeeldt.',
        },
        baseSpiritAndAllergens: {
          type: 'string',
          description: 'Alcoholbasis/drager (bijv. granenspirit, rum, roombasis), allergenen en houdbaarheid.',
        },
        liquidAppearance: {
          type: 'string',
          description: 'Kleur en helderheid/troebelheid van de vloeistof.',
        },
        ingredients: {
          type: 'string',
          description: 'Concrete ingrediëntenlijst (vruchten, kruiden, specerijen, suikers, room).',
        },
        distillationMethod: {
          type: 'string',
          description: 'Bereidingswijze: maceratie, extractie, blending, vatrijping of filtering.',
        },
        aromaNotes: {
          type: 'string',
          description: 'Smaakmaker — beschrijving van de geur (neus).',
        },
        palateNotes: {
          type: 'string',
          description: 'Smaakmaker — beschrijving van de smaak en textuur (palet).',
        },
        finishNotes: {
          type: 'string',
          description: 'Smaakmaker — beschrijving van de afdronk.',
        },
        flavorProfileSummary: {
          type: 'string',
          description: 'Overkoepelend smaakprofiel en karakter.',
        },
        servingGlass: {
          type: 'string',
          description: 'Aanbevolen glaswerk en schenktemperatuur.',
        },
        occasionMoment: {
          type: 'string',
          description: 'Ideale gelegenheid of drinkmoment.',
        },
        pairingTips: {
          type: 'string',
          description: 'Serveer-, mix- en combinatietips (gerechten, cocktails, ijs).',
        },
      },
    },
  },
  {
    type: 'client',
    name: 'update_logistics_spec',
    description:
      'Slaat concrete afspraken op over proefsets, verpakking, betaalprovider (Mollie of Stripe), verzendkosten, gratis-drempel, levertijden en PostNL/DHL API-gereedheid.',
    expectsResponse: true,
    responseTimeoutSecs: 10,
    parameters: {
      type: 'object',
      properties: {
        tastingSetsOffered: {
          type: 'string',
          description: 'Welke proefsets of tasting flights worden aangeboden.',
        },
        bottleAndPackagingSpec: {
          type: 'string',
          description: 'Flesformaat (0,5 L, 19%), sluiting, doos of geschenkverpakking.',
        },
        paymentProvider: {
          type: 'string',
          description: "'Mollie', 'Stripe', of 'Nog te bepalen'",
        },
        paymentAccountReady: {
          type: 'boolean',
          description: 'Of het betaalaccount al actief en gereed is.',
        },
        paymentHandoverNote: {
          type: 'string',
          description: 'Toelichting rondom betaalmethoden zoals iDEAL of creditcard.',
        },
        shippingCostStandard: {
          type: 'string',
          description: 'Standaard verzendtarief.',
        },
        freeShippingThreshold: {
          type: 'string',
          description: 'Bestelbedrag vanaf waar verzending gratis is.',
        },
        deliveryTimeframe: {
          type: 'string',
          description: 'Belangrijkste levertijd-afspraak.',
        },
        postNlReady: {
          type: 'boolean',
          description: 'Of PostNL zakelijk / API beschikbaar is.',
        },
        dhlReady: {
          type: 'boolean',
          description: 'Of DHL zakelijk / API beschikbaar is.',
        },
        carrierHandoverNote: {
          type: 'string',
          description: 'Extra vervoerders- of leeftijdscheck-afspraken.',
        },
      },
    },
  },
  {
    type: 'client',
    name: 'focus_requirement',
    description:
      'Verplaatst de focus in de interface naar het volgende of gevraagde dossier-onderdeel zodat de klant ziet waar het gesprek nu over gaat.',
    expectsResponse: true,
    responseTimeoutSecs: 10,
    parameters: {
      type: 'object',
      required: ['requirementId'],
      properties: {
        requirementId: {
          type: 'string',
          description: 'Het ID van het dossier-onderdeel waarop gefocust moet worden.',
        },
      },
    },
  },
  {
    type: 'client',
    name: 'add_annotation',
    description:
      'Slaat op de achtergrond een beknopte developer-annotatie, verduidelijkingspunt of directe quote op uit het gesprek zonder de klant hiermee lastig te vallen.',
    expectsResponse: true,
    responseTimeoutSecs: 10,
    parameters: {
      type: 'object',
      required: ['kind', 'topic', 'content'],
      properties: {
        kind: {
          type: 'string',
          description: "Type annotatie: 'insight', 'clarification', 'storyline', of 'dev_action'.",
        },
        topic: {
          type: 'string',
          description: 'Kort onderwerp waar deze notitie bij hoort (bijv. Fragaki etiket, Silkimi allergenen of Mollie).',
        },
        content: {
          type: 'string',
          description: 'Concrete, heldere aantekening voor het productdossier.',
        },
        linkedRequirementId: {
          type: 'string',
          description: 'Optioneel gekoppeld onderwerp-ID.',
        },
      },
    },
  },
  {
    type: 'client',
    name: 'upsert_storyline',
    description:
      "Bouwt of verrijkt op de achtergrond een verhaallijn voor A Bear's Batch of voor één van de acht flessen (Colkina, Epilos, Floreta, Fragaki, Haktiri, Palmusa, Silkimi, Teposo).",
    expectsResponse: true,
    responseTimeoutSecs: 10,
    parameters: {
      type: 'object',
      required: ['subject'],
      properties: {
        subject: {
          type: 'string',
          description:
            "Onderwerp van de verhaallijn, bijv. 'A Bear\\'s Batch Merkverhaal', 'Colkina', 'Epilos', 'Floreta', 'Fragaki', 'Haktiri', 'Palmusa', 'Silkimi' of 'Teposo'.",
        },
        narrativeHook: {
          type: 'string',
          description: 'De centrale verhaalkern of het emotionele haakje in één krachtige zin.',
        },
        keyThemes: {
          type: 'array',
          description: 'Kernwoorden of terugkerende motieven uit het gesprek.',
          items: {
            type: 'string',
            description: 'Een enkel kernwoord of terugkerend thema.',
          },
        },
        draftParagraphs: {
          type: 'array',
          description: 'Uitgewerkte alinea’s (3 tot 4) voor de webshop zodra er genoeg detail is.',
          items: {
            type: 'string',
            description: 'Één uitgewerkte alinea voor het merk- of flesverhaal.',
          },
        },
      },
    },
  },
];

export function buildAgentFirstMessage(state: InterviewState): string {
  const activeReq =
    state.requirements.find((r) => r.id === state.activeRequirementId) ??
    state.requirements[0];

  if (!activeReq || activeReq.id === 'req-brand-origin') {
    return "Goedendag. Op alle acht flessen van A Bear's Batch staat Liquor handcrafted by De Beer, negentien procent alcohol. Laten we bij de kern beginnen: wat ontbrak er in bestaande likeuren waardoor je dit zelf bent gaan maken?";
  }

  return `Goedendag. We pakken direct ${activeReq.title} op. Wat moet daar concreet over vastliggen voor de webshop?`;
}

function buildAgentConfigPayload(
  defaultPrompt: string,
  firstMessage: string,
  voiceId: string = LOCKED_ELEVENLABS_VOICE_ID,
  modelId: ElevenLabs.TtsConversationalModel = ELEVENLABS_DEFAULT_TTS_MODEL
): {
  name: string;
  conversationConfig: ElevenLabs.ConversationalConfig;
  platformSettings: ElevenLabs.AgentPlatformSettingsRequestModel;
} {
  return {
    name: ELEVENLABS_AGENT_NAME,
    conversationConfig: {
      agent: {
        firstMessage,
        language: 'nl',
        prompt: {
          prompt: defaultPrompt,
          llm: 'gemini-3.5-flash',
          temperature: 0.35,
          tools: ELEVENLABS_CLIENT_TOOLS,
        },
      },
      tts: {
        voiceId,
        modelId,
        expressiveMode: false,
        stability: 0.82,
        similarityBoost: 0.88,
        speed: 0.86,
      },
      asr: {
        quality: 'high',
        provider: 'scribe_realtime',
        keywords: ELEVENLABS_ASR_KEYWORDS,
        userInputAudioFormat: 'pcm_16000',
      },
      turn: {
        turnTimeout: 12,
        turnEagerness: 'normal',
        silenceEndCallTimeout: -1,
        retranscribeOnTurnTimeout: true,
        transcribeOnDisabledInterruptions: true,
        turnModel: 'turn_v3',
      },
    },
    platformSettings: {
      auth: {
        enableAuth: true,
      },
      overrides: {
        conversationConfigOverride: {
          agent: {
            firstMessage: true,
            language: true,
            prompt: {
              prompt: true,
            },
          },
          tts: {
            voiceId: true,
            modelId: true,
            stability: true,
            speed: true,
            similarityBoost: true,
          },
          asr: {
            keywords: true,
          },
        },
      },
      widget: {
        micMutingEnabled: true,
        transcriptEnabled: true,
      },
    },
  };
}

export function resolvePreferredTtsModel(
  voice: VoiceUsabilityInput
): ElevenLabs.TtsConversationalModel {
  const highQuality = new Set(voice.highQualityBaseModelIds ?? []);
  const ftState = voice.fineTuning?.state ?? {};

  const isFineTunedFor = (model: string): boolean =>
    ftState[model] === 'fine_tuned' || highQuality.has(model);

  const preferredOrder: ElevenLabs.TtsConversationalModel[] = [
    'eleven_v4',
    'eleven_v4_turbo',
    'eleven_multilingual_v2',
    'eleven_flash_v2_5',
  ];

  for (const candidate of preferredOrder) {
    if (isFineTunedFor(candidate)) {
      return candidate;
    }
  }

  return voice.category === 'professional' ? ELEVENLABS_DEFAULT_TTS_MODEL : 'eleven_flash_v2_5';
}

export async function resolveWorkingDaveVoice(client: ElevenLabsClient): Promise<{
  voiceId: string;
  modelId: ElevenLabs.TtsConversationalModel;
}> {
  const now = Date.now();
  if (cachedResolvedVoice && cachedResolvedVoice.expiresAt > now) {
    return {
      voiceId: cachedResolvedVoice.voiceId,
      modelId: cachedResolvedVoice.modelId,
    };
  }

  try {
    const primary = await client.voices.get(LOCKED_ELEVENLABS_VOICE_ID);
    if (isUsableElevenLabsVoice(primary)) {
      const resolved = {
        voiceId: primary.voiceId || LOCKED_ELEVENLABS_VOICE_ID,
        modelId: resolvePreferredTtsModel(primary),
      };
      cachedResolvedVoice = { ...resolved, expiresAt: now + 60_000 };
      return resolved;
    }
  } catch {
    // Primary D.A.V.E. PVC not directly usable; check working D.A.V.E. clone below
  }

  let resolved: { voiceId: string; modelId: ElevenLabs.TtsConversationalModel } = {
    voiceId: FALLBACK_WORKING_DAVE_VOICE_ID,
    modelId: 'eleven_flash_v2_5',
  };

  try {
    const all = await client.voices.getAll();
    const daveCandidates = (all.voices ?? []).filter((v) => {
      const normalized = (v.name ?? '').toLowerCase().replace(/[^a-z]/g, '');
      return normalized === 'dave' && isUsableElevenLabsVoice(v);
    });
    const preferred =
      daveCandidates.find((v) => v.voiceId === FALLBACK_WORKING_DAVE_VOICE_ID) ??
      daveCandidates[0];
    if (preferred?.voiceId) {
      resolved = {
        voiceId: preferred.voiceId,
        modelId: resolvePreferredTtsModel(preferred),
      };
    }
  } catch {
    // keep fallback
  }

  cachedResolvedVoice = { ...resolved, expiresAt: now + 60_000 };
  return resolved;
}

export async function resolveWorkingDaveVoiceId(
  client: ElevenLabsClient
): Promise<string> {
  const resolved = await resolveWorkingDaveVoice(client);
  return resolved.voiceId;
}

export async function ensureBearsBatchElevenLabsAgent(
  client: ElevenLabsClient,
  voiceOverride?: { voiceId: string; modelId: ElevenLabs.TtsConversationalModel } | string
): Promise<string> {
  const resolved =
    typeof voiceOverride === 'string'
      ? { voiceId: voiceOverride, modelId: ELEVENLABS_DEFAULT_TTS_MODEL }
      : voiceOverride ?? (await resolveWorkingDaveVoice(client));
  const voiceKey = `${resolved.voiceId}:${resolved.modelId}:${AGENT_CONFIG_VERSION}`;

  const envId = process.env.ELEVENLABS_AGENT_ID?.trim();
  if (envId) {
    cachedAgentId = envId;
    cachedAgentVoiceKey = voiceKey;
    return envId;
  }
  if (cachedAgentId && cachedAgentVoiceKey === voiceKey) {
    return cachedAgentId;
  }

  const listResult = await client.conversationalAi.agents.list({
    search: ELEVENLABS_AGENT_NAME,
  });
  const existing = listResult.agents?.find(
    (a) => a.name.trim().toLowerCase() === ELEVENLABS_AGENT_NAME.toLowerCase()
  );

  const initial = createInitialInterviewState();
  const payload = buildAgentConfigPayload(
    buildDutchInterviewerInstruction(initial, { includeTranscript: false }),
    buildAgentFirstMessage(initial),
    resolved.voiceId,
    resolved.modelId
  );

  if (existing?.agentId) {
    await client.conversationalAi.agents.update(existing.agentId, payload);
    cachedAgentId = existing.agentId;
    cachedAgentVoiceKey = voiceKey;
    return existing.agentId;
  }

  const created = await client.conversationalAi.agents.create(payload);
  cachedAgentId = created.agentId;
  cachedAgentVoiceKey = voiceKey;
  return created.agentId;
}

export interface VoiceUsabilityInput {
  category?: string | null;
  samples?: unknown[] | null;
  highQualityBaseModelIds?: string[] | null;
  fineTuning?: {
    state?: Record<string, string | undefined> | null;
  } | null;
}

export function isUsableElevenLabsVoice(voice: VoiceUsabilityInput): boolean {
  if (voice.category === 'cloned' && Array.isArray(voice.samples) && voice.samples.length === 0) {
    return false;
  }
  if (voice.category !== 'professional') {
    return true;
  }

  const models = voice.highQualityBaseModelIds ?? [];
  if (models.length > 0) {
    return true;
  }

  const states = Object.values(voice.fineTuning?.state ?? {});
  return states.some((s) => s === 'fine_tuned' || s === 'delayed');
}

export function extractElevenLabsErrorInfo(err: unknown): {
  statusCode?: number;
  detailStatus?: string;
  detailMessage?: string;
} {
  const errObj = err as {
    statusCode?: number;
    body?: { detail?: { status?: string; message?: string } | string };
    message?: string;
  };
  const statusCode = typeof errObj?.statusCode === 'number' ? errObj.statusCode : undefined;
  const bodyDetail = errObj?.body?.detail;
  let detailStatus =
    typeof bodyDetail === 'object' && bodyDetail !== null ? bodyDetail.status : undefined;
  let detailMessage =
    typeof bodyDetail === 'object' && bodyDetail !== null
      ? bodyDetail.message
      : typeof bodyDetail === 'string'
        ? bodyDetail
        : undefined;

  if (!detailStatus && typeof errObj?.message === 'string') {
    const statusMatch = /"status"\s*:\s*"([^"]+)"/.exec(errObj.message);
    if (statusMatch) detailStatus = statusMatch[1];
    const msgMatch = /"message"\s*:\s*"([^"]+)"/.exec(errObj.message);
    if (msgMatch) detailMessage = msgMatch[1];
  }

  return { statusCode, detailStatus, detailMessage };
}

export function isUnusableVoiceError(err: unknown): boolean {
  const { statusCode, detailStatus, detailMessage } = extractElevenLabsErrorInfo(err);
  if (detailStatus === 'voice_not_fine_tuned' || detailStatus === 'voice_not_found') {
    return true;
  }
  const msg = (detailMessage ?? (err instanceof Error ? err.message : '')).toLowerCase();
  return (
    (statusCode === 400 || statusCode === 404) &&
    (msg.includes('not fine-tuned') ||
      msg.includes('voice_not_fine_tuned') ||
      msg.includes('voice_not_found'))
  );
}

export function formatElevenLabsError(err: unknown, fallbackPrefix: string): {
  status: number;
  message: string;
} {
  const { statusCode, detailStatus, detailMessage } = extractElevenLabsErrorInfo(err);
  if (detailStatus === 'voice_not_fine_tuned') {
    return {
      status: 400,
      message:
        'Stem D.A.V.E. (XO2g9B43jNBCNx5vBRiZ) is nog niet afgerond (fine-tuned) in je ElevenLabs-account en kan door ElevenLabs pas worden afgespeeld zodra fine-tuning is voltooid.',
    };
  }
  if (detailStatus === 'quota_exceeded') {
    return {
      status: 402,
      message:
        'Je ElevenLabs-credits zijn op. Controleer je abonnement of credits in ElevenLabs.',
    };
  }
  if (statusCode === 401 || statusCode === 403) {
    return {
      status: statusCode,
      message: 'ElevenLabs-sleutel is ongeldig of mist rechten voor deze stem.',
    };
  }
  const cleanDetail =
    detailMessage ??
    (err instanceof Error ? err.message.split('\n')[0] : 'Onbekende fout.');
  return {
    status: statusCode && statusCode >= 400 && statusCode < 600 ? statusCode : 502,
    message: `${fallbackPrefix}: ${cleanDetail}`,
  };
}

function formatVoiceCharacter(
  voice: ElevenLabs.Voice,
  fallback?: ElevenLabsVoiceOption
): string {
  if (fallback) return fallback.character;
  const labels = voice.labels ?? {};
  const parts: string[] = [];
  if (labels.descriptive) parts.push(labels.descriptive);
  if (labels.gender === 'female') parts.push('Vrouw');
  else if (labels.gender === 'male') parts.push('Man');
  if (labels.accent === 'flemish') parts.push('Vlaams');
  else if (labels.accent === 'nl-brabantian') parts.push('Brabants');
  else if (labels.language === 'nl') parts.push('NL');
  else if (labels.language) parts.push(labels.language.toUpperCase());

  if (parts.length > 0) return parts.join(' · ');
  return voice.category === 'premade' ? 'Multilingual standaardstem' : 'ElevenLabs stem';
}

export async function listElevenLabsVoices(
  client: ElevenLabsClient
): Promise<ElevenLabsVoiceOption[]> {
  const fallback = VOICE_OPTIONS[0];
  try {
    const activeVoiceId = await resolveWorkingDaveVoiceId(client);
    const voice = await client.voices.get(activeVoiceId);
    const label = voice.name?.trim() || fallback.label;
    return [
      {
        id: voice.voiceId || activeVoiceId,
        label,
        character: formatVoiceCharacter(voice, fallback),
        language: (voice.labels?.language ?? fallback.language).toLowerCase(),
        category: voice.category ?? fallback.category,
        previewUrl: voice.previewUrl ?? undefined,
        sampleLine: fallback.sampleLine,
      },
    ];
  } catch {
    return [fallback];
  }
}
