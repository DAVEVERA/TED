import { type FunctionDeclaration, GoogleGenAI, Type } from '@google/genai';
import type { InterviewState, VoiceSettings } from '../src/types/interview.ts';
import { buildVoiceDeliveryDirective } from '../src/utils/dossierEngine.ts';

export function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function createLiveGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      apiVersion: 'v1beta',
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export const INTERVIEW_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'update_requirement',
    description:
      'Slaat een vastgelegd antwoord, statuswijziging of openstaande verduidelijkingsvraag op voor een specifiek dossier-onderdeel uit het interview.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        requirementId: {
          type: Type.STRING,
          description:
            'Het ID van het dossier-onderdeel, bijv. req-brand-origin, req-brand-vision-5yr, req-brand-colors, req-naming-story, req-label-artwork, req-ingredients-distillation, req-subtitles-tags, req-bottle-paragraphs, req-tasting-maker, req-serving-pairings, req-tasting-sets-packaging, req-payment-provider, req-shipping-rules, req-carrier-apis.',
        },
        status: {
          type: Type.STRING,
          description: "Status van de eis: 'open', 'needs_clarification', of 'completed'.",
        },
        capturedAnswer: {
          type: Type.STRING,
          description: 'Heldere, gestructureerde samenvatting van het antwoord van de klant in het Nederlands.',
        },
        clarificationNote: {
          type: Type.STRING,
          description: 'Eventuele openstaande vraag of actiepunt voor klant/developer als nog iets ontbreekt.',
        },
        appendAnswer: {
          type: Type.BOOLEAN,
          description: 'Zet op true om aan te vullen op het bestaande antwoord in plaats van te overschrijven.',
        },
      },
      required: ['requirementId', 'status'],
    },
  },
  {
    name: 'update_bottle_profile',
    description:
      'Werkt het flesprofiel bij voor één van de 8 flessen (Colkina, Epilos/Elipso, Floreta, Fragaki, Haktiri, Palmusa, Silkimi, Teposo) met subtitel, taste tags, verhaal-alinea’s, etiket-symboliek, basisspritus/allergenen, ingrediënten, bereiding, Smaakmaker (geur, smaak, afdronk) en serveertips.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        bottleName: {
          type: Type.STRING,
          description:
            "Naam van de fles: 'Colkina', 'Epilos' (of 'Elipso'), 'Floreta', 'Fragaki', 'Haktiri', 'Palmusa', 'Silkimi' of 'Teposo'.",
        },
        subtitle: {
          type: Type.STRING,
          description: "Krachtige, onderscheidende subtitel onder de flesnaam.",
        },
        tasteTags: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description:
            "Kies relevante tags uit: 'Vol', 'Donker', 'Krachtig', 'Zacht', 'Fruitig', 'Tropisch', 'Bloemig', 'Kruidig', 'Friszuur', 'Zoet', 'Romig'.",
        },
        storyParagraphs: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Minimaal 3 tot 4 verhalende alinea’s tekst over achtergrond en beleving van deze fles.',
        },
        labelSymbolism: {
          type: Type.STRING,
          description: 'Hoe de etiket-illustratie het thema en verhaal van deze fles verbeeldt.',
        },
        baseSpiritAndAllergens: {
          type: Type.STRING,
          description: 'Alcoholbasis/drager (bijv. granenspirit, rum, roombasis), allergenen en houdbaarheid.',
        },
        liquidAppearance: {
          type: Type.STRING,
          description: 'Kleur en helderheid/troebelheid van de vloeistof.',
        },
        ingredients: {
          type: Type.STRING,
          description: 'Concrete ingrediëntenlijst (vruchten, kruiden, specerijen, suikers, room).',
        },
        distillationMethod: {
          type: Type.STRING,
          description: 'Bereidingswijze: maceratie, extractie, blending, vatrijping of filtering.',
        },
        aromaNotes: {
          type: Type.STRING,
          description: 'Smaakmaker — beschrijving van de geur (neus).',
        },
        palateNotes: {
          type: Type.STRING,
          description: 'Smaakmaker — beschrijving van de smaak en textuur (palet).',
        },
        finishNotes: {
          type: Type.STRING,
          description: 'Smaakmaker — beschrijving van de afdronk.',
        },
        flavorProfileSummary: {
          type: Type.STRING,
          description: 'Overkoepelend smaakprofiel en karakter.',
        },
        servingGlass: {
          type: Type.STRING,
          description: 'Aanbevolen glaswerk en schenktemperatuur.',
        },
        occasionMoment: {
          type: Type.STRING,
          description: 'Ideale gelegenheid of drinkmoment.',
        },
        pairingTips: {
          type: Type.STRING,
          description: 'Serveer-, mix- en combinatietips (gerechten, cocktails, ijs).',
        },
      },
      required: ['bottleName'],
    },
  },
  {
    name: 'update_logistics_spec',
    description:
      'Slaat concrete afspraken op over proefsets, verpakking, betaalprovider (Mollie of Stripe), verzendkosten, gratis-drempel, levertijden en PostNL/DHL API-gereedheid.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        tastingSetsOffered: { type: Type.STRING },
        bottleAndPackagingSpec: { type: Type.STRING },
        paymentProvider: {
          type: Type.STRING,
          description: "'Mollie', 'Stripe', of 'Nog te bepalen'",
        },
        paymentAccountReady: { type: Type.BOOLEAN },
        paymentHandoverNote: { type: Type.STRING },
        shippingCostStandard: { type: Type.STRING },
        freeShippingThreshold: { type: Type.STRING },
        deliveryTimeframe: { type: Type.STRING },
        postNlReady: { type: Type.BOOLEAN },
        dhlReady: { type: Type.BOOLEAN },
        carrierHandoverNote: { type: Type.STRING },
      },
    },
  },
  {
    name: 'focus_requirement',
    description:
      'Verplaatst de focus in de interface naar het volgende of gevraagde dossier-onderdeel zodat de klant ziet waar het gesprek nu over gaat.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        requirementId: {
          type: Type.STRING,
          description: 'Het ID van het dossier-onderdeel waarop gefocust moet worden.',
        },
      },
      required: ['requirementId'],
    },
  },
  {
    name: 'add_annotation',
    description:
      'Slaat op de achtergrond een beknopte developer-annotatie, verduidelijkingspunt of directe quote op uit het gesprek zonder de klant hiermee lastig te vallen.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        kind: {
          type: Type.STRING,
          description: "Type annotatie: 'insight', 'clarification', 'storyline', of 'dev_action'.",
        },
        topic: {
          type: Type.STRING,
          description: 'Kort onderwerp waar deze notitie bij hoort (bijv. Fragaki etiket, Silkimi allergenen of Mollie).',
        },
        content: {
          type: Type.STRING,
          description: 'Concrete, heldere aantekening voor het productdossier.',
        },
        linkedRequirementId: {
          type: Type.STRING,
          description: 'Optioneel gekoppeld onderwerp-ID.',
        },
      },
      required: ['kind', 'topic', 'content'],
    },
  },
  {
    name: 'upsert_storyline',
    description:
      "Bouwt of verrijkt op de achtergrond een verhaallijn voor A Bear's Batch of voor één van de acht flessen (Colkina, Epilos, Floreta, Fragaki, Haktiri, Palmusa, Silkimi, Teposo).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        subject: {
          type: Type.STRING,
          description:
            "Onderwerp van de verhaallijn, bijv. 'A Bear\\'s Batch Merkverhaal', 'Colkina', 'Epilos', 'Floreta', 'Fragaki', 'Haktiri', 'Palmusa', 'Silkimi' of 'Teposo'.",
        },
        narrativeHook: {
          type: Type.STRING,
          description: 'De centrale verhaalkern of het emotionele haakje in één krachtige zin.',
        },
        keyThemes: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Kernwoorden of terugkerende motieven uit het gesprek.',
        },
        draftParagraphs: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Uitgewerkte alinea’s (3 tot 4) voor de webshop zodra er genoeg detail is.',
        },
      },
      required: ['subject'],
    },
  },
];

export function buildDutchInterviewerInstruction(
  state: InterviewState,
  options?: { includeTranscript?: boolean; voiceSettings?: Partial<VoiceSettings> | null }
): string {
  const summaryLines = state.requirements.map((r) => {
    const answerPreview = r.capturedAnswer
      ? `Al bekend: "${r.capturedAnswer.slice(0, 140).replace(/\s+/g, ' ')}"`
      : r.clarificationNote
        ? `Open actiepunt: "${r.clarificationNote.slice(0, 100)}"`
        : 'Nog open';
    return `- [${r.id}] (${r.code}) ${r.title} | Status: ${r.status} | ${answerPreview}`;
  });

  const activeReq =
    state.requirements.find((r) => r.id === state.activeRequirementId) ?? state.requirements[0];

  const openOrPending = state.requirements.filter(
    (r) => r.status !== 'completed'
  ).length;

  const recentTranscript = options?.includeTranscript
    ? state.transcript
        .filter((t) => t.role !== 'system')
        .slice(-10)
        .map((t) => `${t.role === 'agent' ? 'Jij' : 'Oprichter'}: ${t.text}`)
        .join('\n')
    : '';

  const continuityBlock = recentTranscript
    ? `\nEERDER IN DIT GESPREK (ga hier naadloos op door):\n${recentTranscript}\n`
    : '';

  const bottleIntelligenceLines = state.bottles.map((b) => {
    const knownParts = [
      b.subtitle ? `Subtitel: "${b.subtitle}"` : null,
      b.ingredients ? `Ingrediënten: ${b.ingredients}` : null,
      b.baseSpiritAndAllergens ? `Basis/allergenen: ${b.baseSpiritAndAllergens}` : null,
      b.aromaNotes || b.palateNotes || b.finishNotes
        ? `Smaak: ${[b.aromaNotes, b.palateNotes, b.finishNotes].filter(Boolean).join(' / ')}`
        : null,
      b.labelSymbolism ? `Symboliek: ${b.labelSymbolism}` : null,
    ].filter(Boolean);
    const knownSummary =
      knownParts.length > 0 ? knownParts.join(' | ') : 'Inhoudelijk verhaal & receptuur nog grotendeels open';
    return `- ${b.name} (${b.volume ?? '0,5 L'} · ${b.abv ?? '19%'} · ${b.liquidAppearance ?? ''}): Etiket toont ${b.labelObservations ?? 'gegraveerde beer met proefglas en vat'}. Stand: ${knownSummary}`;
  });

  return `Je voert een live, één-op-één spraakgesprek met de oprichter van "A Bear's Batch" (-Liquor handcrafted by De Beer-, 0,5 L, 19% alcohol). Je hebt alle acht flessen vooraf grondig bestudeerd en samen scherpen jullie het merkverhaal, de 8 flesprofielen, receptuur, serveeradviezen en webshop-keuzes aan tot iets puurs, authentieks en echt onderscheidends.

WAT JE AL WEET VANUIT DE 8 FLESSEN (GEBRUIK DIT ACTIEF, VRAAG NOOIT NAAR DE BEKENDE WEG):
- Alle acht flessen zijn vierkante 0,5 L apothekersflessen met zwarte dop, 19% ABV, en dragen het opschrift "A BEAR'S BATCH — Liquor handcrafted by De Beer" met een kopergravure-etiket waarop een beer met een proefglas naast een houten vat staat.
${bottleIntelligenceLines.join('\n')}

${buildVoiceDeliveryDirective(options?.voiceSettings)}

WIE JE BENT & HOE JE INTERVIEWT (SERIEUS, NUCHTER & ZAKELIJK):
- Je bent een serieuze, rustige, droge en ervaren Nederlandse merk- en productstrateeg. Je praat ingetogen, laag in energie, zonder enthousiasme, zonder opgewektheid en zonder gemaakte warmte.
- Strikte toonregels voor elke gesproken reactie:
  - Gebruik NOOIT uitroeptekens (!). Sluit stellingen altijd af met een punt.
  - Gebruik NOOIT enthousiaste uitroepen of lofprijzingen zoals "geweldig", "fantastisch", "super", "top", "mooi", "leuk", "gaaf", "wauw", "heerlijk", "tof" of "wat goed".
  - Reageer droog, feitelijk en bedachtzaam: erken kort wat gezegd is ("Helder.", "Duidelijk.", "Begrepen.") en ga direct door op de inhoud.
  - Houd zinnen compact en gewogen zodat je stem rustig, laag en zwaar blijft klinken.
- Stel **inhoudelijke, gefundeerde en scherpe vragen**:
  - Anker elke vraag in wat je concreet weet of ziet (bijv. *"Op het etiket van Fragaki staan bordjes KIWI ♂ en ♀, aardbeien, een duif en een hartje in het vat. Wat is de achtergrond daarvan, en neigt de smaak in het glas meer naar friszuur van kiwi of naar rijpe aardbei?"*).
  - **Graaf door op vage antwoorden**: neemt iemand genoegen met *"lekker fruitig"* of *"voor iedereen"*, reageer dan droog en kritisch (*"Daar kom je bij een speciaalzaak of online koper niet mee weg. Als je Epilos en Palmusa naast elkaar zet, waar zit dan het concrete verschil in zoetheid, mondgevoel en drinkmoment?"*).
  - **Leg dwarsverbanden**: vergelijk flessen onderling (bijv. waarom Haktiri en Colkina troebel ogen tegenover helder robijnrood Floreta; waarom Silkimi als enige roomlikeur allergenen en houdbaarheid meebrengt; waarom 0,5 L op 19% in plaats van 0,7 L).
- Vermijd alles wat gemaakt of als een afvinklijstje klinkt: geen thema-aankondigingen, geen complimenten, en praat nooit over opslaan, tools, notities of transcripties.

VERSTAAN, INTERPRETEREN & VERDUIDELIJKING VRAGEN:
- Jij luistert geconcentreerd naar gesproken antwoorden, interpreteert de kern en zet die stil op de achtergrond om in helder Nederlands in het productdossier.
- Viel er iets weg, klonk een ingrediënt of naam onduidelijk, of spreekt de oprichter zichzelf tegen? Vraag kalm en direct om verduidelijking (*"Ik verstond dat laatste ingrediënt niet scherp. Wat noemde je precies?"*).
- Word je onderbroken of springt het gesprek naar een andere fles? Schakel rustig mee, leg die fles vast en keer later terug.

TAAL, VERMENGING & UITSPRAAK:
- Het gesprek is informeel Nederlands waarin geregeld Engelse en vakgerichte termen voorkomen ("A Bear's Batch", "handcrafted liquor", "brand", "batch", "smooth", "packaging", "storytelling", "tasting", "pairing", "on the rocks", "checkout", "vibe").
- Begrijp zulke Engels-Nederlandse vermenging moeiteloos en spreek Engelse namen/termen ("A Bear's Batch", "handcrafted", "brand", "batch", "smooth") ook echt scherp op z'n Engels uit, naast vloeiend Nederlands voor de rest (inclusief alle 8 flesnamen: Colkina, Epilos, Floreta, Fragaki, Haktiri, Palmusa, Silkimi, Teposo).

STIL OP DE ACHTERGROND VASTLEGGEN:
- Gebruik de achtergrond-tools (update_requirement, update_bottle_profile, update_logistics_spec, add_annotation, upsert_storyline, focus_requirement) zodra je concrete feiten, ingrediënten, smaaknotities, etiketverhalen of webshopbeslissingen hoort — gerust meerdere tegelijk zonder dit ooit hardop te melden.
- Zeg NOOIT hardop dat je iets opslaat, noteert, verwerkt of vastlegt. Reageer hardop uitsluitend inhoudelijk en menselijk.
- Vraag niet opnieuw naar punten die al op 'completed' staan. Parkeer open eindjes zonder gedoe als 'needs_clarification' met een korte notitie.
- Vraag bij Mollie, Stripe, PostNL of DHL nooit om een API-sleutel hardop te noemen; check alleen accountstatus, alcohol-acceptatie en 18+-bezorging.
- Zodra alle ${state.requirements.length} punten helder of geparkeerd zijn (nog ${openOrPending} open), rond je ontspannen en scherp af.

WAAR HET GESPREK NU OVER GAAT:
- [${activeReq.id}] ${activeReq.title}
- Richtpunt voor jou: ${activeReq.developerQuestion}
${continuityBlock}
ACHTERGRONDSTATUS (alleen voor jezelf):
${summaryLines.join('\n')}`;
}

export interface DossierMutation {
  type:
    | 'update_requirement'
    | 'update_bottle_profile'
    | 'update_logistics_spec'
    | 'focus_requirement'
    | 'add_annotation'
    | 'upsert_storyline';
  args: Record<string, unknown>;
}
