import { ElevenLabsClient, type ElevenLabs } from '@elevenlabs/elevenlabs-js';
import type { ElevenLabsVoiceOption, InterviewState } from '../src/types/interview';
import {
  createInitialInterviewState,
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

let cachedAgentId: string | null = null;

export function createElevenLabsClient(): ElevenLabsClient | null {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey || apiKey.trim() === '') {
    return null;
  }
  return new ElevenLabsClient();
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
    return "Goedendag! Ik zie op alle acht flessen van A Bear's Batch 'Liquor handcrafted by De Beer' staan en negentien procent alcohol. Neem me eens mee naar het allereerste idee: wat miste je in bestaande likeuren toen je zelf aan de slag ging?";
  }

  return `Goedendag! Laten we direct inhaken op ${activeReq.title}. Wat moet de bezoeker daar als eerste over voelen of weten voor de webshop?`;
}

function buildAgentConfigPayload(
  defaultPrompt: string,
  firstMessage: string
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
          temperature: 0.65,
          tools: ELEVENLABS_CLIENT_TOOLS,
        },
      },
      tts: {
        voiceId: VOICE_OPTIONS[0].id,
        modelId: 'eleven_flash_v2_5',
        stability: 0.45,
        similarityBoost: 0.78,
        speed: 1.0,
      },
      asr: {
        quality: 'high',
        provider: 'scribe_realtime',
        keywords: ELEVENLABS_ASR_KEYWORDS,
        userInputAudioFormat: 'pcm_16000',
      },
      turn: {
        turnTimeout: 8,
        turnEagerness: 'normal',
        silenceEndCallTimeout: -1,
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

export async function ensureBearsBatchElevenLabsAgent(
  client: ElevenLabsClient
): Promise<string> {
  const envId = process.env.ELEVENLABS_AGENT_ID?.trim();
  if (envId) {
    cachedAgentId = envId;
    return envId;
  }
  if (cachedAgentId) {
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
    buildAgentFirstMessage(initial)
  );

  if (existing?.agentId) {
    await client.conversationalAi.agents.update(existing.agentId, payload);
    cachedAgentId = existing.agentId;
    return existing.agentId;
  }

  const created = await client.conversationalAi.agents.create(payload);
  cachedAgentId = created.agentId;
  return created.agentId;
}

const KNOWN_BY_ID = new Map(VOICE_OPTIONS.map((v) => [v.id, v]));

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
  const response = await client.voices.getAll();
  const rawVoices = response.voices ?? [];

  const mapped: ElevenLabsVoiceOption[] = rawVoices
    .filter((v) => {
      const lang = (v.labels?.language ?? '').toLowerCase();
      return (
        lang === 'nl' ||
        KNOWN_BY_ID.has(v.voiceId) ||
        v.category === 'premade' ||
        v.category === 'cloned'
      );
    })
    .map((v) => {
      const fallback = KNOWN_BY_ID.get(v.voiceId);
      const shortName =
        fallback?.label ?? v.name?.split(/\s+[–-]\s+/)[0]?.trim() ?? 'ElevenLabs Stem';
      const lang = (v.labels?.language ?? fallback?.language ?? 'en').toLowerCase();
      return {
        id: v.voiceId,
        label: shortName,
        character: formatVoiceCharacter(v, fallback),
        language: lang,
        category: v.category ?? 'premade',
        previewUrl: v.previewUrl ?? undefined,
        sampleLine:
          fallback?.sampleLine ??
          `Hoi, ik ben ${shortName}. Laten we samen het verhaal achter elke fles van A Bear's Batch scherp vastleggen.`,
      };
    });

  // Sort: Dutch voices first (matching our curated order when available), then international premade
  const curatedOrder = new Map(VOICE_OPTIONS.map((v, idx) => [v.id, idx]));
  mapped.sort((a, b) => {
    const aCurated = curatedOrder.get(a.id);
    const bCurated = curatedOrder.get(b.id);
    if (aCurated !== undefined && bCurated !== undefined) return aCurated - bCurated;
    if (aCurated !== undefined) return -1;
    if (bCurated !== undefined) return 1;

    const aNl = a.language === 'nl' ? 0 : 1;
    const bNl = b.language === 'nl' ? 0 : 1;
    if (aNl !== bNl) return aNl - bNl;

    return a.label.localeCompare(b.label, 'nl');
  });

  // Guarantee unique IDs and limit international tail so selector stays crisp
  const seen = new Set<string>();
  const dutchAndCurated: ElevenLabsVoiceOption[] = [];
  const otherPremade: ElevenLabsVoiceOption[] = [];

  for (const voice of mapped) {
    if (seen.has(voice.id)) continue;
    seen.add(voice.id);
    if (voice.language === 'nl' || curatedOrder.has(voice.id)) {
      dutchAndCurated.push(voice);
    } else if (otherPremade.length < 6) {
      otherPremade.push(voice);
    }
  }

  return [...dutchAndCurated, ...otherPremade];
}
