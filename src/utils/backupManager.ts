import type {
  BackupTriggerReason,
  DossierBackupRecord,
  DossierBackupSummary,
  InterviewState,
} from '../types/interview.ts';
import {
  buildDeveloperJsonExport,
  buildMarkdownBrief,
  computeOverallBottleIntake,
  computeProgressMetrics,
} from './dossierEngine.ts';

export const BACKUP_INTERVAL_MS = 15 * 60 * 1000; // 15 minutes
export const BACKUP_STORAGE_KEY = 'bears_batch_backups_v1';
export const MAX_LOCAL_BACKUPS = 24;
export const MAX_CLOUD_BACKUPS = 32;

export function cloneInterviewState(state: InterviewState): InterviewState {
  return JSON.parse(JSON.stringify(state)) as InterviewState;
}

export function buildBackupSummary(state: InterviewState): DossierBackupSummary {
  const metrics = computeProgressMetrics(state);
  const bottleIntake = computeOverallBottleIntake(state.bottles);
  const dialogueTurns = state.transcript.filter((t) => t.role !== 'system');

  return {
    transcriptCount: dialogueTurns.length,
    completedRequirements: metrics.completed,
    totalRequirements: metrics.total,
    filledBottleFields: bottleIntake.filledFields,
    totalBottleFields: bottleIntake.totalFields,
    bottlesCount: state.bottles.length,
    storylinesCount: state.storylines?.length ?? 0,
    annotationsCount: state.annotations?.length ?? 0,
    paymentProvider: state.logistics.paymentProvider,
  };
}

export function createBackupRecord(
  state: InterviewState,
  options: {
    id?: string;
    createdAt?: string;
    reason?: BackupTriggerReason;
    source?: 'cloud' | 'local';
  } = {}
): DossierBackupRecord {
  const snapshot = cloneInterviewState(state);
  const createdAt = options.createdAt ?? new Date().toISOString();
  const id =
    options.id ??
    `bkp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id,
    createdAt,
    reason: options.reason ?? 'scheduled',
    source: options.source ?? 'local',
    summary: buildBackupSummary(snapshot),
    snapshot,
    markdownExport: buildMarkdownBrief(snapshot),
    jsonExport: buildDeveloperJsonExport(snapshot),
  };
}

export function isBackupDue(
  lastBackupIso: string | null | undefined,
  nowMs: number = Date.now(),
  intervalMs: number = BACKUP_INTERVAL_MS
): boolean {
  if (!lastBackupIso) return true;
  const lastMs = Date.parse(lastBackupIso);
  if (!Number.isFinite(lastMs)) return true;
  return nowMs - lastMs >= intervalMs;
}

export function getNextBackupIso(
  lastBackupIso: string | null | undefined,
  nowMs: number = Date.now(),
  intervalMs: number = BACKUP_INTERVAL_MS
): string {
  const lastMs = lastBackupIso ? Date.parse(lastBackupIso) : Number.NaN;
  const baseMs = Number.isFinite(lastMs) ? lastMs : nowMs;
  return new Date(Math.max(baseMs + intervalMs, nowMs)).toISOString();
}

export function appendBackupRecord(
  existing: DossierBackupRecord[],
  record: DossierBackupRecord,
  maxCount: number = MAX_LOCAL_BACKUPS
): DossierBackupRecord[] {
  const filtered = existing.filter((b) => b.id !== record.id);
  return [record, ...filtered]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, maxCount);
}

export function mergeCloudAndLocalBackups(
  cloudBackups: DossierBackupRecord[],
  localBackups: DossierBackupRecord[],
  maxCount: number = MAX_CLOUD_BACKUPS
): DossierBackupRecord[] {
  const merged: DossierBackupRecord[] = [...cloudBackups];

  for (const local of localBackups) {
    const localMs = Date.parse(local.createdAt);
    const hasMatchingCloud = cloudBackups.some((cloud) => {
      if (cloud.id === local.id) return true;
      const cloudMs = Date.parse(cloud.createdAt);
      return (
        Number.isFinite(localMs) &&
        Number.isFinite(cloudMs) &&
        Math.abs(cloudMs - localMs) < 10_000 &&
        cloud.reason === local.reason
      );
    });
    if (!hasMatchingCloud) {
      merged.push(local);
    }
  }

  return merged
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, maxCount);
}

export function loadLocalBackups(): DossierBackupRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(BACKUP_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DossierBackupRecord =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof (item as DossierBackupRecord).id === 'string' &&
        typeof (item as DossierBackupRecord).createdAt === 'string' &&
        Boolean((item as DossierBackupRecord).snapshot)
    );
  } catch {
    return [];
  }
}

export function saveLocalBackups(records: DossierBackupRecord[]): void {
  if (typeof window === 'undefined') return;
  let list = records.slice(0, MAX_LOCAL_BACKUPS);
  while (list.length > 0) {
    try {
      window.localStorage.setItem(BACKUP_STORAGE_KEY, JSON.stringify(list));
      return;
    } catch {
      // Storage quota tight: drop oldest backup and retry
      list = list.slice(0, -1);
    }
  }
}

export function buildBackupDownloadFilename(
  createdAtIso: string,
  ext: 'json' | 'md'
): string {
  const date = new Date(createdAtIso);
  const safe = Number.isFinite(date.getTime())
    ? date.toISOString().replace(/[:.]/g, '-').slice(0, 16)
    : 'snapshot';
  return `a-bears-batch-backup-${safe}.${ext}`;
}
