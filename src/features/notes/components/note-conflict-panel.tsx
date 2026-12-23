import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgAnotherEditorSavedANewerVersionReviewItBefore,
  msgCopyMyDraft,
  msgEmptyNote,
  msgLoadSavedVersion,
  msgLoadingTheSavedVersionDiscardsYourDraft,
  msgReplaceSavedVersion,
  msgReviewSavedVersion,
  msgSavedVersion,
  msgYourDraft,
} from '@/lib/i18n/messages'
import { useId, useLayoutEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import type {
  NoteEditorCommands,
  NoteEditorView,
} from '../hooks/use-problem-notes-controller'
import { NoteCopyStatus } from './note-save-status'

export interface NoteConflictPanelProps {
  draft: string
  conflict: NonNullable<NoteEditorView['conflict']>
  copyStatus: NoteEditorView['copyStatus']
  onReviewSaved: NoteEditorCommands['reviewSaved']
  onLoadSaved: NoteEditorCommands['loadSaved']
  onReplaceSaved: NoteEditorCommands['replaceSaved']
  onCopyDraft: NoteEditorCommands['copyDraft']
}

const documentClassName =
  'min-w-0 rounded-md border border-border bg-background p-2 text-base whitespace-pre-wrap [overflow-wrap:anywhere] select-text'

export function NoteConflictPanel({
  draft,
  conflict,
  copyStatus,
  onReviewSaved,
  onLoadSaved,
  onReplaceSaved,
  onCopyDraft,
}: NoteConflictPanelProps) {
  const draftHeading = useId()
  const savedHeading = useId()
  const loadDescription = useId()
  const savedHeadingRef = useRef<HTMLHeadingElement>(null)
  const focusSaved = useRef(false)

  useLayoutEffect(() => {
    if (!conflict.reviewed || !focusSaved.current) return
    focusSaved.current = false
    savedHeadingRef.current?.focus()
  }, [conflict.reviewed])

  return (
    <div className="grid min-w-0 gap-2 rounded-md border border-border bg-muted p-2 text-muted-foreground">
      <p className="text-base break-words">
        {uiMessageParts(msgAnotherEditorSavedANewerVersionReviewItBefore, {
          span: (
            <span id={loadDescription}>
              {uiMessage(msgLoadingTheSavedVersionDiscardsYourDraft)}
            </span>
          ),
        })}
      </p>
      <section aria-labelledby={draftHeading} className="grid min-w-0 gap-1">
        <h4 id={draftHeading} className="text-xs font-semibold text-foreground">
          {uiMessage(msgYourDraft)}
        </h4>
        <pre dir="auto" className={documentClassName}>
          {draft || uiMessage(msgEmptyNote)}
        </pre>
      </section>
      {conflict.reviewed ? (
        <section aria-labelledby={savedHeading} className="grid min-w-0 gap-1">
          <h4
            id={savedHeading}
            ref={savedHeadingRef}
            tabIndex={-1}
            className="text-xs font-semibold text-foreground focus-visible:ring-2 focus-visible:ring-ring"
          >
            {uiMessage(msgSavedVersion)}
          </h4>
          <pre dir="auto" className={documentClassName}>
            {conflict.document.markdown || uiMessage(msgEmptyNote)}
          </pre>
        </section>
      ) : null}
      <div className="flex min-w-0 flex-wrap gap-1">
        <Button size="sm" variant="outline" onClick={() => void onCopyDraft()}>
          {uiMessage(msgCopyMyDraft)}
        </Button>
        {!conflict.reviewed ? (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              focusSaved.current = true
              onReviewSaved()
            }}
          >
            {uiMessage(msgReviewSavedVersion)}
          </Button>
        ) : null}
        <Button
          size="sm"
          variant="outline"
          aria-describedby={loadDescription}
          onClick={onLoadSaved}
        >
          {uiMessage(msgLoadSavedVersion)}
        </Button>
        <Button
          size="sm"
          variant="destructive"
          disabled={!conflict.reviewed}
          onClick={onReplaceSaved}
        >
          {uiMessage(msgReplaceSavedVersion)}
        </Button>
      </div>
      <NoteCopyStatus status={copyStatus} />
    </div>
  )
}
