import { message as uiMessage } from '@/lib/i18n'
import {
  msgAINotesSaved,
  msgLoadingSavedAssessment,
  msgRemoveFromNotes,
  msgRemoving,
  msgRetryChange,
  msgRetryLoading,
  msgRetryReport,
  msgSavedAINotes,
  msgSavedAINotesCouldNotBeLoaded,
  msgTheAssessmentCouldNotBeLoaded,
  msgThisAssessmentIsUnavailable,
} from '@/lib/i18n/messages'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { SavedAssessmentView } from '@/features/leetcode-review-assistant'
import { getNotesAssessmentViaRuntime, notesQueryKeys } from '../api/notes-api'
import {
  isStaleNotesRead,
  staleNotesReadMessage,
  type NotesRequest,
} from '../api/notes-contracts'
import type { NotesScope } from '../domain/notes-records'
import {
  formatSubmissionDate,
  formatSubmissionStatus,
} from '../domain/submission-display'
import type { SavedAiNotesController } from '../hooks/use-saved-ai-notes'

type Surface = NotesRequest<'notes.getAssessment'>['surface']

export function SavedAiNotes({
  surface,
  problemSlug,
  controller,
  scope,
}: {
  surface: Surface
  problemSlug: string
  controller: SavedAiNotesController
  scope?: NotesScope | null | undefined
}) {
  const { items, mutation, opened, canModify } = controller
  if (
    !items.length &&
    controller.status !== 'error' &&
    mutation.status === 'idle'
  )
    return null

  return (
    <section
      aria-label={uiMessage(msgSavedAINotes)}
      className="grid min-w-0 gap-2"
    >
      {controller.status === 'error' ? (
        <div className="flex flex-wrap items-center gap-2" role="alert">
          <span>{uiMessage(msgSavedAINotesCouldNotBeLoaded)}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => controller.reload()}
          >
            {uiMessage(msgRetryLoading)}
          </Button>
        </div>
      ) : null}
      {mutation.status === 'unsaved' || mutation.status === 'conflict' ? (
        <div className="flex flex-wrap items-center gap-2" role="alert">
          <span>{mutation.message}</span>
          {mutation.status === 'unsaved' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => controller.retry()}
            >
              {uiMessage(msgRetryChange)}
            </Button>
          ) : null}
        </div>
      ) : null}
      {items.map((item) => {
        const open = opened.includes(item.assessmentId)
        const source = [
          formatSubmissionDate(item.source.submittedAt),
          formatSubmissionStatus(item.source.status),
          item.source.language,
        ]
          .filter(Boolean)
          .join(' · ')
        return (
          <details
            key={item.assessmentId}
            open={open}
            onToggle={(event) => {
              const next = event.currentTarget.open
              if (next !== open)
                controller.setDisclosure(item.assessmentId, next)
            }}
            className="min-w-0 rounded-md border border-border"
          >
            <summary className="cursor-pointer rounded-md px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="font-semibold">
                {uiMessage(msgAINotesSaved)}
              </span>
              <span className="block break-words text-xs text-muted-foreground">
                {source}
              </span>
            </summary>
            {open ? (
              <div className="grid min-w-0 gap-2 border-t border-border p-3">
                <SavedAiNoteBody
                  surface={surface}
                  problemSlug={problemSlug}
                  assessmentId={item.assessmentId}
                  scope={scope}
                />
                <div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={
                      !canModify ||
                      mutation.status === 'saving' ||
                      mutation.status === 'unsaved'
                    }
                    onClick={() =>
                      controller.setSaved(item.assessmentId, false)
                    }
                  >
                    {mutation.status === 'saving' &&
                    mutation.assessmentId === item.assessmentId
                      ? uiMessage(msgRemoving)
                      : uiMessage(msgRemoveFromNotes)}
                  </Button>
                </div>
              </div>
            ) : null}
          </details>
        )
      })}
    </section>
  )
}

function SavedAiNoteBody({
  surface,
  problemSlug,
  assessmentId,
  scope,
}: {
  surface: Surface
  problemSlug: string
  assessmentId: string
  scope?: NotesScope | null | undefined
}) {
  const client = useQueryClient()
  const query = useQuery({
    queryKey: [
      ...notesQueryKeys.assessment(surface, problemSlug, assessmentId),
      scope,
    ],
    enabled: scope !== null,
    queryFn: () =>
      getNotesAssessmentViaRuntime({
        surface,
        problemSlug,
        assessmentId,
        ...(scope ? { expectedScope: scope } : {}),
      }),
  })
  const stale = isStaleNotesRead(query.error)
  if (query.isPending)
    return (
      <p role="status" className="text-muted-foreground">
        {uiMessage(msgLoadingSavedAssessment)}
      </p>
    )
  if (query.isError)
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2">
        <span>
          {stale
            ? staleNotesReadMessage
            : uiMessage(msgTheAssessmentCouldNotBeLoaded)}
        </span>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            if (stale)
              void client.invalidateQueries({
                queryKey: notesQueryKeys.editor(surface, problemSlug, {
                  kind: 'problem',
                }),
                exact: true,
              })
            else void query.refetch()
          }}
        >
          {uiMessage(msgRetryReport)}
        </Button>
      </div>
    )
  if (!query.data)
    return (
      <p className="text-muted-foreground">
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
