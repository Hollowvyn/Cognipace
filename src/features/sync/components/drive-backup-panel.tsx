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
const dateFormat = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'medium',
})
const failureText: Record<DriveBackupFailureCode, string> = {
  'reconnect-required': 'Reconnect Google Drive to resume backups.',
  'account-mismatch':
    'Chrome is using a different Google account. Reconnect with the account used for these backups.',
  'folder-unavailable': 'The Drive backup folder is unavailable.',
  'quota-exceeded': 'Google Drive is out of space. Free space and retry.',
  'corrupt-backup': 'A Drive backup could not be verified.',
  'head-conflict': 'Drive has conflicting backups. Choose which data to keep.',
  transport: 'Google Drive is unavailable. Try again.',
  'local-storage': 'CogniPace could not finish saving locally.',
  'restore-takeover-pending': 'The Drive restore still needs attention.',
}
const takeoverPendingText =
  'Local data restored. Drive takeover still needs retry.'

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
        setError('Google Drive access was not granted.')
        return
      }
      publishStatus(await sendMessage('driveBackup.connect', dashboard))
    }, 'Could not connect to Google Drive.')
  }

  function push(takeover: boolean) {
    void run(async () => {
      publishStatus(
        await sendMessage('driveBackup.pushNow', { ...dashboard, takeover }),
      )
      closeConfirmation()
    }, 'Could not back up to Google Drive.')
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
        throw new Error('Drive preview version changed.')
      setConfirmation({ kind: 'restore', value })
    }, 'Could not verify the selected Drive version.')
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
        if (result.outcome === 'durable') setNotice('Drive backup restored.')
      } finally {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.backup.pendingReplacement(),
        })
      }
    }, 'Could not finish restoring the selected Drive backup.')
  }

  function retry() {
    void run(async () => {
      publishStatus(await sendMessage('driveBackup.retry', dashboard))
    }, 'Could not retry the Drive backup.')
  }

  function disconnect() {
    void run(async () => {
      publishStatus(await sendMessage('driveBackup.disconnect', dashboard))
    }, 'Could not disconnect Google Drive.')
  }

  return (
    <Surface aria-labelledby={titleId} className="grid gap-3">
      <h3 id={titleId} className="text-base font-semibold">
        Google Drive backup
      </h3>
      <a
        className="w-fit text-[length:var(--cp-copy-font-size)] text-primary underline underline-offset-4"
        href={privacyPolicyUrl}
        rel="noopener noreferrer"
        target="_blank"
      >
        Privacy policy
      </a>
      {statusQuery.isPending ? (
        <InlineStatus>Loading Drive backup status…</InlineStatus>
      ) : null}
      {statusQuery.isError ? (
        <div className="grid gap-2">
          <InlineStatus role="alert" tone="danger">
            Could not load Drive backup status.
          </InlineStatus>
          <div>
            <Button
              size="sm"
              variant="outline"
              onClick={() => void statusQuery.refetch()}
            >
              Retry status
            </Button>
          </div>
        </div>
      ) : null}
      {status ? (
        <>
          {status.lastVerified ? (
            <p className="m-0 text-sm">
              Last verified{' '}
              {dateFormat.format(new Date(status.lastVerified.verifiedAt))},
              revision {status.lastVerified.revision}
            </p>
          ) : null}
          {status.pending ? (
            <InlineStatus>Drive backup is pending.</InlineStatus>
          ) : null}
          {status.cleanupPending ? (
            <InlineStatus>Drive backup cleanup is pending.</InlineStatus>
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
                ? 'Drive has conflicting backups.'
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
            <p className="m-0 text-sm">
              {takeoverPending
                ? 'Confirm a backup from this device to continue the Drive takeover.'
                : 'Choose whether to back up this device or preview a Drive version to restore.'}
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {!connected || needsConsent ? (
              <Button size="sm" disabled={busy} onClick={connect}>
                {connected ? 'Reconnect Google Drive' : 'Connect Google Drive'}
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
                {choosesDirection ? 'Back up this device' : 'Back up now'}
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
                Retry Drive backup
              </Button>
            ) : null}
            {connected ? (
              <Button
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={disconnect}
              >
                Disconnect Google Drive
              </Button>
            ) : null}
          </div>
          {canChooseVersion ? (
            versionsQuery.isError ? (
              <div className="grid gap-2">
                <InlineStatus role="alert" tone="danger">
                  Could not load Drive versions.
                </InlineStatus>
                <div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() => void versionsQuery.refetch()}
                  >
                    Retry Drive versions
                  </Button>
                </div>
              </div>
            ) : selected ? (
              <div className="grid gap-2">
                <label className="text-sm font-medium" htmlFor={versionId}>
                  Drive version
                </label>
                <select
                  className="min-w-0 rounded-md border bg-background px-2 py-1 text-sm"
                  id={versionId}
                  disabled={busy}
                  value={selected.versionId}
                  onChange={(event) => setSelectedId(event.currentTarget.value)}
                >
                  {versions.map((version) => (
                    <option key={version.versionId} value={version.versionId}>
                      {dateFormat.format(new Date(version.createdAt))} ·{' '}
                      {byteLabel(version.size)}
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
                    Preview Drive restore
                  </Button>
                </div>
              </div>
            ) : (
              <InlineStatus>
                {versionsQuery.isPending
                  ? 'Looking for Drive versions…'
                  : 'No Drive versions found.'}
              </InlineStatus>
            )
          ) : null}
        </>
      ) : null}
      {confirmation?.kind === 'takeover' ? (
        <ConfirmationDialog
          title="Back up this device to Drive?"
          description="Use this device’s current study data as the newest Drive backup. Earlier Drive versions remain available under the backup retention policy."
          confirmLabel="Confirm backup"
          error={error}
          isPending={busy}
          onCancel={closeConfirmation}
          onConfirm={() => push(true)}
        />
      ) : null}
      {confirmation?.kind === 'restore' ? (
        <ConfirmationDialog
          title="Restore Drive backup?"
          description="This will replace the current local study data with the selected Drive backup and keep a local recovery copy. CogniPace will try to make the restored data the newest Drive backup. Earlier versions remain available under the backup retention policy."
          confirmLabel="Confirm Drive restore"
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
  if (size >= 1024 * 1024) return (size / (1024 * 1024)).toFixed(1) + ' MiB'
  if (size >= 1024) return (size / 1024).toFixed(1) + ' KiB'
  return String(size) + ' bytes'
}

function RestoreCounts({ value }: { value: DriveBackupRestorePreview }) {
  const counts = value.preview.counts
  return (
    <div className="grid gap-2 text-sm">
      <p className="m-0">
        Drive version from{' '}
        {dateFormat.format(new Date(value.version.createdAt))}
      </p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-2">
        <div>
          <dt>Problems</dt>
          <dd>{counts.problems}</dd>
        </div>
        <div>
          <dt>Notes</dt>
          <dd>{counts.notes}</dd>
        </div>
        <div>
          <dt>Submissions</dt>
          <dd>{counts.submissions}</dd>
        </div>
        <div>
          <dt>Saved AI notes</dt>
          <dd>{counts.savedAiInclusions}</dd>
        </div>
      </dl>
    </div>
  )
}
