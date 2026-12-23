import { message as uiMessage } from '@/lib/i18n'
import {
  msgNotes,
  msgOpenOnLeetCode,
  msgProblemDetailViews,
  msgSubmissionHistory,
} from '@/lib/i18n/messages'
import { type ReactNode, useLayoutEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { useProblemNotesController } from '../hooks/use-problem-notes-controller'
import { useSavedAiNotes } from '../hooks/use-saved-ai-notes'
import { ProblemNotesPanel } from './problem-notes-panel'
import { SubmissionHistory } from './submission-history'

export type ProblemDetailsSelection = {
  view: 'notes' | 'history'
  submissionId?: string
}
export type ProblemDetailsScreenProps = {
  problemSlug: string
  title: string
  leetcodeUrl: string
  view: ProblemDetailsSelection['view']
  submissionId: string | null
  onNavigate: (selection: ProblemDetailsSelection) => void
  secondary?: ReactNode
}

const surface = 'dashboard' as const

export function ProblemDetailsScreen({
  problemSlug,
  title,
  leetcodeUrl,
  view,
  submissionId,
  onNavigate,
  secondary,
}: ProblemDetailsScreenProps) {
  const editor = useProblemNotesController({
    surface,
    problemSlug,
    target: { kind: 'problem' },
  })
  const { flush } = editor.commands
  const savedAi = useSavedAiNotes({
    surface,
    problemSlug,
    scope: editor.scope,
    readScope: editor.view.scope,
    editLeaseId: editor.editLeaseId,
  })
  const previousView = useRef(view)
  useLayoutEffect(() => {
    if (previousView.current === 'notes' && view === 'history') flush()
    previousView.current = view
  }, [flush, view])

  function openSubmission(id: string) {
    onNavigate({ view: 'history', submissionId: id })
  }

  return (
    <article className="grid min-w-0 gap-5 break-words">
      <header className="flex min-w-0 flex-wrap items-baseline justify-between gap-3">
        <h1 className="min-w-0 text-2xl font-semibold tracking-tight">
          <bdi>{title}</bdi>
        </h1>
        <Button variant="outline" size="sm" asChild>
          <a href={leetcodeUrl} target="_blank" rel="noreferrer">
            {uiMessage(msgOpenOnLeetCode)}
          </a>
        </Button>
      </header>
      <nav
        aria-label={uiMessage(msgProblemDetailViews)}
        className="flex flex-wrap gap-2"
      >
        <Button
          variant={view === 'notes' ? 'primary' : 'outline'}
          size="sm"
          aria-current={view === 'notes' ? 'page' : undefined}
          onClick={() => onNavigate({ view: 'notes' })}
        >
          {uiMessage(msgNotes)}
        </Button>
        <Button
          variant={view === 'history' ? 'primary' : 'outline'}
          size="sm"
          aria-current={view === 'history' ? 'page' : undefined}
          onClick={() => onNavigate({ view: 'history' })}
        >
          {uiMessage(msgSubmissionHistory)}
        </Button>
      </nav>
      {view === 'notes' ? (
        <ProblemNotesPanel
          surface={surface}
          problemSlug={problemSlug}
          editor={editor}
          savedAi={savedAi}
          onOpenSubmission={openSubmission}
        />
      ) : null}
      <SubmissionHistory
        problemSlug={problemSlug}
        scope={editor.view.scope}
        submissionId={submissionId}
        enabled={view === 'history'}
        onSelect={openSubmission}
        onRefreshScope={editor.refreshRead}
        archiveReset={editor.view.saveStatus === 'reset' && !editor.view.scope}
        onRetryScope={
          editor.view.saveStatus === 'reset'
            ? editor.commands.startFresh
            : editor.view.saveStatus === 'load-error'
              ? editor.refreshRead
              : undefined
        }
      />
      {secondary}
    </article>
  )
}
