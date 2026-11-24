import { and, desc, eq } from 'drizzle-orm';
import type { InterviewState } from '../types/interview.ts';
import { db } from './index.ts';
import { dossiers, mediaAssets, users } from './schema.ts';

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
