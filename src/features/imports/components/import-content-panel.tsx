import { msgImportAdditionCount } from '@/lib/i18n/quantity-messages'
import { message as uiMessage } from '@/lib/i18n'
import {
  msg2ChooseYourTrackFile,
  msgAddQuestionsTracksCompaniesAndTopicsWhileKeepingYour,
  msgCheckingContent,
  msgChooseContentJSONFile,
  msgChooseTrackJSONFile,
  msgContentImportStatus,
  msgContentImportedAndSaved,
  msgContentWasAddedButSavingItToBrowserStorage,
  msgDismissImport,
  msgEverythingInThisFileIsAlreadyPresentNoChanges,
  msgImportContent,
  msgImportTracks,
  msgImportingContent,
  msgLocalContentChangedReviewTheUpdatedPreviewBeforeImporting,
  msgNoUsableContentWasFoundCheckTheFormatAnd,
  msgPreviewFileAgain,
  msgPreviewTheAdditionsAndAnyErrorsBeforeImportingExisting,
  msgReadingFile,
  msgRetrySaving,
  msgRetryingSave,
  msgReviewTheAdditionsBelowBeforeImporting,
  msgTheFileCouldNotBeImported,
  msgTheImportResultCouldNotBeConfirmedPreviewThe,
  msgThisFileCannotBeImportedReviewTheErrorsBelow,
  msgThisFileCouldNotBePreviewedCheckYourConnection,
  msgThisFileCouldNotBeReadChooseAnotherFile,
  msgThisFileIsLargerThanThe5MiBLimit,
} from '@/lib/i18n/messages'
import { useEffect, useId, useRef, type ChangeEvent } from 'react'

import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { Surface } from '@/components/ui/surface'

import { useContentImport } from '../hooks/use-content-import'

import { ImportPreviewView } from './import-preview'
import { ImportTemplates } from './import-templates'

export function ImportContentPanel({
  variant = 'content',
  onDismissAvailabilityChange,
}: {
  variant?: 'content' | 'tracks'
  onDismissAvailabilityChange?: (isAllowed: boolean) => void
}) {
  const titleId = useId()
  const inputId = useId()
  const isTrackImport = variant === 'tracks'
  const inputRef = useRef<HTMLInputElement>(null)
  const resultRef = useRef<HTMLDivElement>(null)
  const retryRef = useRef<HTMLButtonElement>(null)
  const wasWritingRef = useRef(false)
  const { state, selectFile, clear, apply, retryPersistence, previewAgain } =
    useContentImport()
  const isWriting = state.step === 'applying' || state.step === 'retrying'
  const isBusy =
    isWriting || state.step === 'reading' || state.step === 'previewing'
  const isPersistencePending = state.step === 'persistence-error'
  const preview = state.preview
  const isReady =
    (state.step === 'preview' || state.step === 'applying') &&
    preview?.status === 'ready'
  const additionCount = preview ? sumAdditionCounts(preview.additions) : 0
  const status = getStatus(state)
  const canDismiss = !isWriting && !isPersistencePending

  useEffect(() => {
    onDismissAvailabilityChange?.(canDismiss)
  }, [canDismiss, onDismissAvailabilityChange])

  useEffect(() => {
    const wasWriting = wasWritingRef.current
    wasWritingRef.current = isWriting
    if (!isTrackImport || !wasWriting || isWriting) return

    const nextFocus = isPersistencePending
      ? retryRef.current
      : resultRef.current
    nextFocus?.focus()
  }, [isPersistencePending, isTrackImport, isWriting])

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const file = input.files?.[0] ?? null
    if (!file) return

    void (async () => {
      await selectFile(file)
      input.value = ''
    })()
  }

  function focusResult() {
    if (isTrackImport) resultRef.current?.focus()
  }

  return (
    <Surface
      aria-busy={isBusy || undefined}
      aria-label={isTrackImport ? uiMessage(msgImportTracks) : undefined}
      aria-labelledby={isTrackImport ? undefined : titleId}
      className="grid gap-3"
      variant={isTrackImport ? 'flat' : 'panel'}
    >
      {isTrackImport ? null : (
        <header className="grid gap-1">
          <h3
            className="m-0 text-[length:var(--cp-title-font-size)] font-bold leading-tight"
            id={titleId}
          >
            {uiMessage(msgImportContent)}
          </h3>
          <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
            {uiMessage(msgAddQuestionsTracksCompaniesAndTopicsWhileKeepingYour)}
          </p>
        </header>
      )}

      <ImportTemplates variant={variant} />

      <div className="grid gap-1.5">
        {isTrackImport ? (
          <h3 className="m-0 text-[length:var(--cp-copy-font-size)] font-bold">
            {uiMessage(msg2ChooseYourTrackFile)}
          </h3>
        ) : null}
        <label
          className="text-[length:var(--cp-copy-font-size)] font-semibold"
          htmlFor={inputId}
        >
          {isTrackImport
            ? uiMessage(msgChooseTrackJSONFile)
            : uiMessage(msgChooseContentJSONFile)}
        </label>
        {isTrackImport ? (
          <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
            {uiMessage(
              msgPreviewTheAdditionsAndAnyErrorsBeforeImportingExisting,
            )}
          </p>
        ) : null}
        <input
          dir="auto"
          accept=".json,application/json"
          className="min-w-0 rounded-[var(--cp-control-radius)] border border-border bg-background px-3 py-2 text-[length:var(--cp-copy-font-size)] file:me-3 file:rounded-[var(--cp-control-radius)] file:border-0 file:bg-primary file:px-3 file:py-2 file:font-semibold file:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
          disabled={isWriting || isPersistencePending}
          id={inputId}
          onChange={handleFileChange}
          ref={inputRef}
          type="file"
        />
      </div>

      {state.fileName ? (
        <p className="m-0 break-all text-[length:var(--cp-copy-font-size)] text-muted-foreground">
          <bdi>{state.fileName}</bdi>
        </p>
      ) : null}

      {preview ? (
        <ImportPreviewView
          preview={preview}
          headingLevel={isTrackImport ? 3 : 4}
        />
      ) : null}

      {status ? (
        <InlineStatus
          aria-label={uiMessage(msgContentImportStatus)}
          className={
            isTrackImport
              ? 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
              : undefined
          }
          ref={resultRef}
          role="status"
          tabIndex={isTrackImport ? 0 : undefined}
          tone={status.tone}
        >
          {status.message}
        </InlineStatus>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {isReady ? (
          <Button
            disabled={isWriting}
            onClick={() => {
              focusResult()
              void apply()
            }}
            size="sm"
          >
            {uiMessage(msgImportAdditionCount, { count: additionCount })}
          </Button>
        ) : null}
        {state.step === 'persistence-error' ? (
          <Button
            disabled={isWriting}
            onClick={() => {
              focusResult()
              void retryPersistence()
            }}
            ref={retryRef}
            size="sm"
          >
            {uiMessage(msgRetrySaving)}
          </Button>
        ) : null}
        {state.step === 'error' && state.fileText !== null ? (
          <Button
            disabled={isWriting}
            onClick={() => {
              focusResult()
              void previewAgain()
            }}
            size="sm"
            variant="outline"
          >
            {uiMessage(msgPreviewFileAgain)}
          </Button>
        ) : null}
        {state.step !== 'idle' ? (
          <Button
            disabled={isWriting || isPersistencePending}
            onClick={() => {
              clear()
              if (inputRef.current) {
                inputRef.current.value = ''
                if (isTrackImport) inputRef.current.focus()
              }
            }}
            size="sm"
            variant="outline"
          >
            {uiMessage(msgDismissImport)}
          </Button>
        ) : null}
      </div>
    </Surface>
  )
}

function getStatus(state: ReturnType<typeof useContentImport>['state']) {
  switch (state.step) {
    case 'idle':
      return null
    case 'reading':
      return { message: uiMessage(msgReadingFile), tone: 'neutral' as const }
    case 'previewing':
      return {
        message: uiMessage(msgCheckingContent),
        tone: 'neutral' as const,
      }
    case 'applying':
      return {
        message: uiMessage(msgImportingContent),
        tone: 'neutral' as const,
      }
    case 'retrying':
      return { message: uiMessage(msgRetryingSave), tone: 'neutral' as const }
    case 'saved':
      return {
        message: uiMessage(msgContentImportedAndSaved),
        tone: 'success' as const,
      }
    case 'persistence-error':
      return {
        message: uiMessage(msgContentWasAddedButSavingItToBrowserStorage),
        tone: 'warning' as const,
      }
    case 'error':
      switch (state.issue) {
        case 'too-large':
          return {
            message: uiMessage(msgThisFileIsLargerThanThe5MiBLimit),
            tone: 'danger' as const,
          }
        case 'read-failed':
          return {
            message: uiMessage(msgThisFileCouldNotBeReadChooseAnotherFile),
            tone: 'danger' as const,
          }
        case 'preview-failed':
          return {
            message: uiMessage(
              msgThisFileCouldNotBePreviewedCheckYourConnection,
            ),
            tone: 'danger' as const,
          }
        case 'apply-unconfirmed':
          return {
            message: uiMessage(msgTheImportResultCouldNotBeConfirmedPreviewThe),
            tone: 'danger' as const,
          }
        default:
          return {
            message: uiMessage(msgTheFileCouldNotBeImported),
            tone: 'danger' as const,
          }
      }
    case 'preview':
      if (state.issue === 'stale') {
        return {
          message: uiMessage(
            msgLocalContentChangedReviewTheUpdatedPreviewBeforeImporting,
          ),
          tone: 'warning' as const,
        }
      }
      switch (state.preview?.status) {
        case 'ready':
          return {
            message: uiMessage(msgReviewTheAdditionsBelowBeforeImporting),
            tone: 'neutral' as const,
          }
        case 'unchanged':
          return {
            message: uiMessage(
              msgEverythingInThisFileIsAlreadyPresentNoChanges,
            ),
            tone: 'neutral' as const,
          }
        case 'empty':
          return {
            message: uiMessage(msgNoUsableContentWasFoundCheckTheFormatAnd),
            tone: 'neutral' as const,
          }
        case 'blocked':
          return {
            message: uiMessage(msgThisFileCannotBeImportedReviewTheErrorsBelow),
            tone: 'danger' as const,
          }
        default:
          return null
      }
  }
}

function sumAdditionCounts(additions: Record<string, number>) {
  return Object.values(additions).reduce((total, count) => total + count, 0)
}
