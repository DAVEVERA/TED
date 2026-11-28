import { and, desc, eq, inArray } from 'drizzle-orm';
import type {
  BackupTriggerReason,
  DossierBackupRecord,
  InterviewState,
} from '../types/interview.ts';
import {
  BACKUP_INTERVAL_MS,
  buildBackupSummary,
  MAX_CLOUD_BACKUPS,
} from '../utils/backupManager.ts';
import {
  buildDeveloperJsonExport,
  buildMarkdownBrief,
} from '../utils/dossierEngine.ts';
import { db } from './index.ts';
import { dossierBackups, dossiers, mediaAssets, users } from './schema.ts';

export async function getOrCreateUser(uid: string, email: string) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email: email || 'onbekend@bearsbatch.nl',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: email || 'onbekend@bearsbatch.nl',
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database error in getOrCreateUser:', error);
    throw new Error('Kan gebruikersprofiel niet ophalen of opslaan.', { cause: error });
  }
}

export async function getUserDossier(uid: string, email: string) {
  try {
    const user = await getOrCreateUser(uid, email);
    const rows = await db
      .select()
      .from(dossiers)
      .where(eq(dossiers.userId, user.id))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Database error in getUserDossier:', error);
    throw new Error('Kan opgeslagen dossier niet laden.', { cause: error });
  }
}

export async function saveUserDossier(
  uid: string,
  email: string,
  state: InterviewState
) {
  try {
    const user = await getOrCreateUser(uid, email);
    const result = await db
      .insert(dossiers)
      .values({
        userId: user.id,
        brandName: state.brandName,
        clientName: state.clientName,
        stateJson: state,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: dossiers.userId,
        set: {
          brandName: state.brandName,
          clientName: state.clientName,
          stateJson: state,
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database error in saveUserDossier:', error);
    throw new Error('Kan dossier niet opslaan.', { cause: error });
  }
}

function mapBackupRow(row: typeof dossierBackups.$inferSelect): DossierBackupRecord {
  const reason: BackupTriggerReason =
    row.reason === 'manual' || row.reason === 'pre_restore' ? row.reason : 'scheduled';
  return {
    id: `cloud-${row.id}`,
    createdAt: (row.createdAt ?? new Date()).toISOString(),
    reason,
    source: 'cloud',
    summary: row.summaryJson,
    snapshot: row.stateJson,
    markdownExport: row.markdownSnapshot,
    jsonExport: row.jsonSnapshot,
  };
}

async function insertBackupForUserId(
  userId: number,
  state: InterviewState,
  reason: BackupTriggerReason
): Promise<DossierBackupRecord> {
  const summary = buildBackupSummary(state);
  const markdownSnapshot = buildMarkdownBrief(state);
  const jsonSnapshot = buildDeveloperJsonExport(state);

  const inserted = await db
    .insert(dossierBackups)
    .values({
      userId,
      reason,
      summaryJson: summary,
      stateJson: state,
      markdownSnapshot,
      jsonSnapshot,
      createdAt: new Date(),
    })
    .returning();

  // Keep only the newest MAX_CLOUD_BACKUPS snapshots per user
  const allRows = await db
    .select({ id: dossierBackups.id })
    .from(dossierBackups)
    .where(eq(dossierBackups.userId, userId))
    .orderBy(desc(dossierBackups.createdAt));

  if (allRows.length > MAX_CLOUD_BACKUPS) {
    const staleIds = allRows.slice(MAX_CLOUD_BACKUPS).map((r) => r.id);
    if (staleIds.length > 0) {
      await db
        .delete(dossierBackups)
        .where(
          and(
            eq(dossierBackups.userId, userId),
            inArray(dossierBackups.id, staleIds)
          )
        );
    }
  }

  return mapBackupRow(inserted[0]);
}

export async function listUserDossierBackups(
  uid: string,
  email: string
): Promise<DossierBackupRecord[]> {
  try {
    const user = await getOrCreateUser(uid, email);
    const rows = await db
      .select()
      .from(dossierBackups)
      .where(eq(dossierBackups.userId, user.id))
      .orderBy(desc(dossierBackups.createdAt))
      .limit(MAX_CLOUD_BACKUPS);
    return rows.map(mapBackupRow);
  } catch (error) {
    console.error('Database error in listUserDossierBackups:', error);
    throw new Error('Kan dossier-backups niet ophalen.', { cause: error });
  }
}

export async function createUserDossierBackup(
  uid: string,
  email: string,
  state: InterviewState,
  reason: BackupTriggerReason = 'scheduled'
): Promise<DossierBackupRecord> {
  try {
    const user = await getOrCreateUser(uid, email);
    await saveUserDossier(uid, email, state);
    return await insertBackupForUserId(user.id, state, reason);
  } catch (error) {
    console.error('Database error in createUserDossierBackup:', error);
    throw new Error('Kan dossier-backup niet opslaan.', { cause: error });
  }
}

export async function deleteUserDossierBackup(
  uid: string,
  email: string,
  backupId: number
) {
  try {
    const user = await getOrCreateUser(uid, email);
    await db
      .delete(dossierBackups)
      .where(
        and(eq(dossierBackups.id, backupId), eq(dossierBackups.userId, user.id))
      );
  } catch (error) {
    console.error('Database error in deleteUserDossierBackup:', error);
    throw new Error('Kan dossier-backup niet verwijderen.', { cause: error });
  }
}

export async function runScheduledDossierBackups(): Promise<number> {
  const allDossiers = await db.select().from(dossiers);
  let createdCount = 0;
  const nowMs = Date.now();

  for (const row of allDossiers) {
    const latest = await db
      .select({ createdAt: dossierBackups.createdAt })
      .from(dossierBackups)
      .where(eq(dossierBackups.userId, row.userId))
      .orderBy(desc(dossierBackups.createdAt))
      .limit(1);

    const lastBackupMs = latest[0]?.createdAt?.getTime() ?? 0;
    const updatedMs = row.updatedAt?.getTime() ?? 0;

    if (
      lastBackupMs === 0 ||
      (nowMs - lastBackupMs >= BACKUP_INTERVAL_MS && updatedMs > lastBackupMs)
    ) {
      await insertBackupForUserId(row.userId, row.stateJson, 'scheduled');
      createdCount += 1;
    }
  }

  return createdCount;
}

export async function listUserMediaAssets(uid: string, email: string) {
  try {
    const user = await getOrCreateUser(uid, email);
    return await db
      .select()
      .from(mediaAssets)
      .where(eq(mediaAssets.userId, user.id))
      .orderBy(desc(mediaAssets.createdAt))
      .limit(24);
  } catch (error) {
    console.error('Database error in listUserMediaAssets:', error);
    throw new Error('Kan mediabibliotheek niet laden.', { cause: error });
  }
}

export async function createUserMediaAsset(
  uid: string,
  email: string,
  asset: {
    kind: 'image' | 'video';
    title: string;
    prompt: string;
    aspectRatio: string;
    mimeType: string;
    dataUrl: string;
  }
) {
  try {
    const user = await getOrCreateUser(uid, email);
    const result = await db
      .insert(mediaAssets)
      .values({
        userId: user.id,
        kind: asset.kind,
        title: asset.title,
        prompt: asset.prompt,
        aspectRatio: asset.aspectRatio,
        mimeType: asset.mimeType,
        dataUrl: asset.dataUrl,
      })
      .returning();
    return result[0];
  } catch (error) {
    console.error('Database error in createUserMediaAsset:', error);
    throw new Error('Kan media-item niet bewaren.', { cause: error });
  }
}

export async function deleteUserMediaAsset(
  uid: string,
  email: string,
  assetId: number
) {
  try {
    const user = await getOrCreateUser(uid, email);
    await db
      .delete(mediaAssets)
      .where(and(eq(mediaAssets.id, assetId), eq(mediaAssets.userId, user.id)));
  } catch (error) {
    console.error('Database error in deleteUserMediaAsset:', error);
    throw new Error('Kan media-item niet verwijderen.', { cause: error });
  }
}
