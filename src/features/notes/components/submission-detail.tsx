import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgAIAssessment,
  msgAIAssessments,
  msgAssessmentsCouldNotBeLoaded,
  msgCodeOutput,
  msgCompileError,
  msgCopyCode,
  msgCopyReflectionDraft,
  msgCouldNotCopyTheSubmittedCode,
  msgDiagnostics3af227,
  msgErrorMessage,
  msgExpectedOutput,
  msgFailingTestCase,
  msgIncludesSuggestedImplementation,
  msgLastTestCase,
  msgLoadingAssessment,
  msgLoadingAssessments,
  msgLoadingCurrentReflection,
  msgLoadingSubmission,
  msgNoAssessmentsHaveBeenArchivedForThisSubmission,
  msgOmittedFromCapture,
  msgOnlyAPartialSubmissionWasObservedItsCodeIs,
  msgPartialCodeCaptured,
  msgRefreshArchive,
  msgRetryAssessments,
  msgRetryReport,
  msgRetrySubmission,
  msgRuntimeError,
  msgSelectASubmissionToSeeItsDetails,
  msgSelectedSubmission,
  msgSomeDataWasOmittedFromCapture,
  msgStandardOutput,
  msgSubmissionReflection,
  msgSubmittedCode,
  msgSubmittedCodeCopied,
  msgTheAssessmentCouldNotBeLoaded,
  msgTheSubmissionCouldNotBeLoaded,
  msgTheSubmittedCodeExceededTheArchiveLimit,
  msgTheSubmittedCodeIsUnavailable,
  msgThisAssessmentIsUnavailable,
  msgThisSubmissionIsUnavailable,
  msgYourUnfinishedReflection,
} from '@/lib/i18n/messages'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { SavedAssessmentView } from '@/features/leetcode-review-assistant'
import {
  getNotesAssessmentViaRuntime,
  getNotesSubmissionViaRuntime,
  listSubmissionAssessmentsViaRuntime,
  notesQueryKeys,
} from '../api/notes-api'
import {
  isStaleNotesRead,
  matchesNotesReadScope,
  staleNotesReadMessage,
  type NotesResult,
} from '../api/notes-contracts'
import type { NotesScope, SubmissionRecord } from '../domain/notes-records'
import {
  formatSubmissionDate,
  formatSubmissionStatus,
} from '../domain/submission-display'
import { useProblemNotesController } from '../hooks/use-problem-notes-controller'
import { NoteEditor } from './note-editor'
import { NoteCopyStatus } from './note-save-status'

const surface = 'dashboard' as const
const diagnosticLabels = {
  errorMessage: uiMessage(msgErrorMessage),
  compileError: uiMessage(msgCompileError),
  runtimeError: uiMessage(msgRuntimeError),
  failingTestcase: uiMessage(msgFailingTestCase),
  lastTestcase: uiMessage(msgLastTestCase),
  codeOutput: uiMessage(msgCodeOutput),
  expectedOutput: uiMessage(msgExpectedOutput),
  stdOutput: uiMessage(msgStandardOutput),
} satisfies Record<keyof SubmissionRecord['diagnostics'], string>
const diagnosticKeys = Object.keys(
  diagnosticLabels,
) as (keyof typeof diagnosticLabels)[]

type DetailProps = {
  problemSlug: string
  scope: NotesScope | null
  submissionId: string | null
  enabled: boolean
  onRefreshScope?: (() => void) | undefined
}
type ScopedSubmissionRead = {
  problemSlug: string
  scope: NotesScope
  submissionId: string
  onRefreshScope?: (() => void) | undefined
}
type Assessment =
  NotesResult<'notes.listSubmissionAssessments'>['items'][number]

export function SubmissionDetail({
  problemSlug,
  scope,
  submissionId,
  enabled,
  onRefreshScope,
}: DetailProps) {
  const selected = useQuery({
    queryKey: [
      ...notesQueryKeys.submission(surface, problemSlug, submissionId ?? ''),
      scope,
    ],
    enabled: enabled && Boolean(submissionId && scope),
    queryFn: () => {
      if (!scope || !submissionId) throw new Error(staleNotesReadMessage)
      return getNotesSubmissionViaRuntime({
        surface,
        problemSlug,
        submissionId,
        expectedScope: scope,
      })
    },
  })
  const submission = selected.data?.submission
  const reflection = useProblemNotesController({
    surface,
    problemSlug,
    target: { kind: 'reflection', submissionId: submission?.id ?? '' },
    enabled: enabled && Boolean(scope && submission),
  })

  if (!enabled) return null
  if (!submissionId || !scope)
    return (
      <p className="text-base text-muted-foreground">
        {uiMessage(msgSelectASubmissionToSeeItsDetails)}
      </p>
    )
  if (selected.isPending)
    return <p role="status">{uiMessage(msgLoadingSubmission)}</p>
  if (selected.isError)
    return (
      <div className="grid min-w-0 content-start gap-3">
        <ReadError
          error={selected.error}
          onRefreshScope={onRefreshScope}
          message={uiMessage(msgTheSubmissionCouldNotBeLoaded)}
          label={uiMessage(msgRetrySubmission)}
          retry={() => void selected.refetch()}
        />
        {matchesNotesReadScope(reflection.view.scope, scope) &&
        reflection.view.draft &&
        (reflection.view.saveStatus === 'unsaved' ||
          reflection.view.saveStatus === 'saving' ||
          reflection.view.saveStatus === 'conflict') ? (
          <section
            aria-label={uiMessage(msgYourUnfinishedReflection)}
            className="grid min-w-0 gap-2 rounded-md border border-border p-3 text-base"
          >
            <h2 className="font-semibold">
              {uiMessage(msgYourUnfinishedReflection)}
            </h2>
            <pre className="whitespace-pre-wrap break-words rounded-md bg-muted p-2">
              {reflection.view.draft}
            </pre>
            <div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void reflection.commands.copyDraft()}
              >
                {uiMessage(msgCopyReflectionDraft)}
              </Button>
            </div>
            <NoteCopyStatus status={reflection.view.copyStatus} />
          </section>
        ) : null}
      </div>
    )
  if (!selected.data || !submission)
    return (
      <p className="text-base text-muted-foreground">
        {uiMessage(msgThisSubmissionIsUnavailable)}
      </p>
    )

  return (
    <section
      aria-label={uiMessage(msgSelectedSubmission)}
      className="grid min-w-0 content-start gap-4 break-words rounded-lg border border-border p-3 sm:p-4"
    >
      <header className="grid gap-1">
        <h2 className="font-semibold">
          {submission.statusText || formatSubmissionStatus(submission.status)}
        </h2>
        <p className="text-base text-muted-foreground">
          <time dateTime={submission.submittedAt}>
            {formatSubmissionDate(submission.submittedAt)}
          </time>
          {submission.language ? ` · ${submission.language}` : null}
        </p>
      </header>
      <SubmittedCode
        key={`${submission.id}:${submission.codePayloadId ?? ''}`}
        code={selected.data.code}
        submission={submission}
      />
      <SubmissionDiagnostics submission={submission} />
      {reflection.view.scope &&
      !matchesNotesReadScope(reflection.view.scope, scope) ? (
        <p role="status">{uiMessage(msgLoadingCurrentReflection)}</p>
      ) : (
        <NoteEditor
          label={uiMessage(msgSubmissionReflection)}
          view={reflection.view}
          commands={reflection.commands}
        />
      )}
      <SubmissionAssessments
        key={submission.id}
        problemSlug={problemSlug}
        scope={scope}
        submissionId={submission.id}
        onRefreshScope={onRefreshScope}
      />
    </section>
  )
}

function SubmittedCode({
  code,
  submission,
}: {
  code: string | null
  submission: SubmissionRecord
}) {
  const [copy, setCopy] = useState<'idle' | 'copied' | 'error'>('idle')
  const partial =
    submission.completeness === 'partial' ||
    submission.codeUnavailableReason === 'partial'
  async function copyCode(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopy('copied')
    } catch {
      setCopy('error')
    }
  }
  return (
    <section className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-semibold">
          {uiMessage(msgSubmittedCode)}
        </h3>
        {code !== null ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copyCode(code)}
          >
            {uiMessage(msgCopyCode)}
          </Button>
        ) : null}
      </div>
      {code === null ? (
        <p className="text-base text-muted-foreground">
          {submission.codeUnavailableReason === 'oversized'
            ? uiMessage(msgTheSubmittedCodeExceededTheArchiveLimit)
            : partial
              ? uiMessage(msgOnlyAPartialSubmissionWasObservedItsCodeIs)
              : uiMessage(msgTheSubmittedCodeIsUnavailable)}
        </p>
      ) : (
        <>
          {partial ? (
            <p className="text-base text-muted-foreground">
              {uiMessage(msgPartialCodeCaptured)}
            </p>
          ) : null}
          <pre className="min-w-0 overflow-x-auto rounded-md border border-border bg-muted p-3 text-base">
            <code>{code}</code>
          </pre>
        </>
      )}
      {copy !== 'idle' ? (
        <p role="status" className="text-base">
          {copy === 'copied'
            ? uiMessage(msgSubmittedCodeCopied)
            : uiMessage(msgCouldNotCopyTheSubmittedCode)}
        </p>
      ) : null}
    </section>
  )
}

function SubmissionDiagnostics({
  submission,
}: {
  submission: SubmissionRecord
}) {
  const captured = diagnosticKeys.filter(
    (key) =>
      submission.diagnostics[key] !== null ||
      submission.omittedDiagnostics.includes(key),
  )
  if (captured.length === 0) return null

  return (
    <section className="grid min-w-0 gap-2">
      <h3 className="text-base font-semibold">
        {uiMessage(msgDiagnostics3af227)}
      </h3>
      <dl className="grid min-w-0 gap-2 text-base">
        {captured.map((key) => (
          <div key={key} className="grid min-w-0 gap-1">
            <dt className="font-medium">
              <bdi>{diagnosticLabels[key]}</bdi>
            </dt>
            {submission.diagnostics[key] !== null ? (
              <dd className="whitespace-pre-wrap break-words rounded-md bg-muted p-2 font-mono text-base">
                {submission.diagnostics[key]}
              </dd>
            ) : null}
            {submission.omittedDiagnostics.includes(key) ? (
              <dd className="text-muted-foreground">
                {submission.diagnostics[key] !== null
                  ? uiMessage(msgSomeDataWasOmittedFromCapture)
                  : uiMessage(msgOmittedFromCapture)}
              </dd>
            ) : null}
          </div>
        ))}
      </dl>
    </section>
  )
}

function SubmissionAssessments({
  problemSlug,
  scope,
  submissionId,
  onRefreshScope,
}: ScopedSubmissionRead) {
  const query = useQuery({
    queryKey: [
      ...notesQueryKeys.submissionAssessments(problemSlug, submissionId),
      scope,
    ],
    queryFn: () =>
      listSubmissionAssessmentsViaRuntime({
        surface,
        problemSlug,
        submissionId,
        expectedScope: scope,
      }),
  })
  const items = isStaleNotesRead(query.error) ? undefined : query.data?.items
  return (
    <section className="grid min-w-0 gap-2">
      <h3 className="text-base font-semibold">{uiMessage(msgAIAssessments)}</h3>
      {query.isPending ? (
        <p role="status">{uiMessage(msgLoadingAssessments)}</p>
      ) : null}
      {query.isError ? (
        <ReadError
          error={query.error}
          onRefreshScope={onRefreshScope}
          message={uiMessage(msgAssessmentsCouldNotBeLoaded)}
          label={uiMessage(msgRetryAssessments)}
          retry={() => void query.refetch()}
        />
      ) : null}
      {items?.length === 0 ? (
        <p className="text-base text-muted-foreground">
          {uiMessage(msgNoAssessmentsHaveBeenArchivedForThisSubmission)}
        </p>
      ) : null}
      {items?.map((assessment) => (
        <AssessmentDisclosure
          key={assessment.assessmentId}
          assessment={assessment}
          scope={scope}
          problemSlug={problemSlug}
          submissionId={submissionId}
          onRefreshScope={onRefreshScope}
        />
      ))}
    </section>
  )
}

function AssessmentDisclosure({
  assessment,
  scope,
  problemSlug,
  submissionId,
  onRefreshScope,
}: ScopedSubmissionRead & { assessment: Assessment }) {
  const [open, setOpen] = useState(false)
  const { assessmentId, providerMetadata } = assessment
  return (
    <details
      className="min-w-0 rounded-md border border-border"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="cursor-pointer rounded-md p-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {uiMessageParts(msgAIAssessment, {
          time: (
            <time dateTime={assessment.generatedAt}>
              {formatSubmissionDate(assessment.generatedAt)}
            </time>
          ),
          span: (
            <span className="block break-words text-xs text-muted-foreground">
              {providerMetadata.resolvedModel ?? providerMetadata.model}
              {assessment.implementationAvailable
                ? uiMessage(msgIncludesSuggestedImplementation)
                : ''}
            </span>
          ),
        })}
      </summary>
      {open ? (
        <div className="min-w-0 border-t border-border p-3">
          <AssessmentBody
            problemSlug={problemSlug}
            submissionId={submissionId}
            assessmentId={assessmentId}
            scope={scope}
            onRefreshScope={onRefreshScope}
          />
        </div>
      ) : null}
    </details>
  )
}

function AssessmentBody({
  problemSlug,
  submissionId,
  assessmentId,
  scope,
  onRefreshScope,
}: ScopedSubmissionRead & { assessmentId: string }) {
  const query = useQuery({
    queryKey: [
      ...notesQueryKeys.assessment(surface, problemSlug, assessmentId),
      scope,
      submissionId,
    ],
    queryFn: () =>
      getNotesAssessmentViaRuntime({
        surface,
        problemSlug,
        assessmentId,
        expectedScope: scope,
      }),
  })
  if (query.isPending)
    return <p role="status">{uiMessage(msgLoadingAssessment)}</p>
  if (query.isError)
    return (
      <ReadError
        error={query.error}
        onRefreshScope={onRefreshScope}
        message={uiMessage(msgTheAssessmentCouldNotBeLoaded)}
        label={uiMessage(msgRetryReport)}
        retry={() => void query.refetch()}
      />
    )
  if (!query.data || query.data.assessment.submissionId !== submissionId)
    return (
      <p className="text-base text-muted-foreground">
        {uiMessage(msgThisAssessmentIsUnavailable)}
      </p>
    )
  return (
    <SavedAssessmentView
      feedback={query.data.feedback}
      implementation={query.data.implementation}
    />
  )
}

function ReadError({
  message,
  label,
  retry,
  error,
  onRefreshScope,
}: {
  message: string
  label: string
  retry: () => void
  error: unknown
  onRefreshScope?: (() => void) | undefined
}) {
  const stale = isStaleNotesRead(error)
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 text-base">
      <span>{stale ? staleNotesReadMessage : message}</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={stale && onRefreshScope ? onRefreshScope : retry}
      >
        <bdi>{stale ? uiMessage(msgRefreshArchive) : label}</bdi>
      </Button>
    </div>
  )
}
