import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgBrowserStorageIsUnavailableKeepThisTabOpenUntil,
  msgLoadingSelectedLibraryProblems,
  msgNoSelectedLibraryProblemsAreStillAvailable,
  msgReturnToLibrary,
  msgSelectTheProblemsAgainInLibraryKeepThisTab,
  msgSelectedLibraryProblemsCouldNotBeLoaded,
  msgSomeSelectedProblemsAreNoLongerAvailable,
  msgTrackSelectionDraftWasNotFound,
} from '@/lib/i18n/messages'
import { Loader2 } from 'lucide-react'
import { useMemo } from 'react'

import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { useProblemLibrary, type ProblemLibraryRow } from '@/features/problems'

import { TrackForm } from './track-form'
import {
  clearLibrarySelectionTrackDraft,
  isLibrarySelectionTrackDraftTemporary,
  readLibrarySelectionTrackDraft,
} from '../utils/library-selection-track-draft'

export function LibrarySelectionTrackForm({
  draftId,
  onCancel,
  onSaved,
}: {
  draftId: string | null | undefined
  onCancel: () => void
  onSaved: () => void
}) {
  const libraryQuery = useProblemLibrary({ surface: 'dashboard' })
  const draft = useMemo(
    () => readLibrarySelectionTrackDraft(draftId),
    [draftId],
  )
  const resolvedProblemRows = useMemo(
    () =>
      resolveDraftProblemRows(
        draft?.problemSlugs ?? [],
        libraryQuery.data?.rows ?? [],
      ),
    [draft?.problemSlugs, libraryQuery.data?.rows],
  )

  if (!draft) {
    return (
      <RecoverableDraftError
        message={uiMessage(msgTrackSelectionDraftWasNotFound)}
        onReturn={onCancel}
      />
    )
  }

  if (libraryQuery.isPending) {
    return (
      <InlineStatus>
        {uiMessageParts(msgLoadingSelectedLibraryProblems, {
          loader2: <Loader2 aria-hidden="true" className="animate-spin" />,
        })}
      </InlineStatus>
    )
  }

  if (libraryQuery.isError || !libraryQuery.data) {
    return (
      <RecoverableDraftError
        message={uiMessage(msgSelectedLibraryProblemsCouldNotBeLoaded)}
        onReturn={onCancel}
      />
    )
  }

  if (resolvedProblemRows.length === 0) {
    return (
      <RecoverableDraftError
        message={uiMessage(msgNoSelectedLibraryProblemsAreStillAvailable)}
        onReturn={onCancel}
      />
    )
  }

  return (
    <div className="grid gap-4">
      {isLibrarySelectionTrackDraftTemporary(draft.id) ? (
        <InlineStatus tone="warning">
          {uiMessage(msgBrowserStorageIsUnavailableKeepThisTabOpenUntil)}
        </InlineStatus>
      ) : null}
      {resolvedProblemRows.length < draft.problemSlugs.length ? (
        <InlineStatus tone="warning">
          {uiMessage(msgSomeSelectedProblemsAreNoLongerAvailable)}
        </InlineStatus>
      ) : null}
      <TrackForm
        initialDraft={{
          id: draft.id,
          problemRows: resolvedProblemRows,
          selectedCount: resolvedProblemRows.length,
          source: 'library-selection',
        }}
        mode="create"
        onCancel={onCancel}
        onSaved={() => {
          clearLibrarySelectionTrackDraft(draft.id)
          onSaved()
        }}
      />
    </div>
  )
}

function resolveDraftProblemRows(
  problemSlugs: readonly string[],
  libraryRows: readonly ProblemLibraryRow[],
) {
  const rowsBySlug = new Map(
    libraryRows.map((row) => [row.problem.slug, row] as const),
  )

  return problemSlugs.flatMap((slug) => {
    const row = rowsBySlug.get(slug)

    return row ? [row] : []
  })
}

function RecoverableDraftError({
  message,
  onReturn,
}: {
  message: string
  onReturn: () => void
}) {
  return (
    <div className="grid gap-3">
      <InlineStatus role="alert" tone="danger">
        {message}
      </InlineStatus>
      <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
        {uiMessage(msgSelectTheProblemsAgainInLibraryKeepThisTab)}
      </p>
      <div>
        <Button onClick={onReturn} type="button" variant="outline">
          {uiMessage(msgReturnToLibrary)}
        </Button>
      </div>
    </div>
  )
}
