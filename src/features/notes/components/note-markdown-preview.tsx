import { message as uiMessage } from '@/lib/i18n'
import {
  msgPreparingPreview,
  msgPreviewCouldNotBePreparedYourMarkdownIsUnchanged,
  msgPreviewReady,
  msgRetryPreview,
} from '@/lib/i18n/messages'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { parseNotesPreviewViaRuntime } from '../api/notes-preview-api'
import { notePreviewLimitMessage } from '../api/notes-preview-contracts'
import { renderNotePreview } from './note-preview-renderer'

type PreviewState =
  | { kind: 'pending' }
  | { kind: 'ready' }
  | { kind: 'error'; message: string }

export function NoteMarkdownPreview({ markdown }: { markdown: string }) {
  const contentRef = useRef<HTMLDivElement>(null)
  const [attempt, setAttempt] = useState(0)
  const [state, setState] = useState<PreviewState>({ kind: 'pending' })
  useEffect(() => {
    const content = contentRef.current
    if (!content) return
    const controller = new AbortController()
    content.replaceChildren()
    setState({ kind: 'pending' })
    const surface = content.closest('[data-cp-surface="overlay"]')
      ? 'content-script'
      : 'dashboard'
    void (async () => {
      try {
        const result = await parseNotesPreviewViaRuntime({ surface, markdown })
        if (controller.signal.aborted || !content.isConnected) return
        await renderNotePreview(content, result.tokens, {
          signal: controller.signal,
          minimumHeadingLevel: surface === 'content-script' ? 4 : 2,
        })
        if (!controller.signal.aborted) setState({ kind: 'ready' })
      } catch (error) {
        if (controller.signal.aborted || !content.isConnected) return
        content.replaceChildren()
        setState({
          kind: 'error',
          message:
            error instanceof Error &&
            error.message.includes(notePreviewLimitMessage)
              ? notePreviewLimitMessage
              : uiMessage(msgPreviewCouldNotBePreparedYourMarkdownIsUnchanged),
        })
      }
    })()
    return () => controller.abort()
  }, [markdown, attempt])
  return (
    <div
      aria-busy={state.kind === 'pending'}
      data-note-preview-state={state.kind}
      dir="auto"
      className="min-w-0 space-y-2 text-base break-words [&_:is(h1,h2,h3,h4,h5,h6)]:font-semibold [&_h1]:text-lg [&_h2]:text-base [&_blockquote]:border-s-2 [&_blockquote]:border-border [&_blockquote]:ps-2 [&_ol]:list-decimal [&_ol]:ps-5 [&_ul]:list-disc [&_ul]:ps-5"
    >
      {state.kind === 'pending' ? (
        <p role="status">{uiMessage(msgPreparingPreview)}</p>
      ) : null}
      {state.kind === 'error' ? (
        <div className="grid justify-items-start gap-2">
          <p role="alert">{state.message}</p>
          <Button
            onClick={() => setAttempt((value) => value + 1)}
            size="sm"
            type="button"
            variant="outline"
          >
            {uiMessage(msgRetryPreview)}
          </Button>
        </div>
      ) : null}
      <div ref={contentRef} />
      {state.kind === 'ready' ? (
        <p className="sr-only" role="status">
          {uiMessage(msgPreviewReady)}
        </p>
      ) : null}
    </div>
  )
}
