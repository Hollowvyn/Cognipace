import { message as uiMessage } from '@/lib/i18n'
import {
  msgFailedToPullLatestFromGist,
  msgFailedToPushLocalDataToGist,
  msgPullLatestFromGist,
  msgPulledLatestFromGist,
  msgPushLocalToGist,
  msgPushedLocalDataToGist,
} from '@/lib/i18n/messages'
import { CloudDownload, CloudUpload } from 'lucide-react'
import { useState } from 'react'

import { IconButton } from '@/components/ui/icon-button'

import { usePullLatest, usePushLocal, useSyncStatus } from '../api/sync-api'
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

type DashboardSyncActionResult =
  | Promise<SyncActionResult | null | undefined | void>
  | SyncActionResult
  | null
  | undefined
  | void

interface DashboardSyncActionsViewProps {
  isPending: boolean
  onPullLatest: (options?: {
    confirmLocalOverwrite?: boolean
    confirmationToken?: string
  }) => DashboardSyncActionResult
  onPushLocal: (options: {
    confirmRemoteOverwrite: boolean
    confirmInitialUploadTo?: string
  }) => DashboardSyncActionResult
  status: SerializedSyncStatus | null | undefined
}

export function DashboardSyncActions() {
  const status = useSyncStatus('dashboard')
  const pullLatest = usePullLatest()
  const pushLocal = usePushLocal()

  return (
    <DashboardSyncActionsView
      isPending={pullLatest.isPending || pushLocal.isPending}
      onPullLatest={(options) => pullLatest.mutateAsync(options)}
      onPushLocal={(options) => pushLocal.mutateAsync(options)}
      status={status.data}
    />
  )
}

export function DashboardSyncActionsView({
  isPending,
  onPullLatest,
  onPushLocal,
  status,
}: DashboardSyncActionsViewProps) {
  const [dialog, setDialog] = useState<SyncDialogState | null>(null)

  if (!status?.configured) {
    return null
  }

  const disabled = isPending || status.isSyncing

  async function handlePullLatest(
    confirmLocalOverwrite = false,
    options: { clearDialog?: boolean } = {},
    confirmationToken?: string,
  ) {
    if (options.clearDialog !== false) {
      setDialog(null)
    }

    try {
      const result = await onPullLatest({
        confirmLocalOverwrite,
        ...(confirmationToken ? { confirmationToken } : {}),
      })
      setDialog(
        createSyncActionDialogState(
          result,
          uiMessage(msgPulledLatestFromGist),
          () =>
            handlePullLatest(
              confirmLocalOverwrite,
              { clearDialog: false },
              confirmationToken,
            ),
        ),
      )
    } catch (error) {
      setDialog(
        createSyncErrorDialogState(
          error,
          uiMessage(msgFailedToPullLatestFromGist),
        ),
      )
    }
  }

  async function handlePushLocal(
    confirmRemoteOverwrite = false,
    options: { clearDialog?: boolean } = {},
    confirmInitialUploadTo?: string,
  ) {
    if (options.clearDialog !== false) {
      setDialog(null)
    }

    try {
      const result = await onPushLocal({
        confirmRemoteOverwrite,
        ...(confirmInitialUploadTo ? { confirmInitialUploadTo } : {}),
      })
      setDialog(
        createSyncActionDialogState(
          result,
          uiMessage(msgPushedLocalDataToGist),
        ),
      )
    } catch (error) {
      setDialog(
        createSyncErrorDialogState(
          error,
          uiMessage(msgFailedToPushLocalDataToGist),
        ),
      )
    }
  }

  return (
    <>
      <IconButton
        disabled={disabled}
        label={uiMessage(msgPullLatestFromGist)}
        onClick={() => {
          void handlePullLatest(false)
        }}
        tooltip={uiMessage(msgPullLatestFromGist)}
        variant="ghost"
      >
        <CloudDownload aria-hidden="true" />
      </IconButton>
      <IconButton
        disabled={disabled}
        label={uiMessage(msgPushLocalToGist)}
        onClick={() => {
          void handlePushLocal(false)
        }}
        tooltip={uiMessage(msgPushLocalToGist)}
        variant="ghost"
      >
        <CloudUpload aria-hidden="true" />
      </IconButton>
      {dialog ? (
        <SyncActionDialogForState
          dialog={dialog}
          isPending={isPending}
          onClose={() => {
            setDialog(null)
          }}
          onForcePull={(preview) => {
            void handlePullLatest(
              true,
              { clearDialog: false },
              preview?.confirmationToken,
            )
          }}
          onForcePush={() => {
            void handlePushLocal(
              true,
              { clearDialog: false },
              dialog.type === 'force-push'
                ? (dialog.gistId ?? undefined)
                : undefined,
            )
          }}
          onInitialUpload={(gistId) => {
            void handlePushLocal(false, { clearDialog: false }, gistId)
          }}
        />
      ) : null}
    </>
  )
}
