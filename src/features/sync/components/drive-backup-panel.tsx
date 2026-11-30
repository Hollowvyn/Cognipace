import {
  displayNumber,
  getDateFormatter,
  message as uiMessage,
} from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgMebibytes,
  msgKibibytes,
  msgADriveBackupCouldNotBeVerified,
  msgBackUpNow,
  msgBackUpThisDevice,
  msgBackUpThisDeviceToDrive,
  msgBytesf726fa,
  msgChooseWhetherToBackUpThisDeviceOrPreview,
  msgChromeIsUsingADifferentGoogleAccountReconnectWith,
  msgCogniPaceCouldNotFinishSavingLocally,
  msgConfirmABackupFromThisDeviceToContinueThe,
  msgConfirmBackup,
  msgConfirmDriveRestore,
  msgConnectGoogleDrive,
  msgCouldNotBackUpToGoogleDrive,
  msgCouldNotConnectToGoogleDrive,
  msgCouldNotDisconnectGoogleDrive,
  msgCouldNotFinishRestoringTheSelectedDriveBackup,
  msgCouldNotLoadDriveBackupStatus,
  msgCouldNotLoadDriveVersions,
  msgCouldNotRetryTheDriveBackup,
  msgCouldNotVerifyTheSelectedDriveVersion,
  msgDisconnectGoogleDrive,
  msgDriveBackupCleanupIsPending,
  msgDriveBackupIsPending,
  msgDriveBackupRestored,
  msgDriveHasConflictingBackups,
  msgDriveHasConflictingBackupsChooseWhichDataToKeep,
  msgDrivePreviewVersionChanged,
  msgDriveVersion,
  msgDriveVersionFrom,
  msgGoogleDriveAccessWasNotGranted,
  msgGoogleDriveBackup,
  msgGoogleDriveIsOutOfSpaceFreeSpaceAnd,
  msgGoogleDriveIsUnavailableTryAgain,
  msgLastVerifiedRevision,
  msgLoadingDriveBackupStatus,
  msgLocalDataRestoredDriveTakeoverStillNeedsRetry,
  msgLookingForDriveVersions,
  msgNoDriveVersionsFound,
  msgNotes,
  msgPreviewDriveRestore,
  msgPrivacyPolicy,
  msgProblems8e6b86,
  msgReconnectGoogleDrive,
  msgReconnectGoogleDriveToResumeBackups,
  msgRestoreDriveBackup,
  msgRetryDriveBackup,
  msgRetryDriveVersions,
  msgRetryStatus,
  msgSavedAINotes,
  msgSubmissions,
  msgText3a0478,
  msgTheDriveBackupFolderIsUnavailable,
  msgTheDriveRestoreStillNeedsAttention,
  msgThisWillReplaceTheCurrentLocalStudyDataWith,
  msgUseThisDeviceSCurrentStudyDataAsThe,
} from '@/lib/i18n/messages'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { Surface } from '@/components/ui/surface'
import { sendMessage } from '@/extension/runtime-client'
import { privacyPolicyUrl } from '@/lib/privacy-policy'
import type { BackupConfirmationDialog } from '@/features/backup'
import {
  isDriveBackupConfigured,
  requestDriveConnection,
} from '@/platform/google/drive-permissions'
import { queryKeys } from '@/platform/query/query-keys'
import {
  driveBackupRestorePreviewSchema,
  driveBackupRestoreResultSchema,
  driveBackupStatusSchema,
  driveBackupVersionsSchema,
  type DriveBackupFailureCode,
  type DriveBackupRestorePreview,
  type DriveBackupStatus,
} from '../api/drive-backup-contracts'

const dashboard = { surface: 'dashboard' } as const
const statusKey = [...queryKeys.sync.all, 'drive-backup', 'status'] as const
const versionsKey = [...queryKeys.sync.all, 'drive-backup', 'versions'] as const
const dateFormat = getDateFormatter({
  dateStyle: 'medium',
  timeStyle: 'medium',
})
const failureText: Record<DriveBackupFailureCode, string> = {
  'reconnect-required': uiMessage(msgReconnectGoogleDriveToResumeBackups),
  'account-mismatch': uiMessage(
    msgChromeIsUsingADifferentGoogleAccountReconnectWith,
  ),
  'folder-unavailable': uiMessage(msgTheDriveBackupFolderIsUnavailable),
  'quota-exceeded': uiMessage(msgGoogleDriveIsOutOfSpaceFreeSpaceAnd),
  'corrupt-backup': uiMessage(msgADriveBackupCouldNotBeVerified),
  'head-conflict': uiMessage(
    msgDriveHasConflictingBackupsChooseWhichDataToKeep,
  ),
  transport: uiMessage(msgGoogleDriveIsUnavailableTryAgain),
  'local-storage': uiMessage(msgCogniPaceCouldNotFinishSavingLocally),
  'restore-takeover-pending': uiMessage(msgTheDriveRestoreStillNeedsAttention),
}
const takeoverPendingText = uiMessage(
  msgLocalDataRestoredDriveTakeoverStillNeedsRetry,
)

type Props = {
  ConfirmationDialog: typeof BackupConfirmationDialog
  localReplacementPending?: boolean
}
type Confirmation =
  | { kind: 'takeover' }
  | { kind: 'restore'; value: DriveBackupRestorePreview }

export function DriveBackupPanel(props: Props) {
  if (props.localReplacementPending || !isDriveBackupConfigured()) return null
  return <ConfiguredDriveBackupPanel {...props} />
}

function ConfiguredDriveBackupPanel({ ConfirmationDialog }: Props) {
  const titleId = useId()
  const versionId = useId()
  const queryClient = useQueryClient()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState('')
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const statusQuery = useQuery({
    queryKey: statusKey,
    queryFn: async () =>
      driveBackupStatusSchema.parse(
        await sendMessage('driveBackup.getStatus', dashboard),
      ),
  })
  const status = statusQuery.data
  const connected = status !== undefined && status.mode !== 'disconnected'
  const needsConsent =
    status?.failure === 'reconnect-required' ||
    status?.failure === 'account-mismatch'
  const takeoverPending = status?.restoreTakeoverPending === true
  const headConflict = status?.failure === 'head-conflict'
  const needsWriterChoice =
    headConflict || (!takeoverPending && status?.failure === 'corrupt-backup')
  const canChooseVersion = connected && !needsConsent && !takeoverPending
  const canPush =
    connected && !needsConsent && (!takeoverPending || needsWriterChoice)
  const versionsQuery = useQuery({
    queryKey: versionsKey,
    queryFn: async () =>
      driveBackupVersionsSchema.parse(
        await sendMessage('driveBackup.listVersions', dashboard),
      ),
    enabled: canChooseVersion,
  })
  const versions = versionsQuery.data?.versions ?? []
  const selected =
    versions.find((version) => version.versionId === selectedId) ?? versions[0]
  const choosesDirection =
    needsWriterChoice ||
    (!takeoverPending && status?.mode === 'direction-required')

  function closeConfirmation() {
    setError(null)
    setConfirmation(null)
  }

  async function run(action: () => Promise<void>, failure: string) {
    setBusy(true)
    setError(null)
    setNotice(null)
    try {
      await action()
    } catch {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  function publishStatus(next: DriveBackupStatus) {
    queryClient.setQueryData(statusKey, driveBackupStatusSchema.parse(next))
    if (next.mode === 'disconnected') {
      queryClient.removeQueries({ queryKey: versionsKey })
      setSelectedId('')
    } else {
      void queryClient.invalidateQueries({ queryKey: versionsKey })
    }
  }

  function connect() {
    // Start Chrome permission and consent from the button's user gesture.
    void run(async () => {
      if (!(await requestDriveConnection())) {
        setError(uiMessage(msgGoogleDriveAccessWasNotGranted))
        return
      }
      publishStatus(await sendMessage('driveBackup.connect', dashboard))
    }, uiMessage(msgCouldNotConnectToGoogleDrive))
  }

  function push(takeover: boolean) {
    void run(async () => {
      publishStatus(
        await sendMessage('driveBackup.pushNow', { ...dashboard, takeover }),
      )
      closeConfirmation()
    }, uiMessage(msgCouldNotBackUpToGoogleDrive))
  }

  function previewRestore() {
    if (!selected) return
    void run(async () => {
      const value = driveBackupRestorePreviewSchema.parse(
        await sendMessage('driveBackup.previewRestore', {
          ...dashboard,
          versionId: selected.versionId,
        }),
      )
      if (value.version.versionId !== selected.versionId)
        throw new Error(uiMessage(msgDrivePreviewVersionChanged))
      setConfirmation({ kind: 'restore', value })
    }, uiMessage(msgCouldNotVerifyTheSelectedDriveVersion))
  }

  function restore(value: DriveBackupRestorePreview) {
    void run(async () => {
      try {
        const result = driveBackupRestoreResultSchema.parse(
          await sendMessage('driveBackup.restore', {
            ...dashboard,
            versionId: value.version.versionId,
            confirmationToken: value.preview.confirmationToken,
          }),
        )
        publishStatus(result.status)
        closeConfirmation()
        if (result.outcome === 'durable')
          setNotice(uiMessage(msgDriveBackupRestored))
      } finally {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.backup.pendingReplacement(),
        })
      }
    }, uiMessage(msgCouldNotFinishRestoringTheSelectedDriveBackup))
  }

  function retry() {
    void run(async () => {
      publishStatus(await sendMessage('driveBackup.retry', dashboard))
    }, uiMessage(msgCouldNotRetryTheDriveBackup))
  }

  function disconnect() {
    void run(async () => {
      publishStatus(await sendMessage('driveBackup.disconnect', dashboard))
    }, uiMessage(msgCouldNotDisconnectGoogleDrive))
  }

  return (
    <Surface aria-labelledby={titleId} className="grid gap-3">
      <h3 id={titleId} className="text-base font-semibold">
        {uiMessage(msgGoogleDriveBackup)}
      </h3>
      <a
        className="w-fit text-[length:var(--cp-copy-font-size)] text-primary underline underline-offset-4"
        href={privacyPolicyUrl}
        rel="noopener noreferrer"
        target="_blank"
      >
        {uiMessage(msgPrivacyPolicy)}
      </a>
      {statusQuery.isPending ? (
        <InlineStatus>{uiMessage(msgLoadingDriveBackupStatus)}</InlineStatus>
      ) : null}
      {statusQuery.isError ? (
        <div className="grid gap-2">
          <InlineStatus role="alert" tone="danger">
            {uiMessage(msgCouldNotLoadDriveBackupStatus)}
          </InlineStatus>
          <div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void statusQuery.refetch()}
            >
              {uiMessage(msgRetryStatus)}
            </Button>
          </div>
        </div>
      ) : null}
      {status ? (
        <>
          {status.lastVerified ? (
            <p className="m-0 text-base">
              {uiMessageParts(msgLastVerifiedRevision, {
                undefined: dateFormat.format(
                  new Date(status.lastVerified.verifiedAt),
                ),
                displayNumber: displayNumber(status.lastVerified.revision),
              })}
            </p>
          ) : null}
          {status.pending ? (
            <InlineStatus>{uiMessage(msgDriveBackupIsPending)}</InlineStatus>
          ) : null}
          {status.cleanupPending ? (
            <InlineStatus>
              {uiMessage(msgDriveBackupCleanupIsPending)}
            </InlineStatus>
          ) : null}
          {takeoverPending ? (
            <InlineStatus>{takeoverPendingText}</InlineStatus>
          ) : null}
          {status.failure &&
          !(
            takeoverPending && status.failure === 'restore-takeover-pending'
          ) ? (
            <InlineStatus role="alert" tone="danger">
              {takeoverPending && status.failure === 'head-conflict'
                ? uiMessage(msgDriveHasConflictingBackups)
                : failureText[status.failure]}
            </InlineStatus>
          ) : null}
          {notice ? <InlineStatus>{notice}</InlineStatus> : null}
          {error && !confirmation ? (
            <InlineStatus role="alert" tone="danger">
              {error}
            </InlineStatus>
          ) : null}
          {choosesDirection ? (
            <p className="m-0 text-base">
              {takeoverPending
                ? uiMessage(msgConfirmABackupFromThisDeviceToContinueThe)
                : uiMessage(msgChooseWhetherToBackUpThisDeviceOrPreview)}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {!connected || needsConsent ? (
              <Button size="sm" disabled={busy} onClick={connect}>
                {connected
                  ? uiMessage(msgReconnectGoogleDrive)
                  : uiMessage(msgConnectGoogleDrive)}
              </Button>
            ) : null}
            {canPush ? (
              <Button
                size="sm"
                disabled={busy}
                onClick={() => {
                  if (choosesDirection) {
                    setError(null)
                    setConfirmation({ kind: 'takeover' })
                  } else push(false)
                }}
              >
                {choosesDirection
                  ? uiMessage(msgBackUpThisDevice)
                  : uiMessage(msgBackUpNow)}
              </Button>
            ) : null}
            {connected &&
            !needsConsent &&
            !choosesDirection &&
            (status.pending ||
              status.cleanupPending ||
              takeoverPending ||
              status.failure) ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={retry}
              >
                {uiMessage(msgRetryDriveBackup)}
              </Button>
            ) : null}
            {connected ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={disconnect}
              >
                {uiMessage(msgDisconnectGoogleDrive)}
              </Button>
            ) : null}
          </div>
          {canChooseVersion ? (
            versionsQuery.isError ? (
              <div className="grid gap-2">
                <InlineStatus role="alert" tone="danger">
                  {uiMessage(msgCouldNotLoadDriveVersions)}
                </InlineStatus>
                <div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void versionsQuery.refetch()}
                  >
                    {uiMessage(msgRetryDriveVersions)}
                  </Button>
                </div>
              </div>
            ) : selected ? (
              <div className="grid gap-2">
                <label className="text-base font-medium" htmlFor={versionId}>
                  {uiMessage(msgDriveVersion)}
                </label>
                <select
                  className="min-w-0 rounded-md border bg-background px-2 py-1 text-base"
                  id={versionId}
                  disabled={busy}
                  value={selected.versionId}
                  onChange={(event) => setSelectedId(event.currentTarget.value)}
                >
                  {versions.map((version) => (
                    <option
                      dir="auto"
                      key={version.versionId}
                      value={version.versionId}
                    >
                      {uiMessageParts(msgText3a0478, {
                        undefined: dateFormat.format(
                          new Date(version.createdAt),
                        ),
                        bdi: byteLabel(version.size),
                      })}
                    </option>
                  ))}
                </select>
                <div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={previewRestore}
                  >
                    {uiMessage(msgPreviewDriveRestore)}
                  </Button>
                </div>
              </div>
            ) : (
              <InlineStatus>
                {versionsQuery.isPending
                  ? uiMessage(msgLookingForDriveVersions)
                  : uiMessage(msgNoDriveVersionsFound)}
              </InlineStatus>
            )
          ) : null}
        </>
      ) : null}
      {confirmation?.kind === 'takeover' ? (
        <ConfirmationDialog
          title={uiMessage(msgBackUpThisDeviceToDrive)}
          description={uiMessage(msgUseThisDeviceSCurrentStudyDataAsThe)}
          confirmLabel={uiMessage(msgConfirmBackup)}
          error={error}
          isPending={busy}
          onCancel={closeConfirmation}
          onConfirm={() => push(true)}
        />
      ) : null}
      {confirmation?.kind === 'restore' ? (
        <ConfirmationDialog
          title={uiMessage(msgRestoreDriveBackup)}
          description={uiMessage(
            msgThisWillReplaceTheCurrentLocalStudyDataWith,
          )}
          confirmLabel={uiMessage(msgConfirmDriveRestore)}
          error={error}
          isPending={busy}
          onCancel={closeConfirmation}
          onConfirm={() => restore(confirmation.value)}
          status={<RestoreCounts value={confirmation.value} />}
        />
      ) : null}
    </Surface>
  )
}

function byteLabel(size: number) {
  if (size >= 1024 * 1024)
    return uiMessage(msgMebibytes, {
      amount: displayNumber(size / (1024 * 1024), {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    })
  if (size >= 1024)
    return uiMessage(msgKibibytes, {
      amount: displayNumber(size / 1024, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    })
  return String(size) + uiMessage(msgBytesf726fa)
}

function RestoreCounts({ value }: { value: DriveBackupRestorePreview }) {
  const counts = value.preview.counts
  return (
    <div className="grid gap-2 text-base">
      <p className="m-0">
        {uiMessageParts(msgDriveVersionFrom, {
          undefined: dateFormat.format(new Date(value.version.createdAt)),
        })}
      </p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        <div>
          <dt>{uiMessage(msgProblems8e6b86)}</dt>
          <dd>{displayNumber(counts.problems)}</dd>
        </div>
        <div>
          <dt>{uiMessage(msgNotes)}</dt>
          <dd>{displayNumber(counts.notes)}</dd>
        </div>
        <div>
          <dt>{uiMessage(msgSubmissions)}</dt>
          <dd>{displayNumber(counts.submissions)}</dd>
        </div>
        <div>
          <dt>{uiMessage(msgSavedAINotes)}</dt>
          <dd>{displayNumber(counts.savedAiInclusions)}</dd>
        </div>
      </dl>
    </div>
  )
}
