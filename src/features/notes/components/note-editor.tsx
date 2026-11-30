import { message as uiMessage } from '@/lib/i18n'
import {
  msgCodeBlock,
  msgApproach,
  msgComplexity,
  msgCopyMyDraft,
  msgDisplayMode,
  msgHeading,
  msgInlineCode,
  msgLink,
  msgList,
  msgMarkdownFormatting,
  msgMistakes,
  msgNotePrompts,
  msgPreview,
  msgRetry,
  msgStartFresh,
  msgWrite,
  msgYourNoteIsEmpty,
} from '@/lib/i18n/messages'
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
  { label: uiMessage(msgHeading), action: 'heading' },
  { label: uiMessage(msgList), action: 'list' },
  { label: uiMessage(msgLink), action: 'link' },
  { label: uiMessage(msgInlineCode), action: 'inline-code' },
  { label: uiMessage(msgCodeBlock), action: 'code-block' },
] as const
const prompts = [
  uiMessage(msgApproach),
  uiMessage(msgMistakes),
  uiMessage(msgComplexity),
] as const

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
      <pre
        dir="auto"
        className="min-w-0 text-base whitespace-pre-wrap [overflow-wrap:anywhere]"
      >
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
            className="text-base font-semibold"
          >
            {label}
          </label>
        ) : (
          <p id={labelId} className="text-base font-semibold">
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
            aria-label={uiMessage(msgDisplayMode, { label })}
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
                {mode === 'write' ? uiMessage(msgWrite) : uiMessage(msgPreview)}
              </Button>
            ))}
          </div>
          <div id={contentId} className="grid min-w-0 gap-2">
            {writing ? (
              <>
                <div
                  aria-label={uiMessage(msgMarkdownFormatting)}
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
                  dir="auto"
                  id={editorId}
                  ref={textareaRef}
                  aria-describedby={statusId}
                  className="min-h-28 w-full min-w-0 resize-y rounded-[var(--cp-control-radius)] border border-border bg-background px-3 py-2 text-base leading-relaxed text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={view.draft}
                  onChange={(event) =>
                    commands.change(event.currentTarget.value)
                  }
                  onBlur={commands.flush}
                />
                {showPrompts ? (
                  <div
                    aria-label={uiMessage(msgNotePrompts)}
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
              <p className="text-base text-muted-foreground">
                {uiMessage(msgYourNoteIsEmpty)}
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
            {uiMessage(msgStartFresh)}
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
              {uiMessage(msgRetry)}
            </Button>
            {view.draft ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => void commands.copyDraft()}
              >
                {uiMessage(msgCopyMyDraft)}
              </Button>
            ) : null}
          </div>
          <NoteCopyStatus status={view.copyStatus} />
        </div>
      ) : null}
    </section>
  )
}
