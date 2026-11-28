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
  errorMessage: 'Error message',
  compileError: 'Compile error',
  runtimeError: 'Runtime error',
  failingTestcase: 'Failing test case',
  lastTestcase: 'Last test case',
  codeOutput: 'Code output',
  expectedOutput: 'Expected output',
  stdOutput: 'Standard output',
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
    target: submission
      ? { kind: 'reflection', submissionId: submission.id }
      : { kind: 'problem' },
    enabled: enabled && Boolean(scope && submission),
  })

  if (!enabled) return null
  if (!submissionId || !scope)
    return (
      <p className="text-sm text-muted-foreground">
        Select a submission to see its details.
      </p>
    )
  if (selected.isPending) return <p role="status">Loading submission…</p>
  if (selected.isError)
    return (
      <div className="grid min-w-0 content-start gap-3">
        <ReadError
          error={selected.error}
          onRefreshScope={onRefreshScope}
          message="The submission could not be loaded."
          label="Retry submission"
          retry={() => void selected.refetch()}
        />
        {matchesNotesReadScope(reflection.view.scope, scope) &&
        reflection.view.draft &&
        (reflection.view.saveStatus === 'unsaved' ||
          reflection.view.saveStatus === 'saving' ||
          reflection.view.saveStatus === 'conflict') ? (
          <section
            aria-label="Your unfinished reflection"
            className="grid min-w-0 gap-2 rounded-md border border-border p-3 text-sm"
          >
            <h2 className="font-semibold">Your unfinished reflection</h2>
            <pre className="whitespace-pre-wrap break-words rounded-md bg-muted p-2">
              {reflection.view.draft}
            </pre>
            <div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void reflection.commands.copyDraft()}
              >
                Copy reflection draft
              </Button>
            </div>
            <NoteCopyStatus status={reflection.view.copyStatus} />
          </section>
        ) : null}
      </div>
    )
  if (!selected.data || !submission)
    return (
      <p className="text-sm text-muted-foreground">
        This submission is unavailable.
      </p>
    )

  return (
    <section
      aria-label="Selected submission"
      className="grid min-w-0 content-start gap-4 break-words rounded-lg border border-border p-3 sm:p-4"
    >
      <header className="grid gap-1">
        <h2 className="font-semibold">
          {submission.statusText || formatSubmissionStatus(submission.status)}
        </h2>
        <p className="text-sm text-muted-foreground">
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
        <p role="status">Loading current reflection…</p>
      ) : (
        <NoteEditor
          label="Submission reflection"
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
        <h3 className="text-sm font-semibold">Submitted code</h3>
        {code !== null ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void copyCode(code)}
          >
            Copy code
          </Button>
        ) : null}
      </div>
      {code === null ? (
        <p className="text-sm text-muted-foreground">
          {submission.codeUnavailableReason === 'oversized'
            ? 'The submitted code exceeded the archive limit.'
            : partial
              ? 'Only a partial submission was observed. Its code is unavailable.'
              : 'The submitted code is unavailable.'}
        </p>
      ) : (
        <>
          {partial ? (
            <p className="text-sm text-muted-foreground">
              Partial code captured.
            </p>
          ) : null}
          <pre className="min-w-0 overflow-x-auto rounded-md border border-border bg-muted p-3 text-xs">
            <code>{code}</code>
          </pre>
        </>
      )}
      {copy !== 'idle' ? (
        <p role="status" className="text-sm">
          {copy === 'copied'
            ? 'Submitted code copied.'
            : 'Could not copy the submitted code.'}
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
      <h3 className="text-sm font-semibold">Diagnostics</h3>
      <dl className="grid min-w-0 gap-2 text-sm">
        {captured.map((key) => (
          <div key={key} className="grid min-w-0 gap-1">
            <dt className="font-medium">{diagnosticLabels[key]}</dt>
            {submission.diagnostics[key] !== null ? (
              <dd className="whitespace-pre-wrap break-words rounded-md bg-muted p-2 font-mono text-xs">
                {submission.diagnostics[key]}
              </dd>
            ) : null}
            {submission.omittedDiagnostics.includes(key) ? (
              <dd className="text-muted-foreground">
                {submission.diagnostics[key] !== null
                  ? 'Some data was omitted from capture.'
                  : 'Omitted from capture.'}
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
      <h3 className="text-sm font-semibold">AI assessments</h3>
      {query.isPending ? <p role="status">Loading assessments…</p> : null}
      {query.isError ? (
        <ReadError
          error={query.error}
          onRefreshScope={onRefreshScope}
          message="Assessments could not be loaded."
          label="Retry assessments"
          retry={() => void query.refetch()}
        />
      ) : null}
      {items?.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No assessments have been archived for this submission.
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
      <summary className="cursor-pointer rounded-md p-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        AI assessment ·{' '}
        <time dateTime={assessment.generatedAt}>
          {formatSubmissionDate(assessment.generatedAt)}
        </time>
        <span className="block break-words text-xs text-muted-foreground">
          {providerMetadata.resolvedModel ?? providerMetadata.model}
          {assessment.implementationAvailable
            ? ' · Includes suggested implementation'
            : ''}
        </span>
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
  if (query.isPending) return <p role="status">Loading assessment…</p>
  if (query.isError)
    return (
      <ReadError
        error={query.error}
        onRefreshScope={onRefreshScope}
        message="The assessment could not be loaded."
        label="Retry report"
        retry={() => void query.refetch()}
      />
    )
  if (!query.data || query.data.assessment.submissionId !== submissionId)
    return (
      <p className="text-sm text-muted-foreground">
        This assessment is unavailable.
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
    <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
      <span>{stale ? staleNotesReadMessage : message}</span>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={stale && onRefreshScope ? onRefreshScope : retry}
      >
        {stale ? 'Refresh archive' : label}
      </Button>
    </div>
  )
}
