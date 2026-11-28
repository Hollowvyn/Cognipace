import { Button } from '@/components/ui/button'
import type { NotesRequest } from '../api/notes-contracts'
import type {
  NoteEditorCommands,
  NoteEditorView,
} from '../hooks/use-problem-notes-controller'
import type { SavedAiNotesController } from '../hooks/use-saved-ai-notes'
import { NoteEditor } from './note-editor'
import { RecentSubmissions } from './recent-submissions'
import { SavedAiNotes } from './saved-ai-notes'

type CaptureStatus = {
  status: 'idle' | 'saving' | 'saved' | 'unsaved' | 'identity-conflict'
  canRetry?: boolean | undefined
}

export type ProblemNotesPanelProps = {
  surface: NotesRequest<'notes.openEditor'>['surface']
  problemSlug: string
  editor: { view: NoteEditorView; commands: NoteEditorCommands }
  savedAi: SavedAiNotesController
  capture?: CaptureStatus | undefined
  onRetryCapture?: (() => void) | undefined
  onOpenDetails?: (() => void) | undefined
  onOpenHistory?: (() => void) | undefined
  onOpenSubmission?: ((submissionId: string) => void) | undefined
  navigationError?: string | null | undefined
  showRecent?: boolean | undefined
}

export function ProblemNotesPanel({
  surface,
  problemSlug,
  editor,
  savedAi,
  capture,
  onRetryCapture,
  onOpenDetails,
  onOpenHistory,
  onOpenSubmission,
  navigationError,
  showRecent = true,
}: ProblemNotesPanelProps) {
  return (
    <div className="grid min-w-0 gap-4 break-words">
      <NoteEditor
        label="Problem notes"
        view={editor.view}
        commands={editor.commands}
      />
      <SavedAiNotes
        surface={surface}
        problemSlug={problemSlug}
        controller={savedAi}
        scope={editor.view.scope}
      />
      {capture?.status === 'saving' ? (
        <p role="status" className="text-sm text-muted-foreground">
          Saving submission…
        </p>
      ) : null}
      {capture?.status === 'unsaved' ||
      capture?.status === 'identity-conflict' ? (
        <div
          role="alert"
          className="flex min-w-0 flex-wrap items-center gap-2 text-sm"
        >
          <span>
            {capture.status === 'identity-conflict'
              ? 'The attempt could not be matched to one submission.'
              : 'The submission could not be saved.'}
          </span>
          {capture.canRetry && onRetryCapture ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onRetryCapture}
            >
              Retry submission save
            </Button>
          ) : null}
        </div>
      ) : null}
      {showRecent ? (
        <details
          className="min-w-0 rounded-md border border-border"
          open={surface === 'dashboard' || undefined}
        >
          <summary className="cursor-pointer rounded-md px-3 py-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Recent submissions
          </summary>
          <div className="grid gap-2 border-t border-border p-3 text-sm">
            <RecentSubmissions
              surface={surface}
              problemSlug={problemSlug}
              scope={editor.view.scope}
              onOpenSubmission={onOpenSubmission}
            />
          </div>
        </details>
      ) : null}
      {onOpenDetails || onOpenHistory ? (
        <div className="flex min-w-0 flex-wrap gap-2">
          {onOpenDetails ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onOpenDetails}
            >
              Open problem details
            </Button>
          ) : null}
          {onOpenHistory ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={onOpenHistory}
            >
              Submission history
            </Button>
          ) : null}
        </div>
      ) : null}
      {navigationError ? (
        <p role="alert" className="text-sm text-destructive">
          {navigationError}
        </p>
      ) : null}
    </div>
  )
}
