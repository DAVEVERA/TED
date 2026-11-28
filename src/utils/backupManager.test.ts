import test from 'node:test';
import assert from 'node:assert/strict';
import {
  appendBackupRecord,
  BACKUP_INTERVAL_MS,
  buildBackupDownloadFilename,
  createBackupRecord,
  getNextBackupIso,
  isBackupDue,
  mergeCloudAndLocalBackups,
} from './backupManager';
import {
  applyAnnotationAdd,
  applyBottleUpdate,
  applyLogisticsUpdate,
  applyRequirementUpdate,
  applyStorylineUpsert,
  appendTranscriptTurn,
  createInitialInterviewState,
} from './dossierEngine';
import { RequirementStatus } from '../types/interview';

test('createBackupRecord captures all 5 dossier sections, transcript, and exports as an immutable snapshot', () => {
  let state = createInitialInterviewState();
  state = appendTranscriptTurn(state, {
    role: 'client',
    mode: 'voice',
    timestamp: '15:30',
    linkedRequirementId: 'req-brand-origin',
    text: 'De Beer is ontstaan uit onze liefde voor kruidige kleine batches.',
  });
  state = applyRequirementUpdate(state, {
    requirementId: 'req-brand-origin',
    status: RequirementStatus.COMPLETED,
    capturedAnswer: 'Ambachtelijke kleine batches door De Beer.',
  });
  state = applyBottleUpdate(state, 'Colkina', {
    subtitle: 'Diepe kruidige warmte',
    tasteTags: ['Vol', 'Kruidig'],
  });
  state = applyStorylineUpsert(state, {
    subject: 'Colkina',
    narrativeHook: 'Een nachtelijke wandeling door het bos.',
    keyThemes: ['Bos', 'Warmte'],
    draftParagraphs: ['Alinea 1 over Colkina.'],
  });
  state = applyAnnotationAdd(state, {
    kind: 'insight',
    topic: 'Colkina',
    content: 'Sterk onderscheidend in de winter.',
  });
  state = applyLogisticsUpdate(state, {
    paymentProvider: 'Mollie',
    shippingCostStandard: '€6,95',
  });

  const backup = createBackupRecord(state, {
    reason: 'scheduled',
    source: 'local',
    createdAt: '2026-11-27T15:45:00.000Z',
  });

  // Verify every requested section is captured
  assert.equal(backup.snapshot.bottles.length, 8);
  assert.equal(backup.snapshot.requirements.length, 14);
  assert.equal(backup.snapshot.storylines?.length, 1);
  assert.equal(backup.snapshot.annotations?.length, 1);
  assert.equal(backup.snapshot.logistics.paymentProvider, 'Mollie');
  assert.equal(backup.summary.transcriptCount, 2);
  assert.equal(backup.summary.completedRequirements, 1);
  assert.equal(backup.summary.totalRequirements, 14);
  assert.equal(backup.summary.bottlesCount, 8);
  assert.equal(backup.summary.storylinesCount, 1);
  assert.equal(backup.summary.annotationsCount, 1);
  assert.match(backup.markdownExport, /A Bear's Batch — Productdossier/);
  assert.match(backup.markdownExport, /Mollie/);
  assert.equal(
    (backup.jsonExport as { brandName?: string }).brandName,
    "A Bear's Batch"
  );

  // Verify deep clone immutability
  state.logistics.paymentProvider = 'Stripe';
  state.bottles[0].subtitle = 'Gewijzigd na backup';
  assert.equal(backup.snapshot.logistics.paymentProvider, 'Mollie');
  assert.equal(backup.snapshot.bottles[0].subtitle, 'Diepe kruidige warmte');
});

test('15-minute backup cadence helpers evaluate isBackupDue, next timestamp, ring-buffer cap, and cloud/local merge accurately', () => {
  assert.equal(BACKUP_INTERVAL_MS, 15 * 60 * 1000);

  const baseMs = Date.parse('2026-11-27T15:00:00.000Z');
  assert.equal(isBackupDue(null, baseMs), true);
  assert.equal(
    isBackupDue('2026-11-27T15:00:00.000Z', baseMs + 14 * 60 * 1000 + 59_000),
    false
  );
  assert.equal(
    isBackupDue('2026-11-27T15:00:00.000Z', baseMs + 15 * 60 * 1000),
    true
  );
  assert.equal(
    getNextBackupIso('2026-11-27T15:00:00.000Z', baseMs + 5 * 60 * 1000),
    '2026-11-27T15:15:00.000Z'
  );

  const state = createInitialInterviewState();
  const r1 = createBackupRecord(state, {
    id: 'local-1',
    createdAt: '2026-11-27T15:00:00.000Z',
    source: 'local',
  });
  const r2 = createBackupRecord(state, {
    id: 'local-2',
    createdAt: '2026-11-27T15:15:00.000Z',
    source: 'local',
  });
  const r3 = createBackupRecord(state, {
    id: 'local-3',
    createdAt: '2026-11-27T15:30:00.000Z',
    source: 'local',
  });

  const capped = appendBackupRecord(appendBackupRecord([r1], r2, 2), r3, 2);
  assert.deepEqual(
    capped.map((b) => b.id),
    ['local-3', 'local-2']
  );

  const cloudMatch = createBackupRecord(state, {
    id: 'cloud-42',
    createdAt: '2026-11-27T15:30:02.000Z',
    source: 'cloud',
  });
  const merged = mergeCloudAndLocalBackups([cloudMatch], [r3, r2]);
  assert.deepEqual(
    merged.map((b) => b.id),
    ['cloud-42', 'local-2']
  );

  assert.equal(
    buildBackupDownloadFilename('2026-11-27T15:45:00.000Z', 'json'),
    'a-bears-batch-backup-2026-11-27T15-45.json'
  );
  assert.equal(
    buildBackupDownloadFilename('2026-11-27T15:45:00.000Z', 'md'),
    'a-bears-batch-backup-2026-11-27T15-45.md'
  );
});
