import { relations } from 'drizzle-orm';
import { integer, jsonb, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';
import type { DossierBackupSummary, InterviewState } from '../types/interview.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const dossiers = pgTable('dossiers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull()
    .unique(),
  brandName: text('brand_name').notNull(),
  clientName: text('client_name').notNull(),
  stateJson: jsonb('state_json').$type<InterviewState>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const dossierBackups = pgTable('dossier_backups', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  reason: text('reason').notNull().default('scheduled'),
  summaryJson: jsonb('summary_json').$type<DossierBackupSummary>().notNull(),
  stateJson: jsonb('state_json').$type<InterviewState>().notNull(),
  markdownSnapshot: text('markdown_snapshot').notNull(),
  jsonSnapshot: jsonb('json_snapshot').$type<Record<string, unknown>>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mediaAssets = pgTable('media_assets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id)
    .notNull(),
  kind: text('kind').notNull(),
  title: text('title').notNull(),
  prompt: text('prompt').notNull(),
  aspectRatio: text('aspect_ratio').notNull(),
  mimeType: text('mime_type').notNull(),
  dataUrl: text('data_url').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  dossier: one(dossiers, {
    fields: [users.id],
    references: [dossiers.userId],
  }),
  backups: many(dossierBackups),
  mediaAssets: many(mediaAssets),
}));

export const dossiersRelations = relations(dossiers, ({ one }) => ({
  owner: one(users, {
    fields: [dossiers.userId],
    references: [users.id],
  }),
}));

export const dossierBackupsRelations = relations(dossierBackups, ({ one }) => ({
  owner: one(users, {
    fields: [dossierBackups.userId],
    references: [users.id],
  }),
}));

export const mediaAssetsRelations = relations(mediaAssets, ({ one }) => ({
  owner: one(users, {
    fields: [mediaAssets.userId],
    references: [users.id],
  }),
}));
