import { message as uiMessage } from '@/lib/i18n'
import {
  msgAllowGistFileAccess,
  msgCancel,
  msgClose,
  msgConfirmFirstGistUpload,
  msgForcePull,
  msgForcePullFromGist,
  msgForcePullWillReplaceThisBrowserSLocalData,
  msgForcePush,
  msgForcePushToGist,
  msgForcePushWillReplaceVerifiedPrivateGistWithThe,
  msgGistFileAccessWasNotGranted,
  msgGitHubSyncUpdated,
  msgNotConfigured,
  msgPullComplete,
  msgPushComplete,
  msgRecoverLargeGistBackup,
  msgSelectedBackupVersionProblemsProblemNotesSubmissionsAssessmentsSaved,
  msgSyncActionFailed458975,
  msgSyncBlocked,
  msgThisOlderBackupContainsNoNotesArchiveRestoringRemoves,
  msgUploadFullArchive,
  msgUploadUnverified,
} from '@/lib/i18n/messages'
import type { BackupRestorePreview } from '@/features/backup/api/backup-contracts'
import { CloudDownload, CloudUpload, Loader2 } from 'lucide-react'
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'

import { Button, type ButtonProps } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { requestRawGistAccess } from '@/platform/google/drive-permissions'
import { readErrorMessage } from '@/utils/errors'

import type { SyncActionResult } from '../api/sync-contracts'

export type SyncDialogTone = 'danger' | 'neutral' | 'success' | 'warning'

export type SyncDialogState =
  | {
      message: string
      type: 'initial-upload'
      gistId: string
    }
  | {
      message: string
      type: 'force-pull'
      preview?: BackupRestorePreview
    }
  | {
      message: string
      type: 'force-push'
      gistId: string | null
    }
  | {
      message: string
      retry: () => Promise<void>
      type: 'raw-gist-permission'
    }
  | {
      message: string
      title: string
      tone: SyncDialogTone
      type: 'result'
    }

export function SyncActionDialog({
  confirmIcon,
  confirmLabel,
  confirmVariant = 'primary',
  description,
  onCancel,
  onConfirm,
  pending = false,
  title,
  tone = 'neutral',
}: {
  confirmIcon?: ReactNode | undefined
  confirmLabel?: string | undefined
  confirmVariant?: ButtonProps['variant'] | undefined
  description: string
  onCancel: () => void
  onConfirm?: (() => void) | undefined
  pending?: boolean | undefined
  title: string
  tone?: SyncDialogTone | undefined
}) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const titleId = `sync-action-${title.toLowerCase().replace(/\W+/g, '-')}`
  const descriptionId = `${titleId}-description`
  const hasConfirmAction = Boolean(onConfirm && confirmLabel)

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    const dialog = dialogRef.current
    const initialFocusTarget =
      cancelButtonRef.current ??
      (dialog ? getFocusableElements(dialog)[0] : null)

    initialFocusTarget?.focus()

    return () => {
      previouslyFocused?.focus()
    }
  }, [])

  useEffect(() => {
    if (pending) {
      dialogRef.current?.focus()
    }
  }, [pending])

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && !pending) {
      event.preventDefault()
      onCancel()
      return
    }

    if (event.key !== 'Tab') {
      return
    }

    const dialog = dialogRef.current
    const focusableElements = dialog ? getFocusableElements(dialog) : []

    if (focusableElements.length === 0) {
      event.preventDefault()
      dialog?.focus()
      return
    }

    const firstElement = focusableElements[0]
    const lastElement = focusableElements[focusableElements.length - 1]

    if (!firstElement || !lastElement) {
      return
    }

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault()
      lastElement.focus()
      return
    }

    if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault()
      firstElement.focus()
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-background/75 p-4"
      onKeyDown={handleKeyDown}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault()
          if (!pending) {
            onCancel()
          }
        }
      }}
    >
      <section
        aria-busy={pending || undefined}
        aria-describedby={descriptionId}
        aria-labelledby={titleId}
        aria-modal="true"
        className="grid max-h-[calc(100dvh-2rem)] w-full max-w-md gap-4 overflow-y-auto break-words rounded-[var(--cp-panel-radius)] border border-border bg-card p-[var(--cp-panel-padding)] text-card-foreground shadow-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <div className="grid gap-2">
          <h2
            className="m-0 text-[length:var(--cp-title-font-size)] font-bold leading-tight"
            id={titleId}
          >
            <bdi>{title}</bdi>
          </h2>
          <InlineStatus
            id={descriptionId}
            role={tone === 'danger' ? 'alert' : 'status'}
            tone={tone}
          >
            <bdi>{description}</bdi>
          </InlineStatus>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            disabled={pending}
            onClick={onCancel}
            ref={cancelButtonRef}
            size="sm"
            variant="ghost"
          >
            {hasConfirmAction ? uiMessage(msgCancel) : uiMessage(msgClose)}
          </Button>
          {hasConfirmAction ? (
            <Button
              disabled={pending}
              onClick={onConfirm}
              size="sm"
              variant={confirmVariant}
            >
              {pending ? (
                <Loader2
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
              ) : (
                confirmIcon
              )}
              <bdi>{confirmLabel}</bdi>
            </Button>
          ) : null}
        </div>
      </section>
    </div>
  )
}

export function SyncActionDialogForState({
  dialog,
  isPending,
  onClose,
  onForcePull,
  onForcePush,
  onInitialUpload,
}: {
  dialog: SyncDialogState
  isPending: boolean
  onClose: () => void
  onForcePull: (preview?: BackupRestorePreview) => void
  onForcePush: () => void
  onInitialUpload: (gistId: string) => void
}) {
  if (dialog.type === 'initial-upload') {
    return (
      <SyncActionDialog
        confirmIcon={<CloudUpload aria-hidden="true" />}
        confirmLabel={uiMessage(msgUploadFullArchive)}
        description={dialog.message}
        onCancel={onClose}
        onConfirm={() => onInitialUpload(dialog.gistId)}
        pending={isPending}
        title={uiMessage(msgConfirmFirstGistUpload)}
        tone="warning"
      />
    )
  }
  if (dialog.type === 'raw-gist-permission') {
    return (
      <RawGistPermissionDialog
        dialog={dialog}
        isPending={isPending}
        onClose={onClose}
      />
    )
  }

  if (dialog.type === 'force-pull') {
    return (
      <SyncActionDialog
        confirmIcon={<CloudDownload aria-hidden="true" />}
        confirmLabel={uiMessage(msgForcePull)}
        confirmVariant="destructive"
        description={uiMessage(msgForcePullWillReplaceThisBrowserSLocalData, {
          message: dialog.message,
          value: dialog.preview
            ? uiMessage(
                msgSelectedBackupVersionProblemsProblemNotesSubmissionsAssessmentsSaved,
                {
                  sourceSchemaVersion: dialog.preview.sourceSchemaVersion,
                  problems: dialog.preview.counts.problems,
                  notes: dialog.preview.counts.notes,
                  submissions: dialog.preview.counts.submissions,
                  assessments: dialog.preview.counts.assessments,
                  savedAiInclusions: dialog.preview.counts.savedAiInclusions,
                  value: dialog.preview.archiveAbsent
                    ? uiMessage(
                        msgThisOlderBackupContainsNoNotesArchiveRestoringRemoves,
                      )
                    : '',
                },
              )
            : '',
        })}
        onCancel={onClose}
        onConfirm={() => onForcePull(dialog.preview)}
        pending={isPending}
        title={uiMessage(msgForcePullFromGist)}
        tone="warning"
      />
    )
  }

  if (dialog.type === 'force-push') {
    return (
      <SyncActionDialog
        confirmIcon={<CloudUpload aria-hidden="true" />}
        confirmLabel={uiMessage(msgForcePush)}
        confirmVariant="destructive"
        description={uiMessage(
          msgForcePushWillReplaceVerifiedPrivateGistWithThe,
          {
            message: dialog.message,
            value: dialog.gistId ?? uiMessage(msgNotConfigured),
          },
        )}
        onCancel={onClose}
        onConfirm={onForcePush}
        pending={isPending}
        title={uiMessage(msgForcePushToGist)}
        tone="warning"
      />
    )
  }

  return (
    <SyncActionDialog
      description={dialog.message}
      onCancel={onClose}
      pending={isPending}
      title={dialog.title}
      tone={dialog.tone}
    />
  )
}

export const rawGistAccessDenied = uiMessage(msgGistFileAccessWasNotGranted)

export function useRawGistAccessRetry() {
  const [isRequesting, setIsRequesting] = useState(false)

  async function requestAndRetry(
    retry: () => Promise<void>,
    onDenied: () => void,
  ) {
    setIsRequesting(true)
    try {
      if (await requestRawGistAccess()) await retry()
      else onDenied()
    } finally {
      setIsRequesting(false)
    }
  }

  return { isRequesting, requestAndRetry }
}

function RawGistPermissionDialog({
  dialog,
  isPending,
  onClose,
}: {
  dialog: Extract<SyncDialogState, { type: 'raw-gist-permission' }>
  isPending: boolean
  onClose: () => void
}) {
  const [denied, setDenied] = useState(false)
  const { isRequesting, requestAndRetry } = useRawGistAccessRetry()

  return (
    <SyncActionDialog
      confirmLabel={uiMessage(msgAllowGistFileAccess)}
      description={denied ? rawGistAccessDenied : dialog.message}
      onCancel={onClose}
      onConfirm={() => {
        setDenied(false)
        void requestAndRetry(dialog.retry, () => setDenied(true))
      }}
      pending={isPending || isRequesting}
      title={uiMessage(msgRecoverLargeGistBackup)}
      tone={denied ? 'danger' : 'warning'}
    />
  )
}

export function needsRawGistAccess(
  result: SyncActionResult | null | undefined | void,
): result is SyncActionResult {
  return (
    result?.outcome === 'blocked' &&
    result.reason === 'raw-gist-permission-required'
  )
}

export function createSyncActionDialogState(
  result: SyncActionResult | null | undefined | void,
  fallbackMessage: string,
  retryRawAccess?: () => Promise<void>,
): SyncDialogState {
  if (
    result?.action === 'push-local' &&
    result.outcome === 'confirmation-required' &&
    result.reason === 'initial-upload-required' &&
    result.status.gistId
  ) {
    return {
      type: 'initial-upload',
      gistId: result.status.gistId,
      message: result.message,
    }
  }
  if (retryRawAccess && needsRawGistAccess(result))
    return {
      type: 'raw-gist-permission',
      message: result.message,
      retry: retryRawAccess,
    }

  if (
    result?.action === 'pull-latest' &&
    result.outcome === 'confirmation-required' &&
    result.restorePreview
  ) {
    return {
      type: 'force-pull',
      message: result.message,
      preview: result.restorePreview,
    }
  }

  if (
    result?.action === 'pull-latest' &&
    result.outcome === 'blocked' &&
    result.reason === 'local-dirty'
  ) {
    return {
      type: 'force-pull',
      message: result.message,
    }
  }

  if (
    result?.action === 'push-local' &&
    result.outcome === 'confirmation-required' &&
    result.reason === 'remote-changed'
  ) {
    return {
      type: 'force-push',
      gistId: result.status.gistId,
      message: result.message,
    }
  }

  return {
    type: 'result',
    title: readDialogTitle(result),
    message: result?.message || fallbackMessage,
    tone: readDialogTone(result),
  }
}

export function createSyncErrorDialogState(
  error: unknown,
  fallbackMessage: string,
): SyncDialogState {
  return {
    type: 'result',
    title: uiMessage(msgSyncActionFailed458975),
    message: readErrorMessage(error, fallbackMessage),
    tone: 'danger',
  }
}

function readDialogTitle(
  result: SyncActionResult | null | undefined | void,
): string {
  if (result?.outcome === 'error') {
    return uiMessage(msgSyncActionFailed458975)
  }

  if (result?.outcome === 'blocked') {
    return uiMessage(msgSyncBlocked)
  }

  if (result?.reason === 'backup-verification-unavailable')
    return uiMessage(msgUploadUnverified)

  if (result?.action === 'pull-latest') {
    return uiMessage(msgPullComplete)
  }

  if (result?.action === 'push-local') {
    return uiMessage(msgPushComplete)
  }

  return uiMessage(msgGitHubSyncUpdated)
}

function readDialogTone(
  result: SyncActionResult | null | undefined | void,
): SyncDialogTone {
  if (result?.outcome === 'error') {
    return 'danger'
  }

  if (
    result?.reason === 'backup-verification-unavailable' ||
    result?.outcome === 'blocked' ||
    result?.outcome === 'confirmation-required'
  ) {
    return 'warning'
  }

  return 'success'
}

const focusableSelector = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',')

function getFocusableElements(element: HTMLElement) {
  return Array.from(element.querySelectorAll<HTMLElement>(focusableSelector))
    .filter((candidate) => !candidate.hasAttribute('disabled'))
    .filter((candidate) => candidate.getAttribute('aria-hidden') !== 'true')
    .filter((candidate) => candidate.tabIndex >= 0)
}
