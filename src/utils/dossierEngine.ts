import {
  AnnotationKind,
  BottleProfile,
  ChatModelTier,
  DeveloperAnnotation,
  InterviewModule,
  InterviewState,
  LogisticsSpec,
  ModuleId,
  ProgressMetrics,
  RequirementItem,
  RequirementStatus,
  StorylineEntry,
  TranscriptTurn,
  VoiceName,
  VoiceSettings,
  VoiceToneStyle,
} from '../types/interview';

import type { ElevenLabsVoiceOption } from '../types/interview';

export type VoiceOptionMeta = ElevenLabsVoiceOption;

export const VOICE_OPTIONS: VoiceOptionMeta[] = [
  {
    id: 'OlBRrVAItyi00MuGMbna',
    label: 'Emma',
    character: 'Kalm, helder & zelfverzekerd (NL)',
    language: 'nl',
    category: 'professional',
    sampleLine:
      "Hoi, ik ben Emma. Op alle acht flessen staat Liquor handcrafted by De Beer — vertel, waar begon jouw batch?",
  },
  {
    id: 'DYfqtQfWhbc1Z0SLiCWw',
    label: 'Thijs',
    character: 'Natuurlijk, gespreksvaardig & scherp (NL)',
    language: 'nl',
    category: 'professional',
    sampleLine:
      "Hoi, ik ben Thijs. Laten we scherp kijken naar wat Fragaki, Silkimi en Teposo uniek maakt.",
  },
  {
    id: '94W4cf0CMSgymY1uoRiX',
    label: 'Noa',
    character: 'Vlot, warm & toegankelijk (NL)',
    language: 'nl',
    category: 'professional',
    sampleLine:
      "Hey, ik ben Noa. Zeg eens eerlijk: waarom kiest een koper voor jullie 19% likeur in plaats van een klassieker?",
  },
  {
    id: '49dczJmfGX7RoeudoOPi',
    label: 'Vincent',
    character: 'Warm, enthousiast & energiek (NL)',
    language: 'nl',
    category: 'professional',
    sampleLine:
      "Hallo, ik ben Vincent. Welk verhaal gaat schuil achter de illustratie op het etiket van Colkina?",
  },
  {
    id: 'tvFp0BgJPrEXGoDhDIA4',
    label: 'Thomas',
    character: 'Rustig, diep & bedachtzaam (NL)',
    language: 'nl',
    category: 'professional',
    sampleLine:
      "Goedendag, ik ben Thomas. Laten we samen de kern van A Bear's Batch scherp op papier krijgen.",
  },
  {
    id: 'XJa38TJgDqYhj5mYbSJA',
    label: 'Bella',
    character: 'Professioneel, vlot & duidelijk (NL)',
    language: 'nl',
    category: 'professional',
    sampleLine:
      "Hoi, ik ben Bella. Welke smaaktonen proef je direct terug bij de eerste slok Floreta?",
  },
  {
    id: 'XWw6BayktH5jsnELw9Bc',
    label: 'Marvin',
    character: 'Informeel, diep & gegrond (NL)',
    language: 'nl',
    category: 'professional',
    sampleLine:
      "Hoi, ik ben Marvin. Hoe combineer je die kruidige ondertoon met zacht fruit in jullie receptuur?",
  },
  {
    id: 'JBFqnCBsd6RMkjVDRZzb',
    label: 'George',
    character: 'Warm, verhalend & klassiek (EN/Multilingual)',
    language: 'en',
    category: 'premade',
    sampleLine:
      "Hallo, ik ben George. Op elke fles staat Liquor handcrafted by De Beer — neem me mee naar het ontstaan.",
  },
];

export interface VoiceTonePresetMeta {
  id: VoiceToneStyle;
  label: string;
  hint: string;
  ttsStyle: string;
  defaultStability: number;
  defaultSimilarityBoost: number;
  promptDirective: string;
}

export const VOICE_TONE_PRESETS: VoiceTonePresetMeta[] = [
  {
    id: 'warm_sharp',
    label: 'Warm & scherp',
    hint: 'Natuurlijke sparringpartner aan tafel',
    ttsStyle: 'Warm, articulate, curious Dutch interviewer',
    defaultStability: 0.45,
    defaultSimilarityBoost: 0.78,
    promptDirective:
      'Spreek warm, menselijk en scherp geïnteresseerd, alsof je samen aan tafel zit te sparren.',
  },
  {
    id: 'calm_deep',
    label: 'Kalm & verdiepend',
    hint: 'Rustig tempo, reflectieve doorvraag',
    ttsStyle: 'Calm, unhurried, thoughtful, warm low-key voice',
    defaultStability: 0.65,
    defaultSimilarityBoost: 0.72,
    promptDirective:
      'Houd een kalm, onthaast tempo aan met korte adempauzes en stel rustige, diepgravende vervolgvragen.',
  },
  {
    id: 'energetic_fast',
    label: 'Energiek & vlot',
    hint: 'Enthousiast, vlot schakelend',
    ttsStyle: 'Upbeat, lively, engaged conversational tone',
    defaultStability: 0.35,
    defaultSimilarityBoost: 0.8,
    promptDirective:
      'Spreek vlot, levendig en energiek, schakel snel door op details en houd vaart in het gesprek.',
  },
  {
    id: 'direct_critical',
    label: 'Direct & kritisch',
    hint: 'No-nonsense, daagt direct uit',
    ttsStyle: 'Crisp, direct, no-nonsense editorial voice',
    defaultStability: 0.55,
    defaultSimilarityBoost: 0.75,
    promptDirective:
      'Wees extra direct, bondig en kritisch zonder omhaal: prik meteen door vage antwoorden heen.',
  },
];

const LEGACY_GEMINI_TO_ELEVENLABS: Record<string, string> = {
  kore: 'OlBRrVAItyi00MuGMbna',
  zephyr: '94W4cf0CMSgymY1uoRiX',
  puck: '49dczJmfGX7RoeudoOPi',
  charon: 'tvFp0BgJPrEXGoDhDIA4',
  fenrir: 'DYfqtQfWhbc1Z0SLiCWw',
};

export const DEFAULT_VOICE_SETTINGS: VoiceSettings = {
  voiceId: 'OlBRrVAItyi00MuGMbna',
  voiceName: 'Emma',
  toneStyle: 'warm_sharp',
  speakingSpeed: 1,
  stability: 0.45,
  similarityBoost: 0.78,
  customPrompt: '',
};

export function resolveVoiceOption(
  voiceIdOrName?: string,
  extraVoices: VoiceOptionMeta[] = []
): VoiceOptionMeta {
  const pool = [...VOICE_OPTIONS, ...extraVoices];
  const raw = voiceIdOrName?.trim() ?? '';
  if (!raw) return VOICE_OPTIONS[0];

  const legacyMappedId = LEGACY_GEMINI_TO_ELEVENLABS[raw.toLowerCase()];
  if (legacyMappedId) {
    return pool.find((v) => v.id === legacyMappedId) ?? VOICE_OPTIONS[0];
  }

  const byId = pool.find((v) => v.id === raw);
  if (byId) return byId;

  const byLabel = pool.find((v) => v.label.toLowerCase() === raw.toLowerCase());
  if (byLabel) return byLabel;

  return VOICE_OPTIONS[0];
}

export function resolveVoiceName(requested?: string): VoiceName {
  return resolveVoiceOption(requested).label;
}

export function resolveVoiceToneStyle(requested?: string): VoiceToneStyle {
  const valid = new Set<VoiceToneStyle>(VOICE_TONE_PRESETS.map((t) => t.id));
  if (requested && valid.has(requested as VoiceToneStyle)) {
    return requested as VoiceToneStyle;
  }
  return 'warm_sharp';
}

export function clampSpeakingSpeed(speed?: number): number {
  if (typeof speed !== 'number' || !Number.isFinite(speed)) return 1;
  return Math.max(0.7, Math.min(1.2, Math.round(speed * 100) / 100));
}

export function clampVoiceStability(stability?: number): number {
  if (typeof stability !== 'number' || !Number.isFinite(stability)) return 0.45;
  return Math.max(0.2, Math.min(0.9, Math.round(stability * 100) / 100));
}

export function clampSimilarityBoost(similarityBoost?: number): number {
  if (typeof similarityBoost !== 'number' || !Number.isFinite(similarityBoost)) return 0.78;
  return Math.max(0.4, Math.min(0.95, Math.round(similarityBoost * 100) / 100));
}

export function normalizeVoiceSettings(
  input?: Partial<VoiceSettings> | null
): VoiceSettings {
  const toneStyle = resolveVoiceToneStyle(input?.toneStyle);
  const toneMeta =
    VOICE_TONE_PRESETS.find((t) => t.id === toneStyle) ?? VOICE_TONE_PRESETS[0];

  let voiceId = typeof input?.voiceId === 'string' ? input.voiceId.trim() : '';
  let voiceName = typeof input?.voiceName === 'string' ? input.voiceName.trim() : '';

  if (voiceId && !LEGACY_GEMINI_TO_ELEVENLABS[voiceId.toLowerCase()]) {
    const knownById = VOICE_OPTIONS.find((v) => v.id === voiceId);
    voiceName = voiceName || knownById?.label || DEFAULT_VOICE_SETTINGS.voiceName;
  } else {
    const resolved = resolveVoiceOption(voiceId || voiceName);
    voiceId = resolved.id;
    voiceName = resolved.label;
  }

  return {
    voiceId,
    voiceName,
    toneStyle,
    speakingSpeed: clampSpeakingSpeed(input?.speakingSpeed),
    stability:
      typeof input?.stability === 'number'
        ? clampVoiceStability(input.stability)
        : toneMeta.defaultStability,
    similarityBoost:
      typeof input?.similarityBoost === 'number'
        ? clampSimilarityBoost(input.similarityBoost)
        : toneMeta.defaultSimilarityBoost,
    customPrompt: typeof input?.customPrompt === 'string' ? input.customPrompt.slice(0, 240) : '',
  };
}

export function buildVoiceDeliveryDirective(settings?: Partial<VoiceSettings> | null): string {
  const normalized = normalizeVoiceSettings(settings);
  const preset =
    VOICE_TONE_PRESETS.find((t) => t.id === normalized.toneStyle) ?? VOICE_TONE_PRESETS[0];
  const speedHint =
    normalized.speakingSpeed <= 0.9
      ? 'Spreek iets rustiger en gearticuleerder dan gemiddeld.'
      : normalized.speakingSpeed >= 1.1
        ? 'Spreek lekker vlot en bondig door.'
        : 'Houd een natuurlijk spreektempo aan.';
  const custom = normalized.customPrompt.trim();

  return [
    `STEM & LEVERING (${normalized.voiceName} · ${preset.label}):`,
    `- ${preset.promptDirective}`,
    `- ${speedHint}`,
    custom ? `- Extra voorkeur van de spreker voor jouw stem & stijl: ${custom}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

export const CHAT_MODEL_OPTIONS: {
  id: ChatModelTier;
  label: string;
  description: string;
}[] = [
  {
    id: ChatModelTier.HYDROGEN,
    label: 'Standaard (Hydrogen)',
    description: 'Natuurlijke gesprekken & dossier-opbouw',
  },
  {
    id: ChatModelTier.FLASH_LITE,
    label: 'Snel (Flash Lite)',
    description: 'Snelle verduidelijkingen & korte checkvragen',
  },
  {
    id: ChatModelTier.ARGON,
    label: 'Verhaal & Structuur (Argon)',
    description: 'Uitgebreide productcopy & complexe wensen',
  },
  {
    id: ChatModelTier.CARBON,
    label: 'Diepe Visie (Carbon)',
    description: 'Strategische 5-jarenvisie & architectuur',
  },
];

export function resolveChatModel(requested?: string): ChatModelTier {
  const allowed = new Set<string>(Object.values(ChatModelTier));
  if (requested && allowed.has(requested)) {
    return requested as ChatModelTier;
  }
  return ChatModelTier.HYDROGEN;
}

export const IMAGE_ASPECT_RATIOS = ['1:1', '3:4', '4:3', '16:9', '9:16'] as const;
export type ImageAspectRatio = (typeof IMAGE_ASPECT_RATIOS)[number];

export function resolveImageAspectRatio(requested?: string): ImageAspectRatio {
  if (
    requested &&
    (IMAGE_ASPECT_RATIOS as readonly string[]).includes(requested)
  ) {
    return requested as ImageAspectRatio;
  }
  return '3:4';
}

export const VIDEO_ASPECT_RATIOS = ['16:9', '9:16'] as const;
export type VideoAspectRatio = (typeof VIDEO_ASPECT_RATIOS)[number];

export function resolveVideoAspectRatio(requested?: string): VideoAspectRatio {
  if (requested === '9:16') return '9:16';
  return '16:9';
}

export function parseDataUrl(
  dataUrl: string
): { mimeType: string; base64: string } | null {
  const match = /^data:([^;]+);base64,(.+)$/.exec(dataUrl.trim());
  if (!match) return null;
  return {
    mimeType: match[1],
    base64: match[2],
  };
}

export const AVAILABLE_TASTE_TAGS = [
  'Vol',
  'Donker',
  'Krachtig',
  'Zacht',
  'Fruitig',
  'Tropisch',
  'Bloemig',
  'Kruidig',
  'Friszuur',
  'Zoet',
  'Romig',
] as const;

export const INTERVIEW_MODULES: InterviewModule[] = [
  {
    id: ModuleId.BRAND_VISION,
    order: 1,
    title: 'Merk, Positionering & De Beer',
    subtitle: "Oorsprong, 19% handcrafted liquor by De Beer, merkbelofte en 5-jarenkoers",
  },
  {
    id: ModuleId.BOTTLE_ORIGINS,
    order: 2,
    title: 'Alle 8 Flessen: Herkomst & Receptuur',
    subtitle: 'Colkina, Epilos, Floreta, Fragaki, Haktiri, Palmusa, Silkimi en Teposo',
  },
  {
    id: ModuleId.BOTTLE_COPY_TASTING,
    order: 3,
    title: 'Smaakprofielen, Etiket & Serveeradvies',
    subtitle: 'Subtitels, smaakopbouw, allergenen, 3–4 alinea’s en combinaties',
  },
  {
    id: ModuleId.WEBSHOP_PAYMENTS,
    order: 4,
    title: 'Webshop, Proefsets & Betaling',
    subtitle: 'Prijsstelling 0,5 L, proefsets, verpakking en Mollie of Stripe',
  },
  {
    id: ModuleId.SHIPPING_CARRIERS,
    order: 5,
    title: 'Verzending, PostNL & DHL',
    subtitle: 'Verzendtarieven, gratis-drempel, 18+ check en vervoerderskoppeling',
  },
];

export function createInitialRequirements(): RequirementItem[] {
  return [
    {
      id: 'req-brand-origin',
      moduleId: ModuleId.BRAND_VISION,
      code: '01',
      title: "De Beer & A Bear's Batch (19% Handcrafted Liquor)",
      developerQuestion:
        "Op elke fles staat 'Liquor handcrafted by De Beer' (0,5 L · 19%). Wie is De Beer, wat is de drankbasis achter de lijn, en waarom kiest de drinker voor jullie in plaats van een klassiek likeur- of spiritmerk?",
      whyNeeded:
        'Bepaalt de merkbelofte op de homepage en het Over Ons-verhaal voor bezoekers die het merk nog niet kennen.',
      checklist: [
        "Herkomst en persoonlijk verhaal achter De Beer & A Bear's Batch",
        'Waarom 19% handcrafted liquor in vierkante 0,5 L-flessen',
        'Positionering tussen aperitief, craft likeur en cocktailbasis',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-brand-vision-5yr',
      moduleId: ModuleId.BRAND_VISION,
      code: '02',
      title: '5-Jarenvisie, Prijsklasse & Doelgroep',
      developerQuestion:
        "Waar wil je dat A Bear's Batch over vijf jaar staat qua verkooppunten, nieuwe batches en merkpositie, en welk publiek haalt vandaag de eerste fles in huis?",
      whyNeeded:
        'Stuurt de toon van de webshop, adviesverkoopprijs en doorontwikkeling van de catalogus.',
      checklist: [
        'Kern-doelgroep en drinkmoment (puur, on the rocks, mix of horeca)',
        'Prijspositionering per 0,5 L-fles en groeipad richting 5 jaar',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-brand-colors',
      moduleId: ModuleId.BRAND_VISION,
      code: '03',
      title: 'Visuele Stijl & Etiket-esthetiek op de Webshop',
      developerQuestion:
        'Alle acht flessen delen dezelfde apothekersachtige vierkante fles, zwarte dop en sepia kopergravure-etiketten. Moet de webshop dat ingetogen sepia/ivoor en glaswerk doortrekken, of juist per fleskleur mee-ademen?',
      whyNeeded:
        'Bepaalt kleurstelling, achtergrondcontrasten en productfotografie-kaders.',
      checklist: [
        'Kleurgebruik t.o.v. de sepia etiketten en sprekende likeurkleuren',
        'Typografie en sfeer op product- en overzichtspagina’s',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-naming-story',
      moduleId: ModuleId.BOTTLE_ORIGINS,
      code: '04',
      title: 'Naamgeving & Eigen Karakter van alle 8 Flessen',
      developerQuestion:
        'Waar komen de acht namen vandaan — Colkina, Epilos, Floreta, Fragaki, Haktiri, Palmusa, Silkimi en Teposo — en welk concreet verhaal of herinnering bindt ze aan elkaar?',
      whyNeeded:
        'Geeft elke fles in de shop een geloofwaardige eigen identiteit in plaats van losse smaaklabels.',
      checklist: [
        'Naamherkomst per fles (taal, streek of persoonlijke herinnering)',
        'Wat elke expressie scherp onderscheidt van supermarktlikeuren',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-label-artwork',
      moduleId: ModuleId.BOTTLE_ORIGINS,
      code: '05',
      title: 'Etiket-verhalen & Verborgen Details per Fles',
      developerQuestion:
        'Elk etiket zit vol specifieke aanwijzingen — zoals KIWI ♂/♀ en het hartje in het vat bij Fragaki, de slapende wasbeer bij Silkimi, de ketel boven het kampvuur bij Haktiri, de piramide en sombrero bij Teposo en het hangertje bij Floreta. Welke betekenis zit daarachter?',
      whyNeeded:
        'Maakt detailkaarten, storytelling-secties en hover-verhalen direct gegrond in het echte etiket.',
      checklist: [
        'Betekenis van de specifieke landschappen en symbolen per fles',
        'Details die bezoekers op de website moeten opmerken',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-ingredients-distillation',
      moduleId: ModuleId.BOTTLE_ORIGINS,
      code: '06',
      title: 'Basisspritus, Ingrediënten, Bereiding & Allergenen',
      developerQuestion:
        'Welke alcoholbasis draagt deze 19%-lijn, welke echte vruchten, kruiden of specerijen gaan er in elke fles, en wat moeten we qua allergenen (bijv. Silkimi) en ongefilterd karakter vermelden?',
      whyNeeded:
        'Wettelijk en inhoudelijk essentieel voor ingrediëntenlijsten, allergenen en bewaaradvies.',
      checklist: [
        'Basisspritus en bereidingswijze (maceratie, extractie, blending)',
        'Concrete ingrediënten per fles',
        'Allergenen, bezinksel/schudden en houdbaarheid na openen',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-subtitles-tags',
      moduleId: ModuleId.BOTTLE_COPY_TASTING,
      code: '07',
      title: 'Subtitels & Taste Tags voor alle 8 Flessen',
      developerQuestion:
        'Welke pakkende subtitel hoort onder elke van de acht flessen, en welke taste tags helpen een koper binnen drie seconden kiezen tussen bijvoorbeeld het donkere Epilos, het frisse Fragaki en het romige Silkimi?',
      whyNeeded:
        'Stuurt filteropties, overzichtskaarten en snelle smaakoriëntatie in de webshop.',
      checklist: [
        'Scherpe 1-regelige subtitel per fles',
        '3–5 zuivere taste tags per expressie',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-bottle-paragraphs',
      moduleId: ModuleId.BOTTLE_COPY_TASTING,
      code: '08',
      title: 'Flesverhalen (3–4 Alinea’s per Expressie)',
      developerQuestion:
        'Wat moet een bezoeker in de 3 tot 4 alinea’s per fles écht voelen en leren — van oorsprong en maakwijze tot het precieze moment waarop je de dop eraf draait?',
      whyNeeded:
        'Voedt alle acht productpagina’s met authentieke, onderscheidende copy.',
      checklist: [
        'Verhalende structuur voor alle 8 flessen',
        'Concreet onderscheid per expressie zonder loze bijvoeglijke naamwoorden',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-tasting-maker',
      moduleId: ModuleId.BOTTLE_COPY_TASTING,
      code: '09',
      title: 'Smaakopbouw: Geur, Smaak & Afdronk per Fles',
      developerQuestion:
        'Hoe bouwt elke fles zich op van eerste geur in het glas naar mondgevoel en afdronk — waar zit de zoetheid, waar het zuurtje of bittertje, en hoe droog of vol eindigt hij?',
      whyNeeded:
        'Voedt de smaakvergelijker en het proefnotitieblok op iedere productpagina.',
      checklist: [
        'Geur (neus) per expressie',
        'Smaak & textuur (palet) per expressie',
        'Afdronk & balans zoet/zuur/kruidig',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-serving-pairings',
      moduleId: ModuleId.BOTTLE_COPY_TASTING,
      code: '10',
      title: 'Serveeradvies: Temperatuur, Glaswerk & Combinaties',
      developerQuestion:
        'Drink je ze ijskoud uit de koelkast, op kamertemperatuur of juist met één groot ijsblokje, in een tumbler of likeurglas — en welke mix- of foodcombinaties werken per fles echt?',
      whyNeeded:
        'Geeft kopers direct praktisch schenk- en serveeradvies per expressie.',
      checklist: [
        'Ideale schenktemperatuur en glaswerk per fles',
        'Puur vs. ijs vs. tonic/prosecco/koffie/cocktail-serves',
        'Passende borrel- of dessertcombinaties',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-tasting-sets-packaging',
      moduleId: ModuleId.WEBSHOP_PAYMENTS,
      code: '11',
      title: 'Proefsets, Bundels & Verpakking',
      developerQuestion:
        'Met acht verschillende smaken in het assortiment: bied je miniaturen of een proefset aan om eerst te ontdekken, naast losse 0,5 L-flessen en giftboxes?',
      whyNeeded:
        'Bepaalt productbundels, upsells en verzendgewicht in het catalogusmodel.',
      checklist: [
        'Proefset-samenstelling (bijv. 4x of 8x proefbuisje/miniatuur)',
        'Losse 0,5 L fles vs. duo/trio-voordeel en cadeauverpakking',
        'Beschermende flesverpakking en unboxing-beleving',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-payment-provider',
      moduleId: ModuleId.WEBSHOP_PAYMENTS,
      code: '12',
      title: 'Betaalprovider: Mollie of Stripe',
      developerQuestion:
        'Kies je voor Mollie of Stripe voor iDEAL en kaartbetalingen, is het zakelijke account al geverifieerd (let op alcoholverkoop-acceptatie), en hoe dragen we de sleutels veilig over?',
      whyNeeded:
        'Cruciaal om de checkout live te koppelen; alcoholverkoop vraagt vooraf goedkeuring bij de betaalprovider.',
      checklist: [
        'Keuze Mollie vs. Stripe',
        'Account- en acceptatiestatus voor alcoholische dranken',
        'Veilige overdrachtsmethode voor API-sleutels',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-shipping-rules',
      moduleId: ModuleId.SHIPPING_CARRIERS,
      code: '13',
      title: 'Verzendkosten, Gratis-drempel & Levertijd',
      developerQuestion:
        'Wat rekenen we aan verzendkosten voor een bestelling van één fles versus meerdere flessen, vanaf welk bedrag of aantal is verzending gratis, en binnen welke tijd beloven we levering?',
      whyNeeded:
        'Nodig voor winkelwagenberekening, gratis-verzending-drempel en orderbevestigingen.',
      checklist: [
        'Standaard verzendtarief (NL / BE)',
        'Drempel voor gratis verzending',
        'Belooftijd verzending en snijtijd',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
    {
      id: 'req-carrier-apis',
      moduleId: ModuleId.SHIPPING_CARRIERS,
      code: '14',
      title: 'PostNL & DHL Integratie + 18+ Leeftijdscheck',
      developerQuestion:
        'Zijn er al zakelijke verzendcontracten bij zowel PostNL als DHL, en hoe regelen we de verplichte 18+-leeftijdscheck bij aflevering plus de veilige API-sleuteloverdracht?',
      whyNeeded:
        'Verplicht voor geautomatiseerde labels, Track & Trace en wettelijke 18+-bezorging van 19% liquor.',
      checklist: [
        'PostNL zakelijk contract & API-toegang',
        'DHL zakelijk contract & API-toegang',
        '18+ leeftijdscontrole in checkout en aan de deur',
      ],
      status: RequirementStatus.OPEN,
      capturedAnswer: '',
      clarificationNote: '',
    },
  ];
}

export function createInitialBottles(): BottleProfile[] {
  return [
    {
      id: 'bottle-colkina',
      name: 'Colkina',
      imageUrl: '/assets/aistudio/colkina_73bc57e8.webp',
      volume: '0,5 L',
      abv: '19%',
      category: 'Liquor handcrafted by De Beer',
      liquidAppearance: 'Warm goudgeel tot troebel amber',
      labelObservations:
        'Vruchtenboom met grote gele/oranje hangende vruchten (mango-/citrusachtig), hoog riet/suikerriet en een aarden kruik naast het houten vat, met een hooggelegen kerkje of klooster op een heuveltop aan de horizon.',
      keyQuestions: [
        'Welke vrucht hangt er in de boom links — is dit mango, gele pruim of een citrusvrucht — en hoe komt dat terug in de smaak?',
        'De drank is licht troebel goudgeel: komt dat door vers vruchtensap/pulp of ongefilterde extractie?',
        'Welk verhaal hoort bij dat kerkje/dorp op de heuveltop en waar komt de naam Colkina vandaan?',
      ],
      subtitle: '',
      tasteTags: ['Tropisch', 'Fruitig'],
      storyParagraphs: [],
      labelSymbolism: '',
      ingredients: '',
      distillationMethod: '',
      aromaNotes: '',
      palateNotes: '',
      finishNotes: '',
      flavorProfileSummary: '',
      servingGlass: '',
      occasionMoment: '',
      pairingTips: '',
    },
    {
      id: 'bottle-epilos',
      name: 'Epilos',
      alias: 'Elipso',
      imageUrl: '/assets/aistudio/epilos_ef338fd2.webp',
      volume: '0,5 L',
      abv: '19%',
      category: 'Liquor handcrafted by De Beer',
      liquidAppearance: 'Diep donker mahonie / bijna ondoorzichtig kastanjebruin',
      labelObservations:
        'Braamstruiken vol donkere bessen links, kersen- of donkere vruchtenboom rechts, strak aangelegde plantagebedden en een horizon vol palmbomen.',
      keyQuestions: [
        'Op het etiket staat EPILOS: houden we Epilos als vaste spelling aan in de hele webshop?',
        'Hij oogt verreweg het donkerst van de acht: komt die diepe kleur uit bramen en kersen, of ook uit karamel, koffie, kruiden of donkere rum/whiskey?',
        'Is Epilos droger en voller voor na het eten, of juist rijp en bessenzoet?',
      ],
      subtitle: '',
      tasteTags: ['Vol', 'Donker'],
      storyParagraphs: [],
      labelSymbolism: '',
      ingredients: '',
      distillationMethod: '',
      aromaNotes: '',
      palateNotes: '',
      finishNotes: '',
      flavorProfileSummary: '',
      servingGlass: '',
      occasionMoment: '',
      pairingTips: '',
    },
    {
      id: 'bottle-floreta',
      name: 'Floreta',
      imageUrl: '/assets/aistudio/floreta_8847fc9e.webp',
      volume: '0,5 L',
      abv: '19%',
      category: 'Liquor handcrafted by De Beer',
      liquidAppearance: 'Helder diep robijnrood',
      labelObservations:
        'Mediterraans heuvellandschap met cipressen en villa, donkere bosvruchten links, sinaasappelboom en lavendelvelden rechts, vlinders rondom de beer en een opvallend hangertje op de borst van de beer.',
      keyQuestions: [
        'Vanwaar die felle robijnrode kleur: bloedsinaasappel, rode bes, granaatappel of hibiscus?',
        'Hoe proef je de balans tussen citrus/sinaasappel en die bloemige lavendeltonen zonder dat het zepig wordt?',
        'Waarom draagt de beer juist op Floreta een hangertje en fladderen er vlinders rond het landhuis?',
      ],
      subtitle: '',
      tasteTags: ['Bloemig', 'Fruitig'],
      storyParagraphs: [],
      labelSymbolism: '',
      ingredients: '',
      distillationMethod: '',
      aromaNotes: '',
      palateNotes: '',
      finishNotes: '',
      flavorProfileSummary: '',
      servingGlass: '',
      occasionMoment: '',
      pairingTips: '',
    },
    {
      id: 'bottle-fragaki',
      name: 'Fragaki',
      imageUrl: '/assets/aistudio/fragaki_df7b90a1.webp',
      volume: '0,5 L',
      abv: '19%',
      category: 'Liquor handcrafted by De Beer',
      liquidAppearance: 'Helder warm perzik-abrikoosgoud',
      labelObservations:
        'Aardbeienstruiken en vruchtdragende kiwi-rank met bordje "KIWI ♀" links, bloeiende kiwi-rank met bordje "KIWI ♂" rechts, een duif met twijgje in de lucht en een hartje gekerfd in het eiken vat.',
      keyQuestions: [
        'Fragaki hint naar aardbei (fragola) en kiwi, en het etiket speelt met KIWI ♀, KIWI ♂, een duif en een hartje in het vat: welk liefdes- of ontmoetingsverhaal zit hierachter?',
        'Wat voert de boventoon in het glas: het friszure van de kiwi of het zoete van rijpe aardbei?',
        'Drink je deze vooral ijskoud puur, of zie je dit ook als basis voor een zomerse spritz?',
      ],
      subtitle: '',
      tasteTags: ['Fruitig', 'Friszuur'],
      storyParagraphs: [],
      labelSymbolism: '',
      ingredients: '',
      distillationMethod: '',
      aromaNotes: '',
      palateNotes: '',
      finishNotes: '',
      flavorProfileSummary: '',
      servingGlass: '',
      occasionMoment: '',
      pairingTips: '',
    },
    {
      id: 'bottle-haktiri',
      name: 'Haktiri',
      imageUrl: '/assets/aistudio/haktiri_a01ecbf1.webp',
      volume: '0,5 L',
      abv: '19%',
      category: 'Liquor handcrafted by De Beer',
      liquidAppearance: 'Troebel / ongefilterd karamel-appelgoud',
      labelObservations:
        'Appelboom links, perenboom rechts, hoog in de naaldbossen een kasteel/landhuis en op de voorgrond een kampvuur met driepoot en ketel met bungelende appels erboven.',
      keyQuestions: [
        'Met appelboom, perenboom, landhuis in het dennenbos en een ketel boven het kampvuur: is Haktiri geïnspireerd op gebakken/gekaramelliseerde appel en peer met herfstkruiden?',
        'Hij is zichtbaar troebel als vers geperste cider: hoort daar schudden voor gebruik en eventueel warm serveren bij?',
        'Waar komt de naam Haktiri vandaan en welk moment van het jaar roept hij op?',
      ],
      subtitle: '',
      tasteTags: ['Kruidig', 'Fruitig'],
      storyParagraphs: [],
      labelSymbolism: '',
      ingredients: '',
      distillationMethod: '',
      aromaNotes: '',
      palateNotes: '',
      finishNotes: '',
      flavorProfileSummary: '',
      servingGlass: '',
      occasionMoment: '',
      pairingTips: '',
    },
    {
      id: 'bottle-palmusa',
      name: 'Palmusa',
      imageUrl: '/assets/aistudio/palmusa_8b161975.webp',
      volume: '0,5 L',
      abv: '19%',
      category: 'Liquor handcrafted by De Beer',
      liquidAppearance: 'Diep gebrand amber tot donkere karamel',
      labelObservations:
        'Kokospalmen aan de kust links, een bergwaterval in de jungle en een bananenplant met een tros bananen naast het vat rechts.',
      keyQuestions: [
        'Palmusa verwijst duidelijk naar palm en banaan (Musa), maar de vloeistof is diep gebrand amber — hoe voorkom je dat het een snoepachtige bananensmaak wordt?',
        'Zit er geroosterde kokos, donkere rietsuiker of gerijpte rum-/whiskey-invloed in de basis?',
        'Is dit een tropische nagenieter voor ’s avonds of ook een cocktail-maker?',
      ],
      subtitle: '',
      tasteTags: ['Tropisch', 'Vol'],
      storyParagraphs: [],
      labelSymbolism: '',
      ingredients: '',
      distillationMethod: '',
      aromaNotes: '',
      palateNotes: '',
      finishNotes: '',
      flavorProfileSummary: '',
      servingGlass: '',
      occasionMoment: '',
      pairingTips: '',
    },
    {
      id: 'bottle-silkimi',
      name: 'Silkimi',
      imageUrl: '/assets/aistudio/silkimi_960b657c.webp',
      volume: '0,5 L',
      abv: '19%',
      category: 'Liquor handcrafted by De Beer',
      liquidAppearance: 'Ondoorzichtig romig ivoor / crème',
      labelObservations:
        'Slapende wasbeer op het gras links, cacao-/noten- en specerijenbomen, vanillebloesem en kaneelstokjes onder het vat rechts, glooiende weiden op de achtergrond.',
      keyQuestions: [
        'Silkimi is als enige een echte roomlikeur: gebruik je zuivelroom of een plantaardige basis, en wat betekent dat voor allergenen en houdbaarheid na openen?',
        'Ik zie vanille, kaneel en mogelijk hazelnoot/cacao op het etiket — wat proef je als eerste en hoe zoet of juist kruidig is hij?',
        'Waarom ligt er juist bij Silkimi een slapende wasbeer naast het vat?',
      ],
      subtitle: '',
      tasteTags: ['Romig', 'Zacht'],
      storyParagraphs: [],
      labelSymbolism: '',
      ingredients: '',
      distillationMethod: '',
      aromaNotes: '',
      palateNotes: '',
      finishNotes: '',
      flavorProfileSummary: '',
      servingGlass: '',
      occasionMoment: '',
      pairingTips: '',
    },
    {
      id: 'bottle-teposo',
      name: 'Teposo',
      imageUrl: '/assets/aistudio/teposo_6be3d14e.webp',
      volume: '0,5 L',
      abv: '19%',
      category: 'Liquor handcrafted by De Beer',
      liquidAppearance: 'Warm okergeel / diep honinggoud',
      labelObservations:
        'Midden-Amerikaanse trappiramide voor een bergpiek, saguaro-cactussen en verse ananassen links, een sombrero bovenop het houten vat rechts.',
      keyQuestions: [
        'Piramide, cactussen, ananassen en een sombrero op het vat: draait Teposo om agave/tequila-tonen met ananas of bijvoorbeeld een warme chili-/kruidenprikkel?',
        'Welk contrast wil je in de mond tussen zoet fruit en pit of rook?',
        'Waar komt de naam Teposo vandaan en hoe drink je hem het liefst — puur, op ijs of in een twist op een Margarita?',
      ],
      subtitle: '',
      tasteTags: ['Tropisch', 'Krachtig'],
      storyParagraphs: [],
      labelSymbolism: '',
      ingredients: '',
      distillationMethod: '',
      aromaNotes: '',
      palateNotes: '',
      finishNotes: '',
      flavorProfileSummary: '',
      servingGlass: '',
      occasionMoment: '',
      pairingTips: '',
    },
  ];
}

export function mergeBottlesWithCatalog(existingBottles: BottleProfile[] | undefined): BottleProfile[] {
  const catalog = createInitialBottles();
  if (!Array.isArray(existingBottles) || existingBottles.length === 0) {
    return catalog;
  }

  const byKey = new Map<string, BottleProfile>();
  for (const b of existingBottles) {
    byKey.set(b.id.toLowerCase(), b);
    byKey.set(b.name.toLowerCase(), b);
    if (b.alias) byKey.set(b.alias.toLowerCase(), b);
  }

  const mergedCatalog = catalog.map((canonical) => {
    const existing =
      byKey.get(canonical.id.toLowerCase()) ??
      byKey.get(canonical.name.toLowerCase()) ??
      (canonical.alias ? byKey.get(canonical.alias.toLowerCase()) : undefined);

    if (!existing) return canonical;

    const usesLegacyImage =
      !existing.imageUrl || existing.imageUrl.startsWith('/src/assets/images/');

    return {
      ...canonical,
      ...existing,
      id: canonical.id,
      name: canonical.name,
      alias: canonical.alias ?? existing.alias,
      imageUrl: usesLegacyImage ? canonical.imageUrl : existing.imageUrl,
      volume: existing.volume || canonical.volume,
      abv: existing.abv || canonical.abv,
      category: existing.category || canonical.category,
      liquidAppearance: existing.liquidAppearance || canonical.liquidAppearance,
      labelObservations: existing.labelObservations || canonical.labelObservations,
      keyQuestions:
        existing.keyQuestions && existing.keyQuestions.length > 0
          ? existing.keyQuestions
          : canonical.keyQuestions,
      tasteTags:
        existing.tasteTags && existing.tasteTags.length > 0
          ? existing.tasteTags
          : canonical.tasteTags,
      storyParagraphs: Array.isArray(existing.storyParagraphs)
        ? existing.storyParagraphs
        : [],
    };
  });

  const catalogIds = new Set(mergedCatalog.map((b) => b.id.toLowerCase()));
  const extraCustomBottles = existingBottles.filter(
    (b) =>
      !catalogIds.has(b.id.toLowerCase()) &&
      b.id.toLowerCase() !== 'bottle-elipso' &&
      b.name.toLowerCase() !== 'elipso'
  );

  return [...mergedCatalog, ...extraCustomBottles];
}

export interface BottleIntakeFieldStatus {
  key:
    | 'subtitle'
    | 'labelSymbolism'
    | 'ingredientsOrBase'
    | 'tastingNotes'
    | 'servingTips'
    | 'storyParagraphs';
  label: string;
  targetFieldPrefix: string;
  done: boolean;
}

export interface BottleCompletenessResult {
  filled: number;
  total: number;
  percent: number;
  status: 'open' | 'partial' | 'complete';
  fields: BottleIntakeFieldStatus[];
  missingFields: BottleIntakeFieldStatus[];
}

export function computeBottleCompleteness(bottle: BottleProfile): BottleCompletenessResult {
  const fields: BottleIntakeFieldStatus[] = [
    {
      key: 'subtitle',
      label: 'Subtitel',
      targetFieldPrefix: 'bottle-subtitle',
      done: Boolean(bottle.subtitle.trim()),
    },
    {
      key: 'labelSymbolism',
      label: 'Etiket-symboliek',
      targetFieldPrefix: 'bottle-symbolism',
      done: Boolean(bottle.labelSymbolism.trim()),
    },
    {
      key: 'ingredientsOrBase',
      label: 'Basis & ingrediënten',
      targetFieldPrefix: 'bottle-ingredients',
      done: Boolean(bottle.ingredients.trim() || bottle.baseSpiritAndAllergens?.trim()),
    },
    {
      key: 'tastingNotes',
      label: 'Geur, smaak & afdronk',
      targetFieldPrefix: 'bottle-aroma',
      done: Boolean(
        bottle.aromaNotes.trim() ||
          bottle.palateNotes.trim() ||
          bottle.finishNotes.trim()
      ),
    },
    {
      key: 'servingTips',
      label: 'Serveeradvies',
      targetFieldPrefix: 'bottle-glass',
      done: Boolean(
        bottle.servingGlass.trim() ||
          bottle.occasionMoment.trim() ||
          bottle.pairingTips.trim()
      ),
    },
    {
      key: 'storyParagraphs',
      label: 'Verhaal (3+ alinea’s)',
      targetFieldPrefix: 'bottle-story',
      done: bottle.storyParagraphs.filter((p) => p.trim().length > 0).length >= 3,
    },
  ];

  const filled = fields.filter((f) => f.done).length;
  const total = fields.length;
  const percent = total > 0 ? Math.round((filled / total) * 100) : 0;
  const status: BottleCompletenessResult['status'] =
    filled === 0 ? 'open' : filled === total ? 'complete' : 'partial';

  return {
    filled,
    total,
    percent,
    status,
    fields,
    missingFields: fields.filter((f) => !f.done),
  };
}

export interface OverallBottleIntakeMetrics {
  totalBottles: number;
  completeBottles: number;
  inProgressBottles: number;
  openBottles: number;
  filledFields: number;
  totalFields: number;
  remainingFields: number;
  percent: number;
}

export function computeOverallBottleIntake(
  bottles: BottleProfile[]
): OverallBottleIntakeMetrics {
  let completeBottles = 0;
  let inProgressBottles = 0;
  let openBottles = 0;
  let filledFields = 0;
  let totalFields = 0;

  for (const bottle of bottles) {
    const c = computeBottleCompleteness(bottle);
    filledFields += c.filled;
    totalFields += c.total;
    if (c.status === 'complete') completeBottles += 1;
    else if (c.status === 'partial') inProgressBottles += 1;
    else openBottles += 1;
  }

  return {
    totalBottles: bottles.length,
    completeBottles,
    inProgressBottles,
    openBottles,
    filledFields,
    totalFields,
    remainingFields: Math.max(0, totalFields - filledFields),
    percent: totalFields > 0 ? Math.round((filledFields / totalFields) * 100) : 0,
  };
}

export function createInitialLogistics(): LogisticsSpec {
  return {
    tastingSetsOffered: '',
    bottleAndPackagingSpec: '',
    paymentProvider: 'Nog te bepalen',
    paymentAccountReady: false,
    paymentHandoverNote: '',
    shippingCostStandard: '',
    freeShippingThreshold: '',
    deliveryTimeframe: '',
    postNlReady: false,
    dhlReady: false,
    carrierHandoverNote: '',
  };
}

export const INITIAL_OPENING_QUESTION =
  "Op alle acht flessen staat 'Liquor handcrafted by De Beer', 19% en een halve liter — wie is De Beer eigenlijk, en wat bindt smaken als Fragaki, Silkimi en Teposo onder één merk?";

export function createInitialInterviewState(): InterviewState {
  const requirements = createInitialRequirements();
  return {
    clientName: "Oprichter A Bear's Batch",
    brandName: "A Bear's Batch",
    activeRequirementId: requirements[0].id,
    modules: INTERVIEW_MODULES,
    requirements,
    bottles: createInitialBottles(),
    logistics: createInitialLogistics(),
    annotations: [],
    storylines: [],
    transcript: [
      {
        id: 'turn-welcome',
        role: 'agent',
        mode: 'text',
        timestamp: '09:00',
        linkedRequirementId: requirements[0].id,
        text: INITIAL_OPENING_QUESTION,
      },
    ],
  };
}

export function computeProgressMetrics(state: InterviewState): ProgressMetrics {
  const total = state.requirements.length;
  let completed = 0;
  let needsClarification = 0;
  let open = 0;

  const byModule = {} as ProgressMetrics['byModule'];
  for (const mod of state.modules) {
    byModule[mod.id] = { total: 0, completed: 0, needsClarification: 0, percent: 0 };
  }

  for (const req of state.requirements) {
    const modStats = byModule[req.moduleId];
    if (modStats) modStats.total += 1;

    if (req.status === RequirementStatus.COMPLETED) {
      completed += 1;
      if (modStats) modStats.completed += 1;
    } else if (req.status === RequirementStatus.NEEDS_CLARIFICATION) {
      needsClarification += 1;
      if (modStats) modStats.needsClarification += 1;
    } else {
      open += 1;
    }
  }

  for (const mod of state.modules) {
    const m = byModule[mod.id];
    m.percent = m.total > 0 ? Math.round((m.completed / m.total) * 100) : 0;
  }

  return {
    total,
    completed,
    needsClarification,
    open,
    percentComplete: total > 0 ? Math.round((completed / total) * 100) : 0,
    byModule,
  };
}

export interface RequirementUpdatePayload {
  requirementId: string;
  status?: RequirementStatus;
  capturedAnswer?: string;
  clarificationNote?: string;
  appendAnswer?: boolean;
}

export function applyRequirementUpdate(
  state: InterviewState,
  payload: RequirementUpdatePayload,
  nowLabel = new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
): InterviewState {
  const updatedRequirements = state.requirements.map((item) => {
    if (item.id !== payload.requirementId) return item;
    const nextAnswer =
      payload.capturedAnswer !== undefined
        ? payload.appendAnswer && item.capturedAnswer.trim().length > 0
          ? `${item.capturedAnswer.trim()}\n\n${payload.capturedAnswer.trim()}`
          : payload.capturedAnswer
        : item.capturedAnswer;

    const nextClarification =
      payload.clarificationNote !== undefined
        ? payload.clarificationNote
        : item.clarificationNote;

    const nextStatus = payload.status ?? item.status;

    return {
      ...item,
      status: nextStatus,
      capturedAnswer: nextAnswer,
      clarificationNote: nextClarification,
      updatedAt: nowLabel,
    };
  });

  return {
    ...state,
    requirements: updatedRequirements,
  };
}

export function applyBottleUpdate(
  state: InterviewState,
  bottleIdOrName: string,
  patch: Partial<BottleProfile>
): InterviewState {
  const needle = bottleIdOrName.toLowerCase().trim();
  const matched = state.bottles.some(
    (b) =>
      b.id.toLowerCase() === needle ||
      b.name.toLowerCase() === needle ||
      (b.alias && b.alias.toLowerCase() === needle)
  );

  if (!matched) {
    return state;
  }

  return {
    ...state,
    bottles: state.bottles.map((b) => {
      const isTarget =
        b.id.toLowerCase() === needle ||
        b.name.toLowerCase() === needle ||
        (b.alias && b.alias.toLowerCase() === needle);
      if (!isTarget) return b;
      return {
        ...b,
        ...patch,
        tasteTags: patch.tasteTags ?? b.tasteTags,
        storyParagraphs: patch.storyParagraphs ?? b.storyParagraphs,
      };
    }),
  };
}

export function applyLogisticsUpdate(
  state: InterviewState,
  patch: Partial<LogisticsSpec>
): InterviewState {
  return {
    ...state,
    logistics: {
      ...state.logistics,
      ...patch,
    },
  };
}

export function appendTranscriptTurn(
  state: InterviewState,
  turn: Omit<TranscriptTurn, 'id'>
): InterviewState {
  const id = `turn-${Date.now()}-${state.transcript.length + 1}`;
  return {
    ...state,
    transcript: [...state.transcript, { ...turn, id }],
  };
}

export function updateTranscriptTurnText(
  state: InterviewState,
  turnId: string,
  newText: string
): InterviewState {
  const trimmed = newText.trim();
  if (!trimmed || !turnId) return state;

  const exists = state.transcript.some((t) => t.id === turnId);
  if (!exists) return state;

  return {
    ...state,
    transcript: state.transcript.map((t) =>
      t.id === turnId ? { ...t, text: trimmed } : t
    ),
  };
}

export interface LatestUserTranscriptTarget {
  text: string;
  turnId: string | null;
  isLiveDraft: boolean;
}

export function getLatestUserTranscriptTarget(
  liveInputCaption: string,
  transcript: TranscriptTurn[]
): LatestUserTranscriptTarget | null {
  const liveTrimmed = liveInputCaption.trim();
  if (liveTrimmed) {
    return {
      text: liveTrimmed,
      turnId: null,
      isLiveDraft: true,
    };
  }

  for (let i = transcript.length - 1; i >= 0; i--) {
    const turn = transcript[i];
    if (turn.role === 'client' && turn.text.trim()) {
      return {
        text: turn.text.trim(),
        turnId: turn.id,
        isLiveDraft: false,
      };
    }
  }

  return null;
}

export function filterRequirements(
  items: RequirementItem[],
  statusFilter: RequirementStatus | 'all',
  query: string
): RequirementItem[] {
  const q = query.trim().toLowerCase();
  return items.filter((item) => {
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;
    if (!matchesStatus) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.developerQuestion.toLowerCase().includes(q) ||
      item.capturedAnswer.toLowerCase().includes(q) ||
      item.code.toLowerCase().includes(q)
    );
  });
}

export function applyAnnotationAdd(
  state: InterviewState,
  payload: {
    kind?: AnnotationKind;
    topic: string;
    content: string;
    linkedRequirementId?: string;
  },
  nowLabel = new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
): InterviewState {
  const existing = state.annotations ?? [];
  const trimmedContent = payload.content.trim();
  const trimmedTopic = payload.topic.trim();
  if (!trimmedContent) return state;

  // Avoid duplicate identical notes
  const duplicate = existing.some(
    (a) => a.topic.toLowerCase() === trimmedTopic.toLowerCase() && a.content === trimmedContent
  );
  if (duplicate) return state;

  const entry: DeveloperAnnotation = {
    id: `ann-${Date.now()}-${existing.length + 1}`,
    kind: payload.kind ?? 'insight',
    topic: trimmedTopic || 'Algemeen',
    content: trimmedContent,
    timestamp: nowLabel,
    linkedRequirementId: payload.linkedRequirementId ?? state.activeRequirementId,
  };

  return {
    ...state,
    annotations: [entry, ...existing],
  };
}

export function applyStorylineUpsert(
  state: InterviewState,
  payload: {
    subject: string;
    narrativeHook?: string;
    keyThemes?: string[];
    draftParagraphs?: string[];
  },
  nowLabel = new Date().toLocaleTimeString('nl-NL', { hour: '2-digit', minute: '2-digit' })
): InterviewState {
  const existing = state.storylines ?? [];
  const subjectTrimmed = payload.subject.trim();
  if (!subjectTrimmed) return state;

  const idx = existing.findIndex(
    (s) => s.subject.toLowerCase() === subjectTrimmed.toLowerCase()
  );

  if (idx >= 0) {
    const prev = existing[idx];
    const updated: StorylineEntry = {
      ...prev,
      narrativeHook: payload.narrativeHook?.trim() || prev.narrativeHook,
      keyThemes:
        payload.keyThemes && payload.keyThemes.length > 0
          ? Array.from(new Set([...prev.keyThemes, ...payload.keyThemes]))
          : prev.keyThemes,
      draftParagraphs:
        payload.draftParagraphs && payload.draftParagraphs.length > 0
          ? payload.draftParagraphs
          : prev.draftParagraphs,
      updatedAt: nowLabel,
    };
    const nextList = [...existing];
    nextList[idx] = updated;
    return { ...state, storylines: nextList };
  }

  const created: StorylineEntry = {
    id: `story-${Date.now()}-${existing.length + 1}`,
    subject: subjectTrimmed,
    narrativeHook: payload.narrativeHook?.trim() ?? '',
    keyThemes: payload.keyThemes ?? [],
    draftParagraphs: payload.draftParagraphs ?? [],
    updatedAt: nowLabel,
  };

  return {
    ...state,
    storylines: [...existing, created],
  };
}

export function buildDeveloperJsonExport(state: InterviewState) {
  return {
    exportedAt: new Date().toISOString(),
    brandName: state.brandName,
    clientName: state.clientName,
    metrics: computeProgressMetrics(state),
    storylines: state.storylines ?? [],
    annotations: state.annotations ?? [],
    requirements: state.requirements,
    bottles: state.bottles,
    logistics: state.logistics,
    transcript: state.transcript.filter((t) => t.role !== 'system'),
  };
}

export function buildMarkdownBrief(state: InterviewState): string {
  const metrics = computeProgressMetrics(state);
  const lines: string[] = [];

  lines.push(`# ${state.brandName} — Productdossier`);
  lines.push(
    `Voortgang: ${metrics.completed}/${metrics.total} onderwerpen afgerond (${metrics.percentComplete}%) · ${metrics.needsClarification} ter verduidelijking · ${metrics.open} openstaand`
  );
  lines.push('');

  const storylines = state.storylines ?? [];
  if (storylines.length > 0) {
    lines.push('## Verhaallijnen');
    for (const s of storylines) {
      lines.push(`### ${s.subject}`);
      if (s.narrativeHook) lines.push(`- **Kernhaak:** ${s.narrativeHook}`);
      if (s.keyThemes.length > 0) lines.push(`- **Thema's:** ${s.keyThemes.join(', ')}`);
      for (const p of s.draftParagraphs) {
        lines.push(`  > ${p}`);
      }
      lines.push('');
    }
  }

  const annotations = state.annotations ?? [];
  if (annotations.length > 0) {
    lines.push('## Aantekeningen');
    for (const a of annotations) {
      lines.push(`- [${a.timestamp} · ${a.kind}] **${a.topic}:** ${a.content}`);
    }
    lines.push('');
  }

  for (const mod of state.modules) {
    lines.push(`## ${mod.order}. ${mod.title}`);
    lines.push(`*${mod.subtitle}*`);
    lines.push('');
    const modReqs = state.requirements.filter((r) => r.moduleId === mod.id);
    for (const req of modReqs) {
      const statusLabel =
        req.status === RequirementStatus.COMPLETED
          ? 'AFGEROND'
          : req.status === RequirementStatus.NEEDS_CLARIFICATION
            ? 'VERDUIDELIJKING NODIG'
            : 'OPEN';
      lines.push(`### [${req.code}] ${req.title} (${statusLabel})`);
      lines.push(`- **Vraag:** ${req.developerQuestion}`);
      lines.push(
        `- **Vastgelegd antwoord:** ${req.capturedAnswer.trim() ? req.capturedAnswer.trim() : '_Nog niet ingevuld_'}`
      );
      if (req.clarificationNote.trim()) {
        lines.push(`- **Openstaande verduidelijking:** ${req.clarificationNote.trim()}`);
      }
      lines.push('');
    }
  }

  lines.push('## Flesprofielen & Smaakmakers');
  for (const b of state.bottles) {
    lines.push(`### ${b.name}${b.alias ? ` (${b.alias})` : ''}`);
    lines.push(
      `- **Specificatie:** ${b.volume ?? '0,5 L'} · ${b.abv ?? '19%'} · ${b.category ?? 'Liquor handcrafted by De Beer'}`
    );
    if (b.liquidAppearance) {
      lines.push(`- **Kleur & textuur:** ${b.liquidAppearance}`);
    }
    if (b.labelObservations) {
      lines.push(`- **Beeldanalyse etiket:** ${b.labelObservations}`);
    }
    lines.push(`- **Subtitel:** ${b.subtitle || '_Nog in te vullen_'}`);
    lines.push(`- **Taste tags:** ${b.tasteTags.length ? b.tasteTags.join(', ') : '_Geen_'}`);
    lines.push(`- **Basis & allergenen:** ${b.baseSpiritAndAllergens || '_Nog in te vullen_'}`);
    lines.push(`- **Ingrediënten:** ${b.ingredients || '_Nog in te vullen_'}`);
    lines.push(`- **Bereiding & rijping:** ${b.distillationMethod || '_Nog in te vullen_'}`);
    lines.push(`- **Etiket-symboliek:** ${b.labelSymbolism || '_Nog in te vullen_'}`);
    lines.push(`- **Smaakmaker (Geur):** ${b.aromaNotes || '_Nog in te vullen_'}`);
    lines.push(`- **Smaakmaker (Smaak):** ${b.palateNotes || '_Nog in te vullen_'}`);
    lines.push(`- **Smaakmaker (Afdronk):** ${b.finishNotes || '_Nog in te vullen_'}`);
    lines.push(`- **Glaswerk:** ${b.servingGlass || '_Nog in te vullen_'}`);
    lines.push(`- **Gelegenheid / Moment:** ${b.occasionMoment || '_Nog in te vullen_'}`);
    lines.push(`- **Combinatietips:** ${b.pairingTips || '_Nog in te vullen_'}`);
    if (b.storyParagraphs.length > 0) {
      lines.push(`- **Verhaal (${b.storyParagraphs.length} alinea's):**`);
      for (const p of b.storyParagraphs) {
        lines.push(`  > ${p}`);
      }
    }
    lines.push('');
  }

  lines.push('## Webshop, Betaling & Verzendlogica');
  lines.push(`- **Proefsets:** ${state.logistics.tastingSetsOffered || '_Nog in te vullen_'}`);
  lines.push(`- **Fles & verpakking:** ${state.logistics.bottleAndPackagingSpec || '_Nog in te vullen_'}`);
  lines.push(
    `- **Betaalprovider:** ${state.logistics.paymentProvider} (Account gereed: ${state.logistics.paymentAccountReady ? 'Ja' : 'Nee'})`
  );
  if (state.logistics.paymentHandoverNote) {
    lines.push(`- **Betaling notitie:** ${state.logistics.paymentHandoverNote}`);
  }
  lines.push(`- **Standaard verzendkosten:** ${state.logistics.shippingCostStandard || '_Nog in te vullen_'}`);
  lines.push(`- **Gratis verzending vanaf:** ${state.logistics.freeShippingThreshold || '_Nog in te vullen_'}`);
  lines.push(`- **Levertijden:** ${state.logistics.deliveryTimeframe || '_Nog in te vullen_'}`);
  lines.push(
    `- **PostNL API gereed:** ${state.logistics.postNlReady ? 'Ja' : 'Nee'} · **DHL API gereed:** ${state.logistics.dhlReady ? 'Ja' : 'Nee'}`
  );
  if (state.logistics.carrierHandoverNote) {
    lines.push(`- **Vervoerders notitie:** ${state.logistics.carrierHandoverNote}`);
  }

  return lines.join('\n');
}
