import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyAnnotationAdd,
  applyBottleUpdate,
  applyLogisticsUpdate,
  applyRequirementUpdate,
  applyStorylineUpsert,
  buildDeveloperJsonExport,
  buildMarkdownBrief,
  buildVoiceDeliveryDirective,
  clampSpeakingSpeed,
  computeBottleCompleteness,
  computeOverallBottleIntake,
  computeProgressMetrics,
  createInitialInterviewState,
  DEFAULT_VOICE_SETTINGS,
  filterRequirements,
  getLatestUserTranscriptTarget,
  mergeBottlesWithCatalog,
  normalizeVoiceSettings,
  parseDataUrl,
  resolveChatModel,
  resolveImageAspectRatio,
  resolveVideoAspectRatio,
  resolveVoiceName,
  updateTranscriptTurnText,
  VOICE_OPTIONS,
} from './dossierEngine';
import { resampleFloat32To16k } from './audioPcm';
import { ChatModelTier, ModuleId, RequirementStatus } from '../types/interview';

test('initial state contains all 14 core requirements across 5 modules and all 8 real bottles with assets', () => {
  const state = createInitialInterviewState();
  assert.equal(state.modules.length, 5);
  assert.equal(state.requirements.length, 14);
  assert.equal(state.bottles.length, 8);
  assert.deepEqual(
    state.bottles.map((b) => b.name),
    ['Colkina', 'Epilos', 'Floreta', 'Fragaki', 'Haktiri', 'Palmusa', 'Silkimi', 'Teposo']
  );
  assert.equal(state.bottles[1].alias, 'Elipso');
  for (const bottle of state.bottles) {
    assert.ok(bottle.imageUrl.startsWith('/assets/aistudio/'));
    assert.ok(bottle.imageUrl.endsWith('.webp'));
    assert.equal(bottle.volume, '0,5 L');
    assert.equal(bottle.abv, '19%');
    assert.ok(bottle.labelObservations && bottle.labelObservations.length > 20);
  }
  assert.deepEqual(state.annotations, []);
  assert.deepEqual(state.storylines, []);

  const metrics = computeProgressMetrics(state);
  assert.equal(metrics.total, 14);
  assert.equal(metrics.completed, 0);
  assert.equal(metrics.open, 14);
  assert.equal(metrics.percentComplete, 0);

  const bottleIntake = computeOverallBottleIntake(state.bottles);
  assert.equal(bottleIntake.totalBottles, 8);
  assert.equal(bottleIntake.totalFields, 48);
  assert.equal(bottleIntake.filledFields, 0);
  assert.equal(bottleIntake.remainingFields, 48);
  assert.equal(bottleIntake.openBottles, 8);
  assert.equal(bottleIntake.completeBottles, 0);
  assert.equal(bottleIntake.percent, 0);
});

test('applyRequirementUpdate transitions status, updates answer, and recalculates progress metrics', () => {
  let state = createInitialInterviewState();
  state = applyRequirementUpdate(
    state,
    {
      requirementId: 'req-brand-origin',
      status: RequirementStatus.COMPLETED,
      capturedAnswer: 'De beer staat voor geduld en kracht in onze kleine Nederlandse stokerij.',
    },
    '10:15'
  );
  state = applyRequirementUpdate(
    state,
    {
      requirementId: 'req-carrier-apis',
      status: RequirementStatus.NEEDS_CLARIFICATION,
      clarificationNote: 'Klant zoekt nog contractnummer voor PostNL.',
    },
    '10:18'
  );

  const metrics = computeProgressMetrics(state);
  assert.equal(metrics.completed, 1);
  assert.equal(metrics.needsClarification, 1);
  assert.equal(metrics.open, 12);
  assert.equal(metrics.percentComplete, 7);
  assert.equal(metrics.byModule[ModuleId.BRAND_VISION].completed, 1);
  assert.equal(metrics.byModule[ModuleId.BRAND_VISION].percent, 33);
});

test('applyBottleUpdate matches alias Elipso to Epilos and updates tasting + allergen + overall intake fields', () => {
  let state = createInitialInterviewState();
  state = applyBottleUpdate(state, 'Elipso', {
    subtitle: 'Vol, donker en verleidelijk',
    tasteTags: ['Vol', 'Donker', 'Zoet'],
    servingGlass: 'Glencairn tulpglas',
    storyParagraphs: ['Alinea 1', 'Alinea 2', 'Alinea 3'],
  });
  state = applyBottleUpdate(state, 'Silkimi', {
    baseSpiritAndAllergens: 'Roombasis (bevat lactose), vanille, kaneel.',
  });
  state = applyBottleUpdate(state, 'Fragaki', {
    subtitle: 'Friszuur kiwi met rijpe aardbei',
    labelSymbolism: 'Kiwi mannelijk/vrouwelijk symbool voor balans.',
    ingredients: 'Kiwi, aardbei, graanalcohol.',
    aromaNotes: 'Vers fruit en lichte citrus.',
    servingGlass: 'Gekoeld likeurglas',
    storyParagraphs: ['Alinea 1', 'Alinea 2', 'Alinea 3'],
  });

  const epilos = state.bottles.find((b) => b.id === 'bottle-epilos');
  assert.ok(epilos);
  assert.equal(epilos.subtitle, 'Vol, donker en verleidelijk');
  assert.deepEqual(epilos.tasteTags, ['Vol', 'Donker', 'Zoet']);
  assert.equal(epilos.servingGlass, 'Glencairn tulpglas');
  assert.equal(epilos.storyParagraphs.length, 3);
  const epilosCompleteness = computeBottleCompleteness(epilos);
  assert.equal(epilosCompleteness.filled, 3);
  assert.equal(epilosCompleteness.total, 6);
  assert.equal(epilosCompleteness.percent, 50);
  assert.equal(epilosCompleteness.status, 'partial');
  assert.deepEqual(
    epilosCompleteness.missingFields.map((f) => f.key),
    ['labelSymbolism', 'ingredientsOrBase', 'tastingNotes']
  );

  const fragaki = state.bottles.find((b) => b.id === 'bottle-fragaki');
  assert.ok(fragaki);
  const fragakiCompleteness = computeBottleCompleteness(fragaki);
  assert.equal(fragakiCompleteness.status, 'complete');
  assert.equal(fragakiCompleteness.percent, 100);
  assert.equal(fragakiCompleteness.missingFields.length, 0);

  const silkimi = state.bottles.find((b) => b.id === 'bottle-silkimi');
  assert.ok(silkimi);
  assert.match(silkimi.baseSpiritAndAllergens ?? '', /lactose/);

  const overall = computeOverallBottleIntake(state.bottles);
  assert.equal(overall.filledFields, 10);
  assert.equal(overall.totalFields, 48);
  assert.equal(overall.remainingFields, 38);
  assert.equal(overall.completeBottles, 1);
  assert.equal(overall.inProgressBottles, 2);
  assert.equal(overall.openBottles, 5);
  assert.equal(overall.percent, 21);

  // Legacy 2-bottle saved state merges cleanly to all 8 bottles while preserving answers
  const legacySaved = [
    {
      ...epilos,
      id: 'bottle-elipso',
      name: 'Elipso',
      alias: 'Epilos',
      imageUrl: '/src/assets/images/elipso_whiskey_bottle_1794761887382.jpg',
    },
  ];
  const merged = mergeBottlesWithCatalog(legacySaved);
  assert.equal(merged.length, 8);
  const migratedEpilos = merged.find((b) => b.id === 'bottle-epilos');
  assert.equal(migratedEpilos?.imageUrl, '/assets/aistudio/epilos_ef338fd2.webp');
  assert.equal(migratedEpilos?.subtitle, 'Vol, donker en verleidelijk');
});

test('filterRequirements filters accurately by status and search text', () => {
  let state = createInitialInterviewState();
  state = applyRequirementUpdate(state, {
    requirementId: 'req-payment-provider',
    status: RequirementStatus.COMPLETED,
    capturedAnswer: 'We kiezen voor Mollie vanwege iDEAL en snelle uitbetaling.',
  });

  const mollieOnly = filterRequirements(state.requirements, RequirementStatus.COMPLETED, 'Mollie');
  assert.equal(mollieOnly.length, 1);
  assert.equal(mollieOnly[0].id, 'req-payment-provider');

  const openOnly = filterRequirements(state.requirements, RequirementStatus.OPEN, '');
  assert.equal(openOnly.length, 13);
});

test('buildMarkdownBrief exports structured Productdossier sections including logistics and all 8 bottles', () => {
  let state = createInitialInterviewState();
  state = applyLogisticsUpdate(state, {
    paymentProvider: 'Mollie',
    paymentAccountReady: true,
    freeShippingThreshold: '€75',
    postNlReady: true,
  });

  const md = buildMarkdownBrief(state);
  assert.match(md, /A Bear's Batch — Productdossier/);
  assert.match(md, /Mollie \(Account gereed: Ja\)/);
  assert.match(md, /Gratis verzending vanaf:\*\* €75/);
  assert.match(md, /PostNL API gereed:\*\* Ja/);
  assert.match(md, /Epilos \(Elipso\)/);
  assert.match(md, /Fragaki/);
  assert.match(md, /Silkimi/);
  assert.match(md, /Teposo/);
});

test('applyAnnotationAdd deduplicates identical annotations and sets defaults', () => {
  let state = createInitialInterviewState();
  state = applyAnnotationAdd(
    state,
    {
      kind: 'clarification',
      topic: 'Colkina vatrijping',
      content: 'Klant zoekt exacte maandduur op eikenhout nog na.',
    },
    '11:05'
  );
  // Duplicate with different topic casing should be ignored
  state = applyAnnotationAdd(
    state,
    {
      kind: 'clarification',
      topic: 'colkina vatrijping',
      content: 'Klant zoekt exacte maandduur op eikenhout nog na.',
    },
    '11:06'
  );

  assert.equal(state.annotations?.length, 1);
  assert.equal(state.annotations?.[0].timestamp, '11:05');
  assert.equal(state.annotations?.[0].kind, 'clarification');
});

test('applyStorylineUpsert creates and merges storylines cleanly and exports to Markdown & JSON', () => {
  let state = createInitialInterviewState();
  state = applyStorylineUpsert(
    state,
    {
      subject: 'Colkina',
      narrativeHook: 'Geboren tijdens een winters kampvuur in de bossen.',
      keyThemes: ['Kampvuur', 'Amber'],
      draftParagraphs: ['Eerste alinea voor Colkina.'],
    },
    '11:10'
  );
  state = applyStorylineUpsert(
    state,
    {
      subject: 'colkina',
      keyThemes: ['Amber', 'Sinaasappelschil'],
      draftParagraphs: ['Eerste alinea voor Colkina.', 'Tweede alinea over de smaak.'],
    },
    '11:12'
  );

  assert.equal(state.storylines?.length, 1);
  assert.deepEqual(state.storylines?.[0].keyThemes, [
    'Kampvuur',
    'Amber',
    'Sinaasappelschil',
  ]);
  assert.equal(state.storylines?.[0].narrativeHook, 'Geboren tijdens een winters kampvuur in de bossen.');
  assert.equal(state.storylines?.[0].draftParagraphs.length, 2);

  const md = buildMarkdownBrief(state);
  assert.match(md, /## Verhaallijnen/);
  assert.match(md, /Kampvuur, Amber, Sinaasappelschil/);

  const json = buildDeveloperJsonExport(state);
  assert.equal(json.storylines.length, 1);
  assert.ok(json.transcript.every((t) => t.role !== 'system'));
});

test('resolveChatModel, aspect ratio validators, and parseDataUrl handle valid and fallback inputs', () => {
  assert.equal(resolveChatModel(undefined), ChatModelTier.HYDROGEN);
  assert.equal(resolveChatModel('unknown-model'), ChatModelTier.HYDROGEN);
  assert.equal(resolveChatModel('gemini-3.1-flash-lite'), ChatModelTier.FLASH_LITE);
  assert.equal(resolveChatModel('gemini-4-argon'), ChatModelTier.ARGON);
  assert.equal(resolveChatModel('gemini-4-carbon'), ChatModelTier.CARBON);

  assert.equal(resolveImageAspectRatio('16:9'), '16:9');
  assert.equal(resolveImageAspectRatio('invalid'), '3:4');

  assert.equal(resolveVideoAspectRatio('9:16'), '9:16');
  assert.equal(resolveVideoAspectRatio('1:1'), '16:9');

  const parsed = parseDataUrl('data:image/png;base64,iVBORw0KGgo=');
  assert.deepEqual(parsed, { mimeType: 'image/png', base64: 'iVBORw0KGgo=' });
  assert.equal(parseDataUrl('not-a-data-url'), null);
});

test('resampleFloat32To16k preserves 16kHz buffers and downsamples 48kHz buffers cleanly', () => {
  const input16k = new Float32Array([0.1, -0.2, 0.3, -0.4]);
  assert.equal(resampleFloat32To16k(input16k, 16000), input16k);

  const constant48k = new Float32Array(480).fill(0.25);
  const constant16k = resampleFloat32To16k(constant48k, 48000);
  assert.equal(constant16k.length, 160);
  assert.ok(Math.abs(constant16k[0] - 0.25) < 1e-6);

  const input48k = new Float32Array(480);
  for (let i = 0; i < input48k.length; i++) {
    input48k[i] = Math.sin((2 * Math.PI * 440 * i) / 48000);
  }
  const output16k = resampleFloat32To16k(input48k, 48000);
  assert.equal(output16k.length, 160);
  assert.ok(output16k[0] > 0 && output16k[0] < 0.2);
});

test('getLatestUserTranscriptTarget and updateTranscriptTurnText handle live drafts and committed client turns', () => {
  let state = createInitialInterviewState();
  // Initial state only has agent welcome message -> no user sentence yet
  assert.equal(getLatestUserTranscriptTarget('', state.transcript), null);

  // Committed client turn becomes latest target
  state = {
    ...state,
    transcript: [
      ...state.transcript,
      {
        id: 'turn-client-1',
        role: 'client',
        mode: 'voice',
        timestamp: '10:01',
        linkedRequirementId: 'req-brand-origin',
        text: 'Wij maken een beren bad likeur van 19 procent',
      },
      {
        id: 'turn-agent-2',
        role: 'agent',
        mode: 'voice',
        timestamp: '10:01',
        linkedRequirementId: 'req-brand-origin',
        text: 'Wat bedoel je precies?',
      },
    ],
  };

  assert.deepEqual(getLatestUserTranscriptTarget('', state.transcript), {
    text: 'Wij maken een beren bad likeur van 19 procent',
    turnId: 'turn-client-1',
    isLiveDraft: false,
  });

  // Live uncommitted caption takes precedence over committed turn
  assert.deepEqual(
    getLatestUserTranscriptTarget('Het merk heet eigenlijk', state.transcript),
    {
      text: 'Het merk heet eigenlijk',
      turnId: null,
      isLiveDraft: true,
    }
  );

  // Updating committed turn replaces text cleanly
  const corrected = updateTranscriptTurnText(
    state,
    'turn-client-1',
    "Wij maken A Bear's Batch likeur van 19 procent"
  );
  assert.equal(
    getLatestUserTranscriptTarget('', corrected.transcript)?.text,
    "Wij maken A Bear's Batch likeur van 19 procent"
  );
  // Empty string or unknown ID is a safe no-op
  assert.equal(updateTranscriptTurnText(corrected, 'turn-client-1', '   '), corrected);
  assert.equal(updateTranscriptTurnText(corrected, 'unknown-id', 'test'), corrected);
});

test('voice customization helpers lock voice solely to XO2g9B43jNBCNx5vBRiZ (D.A.V.E.), clamp speaking speed, and build delivery directives', () => {
  assert.equal(VOICE_OPTIONS.length, 1);
  assert.equal(VOICE_OPTIONS[0].id, 'XO2g9B43jNBCNx5vBRiZ');
  assert.equal(VOICE_OPTIONS[0].label, 'D.A.V.E.');
  assert.equal(resolveVoiceName('Thijs'), 'D.A.V.E.');
  assert.equal(resolveVoiceName('Charon'), 'D.A.V.E.');
  assert.equal(resolveVoiceName('UnknownVoice'), 'D.A.V.E.');

  assert.equal(clampSpeakingSpeed(0.5), 0.7);
  assert.equal(clampSpeakingSpeed(1.5), 1.2);
  assert.equal(clampSpeakingSpeed(1.05), 1.05);
  assert.equal(clampSpeakingSpeed(Number.NaN), 1);

  const normalized = normalizeVoiceSettings({
    voiceId: 'DYfqtQfWhbc1Z0SLiCWw',
    voiceName: 'Thijs',
    toneStyle: 'direct_critical',
    speakingSpeed: 0.9,
    stability: 0.6,
    similarityBoost: 0.85,
    customPrompt: 'Korte vragen, weinig intro.',
  });
  assert.deepEqual(normalized, {
    voiceId: 'XO2g9B43jNBCNx5vBRiZ',
    voiceName: 'D.A.V.E.',
    toneStyle: 'direct_critical',
    speakingSpeed: 0.9,
    stability: 0.6,
    similarityBoost: 0.85,
    customPrompt: 'Korte vragen, weinig intro.',
  });

  const directive = buildVoiceDeliveryDirective(normalized);
  assert.match(directive, /D\.A\.V\.E\. · Direct & kritisch/);
  assert.match(directive, /Spreek iets rustiger/);
  assert.match(directive, /Korte vragen, weinig intro\./);

  const defaults = normalizeVoiceSettings(null);
  assert.deepEqual(defaults, DEFAULT_VOICE_SETTINGS);
});



