import { message as uiMessage } from '@/lib/i18n'
import {
  msgSelectedFileIsNotACogniPaceBackup,
  msgUnsupportedBackupVersionCogniPaceSupportsBackupVersions,
} from '@/lib/i18n/messages'
import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import { z } from 'zod'

import { buildTopicGraph } from '@/features/problems/domain/topic-graph'
import { buildTopicLookup } from '@/features/problems/domain/topic-taxonomy'
import { notesArchiveSchema } from '@/features/notes/domain/notes-records'
import {
  backupPracticeDataV6Schema,
  backupDataV6Schema,
  backupFileV6Schema,
  backupTracksDataV5Schema,
} from './backup-legacy-contracts'
import { normalizeLegacyBackupToV7 } from '../domain/backup-normalization'

export {
  backupProblemRowSchema,
  backupTopicRowSchema,
  backupTopicAliasRowSchema,
  backupTopicRelationRowSchema,
  backupCompanyRowSchema,
  backupProblemTopicRowSchema,
  backupProblemCompanyRowSchema,
  backupProblemPracticeRowSchema,
  backupFsrsCardRowSchema,
  backupReviewAttemptRowSchema,
  backupTrackRowSchema,
  backupTrackGroupRowSchema,
  backupTrackMembershipRowSchema,
  backupTrackProgressRowSchema,
  backupTrackSessionRowSchema,
  backupSettingsKvRowSchema,
} from './backup-legacy-contracts'

export const backupSchemaVersion = 7
export const minimumSupportedBackupSchemaVersion = 1
const isoDatetimeSchema = utcIsoDatetimeSchema
export const backupPracticeDataSchema = backupPracticeDataV6Schema
export const backupTracksDataSchema = backupTracksDataV5Schema
export const backupDataSchema = backupDataV6Schema
export const backupFileSchema = backupFileV6Schema.extend({
  schemaVersion: z.literal(backupSchemaVersion),
  notesArchive: z.lazy(() => notesArchiveSchema),
})

export const backupRequestSchema = z.strictObject({
  surface: z.literal('dashboard'),
})

export const backupResetRequestSchema = backupRequestSchema.extend({
  commandId: z.string().trim().min(1).optional(),
})
export type BackupResetRequest = z.infer<typeof backupResetRequestSchema>

export const backupPayloadRequestSchema = z.strictObject({
  surface: z.literal('dashboard'),
  backup: z.unknown(),
  confirmationToken: z.string().min(1).optional(),
})

const backupSourceSchema = z.strictObject({
  appVersion: z.string().optional(),
  extensionVersion: z.string().optional(),
})

const backupSummaryCountsSchema = z.strictObject({
  problems: z.number().int().min(0),
  topics: z.number().int().min(0),
  topicAliases: z.number().int().min(0),
  topicRelations: z.number().int().min(0),
  companies: z.number().int().min(0),
  problemTopics: z.number().int().min(0),
  problemCompanies: z.number().int().min(0),
  problemPractice: z.number().int().min(0),
  fsrsCards: z.number().int().min(0),
  reviewAttempts: z.number().int().min(0),
  tracks: z.number().int().min(0),
  trackGroups: z.number().int().min(0),
  trackMemberships: z.number().int().min(0),
  trackProgress: z.number().int().min(0),
  trackSession: z.number().int().min(0),
  settings: z.number().int().min(0),
  notes: z.number().int().min(0),
  submissions: z.number().int().min(0),
  assessments: z.number().int().min(0),
  savedAiInclusions: z.number().int().min(0),
  payloadBytes: z.number().int().min(0),
})

export const backupSummarySchema = z.strictObject({
  schemaVersion: z.number().int().positive(),
  exportedAt: isoDatetimeSchema,
  source: backupSourceSchema,
  counts: backupSummaryCountsSchema,
})

export const backupRestorePreviewSchema = backupSummarySchema.extend({
  confirmationToken: z.string().min(1),
  sourceSchemaVersion: z.number().int().positive(),
  archiveAbsent: z.boolean(),
  removesCurrentArchive: z.boolean(),
})
export type BackupRestorePreview = z.infer<typeof backupRestorePreviewSchema>

export type BackupFile = z.infer<typeof backupFileSchema>
export type BackupData = z.infer<typeof backupDataSchema>
export type BackupRequest = z.infer<typeof backupRequestSchema>
export type BackupPayloadRequest = z.infer<typeof backupPayloadRequestSchema>
export type BackupSummary = z.infer<typeof backupSummarySchema>

export const backupReplacementKindSchema = z.enum([
  'restore',
  'reset',
  'gist-pull',
  'problem-reset',
  'problem-delete',
])
const pendingReplacementShape = {
  kind: backupReplacementKindSchema,
  summary: backupSummarySchema.nullable(),
}
export const backupReplacementStateSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('idle') }),
  z.strictObject({
    status: z.literal('persistence-pending'),
    ...pendingReplacementShape,
  }),
  z.strictObject({
    status: z.literal('durable-sync-metadata-pending'),
    ...pendingReplacementShape,
  }),
])
export const backupReplacementResultSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('no-pending') }),
  z.strictObject({
    status: z.literal('persistence-pending'),
    ...pendingReplacementShape,
  }),
  z.strictObject({
    status: z.literal('durable'),
    syncMetadataPending: z.boolean(),
    ...pendingReplacementShape,
  }),
])
export type BackupReplacementKind = z.infer<typeof backupReplacementKindSchema>
export type BackupReplacementPending = {
  kind: BackupReplacementKind
  summary: BackupSummary | null
}
export type BackupReplacementState = z.infer<
  typeof backupReplacementStateSchema
>
export type BackupReplacementResult = z.infer<
  typeof backupReplacementResultSchema
>

const backupEnvelopePreflightSchema = z.object({
  schemaVersion: z.number().int(),
  app: z.string(),
})

export function parseBackupFileForCurrentApp(input: unknown): BackupFile {
  const envelope = backupEnvelopePreflightSchema.parse(input)
  if (envelope.app !== 'cognipace') {
    throw new Error(uiMessage(msgSelectedFileIsNotACogniPaceBackup))
  }
  if (
    envelope.schemaVersion < minimumSupportedBackupSchemaVersion ||
    envelope.schemaVersion > backupSchemaVersion
  ) {
    throw new Error(
      uiMessage(msgUnsupportedBackupVersionCogniPaceSupportsBackupVersions, {
        schemaVersion: envelope.schemaVersion,
        minimumSupportedBackupSchemaVersion:
          minimumSupportedBackupSchemaVersion,
        backupSchemaVersion: backupSchemaVersion,
      }),
    )
  }
  const normalized =
    envelope.schemaVersion < backupSchemaVersion
      ? normalizeLegacyBackupToV7(input)
      : input
  const backup = backupFileSchema.parse(normalized)
  buildTopicLookup(backup.data.topics, backup.data.topicAliases)
  buildTopicGraph(backup.data.topics, backup.data.topicRelations)
  return backup
}

export function createBackupSummary(backup: BackupFile): BackupSummary {
  return backupSummarySchema.parse({
    schemaVersion: backup.schemaVersion,
    exportedAt: backup.exportedAt,
    source: backup.source,
    counts: {
      problems: backup.data.problems.length,
      topics: backup.data.topics.length,
      topicAliases: backup.data.topicAliases.length,
      topicRelations: backup.data.topicRelations.length,
      companies: backup.data.companies.length,
      problemTopics: backup.data.problemTopics.length,
      problemCompanies: backup.data.problemCompanies.length,
      problemPractice: backup.data.practice.problemPractice.length,
      fsrsCards: backup.data.practice.fsrsCards.length,
      reviewAttempts: backup.data.practice.reviewAttempts.length,
      tracks: backup.data.tracks.tracks.length,
      trackGroups: backup.data.tracks.groups.length,
      trackMemberships: backup.data.tracks.memberships.length,
      trackProgress: backup.data.tracks.progress.length,
      trackSession: backup.data.tracks.session.length,
      settings: backup.data.settings.length,
      notes: backup.notesArchive.notes.length,
      submissions: backup.notesArchive.submissions.length,
      assessments: backup.notesArchive.assessments.length,
      savedAiInclusions: backup.notesArchive.savedAiNotes.length,
      payloadBytes: backup.notesArchive.payloads.reduce(
        (total, payload) => total + payload.byteLength,
        0,
      ),
    },
  })
}

// Data Management distinguishes logical archive bytes from the optional browser estimate.
export { notesArchiveUsageSchema as dataManagementStorageStatusSchema } from '@/features/notes/domain/notes-usage'
