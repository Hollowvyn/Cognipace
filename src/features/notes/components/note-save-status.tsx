import { message as uiMessage } from '@/lib/i18n'
import {
  msgCouldNotCopySelectTheDraftToCopyIt,
  msgDraftCopied,
  msgEditingConflict,
  msgLoadingNote,
  msgNoteUnavailable,
  msgNotesAreUnavailableForThisProblem,
  msgReadOnly,
  msgSaved,
  msgSaving,
  msgThisNoteChangedAfterAResetOrRestore,
  msgUnsaved,
} from '@/lib/i18n/messages'
import { cn } from '@/utils/cn'
import type { NoteEditorView } from '../hooks/use-problem-notes-controller'

const saveLabels = {
  loading: uiMessage(msgLoadingNote),
  'load-error': uiMessage(msgNoteUnavailable),
  unavailable: uiMessage(msgNotesAreUnavailableForThisProblem),
  saved: uiMessage(msgSaved),
  unsaved: uiMessage(msgUnsaved),
  saving: uiMessage(msgSaving),
  conflict: uiMessage(msgEditingConflict),
  reset: uiMessage(msgThisNoteChangedAfterAResetOrRestore),
} satisfies Record<NoteEditorView['saveStatus'], string>

export function NoteSaveStatus({
  id,
  status,
  hasSavedDocument,
}: {
  id: string
  status: NoteEditorView['saveStatus']
  hasSavedDocument: boolean
}) {
  return (
    <p
      aria-atomic="true"
      aria-live="polite"
      className={cn(
        'min-w-0 text-xs break-words',
        status === 'saved' && hasSavedDocument
          ? 'text-primary'
          : 'text-muted-foreground',
      )}
      id={id}
      role="status"
    >
      <bdi>
        {status === 'load-error' && hasSavedDocument
          ? uiMessage(msgReadOnly)
          : status === 'saved' && !hasSavedDocument
            ? ''
            : saveLabels[status]}
      </bdi>
    </p>
  )
}

export function NoteCopyStatus({
  status,
}: {
  status: NoteEditorView['copyStatus']
}) {
  if (status === 'idle') return null

  return (
    <p className="text-base break-words text-muted-foreground" role="status">
      {status === 'copied'
        ? uiMessage(msgDraftCopied)
        : uiMessage(msgCouldNotCopySelectTheDraftToCopyIt)}
    </p>
  )
}
