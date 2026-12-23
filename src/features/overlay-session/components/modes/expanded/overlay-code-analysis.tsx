import { message as uiMessage } from '@/lib/i18n'
import {
  msgAIAssessmente109e5,
  msgAnalyzingSubmission,
  msgAssessment1de9d5,
  msgAutomaticAIAssessmentIsOff,
  msgGenerateACompleteSuggestionFromThisAssessedSubmission,
  msgGenerateSuggestedCode,
  msgGeneratingSuggestedCode,
  msgPreparingFullSubmissionContext,
  msgProblemNotesWereResetDuringGeneration,
  msgRetry,
  msgRetrySaveToNotes,
  msgRetrySavinge1a596,
  msgRetrySuggestedCode,
  msgSaveToNotes,
  msgSavedToNotes,
  msgSaving,
  msgSavingToNotes,
  msgSettings,
  msgSubmitOnLeetCodeToGetAnAIAssessment,
  msgSuggestedCode,
  msgTheIsAvailableInThisSessionAndStillUnsaved,
  msgViewInNotes,
} from '@/lib/i18n/messages'
import { useId } from 'react'

import {
  AssessmentReportView,
  SuggestedImplementationView,
  type ArchivePublication,
} from '@/features/leetcode-review-assistant'
import { cn } from '@/utils/cn'

import type { CodeImplementationState } from '../../../hooks/use-leetcode-code-implementation'
import type { CodeAnalysisState } from '../../../hooks/use-leetcode-code-analysis'

type OverlayCodeAnalysisProps = {
  state: CodeAnalysisState
  onRetry: () => void
  onSettings: () => void
  implementationState: CodeImplementationState
  onGenerateImplementation: () => void
  onRetryArchive?: (() => void) | undefined
  onRetryImplementationArchive?: (() => void) | undefined
  notesActions?:
    | {
        saved: boolean
        canSave: boolean
        saving: boolean
        onSave: () => void
        onView: () => void
        onRetry?: (() => void) | undefined
      }
    | undefined
}

const focus =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
const button =
  'rounded-md border border-border px-2 py-1 text-xs font-semibold hover:bg-muted'
const text = 'min-w-0 break-words'

export function OverlayCodeAnalysis({
  state,
  onRetry,
  onSettings,
  implementationState,
  onGenerateImplementation,
  onRetryArchive,
  onRetryImplementationArchive,
  notesActions,
}: OverlayCodeAnalysisProps) {
  const headingId = useId()

  return (
    <section
      aria-busy={state.status === 'pending' || undefined}
      aria-labelledby={headingId}
      className="min-w-0 break-words border-y border-border py-3 text-[0.78rem] leading-snug"
    >
      <h3
        className="mb-2 min-w-0 break-words font-mono text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground"
        id={headingId}
      >
        {uiMessage(msgAIAssessmente109e5)}
      </h3>
      {state.status === 'disabled' ? (
        <div className="grid min-w-0 gap-2">
          <p className={cn(text, 'text-muted-foreground')}>
            {uiMessage(msgAutomaticAIAssessmentIsOff)}
          </p>
          <div>
            <button
              className={cn(button, focus)}
              onClick={onSettings}
              type="button"
            >
              {uiMessage(msgSettings)}
            </button>
          </div>
        </div>
      ) : null}
      {state.status === 'idle' ? (
        <p className={cn(text, 'text-muted-foreground')}>
          {uiMessage(msgSubmitOnLeetCodeToGetAnAIAssessment)}
        </p>
      ) : null}
      {state.status === 'pending' ? (
        <p className={cn(text, 'text-muted-foreground')} role="status">
          {state.phase === 'capture'
            ? uiMessage(msgPreparingFullSubmissionContext)
            : uiMessage(msgAnalyzingSubmission)}
        </p>
      ) : null}
      {state.status === 'ready' ? (
        <div key={state.requestId} className="grid min-w-0 gap-3">
          <AssessmentReportView
            report={state.report}
            suggestedImplementation={
              <LiveSuggestedImplementation
                implementationState={implementationState}
                onGenerateImplementation={onGenerateImplementation}
                onRetryImplementationArchive={onRetryImplementationArchive}
              />
            }
          />
          <ArchiveFeedback
            publication={state.archive}
            pending={state.archiveRetryPending}
            retry={onRetryArchive}
            label={uiMessage(msgAssessment1de9d5)}
          />
          {notesActions ? (
            <div className="flex flex-wrap items-center gap-2">
              {notesActions.saved ? (
                <>
                  <span role="status">{uiMessage(msgSavedToNotes)}</span>
                  <button
                    type="button"
                    className={cn(button, focus)}
                    onClick={notesActions.onView}
                  >
                    {uiMessage(msgViewInNotes)}
                  </button>
                </>
              ) : notesActions.onRetry ? (
                <button
                  type="button"
                  className={cn(button, focus)}
                  onClick={notesActions.onRetry}
                >
                  {uiMessage(msgRetrySaveToNotes)}
                </button>
              ) : (
                <button
                  type="button"
                  className={cn(button, focus)}
                  disabled={!notesActions.canSave}
                  onClick={notesActions.onSave}
                >
                  {notesActions.saving
                    ? uiMessage(msgSavingToNotes)
                    : uiMessage(msgSaveToNotes)}
                </button>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
      {state.status === 'unavailable' || state.status === 'error' ? (
        <div className="grid min-w-0 gap-2 break-words">
          <p className={cn(text, 'text-muted-foreground')} role="status">
            {state.message}
          </p>
          {state.canRetry || state.showSettings ? (
            <div className="flex min-w-0 flex-wrap gap-2">
              {state.canRetry ? (
                <button
                  className={cn(button, focus)}
                  onClick={onRetry}
                  type="button"
                >
                  {uiMessage(msgRetry)}
                </button>
              ) : null}
              {state.showSettings ? (
                <button
                  className={cn(button, focus)}
                  onClick={onSettings}
                  type="button"
                >
                  {uiMessage(msgSettings)}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}

function LiveSuggestedImplementation({
  implementationState,
  onGenerateImplementation,
  onRetryImplementationArchive,
}: Pick<
  OverlayCodeAnalysisProps,
  | 'implementationState'
  | 'onGenerateImplementation'
  | 'onRetryImplementationArchive'
>) {
  if (implementationState.status === 'ready') {
    return (
      <>
        <SuggestedImplementationView
          implementation={implementationState.implementation}
        />
        <ArchiveFeedback
          publication={implementationState.archive}
          pending={implementationState.archiveRetryPending}
          retry={onRetryImplementationArchive}
          label={uiMessage(msgSuggestedCode)}
        />
      </>
    )
  }
  return (
    <div
      className="grid min-w-0 gap-2"
      aria-busy={implementationState.status === 'pending' || undefined}
    >
      {implementationState.status === 'idle' ? (
        <p className={cn(text, 'text-muted-foreground')}>
          {uiMessage(msgGenerateACompleteSuggestionFromThisAssessedSubmission)}
        </p>
      ) : (
        <p className={cn(text, 'text-muted-foreground')} role="status">
          {implementationState.status === 'pending'
            ? uiMessage(msgGeneratingSuggestedCode)
            : implementationState.message}
        </p>
      )}
      <div>
        <button
          className={cn(button, focus)}
          disabled={implementationState.status === 'pending'}
          onClick={onGenerateImplementation}
          type="button"
        >
          {implementationState.status === 'error' ||
          implementationState.status === 'unavailable'
            ? uiMessage(msgRetrySuggestedCode)
            : uiMessage(msgGenerateSuggestedCode)}
        </button>
      </div>
    </div>
  )
}

function ArchiveFeedback({
  publication,
  pending,
  retry,
  label,
}: {
  publication: ArchivePublication | undefined
  pending: boolean | undefined
  retry: (() => void) | undefined
  label: 'assessment' | 'suggested code'
}) {
  if (!publication || publication.status === 'saved') return null
  const canRetry =
    publication.status === 'unsaved' && publication.retry && retry
  return (
    <div className="grid gap-2 text-muted-foreground" role="status">
      <p>
        <bdi>
          {publication.status === 'stale-scope'
            ? uiMessage(msgProblemNotesWereResetDuringGeneration)
            : uiMessage(msgTheIsAvailableInThisSessionAndStillUnsaved, {
                label: label,
              })}
        </bdi>
      </p>
      {canRetry ? (
        <div>
          <button
            type="button"
            className={cn(button, focus)}
            disabled={pending}
            onClick={retry}
          >
            <bdi>
              {pending
                ? uiMessage(msgSaving)
                : uiMessage(msgRetrySavinge1a596, { label: label })}
            </bdi>
          </button>
        </div>
      ) : null}
    </div>
  )
}
