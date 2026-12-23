import { message as uiMessage } from '@/lib/i18n'
import {
  msgSavedAINotesChangedReviewTheCurrentListAnd,
  msgTheProblemNotesChangedAfterThisPageOpenedOpen,
  msgTheSavedAINotesChangeCouldNotBeConfirmed,
} from '@/lib/i18n/messages'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useRef, useState } from 'react'
import {
  listSavedAiNoteSummariesViaRuntime,
  notesQueryKeys,
  setSavedAiNoteViaRuntime,
} from '../api/notes-api'
import { isStaleNotesRead, type NotesRequest } from '../api/notes-contracts'
import type { NotesScope } from '../domain/notes-records'

type Request = NotesRequest<'notes.setSavedAiNote'>
type Mutation =
  | { status: 'idle' }
  | { status: 'saving'; assessmentId: string }
  | { status: 'unsaved'; assessmentId: string; message: string }
  | { status: 'conflict'; message: string }

const idle = { status: 'idle' } as const

export function useSavedAiNotes({
  surface,
  problemSlug,
  scope,
  readScope = scope,
  editLeaseId,
}: {
  surface: Request['surface']
  problemSlug: string | null
  scope: NotesScope | null
  readScope?: NotesScope | null
  editLeaseId: string | null
}) {
  const queryClient = useQueryClient()
  const queryKey = [
    ...notesQueryKeys.savedAiSummaries(surface, problemSlug ?? ''),
    readScope,
  ] as const
  const load = useQuery({
    queryKey,
    enabled: problemSlug !== null && readScope !== null,
    queryFn: () =>
      listSavedAiNoteSummariesViaRuntime({
        surface,
        problemSlug: problemSlug!,
        ...(readScope ? { expectedScope: readScope } : {}),
      }),
  })
  const session = JSON.stringify([
    surface,
    problemSlug,
    scope,
    readScope,
    editLeaseId,
  ])
  const stale = isStaleNotesRead(load.error)
  const pending = useRef<{
    session: string
    request: Request
    running: boolean
  } | null>(null)
  const [stored, setStored] = useState<{ session: string; mutation: Mutation }>(
    { session, mutation: idle },
  )
  const [disclosures, setDisclosures] = useState<{
    session: string
    opened: string[]
  }>({ session, opened: [] })

  async function publish(request: Request) {
    if (pending.current?.session === session && pending.current.running) return
    const accepted = { session, request, running: true }
    const { assessmentId } = request.command
    pending.current = accepted
    setStored({ session, mutation: { status: 'saving', assessmentId } })
    try {
      const outcome = await setSavedAiNoteViaRuntime(request)
      // A receipt replay may describe an earlier add. Refresh the present
      // collection before deriving the Saved to notes action state again.
      await queryClient.invalidateQueries({ queryKey, exact: true })
      if (pending.current !== accepted) return
      pending.current = null
      const mutation: Mutation =
        outcome.status === 'saved'
          ? idle
          : {
              status: 'conflict',
              message:
                outcome.status === 'stale-scope'
                  ? uiMessage(msgTheProblemNotesChangedAfterThisPageOpenedOpen)
                  : uiMessage(msgSavedAINotesChangedReviewTheCurrentListAnd),
            }
      setStored({ session, mutation })
    } catch {
      if (pending.current !== accepted) return
      accepted.running = false
      setStored({
        session,
        mutation: {
          status: 'unsaved',
          assessmentId,
          message: uiMessage(msgTheSavedAINotesChangeCouldNotBeConfirmed),
        },
      })
    }
  }

  function setSaved(assessmentId: string, saved: boolean) {
    if (
      !problemSlug ||
      !scope ||
      !editLeaseId ||
      !load.data ||
      stale ||
      pending.current?.session === session
    )
      return
    void publish({
      surface,
      editLeaseId,
      command: {
        commandId: crypto.randomUUID(),
        problemSlug,
        scope,
        assessmentId,
        expectedCollectionRevision: load.data.collectionRevision,
        saved,
      },
    })
  }

  return {
    status: load.isError ? 'error' : load.data ? 'ready' : 'loading',
    items: stale ? [] : (load.data?.items ?? []),
    mutation: stored.session === session ? stored.mutation : idle,
    opened: disclosures.session === session ? disclosures.opened : [],
    canModify: !!(problemSlug && scope && editLeaseId && load.data && !stale),
    setSaved,
    retry() {
      if (pending.current?.session === session && !pending.current.running)
        void publish(pending.current.request)
    },
    reload() {
      if (stale && problemSlug) {
        void queryClient.invalidateQueries({
          queryKey: notesQueryKeys.editor(surface, problemSlug, {
            kind: 'problem',
          }),
          exact: true,
        })
      } else {
        void load.refetch()
      }
    },
    setDisclosure(assessmentId: string, open: boolean) {
      setDisclosures((state) => {
        const opened = state.session === session ? state.opened : []
        return {
          session,
          opened: open
            ? [...new Set([...opened, assessmentId])]
            : opened.filter((id) => id !== assessmentId),
        }
      })
    },
  } as const
}

export type SavedAiNotesController = ReturnType<typeof useSavedAiNotes>
