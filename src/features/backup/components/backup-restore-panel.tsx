import { displayNumber, message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgAIAssessments,
  msgAppVersion,
  msgArchivePayloadBytes,
  msgBackupFile,
  msgCancel,
  msgChooseBackupFile,
  msgCompanies,
  msgExportBackup,
  msgExportBackup4c9da1,
  msgExported,
  msgExtensionVersion,
  msgFSRSCards,
  msgImportFullBackup,
  msgJSONBackupJson,
  msgNoBackupFileSelected,
  msgPracticeRows,
  msgProblemNotes,
  msgProblems8e6b86,
  msgRestoreFullBackup,
  msgReviewAttempts,
  msgSaveOrRestoreACompleteLocalCogniPaceBackup,
  msgSavedAINotes,
  msgSchemaVersion,
  msgSettings,
  msgSubmissions,
  msgBackupCount,
  msgBackupMetadata,
  msgTopics,
  msgTrackGroups,
  msgTracks,
  msgValidatingBackup,
} from '@/lib/i18n/messages'

import { Check, Download, Loader2, Upload } from 'lucide-react'
import { useRef, type ChangeEvent, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { Surface } from '@/components/ui/surface'
import { useModalFocus } from '@/components/ui/use-modal-focus'
import type { Tone } from '@/components/ui/types'
import { formatDateTime } from '@/utils/date-format'

import type { BackupSummary } from '../api/backup-contracts'

interface BackupRestorePanelProps {
  hasSelectedTransfer: boolean
  error: string | null
  isExporting: boolean
  isRestoring: boolean
  isReplacementPending: boolean
  isValidating: boolean
  onExport: () => void
  onFileSelect: (file: File) => void
  onOpenRestoreDialog: () => void
  selectedFileName: string | null
  summary: BackupSummary | null
}

export function BackupRestorePanel({
  hasSelectedTransfer,
  error,
  isExporting,
  isRestoring,
  isReplacementPending,
  isValidating,
  onExport,
  onFileSelect,
  onOpenRestoreDialog,
  selectedFileName,
  summary,
}: BackupRestorePanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const fileStatusId = 'backup-import-file-status'
  const fileHelpId = 'backup-import-file-help'

  return (
    <Surface aria-labelledby="backup-restore-title" className="grid gap-4">
      <header className="grid gap-1">
        <h3
          className="m-0 text-[length:var(--cp-title-font-size)] font-bold leading-tight"
          id="backup-restore-title"
        >
          {uiMessage(msgExportBackup)}
        </h3>
        <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
          {uiMessage(msgSaveOrRestoreACompleteLocalCogniPaceBackup)}
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          disabled={isExporting || isReplacementPending}
          onClick={onExport}
          size="sm"
        >
          {uiMessageParts(msgExportBackup4c9da1, {
            value: isExporting ? (
              <Loader2
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
            ) : (
              <Download aria-hidden="true" />
            ),
          })}
        </Button>
      </div>

      <div className="grid gap-2">
        <h4 className="m-0 text-[length:var(--cp-copy-font-size)] font-bold">
          {uiMessage(msgImportFullBackup)}
        </h4>
        <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-[var(--cp-control-radius)] border border-border bg-background px-3 py-2">
          <input
            dir="auto"
            accept="application/json,.json"
            aria-describedby={fileStatusId}
            aria-label={uiMessage(msgBackupFile)}
            className="hidden"
            disabled={isValidating || isRestoring || isReplacementPending}
            id="backup-import-file"
            onChange={handleFileChange(onFileSelect)}
            ref={fileInputRef}
            tabIndex={-1}
            type="file"
          />
          <Button
            aria-describedby={`${fileHelpId} ${fileStatusId}`}
            disabled={isValidating || isRestoring || isReplacementPending}
            onClick={() => {
              fileInputRef.current?.click()
            }}
            size="sm"
            variant="outline"
          >
            {uiMessageParts(msgChooseBackupFile, {
              value: isValidating ? (
                <Loader2
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
              ) : (
                <Upload aria-hidden="true" />
              ),
            })}
          </Button>
          <p
            className="m-0 min-w-0 flex-1 truncate text-[length:var(--cp-copy-font-size)] text-muted-foreground"
            id={fileStatusId}
          >
            <bdi>{selectedFileName ?? uiMessage(msgNoBackupFileSelected)}</bdi>
          </p>
        </div>
        <p
          className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground"
          id={fileHelpId}
        >
          {uiMessage(msgJSONBackupJson)}
        </p>
      </div>

      {error ? (
        <InlineStatus role="alert" tone="danger">
          {error}
        </InlineStatus>
      ) : null}
      {isValidating ? (
        <InlineStatus>{uiMessage(msgValidatingBackup)}</InlineStatus>
      ) : null}
      {summary ? <BackupSummaryList summary={summary} /> : null}

      {summary ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            disabled={
              !hasSelectedTransfer ||
              isRestoring ||
              isValidating ||
              isReplacementPending
            }
            onClick={onOpenRestoreDialog}
            size="sm"
            variant="outline"
          >
            {uiMessageParts(msgRestoreFullBackup, {
              value: isRestoring ? (
                <Loader2
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
              ) : (
                <Upload aria-hidden="true" />
              ),
            })}
          </Button>
        </div>
      ) : null}
    </Surface>
  )
}

export function BackupSummaryList({ summary }: { summary: BackupSummary }) {
  const metadataItems: Array<[string, string]> = [
    [
      uiMessage(msgSchemaVersion),
      String(
        'sourceSchemaVersion' in summary
          ? summary.sourceSchemaVersion
          : summary.schemaVersion,
      ),
    ],
    [uiMessage(msgExported), formatDateTime(summary.exportedAt)],
  ]
  if (summary.source.appVersion) {
    metadataItems.push([uiMessage(msgAppVersion), summary.source.appVersion])
  }
  if (summary.source.extensionVersion) {
    metadataItems.push([
      uiMessage(msgExtensionVersion),
      summary.source.extensionVersion,
    ])
  }
  const items: Array<[string, number]> = [
    [uiMessage(msgProblems8e6b86), summary.counts.problems],
    [uiMessage(msgTopics), summary.counts.topics],
    [uiMessage(msgCompanies), summary.counts.companies],
    [uiMessage(msgTracks), summary.counts.tracks],
    [uiMessage(msgTrackGroups), summary.counts.trackGroups],
    [uiMessage(msgPracticeRows), summary.counts.problemPractice],
    [uiMessage(msgFSRSCards), summary.counts.fsrsCards],
    [uiMessage(msgReviewAttempts), summary.counts.reviewAttempts],
    [uiMessage(msgSettings), summary.counts.settings],
    [uiMessage(msgProblemNotes), summary.counts.notes],
    [uiMessage(msgSubmissions), summary.counts.submissions],
    [uiMessage(msgAIAssessments), summary.counts.assessments],
    [uiMessage(msgSavedAINotes), summary.counts.savedAiInclusions],
    [uiMessage(msgArchivePayloadBytes), summary.counts.payloadBytes],
  ]

  return (
    <div className="grid gap-3">
      <dl className="grid grid-cols-1 gap-2 text-[length:var(--cp-copy-font-size)] sm:grid-cols-2 lg:grid-cols-3">
        {metadataItems.map(([label, value]) => (
          <div
            className="rounded-[var(--cp-radius-md)] border border-border bg-background px-3 py-2"
            key={label}
          >
            <dt className="sr-only">{label}</dt>
            <dd className="m-0 font-semibold tabular-nums">
              {uiMessageParts(msgBackupMetadata, {
                label: label,
                value: value,
              })}
            </dd>
          </div>
        ))}
      </dl>
      <dl className="grid grid-cols-1 gap-2 text-[length:var(--cp-copy-font-size)] sm:grid-cols-2 lg:grid-cols-3">
        {items.map(([label, value]) => (
          <div
            className="rounded-[var(--cp-radius-md)] border border-border bg-muted px-3 py-2"
            key={label}
          >
            <dt className="sr-only">{label}</dt>
            <dd className="m-0 font-semibold tabular-nums">
              {uiMessageParts(msgBackupCount, {
                label: label,
                displayNumber: displayNumber(value),
              })}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function handleFileChange(onFileSelect: (file: File) => void) {
  return (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''

    if (file) {
      onFileSelect(file)
    }
  }
}

export function BackupConfirmationDialog({
  confirmLabel,
  description,
  error,
  isPending,
  savingPending = false,
  onSecondaryAction,
  onCancel,
  onConfirm,
  secondaryActionLabel,
  secondaryActionPending = false,
  secondaryActionTone,
  status,
  title,
}: {
  confirmLabel: string
  description: string
  error?: ReactNode | undefined
  isPending: boolean
  savingPending?: boolean
  onSecondaryAction?: (() => void) | undefined
  onCancel: () => void
  onConfirm: () => void
  secondaryActionLabel?: string | undefined
  secondaryActionPending?: boolean | undefined
  secondaryActionTone?: Extract<Tone, 'success'> | undefined
  status?: ReactNode | undefined
  title: string
}) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const titleId = `backup-confirmation-${title.toLowerCase().replace(/\W+/g, '-')}`
  const descriptionId = `${titleId}-description`
  const errorId = `${titleId}-error`
  const statusId = `${titleId}-status`
  const isDialogPending = isPending || secondaryActionPending
  const describedBy = [
    descriptionId,
    status ? statusId : null,
    error ? errorId : null,
  ]
    .filter(Boolean)
    .join(' ')

  const handleKeyDown = useModalFocus({
    dialogRef,
    initialFocusRef: cancelButtonRef,
    onDismiss: onCancel,
    dismissDisabled: isDialogPending || savingPending,
  })

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-background/75 p-4"
      onKeyDown={handleKeyDown}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault()
          if (!isDialogPending && !savingPending) {
            onCancel()
          }
        }
      }}
    >
      <section
        aria-busy={isDialogPending || undefined}
        aria-describedby={describedBy}
        aria-labelledby={titleId}
        aria-modal="true"
        className="grid max-h-[calc(100dvh-2rem)] w-full max-w-md gap-4 overflow-y-auto overscroll-contain rounded-[var(--cp-panel-radius)] border border-border bg-card p-[var(--cp-panel-padding)] text-card-foreground shadow-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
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
          <p
            className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground"
            id={descriptionId}
          >
            <bdi>{description}</bdi>
          </p>
        </div>
        {error ? (
          <InlineStatus id={errorId} role="alert" tone="danger">
            {error}
          </InlineStatus>
        ) : null}
        {status ? <InlineStatus id={statusId}>{status}</InlineStatus> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            disabled={isDialogPending || savingPending}
            onClick={onCancel}
            ref={cancelButtonRef}
            size="sm"
            variant="ghost"
          >
            {uiMessage(msgCancel)}
          </Button>
          {onSecondaryAction && secondaryActionLabel ? (
            <Button
              className={
                secondaryActionTone
                  ? 'border-[color:var(--cp-tone-border)] bg-[var(--cp-tone-bg)] text-[color:var(--cp-tone-fg)] hover:bg-[color:var(--cp-tone-bg)] hover:text-[color:var(--cp-tone-fg)]'
                  : undefined
              }
              data-cp-tone={secondaryActionTone}
              disabled={isDialogPending || savingPending}
              onClick={onSecondaryAction}
              size="sm"
              variant="outline"
            >
              {secondaryActionPending ? (
                <Loader2
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
              ) : secondaryActionTone === 'success' ? (
                <Check aria-hidden="true" />
              ) : (
                <Download aria-hidden="true" />
              )}
              <bdi>{secondaryActionLabel}</bdi>
            </Button>
          ) : null}
          <Button
            disabled={isDialogPending}
            onClick={onConfirm}
            size="sm"
            variant="destructive"
          >
            {isPending ? (
              <Loader2
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
            ) : null}
            <bdi>{confirmLabel}</bdi>
          </Button>
        </div>
      </section>
    </div>
  )
}
