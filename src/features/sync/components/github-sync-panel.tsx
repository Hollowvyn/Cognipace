import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgActionNeeded,
  msgAddAGitHubTokenToEnableGistSync,
  msgAddATokenAndConnectAPrivateGistTo,
  msgAutoSyncOn,
  msgAutoSyncPaused,
  msgAutoSyncPaused451730,
  msgAutoSyncResumed,
  msgAutomaticChecksOn,
  msgAutomaticUploadsAreUnavailableWithoutCompleteBackupVerificationPush,
  msgConflict,
  msgConnectGitHubSync3359ab,
  msgConnected,
  msgConnectedGist,
  msgCreateOrConnectAPrivateCogniPaceGist,
  msgError,
  msgGitHubSync,
  msgGitHubSyncIsReady,
  msgLast,
  msgLatestGistDataPulled,
  msgLocalChangesAreWaitingToBePushedToGist,
  msgLocalChangesNeedToBePushedBeforePullingLatest,
  msgLocalDataPushedToGist,
  msgManageConnection,
  msgManualPullAndPushStillWorkWhileAutomaticSync,
  msgNoGitHubConnection,
  msgNotConnected,
  msgPauseAutoSync,
  msgPullLatestec6d92,
  msgPushLocal98050f,
  msgResumeAutoSync,
  msgRetryNeeded,
  msgSyncActionFailed,
  msgSyncCheck,
  msgSyncConflictDetectedChooseWhetherToPullRemoteData,
  msgSyncLocalCogniPaceDataThroughAPrivateGitHubGist,
  msgThisOlderBackupHasNoNotesArchiveUsePull,
  msgTokenSavedAndVerifiedInTrustedExtensionStorageGist,
  msgVisibilityIsCheckedBeforeEachUploadTheFirstFull,
} from '@/lib/i18n/messages'
import {
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  Link2,
  PauseCircle,
  PlayCircle,
  Settings2,
} from 'lucide-react'
import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { Surface } from '@/components/ui/surface'
import { formatDateTime } from '@/utils/date-format'

import type {
  SerializedSyncStatus,
  SyncActionResult,
} from '../api/sync-contracts'
import {
  createSyncActionDialogState,
  createSyncErrorDialogState,
  SyncActionDialogForState,
  type SyncDialogState,
} from './sync-action-dialog'
import { GitHubSyncConnectionDialog } from './github-sync-connection-dialog'

type MaybePromise<T> = T | Promise<T>

export type GitHubSyncActionResult =
  MaybePromise<SyncActionResult | null | void>

export interface GitHubSyncPanelActions {
  onConnectGist: (gistId: string) => GitHubSyncActionResult
  onCreateGist: () => GitHubSyncActionResult
  onDeleteToken: () => GitHubSyncActionResult
  onPullLatest: (input?: {
    confirmLocalOverwrite?: boolean
    confirmationToken?: string
  }) => GitHubSyncActionResult
  onPushLocal: (input?: {
    confirmRemoteOverwrite?: boolean
    confirmInitialUploadTo?: string
  }) => GitHubSyncActionResult
  onSaveToken: (token: string) => GitHubSyncActionResult
  onSetAutoSyncEnabled: (enabled: boolean) => GitHubSyncActionResult
  onValidateStoredToken: () => GitHubSyncActionResult
  onValidateToken: (token: string) => GitHubSyncActionResult
}

export function GitHubSyncPanel({
  actions,
  isPending = false,
  status,
}: {
  actions: GitHubSyncPanelActions
  isPending?: boolean | undefined
  status: SerializedSyncStatus
}) {
  const [connectionDialogOpen, setConnectionDialogOpen] = useState(false)
  const [dialog, setDialog] = useState<SyncDialogState | null>(null)

  async function runPanelAction(
    action: () => GitHubSyncActionResult,
    fallbackMessage: string,
    options: {
      afterSuccess?: () => void
      clearDialog?: boolean
      retryRawAccess?: () => Promise<void>
    } = {},
  ) {
    if (options.clearDialog !== false) {
      setDialog(null)
    }

    try {
      const result = await action()

      if (isSuccessfulAction(result)) {
        options.afterSuccess?.()
      }

      setDialog(
        createSyncActionDialogState(
          result,
          fallbackMessage,
          options.retryRawAccess,
        ),
      )
    } catch (error) {
      setDialog(
        createSyncErrorDialogState(error, uiMessage(msgSyncActionFailed)),
      )
    }
  }

  async function runPullLatestAction(
    confirmLocalOverwrite = false,
    options: { clearDialog?: boolean } = {},
    confirmationToken?: string,
  ) {
    await runPanelAction(
      () =>
        actions.onPullLatest({
          confirmLocalOverwrite,
          ...(confirmationToken ? { confirmationToken } : {}),
        }),
      uiMessage(msgLatestGistDataPulled),
      {
        ...options,
        retryRawAccess: () =>
          runPullLatestAction(
            confirmLocalOverwrite,
            { clearDialog: false },
            confirmationToken,
          ),
      },
    )
  }

  async function runPushLocalAction(
    confirmRemoteOverwrite: boolean,
    options: { clearDialog?: boolean } = {},
    confirmInitialUploadTo?: string,
  ) {
    if (options.clearDialog !== false) {
      setDialog(null)
    }

    try {
      const result = await actions.onPushLocal({
        confirmRemoteOverwrite,
        ...(confirmInitialUploadTo ? { confirmInitialUploadTo } : {}),
      })

      setDialog(
        createSyncActionDialogState(
          result,
          uiMessage(msgLocalDataPushedToGist),
        ),
      )
    } catch (error) {
      setDialog(
        createSyncErrorDialogState(error, uiMessage(msgSyncActionFailed)),
      )
    }
  }

  function handleConnectionActionResult(
    result: SyncActionResult | null | undefined | void,
    fallbackMessage: string,
  ) {
    setConnectionDialogOpen(false)
    setDialog(createSyncActionDialogState(result, fallbackMessage))
  }

  return (
    <Surface aria-labelledby="github-sync-title" className="grid gap-4">
      <header className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h3
            className="m-0 text-[length:var(--cp-title-font-size)] font-bold leading-tight"
            id="github-sync-title"
          >
            {uiMessage(msgGitHubSync)}
          </h3>
          <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
            {uiMessage(msgSyncLocalCogniPaceDataThroughAPrivateGitHubGist)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={readConnectionTone(status)} variant="outline">
            <bdi>{readConnectionLabel(status)}</bdi>
          </Badge>
          {status.configured ? (
            <Badge
              tone={
                status.enabled && !needsSyncAction(status)
                  ? 'success'
                  : 'warning'
              }
              variant="outline"
            >
              {status.enabled
                ? needsSyncAction(status)
                  ? uiMessage(msgAutomaticChecksOn)
                  : uiMessage(msgAutoSyncOn)
                : uiMessage(msgAutoSyncPaused)}
            </Badge>
          ) : null}
        </div>
      </header>

      <SyncStatusBlock status={status} />

      {status.configured ? (
        <div className="grid gap-3 rounded-[var(--cp-radius-md)] border border-border bg-background/60 p-3">
          <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
            <div className="grid gap-1">
              <h4 className="m-0 text-[length:var(--cp-copy-font-size)] font-semibold">
                {uiMessage(msgConnectedGist)}
              </h4>
              <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
                {uiMessageParts(
                  msgTokenSavedAndVerifiedInTrustedExtensionStorageGist,
                  {
                    span: (
                      <span className="font-mono text-foreground">
                        {status.gistId}
                      </span>
                    ),
                  },
                )}
              </p>
              <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
                {uiMessage(msgVisibilityIsCheckedBeforeEachUploadTheFirstFull)}
              </p>
              {!status.enabled ? (
                <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
                  {uiMessage(msgManualPullAndPushStillWorkWhileAutomaticSync)}
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              disabled={isPending}
              onClick={() => {
                setConnectionDialogOpen(true)
              }}
              size="sm"
              variant="outline"
            >
              {uiMessageParts(msgManageConnection, {
                settings2: <Settings2 aria-hidden="true" />,
              })}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                void runPanelAction(
                  () => actions.onSetAutoSyncEnabled(!status.enabled),
                  status.enabled
                    ? uiMessage(msgAutoSyncPaused451730)
                    : uiMessage(msgAutoSyncResumed),
                )
              }}
              size="sm"
              variant="outline"
            >
              {status.enabled ? (
                <PauseCircle aria-hidden="true" />
              ) : (
                <PlayCircle aria-hidden="true" />
              )}
              {status.enabled
                ? uiMessage(msgPauseAutoSync)
                : uiMessage(msgResumeAutoSync)}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                void runPullLatestAction(false)
              }}
              size="sm"
              variant="outline"
            >
              {uiMessageParts(msgPullLatestec6d92, {
                cloudDownload: <CloudDownload aria-hidden="true" />,
              })}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                void runPushLocalAction(false)
              }}
              size="sm"
              variant="outline"
            >
              {uiMessageParts(msgPushLocal98050f, {
                cloudUpload: <CloudUpload aria-hidden="true" />,
              })}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-[var(--cp-radius-md)] border border-border bg-background/60 p-3">
          <div className="grid gap-1">
            <h4 className="m-0 text-[length:var(--cp-copy-font-size)] font-semibold">
              {uiMessage(msgNoGitHubConnection)}
            </h4>
            <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
              {uiMessage(msgAddATokenAndConnectAPrivateGistTo)}
            </p>
          </div>
          <Button
            disabled={isPending}
            onClick={() => {
              setConnectionDialogOpen(true)
            }}
            size="sm"
          >
            {uiMessageParts(msgConnectGitHubSync3359ab, {
              link2: <Link2 aria-hidden="true" />,
            })}
          </Button>
        </div>
      )}
      {connectionDialogOpen ? (
        <GitHubSyncConnectionDialog
          actions={actions}
          isPending={isPending}
          onActionResult={handleConnectionActionResult}
          onClose={() => {
            setConnectionDialogOpen(false)
          }}
          status={status}
        />
      ) : null}
      {dialog ? (
        <SyncActionDialogForState
          dialog={dialog}
          isPending={isPending}
          onClose={() => {
            setDialog(null)
          }}
          onForcePull={(preview) => {
            void runPullLatestAction(
              true,
              { clearDialog: false },
              preview?.confirmationToken,
            )
          }}
          onForcePush={() => {
            void runPushLocalAction(
              true,
              { clearDialog: false },
              dialog.type === 'force-push'
                ? (dialog.gistId ?? undefined)
                : undefined,
            )
          }}
          onInitialUpload={(gistId) => {
            void runPushLocalAction(false, { clearDialog: false }, gistId)
          }}
        />
      ) : null}
    </Surface>
  )
}

function SyncStatusBlock({ status }: { status: SerializedSyncStatus }) {
  if (status.conflict) {
    return (
      <InlineStatus role="alert" tone="warning">
        {uiMessage(msgSyncConflictDetectedChooseWhetherToPullRemoteData)}
      </InlineStatus>
    )
  }

  if (status.lastError) {
    return (
      <InlineStatus role="alert" tone="danger">
        {status.lastError.message}
      </InlineStatus>
    )
  }

  if (!status.tokenConfigured) {
    return (
      <InlineStatus>
        {uiMessage(msgAddAGitHubTokenToEnableGistSync)}
      </InlineStatus>
    )
  }

  if (!status.gistId) {
    return (
      <InlineStatus>
        {uiMessage(msgCreateOrConnectAPrivateCogniPaceGist)}
      </InlineStatus>
    )
  }

  if (status.lastBlockingReason === 'archive-review-required') {
    return (
      <InlineStatus tone="warning">
        {uiMessage(msgThisOlderBackupHasNoNotesArchiveUsePull)}
      </InlineStatus>
    )
  }
  if (status.lastBlockingReason === 'backup-verification-unavailable') {
    return (
      <InlineStatus tone="warning">
        {uiMessage(
          msgAutomaticUploadsAreUnavailableWithoutCompleteBackupVerificationPush,
        )}
      </InlineStatus>
    )
  }

  if (status.lastBlockingReason === 'local-dirty') {
    return (
      <InlineStatus tone="warning">
        {uiMessage(msgLocalChangesNeedToBePushedBeforePullingLatest)}
      </InlineStatus>
    )
  }

  if (status.needsPush) {
    return (
      <InlineStatus tone="warning">
        {uiMessage(msgLocalChangesAreWaitingToBePushedToGist)}
      </InlineStatus>
    )
  }

  const lastSyncStatus = readLastSyncStatus(status)

  return (
    <InlineStatus tone="success">
      <CheckCircle2 aria-hidden="true" />
      {lastSyncStatus ?? uiMessage(msgGitHubSyncIsReady)}
    </InlineStatus>
  )
}

function needsSyncAction(status: SerializedSyncStatus) {
  return (
    status.lastBlockingReason === 'backup-verification-unavailable' ||
    status.lastBlockingReason === 'archive-review-required'
  )
}

function readConnectionLabel(status: SerializedSyncStatus) {
  if (status.conflict) {
    return uiMessage(msgConflict)
  }

  if (status.lastError) {
    return status.lastError.retryable
      ? uiMessage(msgRetryNeeded)
      : uiMessage(msgError)
  }

  if (needsSyncAction(status)) return uiMessage(msgActionNeeded)

  if (status.configured) {
    return uiMessage(msgConnected)
  }

  return uiMessage(msgNotConnected)
}

function readConnectionTone(status: SerializedSyncStatus) {
  if (
    needsSyncAction(status) ||
    status.conflict ||
    status.lastError?.retryable
  ) {
    return 'warning'
  }

  if (status.lastError) {
    return 'danger'
  }

  return status.configured ? 'success' : 'neutral'
}

function readLastSyncStatus(status: SerializedSyncStatus) {
  const latestDirectionalSync = readLatestDirectionalSync(status)

  if (latestDirectionalSync) {
    return uiMessage(msgLast, {
      label: latestDirectionalSync.label,
      dateTime: formatDateTime(latestDirectionalSync.timestamp),
    })
  }

  if (status.lastSyncAt) {
    const label =
      status.lastSyncDirection === 'no-change'
        ? uiMessage(msgSyncCheck)
        : (status.lastSyncDirection ?? 'sync')

    return uiMessage(msgLast, {
      label: label,
      dateTime: formatDateTime(status.lastSyncAt),
    })
  }

  return null
}

function readLatestDirectionalSync(status: SerializedSyncStatus) {
  const candidates = [
    status.lastPushAt ? { label: 'push', timestamp: status.lastPushAt } : null,
    status.lastPullAt ? { label: 'pull', timestamp: status.lastPullAt } : null,
  ].filter((candidate): candidate is { label: string; timestamp: string } =>
    Boolean(candidate),
  )

  return candidates.toSorted(
    (left, right) => Date.parse(right.timestamp) - Date.parse(left.timestamp),
  )[0]
}

function isSuccessfulAction(result: unknown) {
  return !isSyncActionResult(result) || result.outcome === 'success'
}

function isSyncActionResult(result: unknown): result is SyncActionResult {
  return (
    result !== null &&
    typeof result === 'object' &&
    'outcome' in result &&
    (result.outcome === 'success' ||
      result.outcome === 'no-change' ||
      result.outcome === 'blocked' ||
      result.outcome === 'confirmation-required' ||
      result.outcome === 'error')
  )
}
