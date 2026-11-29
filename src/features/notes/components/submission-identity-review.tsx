import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { queryKeys } from '@/platform/query/query-keys'
import {
  listSubmissionIdentityConflictsViaRuntime,
  readNotesEditorViaRuntime,
  resolveSubmissionIdentityViaRuntime,
} from '../api/notes-api'
import type { NoteDocument, NotesScope } from '../domain/notes-records'
import {
  formatSubmissionDate,
  formatSubmissionStatus,
} from '../domain/submission-display'
import type {
  ListSubmissionIdentityConflictsResult,
  ResolveSubmissionIdentityCommand,
} from '../domain/submission-identity-resolution'

type Match = ListSubmissionIdentityConflictsResult['conflicts'][number]
type ReviewProps = {
  problemSlug: string
  scope: NotesScope | null
  enabled: boolean
  onResolved: (id: string) => void
}
const surface = 'dashboard' as const

function sameScope(left: NotesScope | null, right: NotesScope) {
  return (
    left?.datasetToken === right.datasetToken &&
    left.problemToken === right.problemToken
  )
}

function describeSource(source: Match['provisional']) {
  return [
    formatSubmissionDate(source.submittedAt),
    source.statusText || formatSubmissionStatus(source.status),
    source.language,
    `${source.completeness} capture`,
  ]
    .filter(Boolean)
    .join(' · ')
}

export function SubmissionIdentityReview({ scope, ...props }: ReviewProps) {
  if (!scope) return null
  return (
    <ScopedReview
      key={JSON.stringify([
        props.problemSlug,
        scope.datasetToken,
        scope.problemToken,
      ])}
      {...props}
      scope={scope}
    />
  )
}

function ScopedReview({
  problemSlug,
  scope,
  enabled,
  onResolved,
}: Omit<ReviewProps, 'scope'> & { scope: NotesScope }) {
  const [selected, setSelected] = useState<Match | null>(null)
  const query = useQuery({
    queryKey: [
      ...queryKeys.submissions.all,
      'identity-conflicts',
      problemSlug,
      scope,
    ],
    queryFn: () =>
      listSubmissionIdentityConflictsViaRuntime({ surface, problemSlug }),
    enabled,
  })
  const conflicts =
    query.data && sameScope(query.data.scope, scope) ? query.data.conflicts : []
  return (
    <>
      {query.isError && enabled ? (
        <div role="alert" className="flex flex-wrap items-center gap-2 text-sm">
          <span>Matching submissions could not be checked.</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void query.refetch()}
          >
            Retry matching submissions
          </Button>
        </div>
      ) : null}
      {selected ? (
        <ResolutionForm
          problemSlug={problemSlug}
          scope={scope}
          enabled={enabled}
          match={selected}
          onClose={() => setSelected(null)}
          onResolved={onResolved}
        />
      ) : conflicts.length ? (
        <section
          aria-label="Matching submissions"
          className="grid min-w-0 gap-2 rounded-lg border border-border p-3 text-sm"
        >
          <p>
            Some archive records may refer to the same submission. Review both
            reflections before combining them.
          </p>
          {conflicts.map((match) => (
            <div
              key={`${match.provisionalSubmissionId}:${match.canonicalSubmissionId}`}
              className="flex flex-wrap items-center gap-2"
            >
              <span className="min-w-0 break-words text-muted-foreground">
                {describeSource(match.canonical)}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSelected(match)}
              >
                Review matching submissions
              </Button>
            </div>
          ))}
        </section>
      ) : null}
    </>
  )
}

type Attempt =
  | { status: 'idle' }
  | { status: 'sending' }
  | { status: 'uncertain'; command: ResolveSubmissionIdentityCommand }
  | { status: 'blocked'; message: string }
  | { status: 'recheck' }

function ResolutionForm({
  problemSlug,
  scope,
  enabled,
  match,
  onClose,
  onResolved,
}: Omit<ReviewProps, 'scope'> & {
  scope: NotesScope
  match: Match
  onClose: () => void
}) {
  const client = useQueryClient()
  const labelId = useId()
  const [markdown, setMarkdown] = useState('')
  const [checkedRevision, setCheckedRevision] = useState<string | null>(null)
  const [attempt, setAttempt] = useState<Attempt>({ status: 'idle' })
  const [copyMessage, setCopyMessage] = useState('')
  const inFlight = useRef(false)
  const latest = useRef<{
    enabled: boolean
    onClose: () => void
    onResolved: (id: string) => void
  } | null>(null)
  useLayoutEffect(() => {
    latest.current = { enabled, onClose, onResolved }
    return () => {
      latest.current = null
    }
  }, [enabled, onClose, onResolved])
  const { provisionalSubmissionId, canonicalSubmissionId } = match
  const reflections = useQuery({
    queryKey: [
      ...queryKeys.notes.all,
      'identity-reflections',
      problemSlug,
      scope,
      provisionalSubmissionId,
      canonicalSubmissionId,
    ],
    enabled,
    queryFn: async () => {
      const [provisional, canonical] = await Promise.all(
        [provisionalSubmissionId, canonicalSubmissionId].map((submissionId) =>
          readNotesEditorViaRuntime({
            surface,
            problemSlug,
            target: { kind: 'reflection', submissionId },
          }),
        ),
      )
      if (
        !provisional ||
        !canonical ||
        !sameScope(provisional.scope, scope) ||
        !sameScope(canonical.scope, scope) ||
        !provisional.document ||
        !canonical.document
      )
        return null
      return {
        provisional: provisional.document,
        canonical: canonical.document,
      }
    },
  })
  const documents = reflections.data
  const locked = attempt.status === 'sending' || attempt.status === 'uncertain'
  const revision = documents
    ? `${documents.provisional.revision}:${documents.canonical.revision}`
    : null
  const reviewed = revision !== null && revision === checkedRevision

  function changeMarkdown(next: string) {
    if (next === markdown) return
    setMarkdown(next)
    setCheckedRevision(null)
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopyMessage('Reflection copied.')
    } catch {
      setCopyMessage('Could not copy the reflection.')
    }
  }

  async function resolve(command: ResolveSubmissionIdentityCommand) {
    if (inFlight.current) return
    inFlight.current = true
    setAttempt({ status: 'sending' })
    try {
      const result = await resolveSubmissionIdentityViaRuntime({
        surface,
        command,
      })
      if (result.status === 'resolved') {
        void client.invalidateQueries({ queryKey: queryKeys.notes.all })
        void client.invalidateQueries({ queryKey: queryKeys.submissions.all })
        const owner = latest.current
        owner?.onClose()
        if (owner?.enabled) owner.onResolved(result.canonicalSubmissionId)
        return
      }
      setCheckedRevision(null)
      if (result.status === 'reflection-conflict') {
        setAttempt({ status: 'recheck' })
        await reflections.refetch()
      } else {
        setAttempt({
          status: 'blocked',
          message:
            result.status === 'stale-scope'
              ? 'The archive changed. Copy your final reflection before closing this review.'
              : 'These submissions are no longer available to combine. You can copy your final reflection.',
        })
        void client.invalidateQueries({ queryKey: queryKeys.submissions.all })
      }
    } catch {
      setAttempt({ status: 'uncertain', command })
    } finally {
      inFlight.current = false
    }
  }

  function combine() {
    if (
      !documents ||
      !reviewed ||
      locked ||
      reflections.isFetching ||
      reflections.isError ||
      attempt.status === 'blocked'
    )
      return
    void resolve({
      commandId: crypto.randomUUID(),
      problemSlug,
      scope,
      provisionalSubmissionId,
      canonicalSubmissionId,
      expectedProvisionalReflectionRevision: documents.provisional.revision,
      expectedCanonicalReflectionRevision: documents.canonical.revision,
      markdown,
    })
  }

  return (
    <section
      aria-label="Review matching submissions"
      className="grid min-w-0 gap-3 break-words rounded-lg border border-border p-3 text-sm sm:p-4"
    >
      <h2 className="font-semibold">Review matching submissions</h2>
      {reflections.isPending && enabled ? (
        <p role="status">Loading both reflections…</p>
      ) : null}
      {reflections.isError ? (
        <div role="alert" className="flex flex-wrap items-center gap-2">
          <span>Both reflections could not be loaded.</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void reflections.refetch()}
          >
            Retry reflections
          </Button>
        </div>
      ) : reflections.data === null ? (
        <p role="status">Both reflections are unavailable in this archive.</p>
      ) : null}
      {documents ? (
        <div className="grid min-w-0 gap-3 md:grid-cols-2">
          <SourceReflection
            label="First capture"
            source={match.provisional}
            document={documents.provisional}
            locked={locked}
            onCopy={copy}
            onUse={changeMarkdown}
          />
          <SourceReflection
            label="Verified capture"
            source={match.canonical}
            document={documents.canonical}
            locked={locked}
            onCopy={copy}
            onUse={changeMarkdown}
          />
        </div>
      ) : null}
      <label htmlFor={labelId} className="font-medium">
        Final reflection
      </label>
      <p id={`${labelId}-hint`} className="text-muted-foreground">
        Choose, combine, or edit either reflection. Leave this field empty to
        keep an empty reflection.
      </p>
      <textarea
        id={labelId}
        aria-describedby={`${labelId}-hint`}
        value={markdown}
        readOnly={locked}
        onChange={(event) => changeMarkdown(event.currentTarget.value)}
        rows={5}
        className="min-w-0 w-full resize-y rounded-md border border-input bg-background p-2 font-mono text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          checked={reviewed}
          disabled={
            !documents ||
            locked ||
            reflections.isFetching ||
            reflections.isError ||
            attempt.status === 'blocked'
          }
          onChange={(event) =>
            setCheckedRevision(event.currentTarget.checked ? revision : null)
          }
          className="mt-1"
        />
        <span>
          I reviewed both reflections and chose the final Markdown above.
        </span>
      </label>
      {attempt.status === 'sending' ? (
        <p role="status">Combining submissions…</p>
      ) : null}
      {attempt.status === 'uncertain' ? (
        <p role="alert">
          The save could not be confirmed. Retry the same resolution.
        </p>
      ) : null}
      {attempt.status === 'recheck' ? (
        <p role="alert">
          A reflection changed. Review both current reflections before
          combining.
        </p>
      ) : null}
      {attempt.status === 'blocked' ? (
        <p role="alert">{attempt.message}</p>
      ) : null}
      <div className="flex flex-wrap items-center gap-2">
        {attempt.status === 'uncertain' ? (
          <Button size="sm" onClick={() => void resolve(attempt.command)}>
            Retry resolution
          </Button>
        ) : (
          <Button
            size="sm"
            disabled={
              !reviewed ||
              locked ||
              reflections.isFetching ||
              reflections.isError ||
              attempt.status === 'blocked'
            }
            onClick={combine}
          >
            Combine submissions
          </Button>
        )}
        <Button variant="outline" size="sm" onClick={() => void copy(markdown)}>
          Copy final reflection
        </Button>
        <Button variant="ghost" size="sm" disabled={locked} onClick={onClose}>
          Close review
        </Button>
      </div>
      {copyMessage ? <p role="status">{copyMessage}</p> : null}
    </section>
  )
}

function SourceReflection({
  label,
  source,
  document,
  locked,
  onCopy,
  onUse,
}: {
  label: string
  source: Match['provisional']
  document: NoteDocument
  locked: boolean
  onCopy: (value: string) => Promise<void>
  onUse: (value: string) => void
}) {
  return (
    <section className="grid min-w-0 content-start gap-2 rounded-md border border-border p-2">
      <h3 className="font-medium">{label}</h3>
      <p className="text-muted-foreground">{describeSource(source)}</p>
      {document.markdown ? (
        <pre className="min-w-0 whitespace-pre-wrap break-words rounded-md bg-muted p-2 font-mono text-xs">
          {document.markdown}
        </pre>
      ) : (
        <p className="text-muted-foreground">Empty reflection</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={locked}
          aria-label={`Use ${label.toLowerCase()} reflection`}
          onClick={() => onUse(document.markdown)}
        >
          Use reflection
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Copy ${label.toLowerCase()} reflection`}
          onClick={() => void onCopy(document.markdown)}
        >
          Copy
        </Button>
      </div>
    </section>
  )
}
