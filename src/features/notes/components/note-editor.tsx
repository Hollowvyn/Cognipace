import { Component, useId, useLayoutEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import {
  editMarkdownSelection,
  type MarkdownEditAction,
} from '../domain/markdown-edit'
import type {
  NoteEditorCommands,
  NoteEditorView,
} from '../hooks/use-problem-notes-controller'
import { NoteConflictPanel } from './note-conflict-panel'
import { NoteMarkdownPreview } from './note-markdown-preview'
import { NoteCopyStatus, NoteSaveStatus } from './note-save-status'

export interface NoteEditorProps {
  label: string
  view: NoteEditorView
  commands: NoteEditorCommands
  showPrompts?: boolean
}

const formats = [
  { label: 'Heading', action: 'heading' },
  { label: 'List', action: 'list' },
  { label: 'Link', action: 'link' },
  { label: 'Inline code', action: 'inline-code' },
  { label: 'Code block', action: 'code-block' },
] as const
const prompts = ['Approach', 'Mistakes', 'Complexity'] as const

class PreviewBoundary extends Component<
  { markdown: string },
  { failed: boolean }
> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    const { markdown } = this.props
    return this.state.failed ? (
      <pre className="min-w-0 text-sm whitespace-pre-wrap [overflow-wrap:anywhere]">
        {markdown}
      </pre>
    ) : (
      <NoteMarkdownPreview markdown={markdown} />
    )
  }
}

export function NoteEditor({
  label,
  view,
  commands,
  showPrompts = label === 'Problem notes',
}: NoteEditorProps) {
  const id = useId()
  const editorId = id + '-editor'
  const labelId = id + '-label'
  const statusId = id + '-save-status'
  const contentId = id + '-content'
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const selectionRef = useRef<ReturnType<typeof editMarkdownSelection> | null>(
    null,
  )
  const editable =
    view.document !== null &&
    view.saveStatus !== 'loading' &&
    view.saveStatus !== 'load-error' &&
    view.saveStatus !== 'unavailable' &&
    view.saveStatus !== 'reset'
  const writing = editable && view.mode === 'write'
  const showRetry =
    view.saveStatus === 'load-error' ||
    (view.saveStatus === 'unsaved' && view.error !== null)

  useLayoutEffect(() => {
    const selection = selectionRef.current
    if (!selection) return
    selectionRef.current = null
    const textarea = textareaRef.current
    if (!writing || !textarea || selection.value !== view.draft) return
    textarea.focus({ preventScroll: true })
    textarea.setSelectionRange(selection.selectionStart, selection.selectionEnd)
  }, [view.draft, writing])

  function applyFormat(action: MarkdownEditAction) {
    const textarea = textareaRef.current
    if (!textarea) return
    const selection = editMarkdownSelection(
      textarea.value,
      textarea.selectionStart,
      textarea.selectionEnd,
      action,
    )
    selectionRef.current = selection
    commands.change(selection.value)
  }

  return (
    <section aria-labelledby={labelId} className="grid min-w-0 gap-2">
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
        {writing ? (
          <label
            id={labelId}
            htmlFor={editorId}
            className="text-sm font-semibold"
          >
            {label}
          </label>
        ) : (
          <p id={labelId} className="text-sm font-semibold">
            {label}
          </p>
        )}
        <NoteSaveStatus
          id={statusId}
          status={view.saveStatus}
          hasSavedDocument={Boolean(
            view.document &&
            (view.document.revision > 0 || view.document.markdown !== ''),
          )}
        />
      </div>
      {editable ? (
        <>
          <div
            aria-label={label + ' display mode'}
            className="flex min-w-0 flex-wrap gap-1"
            role="group"
          >
            {(['write', 'preview'] as const).map((mode) => (
              <Button
                key={mode}
                aria-controls={contentId}
                aria-pressed={view.mode === mode}
                size="sm"
                variant={view.mode === mode ? 'secondary' : 'outline'}
                onClick={() => commands.setMode(mode)}
              >
                {mode === 'write' ? 'Write' : 'Preview'}
              </Button>
            ))}
          </div>
          <div id={contentId} className="grid min-w-0 gap-2">
            {writing ? (
              <>
                <div
                  aria-label="Markdown formatting"
                  className="flex min-w-0 flex-wrap gap-1"
                  role="group"
                >
                  {formats.map(({ label: format, action }) => (
                    <Button
                      key={action}
                      size="sm"
                      variant="ghost"
                      onClick={() => applyFormat(action)}
                    >
                      {format}
                    </Button>
                  ))}
                </div>
                <textarea
                  id={editorId}
                  ref={textareaRef}
                  aria-describedby={statusId}
                  className="min-h-28 w-full min-w-0 resize-y rounded-[var(--cp-control-radius)] border border-border bg-background px-3 py-2 text-sm leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={view.draft}
                  onChange={(event) =>
                    commands.change(event.currentTarget.value)
                  }
                  onBlur={commands.flush}
                />
                {showPrompts ? (
                  <div
                    aria-label="Note prompts"
                    className="flex min-w-0 flex-wrap gap-1"
                    role="group"
                  >
                    {prompts.map((heading) => (
                      <Button
                        key={heading}
                        size="sm"
                        variant="outline"
                        onClick={() => applyFormat({ kind: 'prompt', heading })}
                      >
                        {heading}
                      </Button>
                    ))}
                  </div>
                ) : null}
              </>
            ) : view.draft ? (
              <PreviewBoundary markdown={view.draft} />
            ) : (
              <p className="text-xs text-muted-foreground">
                Your note is empty.
              </p>
            )}
          </div>
        </>
      ) : null}
      {view.saveStatus === 'load-error' && view.document?.markdown ? (
        <PreviewBoundary markdown={view.document.markdown} />
      ) : null}
      {view.saveStatus === 'reset' ? (
        <div className="grid min-w-0 justify-items-start gap-2">
          {view.document?.markdown ? (
            <PreviewBoundary markdown={view.document.markdown} />
          ) : null}
          <Button size="sm" variant="outline" onClick={commands.startFresh}>
            Start fresh
          </Button>
        </div>
      ) : null}
      {view.conflict ? (
        <NoteConflictPanel
          draft={view.draft}
          conflict={view.conflict}
          copyStatus={view.copyStatus}
          onReviewSaved={commands.reviewSaved}
          onLoadSaved={commands.loadSaved}
          onReplaceSaved={commands.replaceSaved}
          onCopyDraft={commands.copyDraft}
        />
      ) : null}
      {showRetry ? (
        <div className="grid min-w-0 gap-2">
          {view.error ? (
            <InlineStatus className="break-words" role="alert" tone="danger">
              {view.error}
            </InlineStatus>
          ) : null}
          <div className="flex min-w-0 flex-wrap gap-1">
            <Button size="sm" variant="outline" onClick={commands.retry}>
              Retry
            </Button>
            {view.draft ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void commands.copyDraft()}
              >
                Copy my draft
              </Button>
            ) : null}
          </div>
          <NoteCopyStatus status={view.copyStatus} />
        </div>
      ) : null}
    </section>
  )
}
