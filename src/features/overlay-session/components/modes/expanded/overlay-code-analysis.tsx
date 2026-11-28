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
        className="mb-2 min-w-0 break-words font-mono text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground"
        id={headingId}
      >
        AI assessment
      </h3>
      {state.status === 'disabled' ? (
        <div className="grid min-w-0 gap-2">
          <p className={cn(text, 'text-muted-foreground')}>
            Automatic AI assessment is off.
          </p>
          <div>
            <button
              className={cn(button, focus)}
              onClick={onSettings}
              type="button"
            >
              Settings
            </button>
          </div>
        </div>
      ) : null}
      {state.status === 'idle' ? (
        <p className={cn(text, 'text-muted-foreground')}>
          Submit on LeetCode to get an AI assessment.
        </p>
      ) : null}
      {state.status === 'pending' ? (
        <p className={cn(text, 'text-muted-foreground')} role="status">
          {state.phase === 'capture'
            ? 'Preparing full submission context…'
            : 'Analyzing submission…'}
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
            label="assessment"
          />
          {notesActions ? (
            <div className="flex flex-wrap items-center gap-2">
              {notesActions.saved ? (
                <>
                  <span role="status">Saved to notes</span>
                  <button
                    type="button"
                    className={cn(button, focus)}
                    onClick={notesActions.onView}
                  >
                    View in Notes
                  </button>
                </>
              ) : notesActions.onRetry ? (
                <button
                  type="button"
                  className={cn(button, focus)}
                  onClick={notesActions.onRetry}
                >
                  Retry Save to notes
                </button>
              ) : (
                <button
                  type="button"
                  className={cn(button, focus)}
                  disabled={!notesActions.canSave}
                  onClick={notesActions.onSave}
                >
                  {notesActions.saving ? 'Saving to notes…' : 'Save to notes'}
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
                  Retry
                </button>
              ) : null}
              {state.showSettings ? (
                <button
                  className={cn(button, focus)}
                  onClick={onSettings}
                  type="button"
                >
                  Settings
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
          label="suggested code"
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
          Generate a complete suggestion from this assessed submission.
        </p>
      ) : (
        <p className={cn(text, 'text-muted-foreground')} role="status">
          {implementationState.status === 'pending'
            ? 'Generating suggested code…'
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
            ? 'Retry suggested code'
            : 'Generate suggested code'}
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
        {publication.status === 'stale-scope'
          ? 'Problem notes were reset during generation.'
          : `The ${label} is available in this session and still unsaved.`}
      </p>
      {canRetry ? (
        <div>
          <button
            type="button"
            className={cn(button, focus)}
            disabled={pending}
            onClick={retry}
          >
            {pending ? 'Saving…' : `Retry saving ${label}`}
          </button>
        </div>
      ) : null}
    </div>
  )
}
