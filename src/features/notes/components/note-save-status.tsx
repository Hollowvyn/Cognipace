import { cn } from '@/utils/cn'
import type { NoteEditorView } from '../hooks/use-problem-notes-controller'

const saveLabels = {
  loading: 'Loading note…',
  'load-error': 'Note unavailable',
  unavailable: 'Notes are unavailable for this problem.',
  saved: 'Saved',
  unsaved: 'Unsaved',
  saving: 'Saving…',
  conflict: 'Editing conflict',
  reset: 'This note changed after a reset or restore.',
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
      {status === 'load-error' && hasSavedDocument
        ? 'Read only'
        : status === 'saved' && !hasSavedDocument
          ? ''
          : saveLabels[status]}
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
    <p className="text-xs break-words text-muted-foreground" role="status">
      {status === 'copied'
        ? 'Draft copied.'
        : 'Could not copy. Select the draft to copy it manually.'}
    </p>
  )
}
