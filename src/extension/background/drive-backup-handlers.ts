import { message as uiMessage } from '@/lib/i18n'
import { msgGoogleDriveBackupIsUnavailableInThisBuild } from '@/lib/i18n/messages'
import {
  driveBackupPreviewRequestSchema,
  driveBackupPushRequestSchema,
  driveBackupRequestSchema,
  driveBackupRestorePreviewSchema,
  driveBackupRestoreRequestSchema,
  driveBackupRestoreResultSchema,
  driveBackupStatusSchema,
  driveBackupVersionsSchema,
} from '@/features/sync/api/drive-backup-contracts'
import type { DriveBackupState } from '@/features/sync/data/drive-backup-store'
import type { createDriveBackupService } from '@/features/sync/server/drive-backup-service'
import { onMessage } from '@/extension/messaging'
import { assertCanSenderCallExtensionMethod } from './runtime-policy'

type DriveBackupService = ReturnType<typeof createDriveBackupService>

export function registerDriveBackupHandlers(deps: {
  readService: () => DriveBackupService | undefined
  readHead: () => Promise<{ revision: number } | null>
  repairAlarm: () => Promise<unknown>
  armWatchdog: () => Promise<unknown>
}) {
  function service() {
    const active = deps.readService()
    if (!active)
      throw new Error(uiMessage(msgGoogleDriveBackupIsUnavailableInThisBuild))
    return active
  }

  async function status(state: DriveBackupState) {
    const head = await deps.readHead()
    const { lastVerified } = state
    return driveBackupStatusSchema.parse({
      mode: state.mode,
      pending: Boolean(
        state.restoreIntent ||
        (state.binding &&
          state.mode !== 'direction-required' &&
          head &&
          (!lastVerified || head.revision > lastVerified.revision)),
      ),
      cleanupPending: state.cleanupPending ?? false,
      restoreTakeoverPending: await service().hasPendingTakeover(state),
      lastVerified: lastVerified && {
        revision: lastVerified.revision,
        verifiedAt: lastVerified.verifiedAt,
      },
      failure: state.failure,
    })
  }

  async function update(
    work: () => Promise<DriveBackupState>,
    uploads = false,
  ) {
    try {
      if (uploads) await deps.armWatchdog().catch(() => {})
      return await status(await work())
    } finally {
      await deps.repairAlarm().catch(() => {})
    }
  }

  onMessage('driveBackup.getStatus', async ({ data, sender }) => {
    const { surface } = driveBackupRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod('driveBackup.getStatus', surface, sender)
    return status(await service().readState())
  })
  onMessage('driveBackup.connect', ({ data, sender }) => {
    const { surface } = driveBackupRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod('driveBackup.connect', surface, sender)
    return update(() => service().connect())
  })
  onMessage('driveBackup.listVersions', async ({ data, sender }) => {
    const { surface } = driveBackupRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'driveBackup.listVersions',
      surface,
      sender,
    )
    return driveBackupVersionsSchema.parse({
      versions: (await service().listVersions()).slice(0, 64),
    })
  })
  onMessage('driveBackup.previewRestore', async ({ data, sender }) => {
    const { surface, versionId } = driveBackupPreviewRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'driveBackup.previewRestore',
      surface,
      sender,
    )
    return driveBackupRestorePreviewSchema.parse(
      await service().previewRestore(versionId),
    )
  })
  onMessage('driveBackup.restore', async ({ data, sender }) => {
    const { surface, versionId, confirmationToken } =
      driveBackupRestoreRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod('driveBackup.restore', surface, sender)
    try {
      const { state, localRestored } = await service().restore(
        versionId,
        confirmationToken,
      )
      return driveBackupRestoreResultSchema.parse({
        outcome: !localRestored
          ? 'persistence-pending'
          : state.restoreIntent
            ? 'restore-takeover-pending'
            : 'durable',
        status: await status(state),
      })
    } finally {
      await deps.repairAlarm().catch(() => {})
    }
  })
  onMessage('driveBackup.pushNow', ({ data, sender }) => {
    const { surface, takeover } = driveBackupPushRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod('driveBackup.pushNow', surface, sender)
    return update(() => service().push(takeover), true)
  })
  onMessage('driveBackup.retry', ({ data, sender }) => {
    const { surface } = driveBackupRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod('driveBackup.retry', surface, sender)
    return update(() => service().retry(), true)
  })
  onMessage('driveBackup.disconnect', ({ data, sender }) => {
    const { surface } = driveBackupRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'driveBackup.disconnect',
      surface,
      sender,
    )
    return update(() => service().disconnect())
  })
}
