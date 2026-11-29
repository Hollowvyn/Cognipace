import { describe, expect, it } from 'vitest'
import {
  assertCanSenderCallExtensionMethod,
  canCallExtensionMethod,
} from '@/extension/background/runtime-policy'
import {
  driveBackupPreviewRequestSchema,
  driveBackupPushRequestSchema,
  driveBackupRequestSchema,
  driveBackupRestoreRequestSchema,
  driveBackupRestoreResultSchema,
  driveBackupStatusSchema,
  driveBackupVersionsSchema,
} from './drive-backup-contracts'

const dashboard = { surface: 'dashboard' }
const versionId = 'safe-version'
const confirmationToken = '914bfa81-6a83-482a-865b-afc091747fdf'
const status = {
  mode: 'enabled',
  pending: true,
  cleanupPending: false,
  restoreTakeoverPending: false,
  lastVerified: {
    revision: 12,
    verifiedAt: '2026-11-28T21:00:00.000Z',
  },
  failure: null,
}

describe('Drive dashboard contracts', () => {
  it('requires the actual dashboard sender for each capability', () => {
    for (const method of [
      'getStatus',
      'connect',
      'listVersions',
      'pushNow',
      'previewRestore',
      'restore',
      'retry',
      'disconnect',
    ].map((name) => 'driveBackup.' + name)) {
      expect(canCallExtensionMethod(method, 'dashboard')).toBe(true)
      expect(canCallExtensionMethod(method, 'popup')).toBe(false)
      expect(canCallExtensionMethod(method, 'content-script')).toBe(false)
      expect(() =>
        assertCanSenderCallExtensionMethod(method, 'dashboard', {
          url: 'https://leetcode.com/problems/two-sum/',
          tab: { id: 1 },
        }),
      ).toThrow()
    }
  })

  it('requires an explicit takeover decision and binds both preview and version on restore', () => {
    expect(driveBackupRequestSchema.parse(dashboard)).toEqual(dashboard)
    expect(
      driveBackupRequestSchema.safeParse({ surface: 'popup' }).success,
    ).toBe(false)
    expect(driveBackupPushRequestSchema.safeParse(dashboard).success).toBe(
      false,
    )
    expect(
      driveBackupPushRequestSchema.parse({ ...dashboard, takeover: false }),
    ).toEqual({ ...dashboard, takeover: false })
    expect(
      driveBackupPreviewRequestSchema.parse({ ...dashboard, versionId }),
    ).toEqual({ ...dashboard, versionId })
    expect(
      driveBackupPreviewRequestSchema.safeParse({
        ...dashboard,
        versionId: 'a'.repeat(256),
      }).success,
    ).toBe(true)
    expect(
      driveBackupPreviewRequestSchema.safeParse({
        ...dashboard,
        versionId: 'a'.repeat(257),
      }).success,
    ).toBe(false)
    expect(
      driveBackupRestoreRequestSchema.parse({
        ...dashboard,
        versionId,
        confirmationToken,
      }),
    ).toEqual({ ...dashboard, versionId, confirmationToken })
    expect(
      driveBackupRestoreRequestSchema.safeParse({
        ...dashboard,
        confirmationToken,
      }).success,
    ).toBe(false)
    expect(
      driveBackupRestoreRequestSchema.safeParse({ ...dashboard, versionId })
        .success,
    ).toBe(false)
  })

  it('accepts useful compact status and rejects binding or byte payload fields', () => {
    expect(driveBackupStatusSchema.parse(status)).toEqual(status)
    expect(
      driveBackupStatusSchema.safeParse({ ...status, accountId: 'account' })
        .success,
    ).toBe(false)
    expect(
      driveBackupStatusSchema.safeParse({
        ...status,
        accessToken: 'not-a-token',
      }).success,
    ).toBe(false)
    const version = {
      versionId,
      createdAt: '2026-11-28T21:00:00.000Z',
      size: 1234,
    }
    expect(driveBackupVersionsSchema.parse({ versions: [version] })).toEqual({
      versions: [version],
    })
    expect(
      driveBackupVersionsSchema.safeParse({
        versions: [{ ...version, sha256: 'hash' }],
      }).success,
    ).toBe(false)
    expect(
      driveBackupRestoreResultSchema.parse({
        outcome: 'restore-takeover-pending',
        status,
      }).outcome,
    ).toBe('restore-takeover-pending')
  })
})
