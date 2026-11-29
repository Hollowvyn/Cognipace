import { z } from 'zod'
import { backupRestorePreviewSchema } from '@/features/backup/api/backup-contracts'

const versionId = z.string().regex(/^[A-Za-z0-9_-]{1,256}$/)
const revision = z.number().int().nonnegative()
const timestamp = z.iso.datetime({ offset: true })

export const driveBackupRequestSchema = z.strictObject({
  surface: z.literal('dashboard'),
})
export const driveBackupPushRequestSchema = driveBackupRequestSchema.extend({
  takeover: z.boolean(),
})
export const driveBackupPreviewRequestSchema = driveBackupRequestSchema.extend({
  versionId,
})
export const driveBackupRestoreRequestSchema =
  driveBackupPreviewRequestSchema.extend({ confirmationToken: z.uuid() })

export const driveBackupFailureCodeSchema = z.enum([
  'reconnect-required',
  'account-mismatch',
  'folder-unavailable',
  'quota-exceeded',
  'corrupt-backup',
  'head-conflict',
  'transport',
  'local-storage',
  'restore-takeover-pending',
])
export const driveBackupStatusSchema = z.strictObject({
  mode: z.enum(['disconnected', 'direction-required', 'enabled', 'paused']),
  pending: z.boolean(),
  cleanupPending: z.boolean(),
  restoreTakeoverPending: z.boolean(),
  lastVerified: z.strictObject({ revision, verifiedAt: timestamp }).nullable(),
  failure: driveBackupFailureCodeSchema.nullable(),
})
const driveBackupVersionSchema = z.strictObject({
  versionId,
  createdAt: timestamp,
  size: z.number().int().positive(),
})
export const driveBackupVersionsSchema = z.strictObject({
  versions: z.array(driveBackupVersionSchema).max(64),
})
export const driveBackupRestorePreviewSchema = z.strictObject({
  version: driveBackupVersionSchema,
  preview: backupRestorePreviewSchema,
})
export const driveBackupRestoreResultSchema = z.strictObject({
  outcome: z.enum([
    'durable',
    'persistence-pending',
    'restore-takeover-pending',
  ]),
  status: driveBackupStatusSchema,
})

export type DriveBackupRequest = z.infer<typeof driveBackupRequestSchema>
export type DriveBackupPushRequest = z.infer<
  typeof driveBackupPushRequestSchema
>
export type DriveBackupPreviewRequest = z.infer<
  typeof driveBackupPreviewRequestSchema
>
export type DriveBackupRestoreRequest = z.infer<
  typeof driveBackupRestoreRequestSchema
>
export type DriveBackupFailureCode = z.infer<
  typeof driveBackupFailureCodeSchema
>
export type DriveBackupStatus = z.infer<typeof driveBackupStatusSchema>
export type DriveBackupVersion = z.infer<typeof driveBackupVersionSchema>
export type DriveBackupVersions = z.infer<typeof driveBackupVersionsSchema>
export type DriveBackupRestorePreview = z.infer<
  typeof driveBackupRestorePreviewSchema
>
export type DriveBackupRestoreResult = z.infer<
  typeof driveBackupRestoreResultSchema
>
