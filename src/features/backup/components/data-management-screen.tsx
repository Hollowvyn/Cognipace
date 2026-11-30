import { message as uiMessage } from '@/lib/i18n'
import {
  msgBackUpRestoreImportOrClearLocalStudyData,
  msgBackupExported,
  msgBackupExported2e8746,
  msgBackupReadyToRestore,
  msgBackupRestored,
  msgBackupTransferCleanupFailedSelectAFileToRetry,
  msgBackupValidationFailed,
  msgClearLocalData,
  msgClearLocalData221ba3,
  msgClearingLocalDataStillNeedsSavingKeepThisExtension,
  msgConfirmRestore,
  msgDataManagement,
  msgDataManagementFeedback,
  msgDismissDataManagementFeedback,
  msgExportBackupFirst,
  msgFailedToClearLocalData,
  msgFailedToExportBackup,
  msgFailedToRestoreBackup,
  msgFailedToSaveLocalData,
  msgLocalDataCleared,
  msgRestoreFullBackup083c67,
  msgRetrySaving,
  msgRetrySavingbb8d8f,
  msgSavingIsIncompleteRetrySavingToFinishClearingLocal,
  msgTheRestoreStillNeedsSavingKeepThisExtensionOpen,
  msgThisOlderBackupContainsNoNotesArchiveRestoringReplaces,
  msgThisRecoverableResetClearsActiveNotesSubmissionHistorySaved,
  msgThisReplacesCurrentLocalCogniPaceDataIncludingNotesSubmission,
  msgYourDataIsSavedSyncStatusStillNeedsSaving,
  msgYourProblemDataChangeStillNeedsSavingKeepThis,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  FeedbackToast,
  type FeedbackToastStatus,
} from '@/components/ui/feedback-toast'
import { InlineStatus } from '@/components/ui/inline-status'
import { ImportContentPanel } from '@/features/imports'
import { GitHubSyncSettingsSection } from '@/features/sync'

import {
  downloadBackupFile,
  cancelBackupTransfer,
  retryBackupTransferCleanup,
  type SelectedBackupTransfer,
  useExportFullBackup,
  usePendingBackupReplacement,
  useResetLocalData,
  useRestoreFullBackup,
  useRetryPendingBackupReplacement,
  useValidateFullBackup,
} from '../api/backup-api'
import type {
  BackupReplacementResult,
  BackupRestorePreview,
} from '../api/backup-contracts'

import {
  BackupConfirmationDialog,
  BackupRestorePanel,
} from './backup-restore-panel'
import { ResetLocalDataPanel } from './reset-local-data-panel'
import { InstallationErasurePanel } from './installation-erasure-panel'

export function DataManagementScreen({
  driveBackupPanel,
}: {
  driveBackupPanel?:
    | ((localReplacementPending: boolean) => ReactNode)
    | undefined
} = {}) {
  const exportBackup = useExportFullBackup()
  const validateBackup = useValidateFullBackup()
  const restoreBackup = useRestoreFullBackup()
  const resetLocalData = useResetLocalData()
  const resetCommandId = useRef<string | null>(null)
  const pendingReplacement = usePendingBackupReplacement()
  const retryReplacement = useRetryPendingBackupReplacement()
  const [selectedBackup, setSelectedBackup] =
    useState<SelectedBackupTransfer | null>(null)
  const [selectedBackupFileName, setSelectedBackupFileName] = useState<
    string | null
  >(null)
  const [backupSummary, setBackupSummary] =
    useState<BackupRestorePreview | null>(null)
  const [backupToast, setBackupToast] = useState<FeedbackToastStatus | null>(
    null,
  )
  const [backupError, setBackupError] = useState<string | null>(null)
  const [resetStatus, setResetStatus] = useState<string | null>(null)
  const [resetError, setResetError] = useState<string | null>(null)
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false)
  const [resetDialogOpen, setResetDialogOpen] = useState(false)
  const [recoveryError, setRecoveryError] = useState<string | null>(null)
  const replacementState = pendingReplacement.data
  const isReplacementPending =
    replacementState?.status === 'persistence-pending' ||
    replacementState?.status === 'durable-sync-metadata-pending'

  async function handleExport(scope: 'backup' | 'reset') {
    if (isReplacementPending) {
      return
    }
    clearStatus(scope)

    try {
      const backup = await exportBackup.mutateAsync()
      downloadBackupFile(backup)
      if (scope === 'backup') {
        setBackupToast({
          message: uiMessage(msgBackupExported),
          tone: 'success',
        })
        return
      }

      setResetStatus(uiMessage(msgBackupExported))
    } catch (error) {
      setError(
        scope,
        readErrorMessage(error, uiMessage(msgFailedToExportBackup)),
      )
    }
  }

  const fileSelectionEpoch = useRef({ value: 0 })
  const selectedTransferLifetime = useRef<{
    transfer: SelectedBackupTransfer
    retained: boolean
  } | null>(null)
  useEffect(() => {
    const selectionEpoch = fileSelectionEpoch.current
    void retryBackupTransferCleanup().catch((error) =>
      setBackupError(
        readErrorMessage(
          error,
          uiMessage(msgBackupTransferCleanupFailedSelectAFileToRetry),
        ),
      ),
    )
    return () => {
      ++selectionEpoch.value
      const selected = selectedTransferLifetime.current
      if (selected && !selected.retained)
        void cancelBackupTransfer(selected.transfer).catch(() => {})
    }
  }, [])
  async function handleFileSelect(file: File) {
    if (isReplacementPending) {
      return
    }
    const epoch = ++fileSelectionEpoch.current.value
    setBackupToast(null)
    setBackupError(null)

    try {
      const previous = selectedTransferLifetime.current
      if (previous) await cancelBackupTransfer(previous.transfer)
      selectedTransferLifetime.current = null
      setSelectedBackup(null)
      setSelectedBackupFileName(file.name)
      setBackupSummary(null)
      const summary = await validateBackup.mutateAsync(file)
      if (epoch !== fileSelectionEpoch.current.value) {
        await cancelBackupTransfer(summary.transfer)
        return
      }
      selectedTransferLifetime.current = {
        transfer: summary.transfer,
        retained: false,
      }
      setSelectedBackup(summary.transfer)
      setBackupSummary(summary)
      setBackupToast({
        message: uiMessage(msgBackupReadyToRestore),
        tone: 'success',
      })
    } catch (error) {
      if (epoch === fileSelectionEpoch.current.value)
        setBackupError(
          readErrorMessage(error, uiMessage(msgBackupValidationFailed)),
        )
    }
  }

  async function handleRestoreConfirm() {
    if (!selectedBackup || isReplacementPending) {
      return
    }

    setBackupError(null)
    setBackupToast(null)
    setRecoveryError(null)

    try {
      if (selectedTransferLifetime.current)
        selectedTransferLifetime.current.retained = true
      const result = await restoreBackup.mutateAsync({
        transfer: selectedBackup,
        confirmationToken: backupSummary!.confirmationToken,
      })
      setRestoreDialogOpen(false)
      completeReplacement(result)
    } catch (error) {
      setBackupError(
        readErrorMessage(error, uiMessage(msgFailedToRestoreBackup)),
      )
    }
  }

  async function handleResetConfirm() {
    if (isReplacementPending) {
      await handleRetrySaving()
      return
    }
    setResetError(null)
    setResetStatus(null)
    setRecoveryError(null)

    try {
      resetCommandId.current ??= crypto.randomUUID()
      const result = await resetLocalData.mutateAsync(resetCommandId.current)
      if (result.status === 'durable' && !result.syncMetadataPending)
        setResetDialogOpen(false)
      completeReplacement(result)
    } catch (error) {
      setResetError(
        readErrorMessage(error, uiMessage(msgFailedToClearLocalData)),
      )
    }
  }

  async function handleRetrySaving() {
    setRecoveryError(null)

    try {
      completeReplacement(await retryReplacement.mutateAsync())
    } catch (error) {
      setRecoveryError(
        readErrorMessage(error, uiMessage(msgFailedToSaveLocalData)),
      )
    }
  }

  function completeReplacement(result: BackupReplacementResult) {
    if (result.status !== 'durable' || result.syncMetadataPending) {
      return
    }

    if (result.kind === 'restore') {
      selectedTransferLifetime.current = null
      setSelectedBackup(null)
      setSelectedBackupFileName(null)
      setBackupSummary(null)
      setBackupError(null)
      setBackupToast({ message: uiMessage(msgBackupRestored), tone: 'success' })
    } else if (result.kind === 'reset') {
      setResetDialogOpen(false)
      setResetError(null)
      setResetStatus(uiMessage(msgLocalDataCleared))
    }
  }

  function clearStatus(scope: 'backup' | 'reset') {
    setError(scope, null)
    if (scope === 'backup') {
      setBackupToast(null)
      return
    }

    setResetStatus(null)
  }

  function setError(scope: 'backup' | 'reset', value: string | null) {
    if (scope === 'backup') {
      setBackupError(value)
      return
    }

    setResetError(value)
  }

  return (
    <section
      aria-labelledby="data-management-title"
      className="grid min-w-0 w-full max-w-[64rem] gap-[var(--cp-surface-gap)]"
    >
      <header className="grid gap-1">
        <h2
          className="m-0 text-[length:var(--cp-title-font-size)] font-bold leading-tight"
          id="data-management-title"
        >
          {uiMessage(msgDataManagement)}
        </h2>
        <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
          {uiMessage(msgBackUpRestoreImportOrClearLocalStudyData)}
        </p>
      </header>

      {isReplacementPending ? (
        <div className="grid gap-2">
          <InlineStatus>
            {replacementState.status === 'persistence-pending'
              ? replacementState.kind === 'reset'
                ? uiMessage(
                    msgClearingLocalDataStillNeedsSavingKeepThisExtension,
                  )
                : replacementState.kind === 'problem-reset' ||
                    replacementState.kind === 'problem-delete'
                  ? uiMessage(msgYourProblemDataChangeStillNeedsSavingKeepThis)
                  : uiMessage(
                      msgTheRestoreStillNeedsSavingKeepThisExtensionOpen,
                    )
              : uiMessage(msgYourDataIsSavedSyncStatusStillNeedsSaving)}
          </InlineStatus>
          {recoveryError ? (
            <InlineStatus role="alert" tone="danger">
              {recoveryError}
            </InlineStatus>
          ) : null}
          <div>
            <Button
              disabled={retryReplacement.isPending}
              onClick={() => {
                void handleRetrySaving()
              }}
              size="sm"
            >
              {uiMessageParts(msgRetrySavingbb8d8f, {
                value: retryReplacement.isPending ? (
                  <Loader2
                    aria-hidden="true"
                    className="animate-spin motion-reduce:animate-none"
                  />
                ) : null,
              })}
            </Button>
          </div>
        </div>
      ) : null}

      <BackupRestorePanel
        hasSelectedTransfer={selectedBackup !== null}
        error={backupError}
        isExporting={exportBackup.isPending}
        isRestoring={restoreBackup.isPending}
        isReplacementPending={isReplacementPending}
        isValidating={validateBackup.isPending}
        onExport={() => {
          void handleExport('backup')
        }}
        onFileSelect={(file) => {
          void handleFileSelect(file)
        }}
        onOpenRestoreDialog={() => {
          setRestoreDialogOpen(true)
        }}
        selectedFileName={selectedBackupFileName}
        summary={backupSummary}
      />
      <FeedbackToast
        dismissLabel={uiMessage(msgDismissDataManagementFeedback)}
        label={uiMessage(msgDataManagementFeedback)}
        status={backupToast}
      />
      {driveBackupPanel?.(isReplacementPending)}
      <GitHubSyncSettingsSection />
      <ImportContentPanel />
      <ResetLocalDataPanel
        error={resetError}
        isResetting={resetLocalData.isPending}
        isReplacementPending={isReplacementPending}
        onOpenResetDialog={() => {
          resetCommandId.current = null
          setResetError(null)
          setResetDialogOpen(true)
        }}
        status={resetStatus}
      />
      <InstallationErasurePanel disabled={isReplacementPending} />

      {restoreDialogOpen ? (
        <BackupConfirmationDialog
          confirmLabel={uiMessage(msgConfirmRestore)}
          description={
            backupSummary?.archiveAbsent
              ? uiMessage(
                  msgThisOlderBackupContainsNoNotesArchiveRestoringReplaces,
                )
              : uiMessage(
                  msgThisReplacesCurrentLocalCogniPaceDataIncludingNotesSubmission,
                )
          }
          error={backupError}
          isPending={restoreBackup.isPending}
          onCancel={() => {
            if (!restoreBackup.isPending) {
              setRestoreDialogOpen(false)
            }
          }}
          onConfirm={() => {
            void handleRestoreConfirm()
          }}
          title={uiMessage(msgRestoreFullBackup083c67)}
        />
      ) : null}

      {resetDialogOpen ? (
        <BackupConfirmationDialog
          confirmLabel={
            isReplacementPending
              ? uiMessage(msgRetrySaving)
              : uiMessage(msgClearLocalData)
          }
          description={uiMessage(
            msgThisRecoverableResetClearsActiveNotesSubmissionHistorySaved,
          )}
          error={resetError}
          savingPending={isReplacementPending}
          status={
            isReplacementPending
              ? uiMessage(msgSavingIsIncompleteRetrySavingToFinishClearingLocal)
              : undefined
          }
          isPending={resetLocalData.isPending || retryReplacement.isPending}
          onSecondaryAction={() => {
            void handleExport('reset')
          }}
          onCancel={() => {
            if (
              !isReplacementPending &&
              !resetLocalData.isPending &&
              !exportBackup.isPending
            ) {
              setResetDialogOpen(false)
            }
          }}
          onConfirm={() => {
            void handleResetConfirm()
          }}
          secondaryActionLabel={
            resetStatus === 'Backup exported.'
              ? uiMessage(msgBackupExported2e8746)
              : uiMessage(msgExportBackupFirst)
          }
          secondaryActionPending={exportBackup.isPending}
          secondaryActionTone={
            resetStatus === 'Backup exported.' ? 'success' : undefined
          }
          title={uiMessage(msgClearLocalData221ba3)}
        />
      ) : null}
    </section>
  )
}

function readErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback
}
