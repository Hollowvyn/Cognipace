import { message as uiMessage } from '@/lib/i18n'
import {
  msgCodeExceedsStorageLimit,
  msgCodeSaved,
  msgCodeUnavailable,
  msgLoadingSubmissions,
  msgNoSavedSubmissionsForThisProblem,
  msgPartialCapture,
  msgRetryHistory,
  msgSubmissionsCouldNotBeLoaded,
  msgView,
  msgViewSubmissionFrom,
} from '@/lib/i18n/messages'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import {
  listNotesSubmissionsViaRuntime,
  notesQueryKeys,
} from '../api/notes-api'
import {
  isStaleNotesRead,
  staleNotesReadMessage,
  type NotesRequest,
  type NotesResult,
} from '../api/notes-contracts'
import type { NotesScope } from '../domain/notes-records'
import {
  formatSubmissionDate,
  formatSubmissionStatus,
} from '../domain/submission-display'

type Surface = NotesRequest<'notes.listSubmissions'>['surface']
type Submission = NotesResult<'notes.listSubmissions'>['items'][number]

function codeLabel(submission: Submission) {
  if (submission.completeness === 'complete') return uiMessage(msgCodeSaved)
  if (submission.codeUnavailableReason === 'oversized')
    return uiMessage(msgCodeExceedsStorageLimit)
  return submission.completeness === 'partial'
    ? uiMessage(msgPartialCapture)
    : uiMessage(msgCodeUnavailable)
}

export function RecentSubmissions({
  surface,
  problemSlug,
  scope,
  onOpenSubmission,
}: {
  surface: Surface
  problemSlug: string
  scope?: NotesScope | null | undefined
  onOpenSubmission?: ((submissionId: string) => void) | undefined
}) {
  const client = useQueryClient()
  const list = useQuery({
    queryKey: [...notesQueryKeys.submissions(surface, problemSlug, 3), scope],
    enabled: scope !== null,
    queryFn: () =>
      listNotesSubmissionsViaRuntime({
        surface,
        problemSlug,
        limit: 3,
        ...(scope ? { expectedScope: scope } : {}),
      }),
  })
  const stale = isStaleNotesRead(list.error)

  if (list.isPending)
    return (
      <p role="status" className="text-muted-foreground">
        {uiMessage(msgLoadingSubmissions)}
      </p>
    )
  if (list.isError)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2">
        <span>
          {stale
            ? staleNotesReadMessage
            : uiMessage(msgSubmissionsCouldNotBeLoaded)}
        </span>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            if (stale)
              void client.invalidateQueries({
                queryKey: notesQueryKeys.editor(surface, problemSlug, {
                  kind: 'problem',
                }),
                exact: true,
              })
            else void list.refetch()
          }}
        >
          {uiMessage(msgRetryHistory)}
        </Button>
      </div>
    )
  if (!list.data.items.length)
    return (
      <p className="text-muted-foreground">
        {uiMessage(msgNoSavedSubmissionsForThisProblem)}
      </p>
    )

  return (
    <ul className="grid min-w-0 divide-y divide-border">
      {list.data.items.map((item) => (
        <li
          key={item.id}
          className="flex min-w-0 flex-wrap items-center justify-between gap-2 py-2"
        >
          <div className="min-w-0 break-words">
            <p className="font-medium">{formatSubmissionStatus(item.status)}</p>
            <p className="text-base text-muted-foreground">
              <bdi>
                {[
                  formatSubmissionDate(item.submittedAt),
                  item.language,
                  codeLabel(item),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </bdi>
            </p>
          </div>
          {onOpenSubmission ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onOpenSubmission(item.id)}
              aria-label={uiMessage(msgViewSubmissionFrom, {
                toLowerCase: formatSubmissionStatus(item.status).toLowerCase(),
                submissionDate: formatSubmissionDate(item.submittedAt),
              })}
            >
              {uiMessage(msgView)}
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
