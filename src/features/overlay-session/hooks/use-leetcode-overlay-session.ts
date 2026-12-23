import { message as uiMessage } from '@/lib/i18n'
import { msgCouldNotOpenProblemDetailsTryAgain } from '@/lib/i18n/messages'
import {
  useLeetCodeCodeImplementation,
  type CodeImplementationState,
} from './use-leetcode-code-implementation'
import { useCallback, useEffect, useReducer, useRef, useState } from 'react'

import { openDashboardViaRuntime } from '@/features/app-shell/client'
import { useAiHintConnection } from '@/features/genai'
import { getLeetCodeSolveTimeTargetSeconds } from '@/features/assessment'
import {
  useProblemNotesController,
  useSavedAiNotes,
} from '@/features/notes/client'
import type { ProblemNotesPanelProps } from '@/features/notes'
import type {
  LeetCodeProblemLocation,
  LeetCodeProblemMetadata,
} from '@/lib/leetcode'

import {
  initialOverlaySessionState,
  overlaySessionReducer,
  type OverlaySessionState,
} from '../domain'
import {
  useLeetCodeCodeAnalysis,
  type CodeAnalysisState,
} from './use-leetcode-code-analysis'
import {
  useLeetCodeCodeHints,
  type OverlayHintState,
} from './use-leetcode-code-hints'
import {
  useLeetCodePageSync,
  type LeetCodeOverlayContext,
  type OverlaySyncStatus,
} from './use-leetcode-page-sync'
import {
  useOverlayReviewActions,
  type OverlayReviewActions,
} from './use-overlay-review-actions'
import { useLeetCodeSubmissionAutomation } from './use-leetcode-submission-automation'
import {
  useOverlayReviewPreview,
  type OverlayReviewPreviewState,
} from './use-overlay-review-preview'
import { useOverlayTimer, type OverlayTimerStatus } from './use-overlay-timer'

export type LeetCodeOverlaySession = {
  location: LeetCodeProblemLocation | null
  metadata: LeetCodeProblemMetadata | null
  context: LeetCodeOverlayContext | null
  status: OverlaySyncStatus
  feedback: string | null
  overlay: OverlaySessionState
  preview: OverlayReviewPreviewState
  timer: {
    elapsedSeconds: number
    targetSeconds: number
    isOverTarget: boolean
    status: OverlayTimerStatus
  }
  actions: OverlayReviewActions & {
    toggleHints: () => void
    revealNextHint: () => void
    retryHints: () => void
  }
  hints: OverlayHintState
  aiAnalysis: CodeAnalysisState
  aiImplementation: CodeImplementationState
  generateAiImplementation: () => void
  retryAiAnalysis: () => void
  retryAiAnalysisArchive: () => void
  retryAiImplementationArchive: () => void
  notes: ProblemNotesPanelProps | null
}

export function useLeetCodeOverlaySession(): LeetCodeOverlaySession {
  const timer = useOverlayTimer()
  const [overlay, dispatch] = useReducer(
    overlaySessionReducer,
    initialOverlaySessionState,
  )
  const latestOverlayRef = useRef(overlay)
  const timerResetRef = useRef(timer.reset)

  useEffect(() => {
    latestOverlayRef.current = overlay
  }, [overlay])

  useEffect(() => {
    timerResetRef.current = timer.reset
  }, [timer.reset])

  const handleProblemLoaded = useCallback(
    (nextContext: LeetCodeOverlayContext) => {
      const problem = nextContext.problem
      if (!problem) {
        return
      }

      dispatch({
        type: 'problem-loaded',
        problemSlug: problem.problemSlug,
        selectedRating:
          nextContext.practice?.latestAttempt?.rating ??
          nextContext.practice?.practice?.lastRating ??
          'good',
        previewGeneration: nextContext.practice?.generation ?? null,
      })
    },
    [],
  )
  const handleProblemContextRefreshed = useCallback(
    (nextContext: LeetCodeOverlayContext) => {
      const problem = nextContext.problem
      if (!problem) {
        return
      }

      dispatch({
        type: 'problem-context-refreshed',
        problemSlug: problem.problemSlug,
        selectedRating:
          nextContext.practice?.latestAttempt?.rating ??
          nextContext.practice?.practice?.lastRating ??
          'good',
        submittedSession: null,
        previewGeneration: nextContext.practice?.generation ?? null,
      })
    },
    [],
  )

  const handlePageChanged = useCallback(() => {
    timerResetRef.current()
    dispatch({ type: 'page-changed' })
  }, [])

  const pageSync = useLeetCodePageSync({
    activeProblemSlug: overlay.activeProblemSlug,
    onPageChanged: handlePageChanged,
    onProblemContextRefreshed: handleProblemContextRefreshed,
    onProblemLoaded: handleProblemLoaded,
  })

  const analysis = useLeetCodeCodeAnalysis({
    activeSlug: overlay.activeProblemSlug,
    capture: pageSync.capture,
    enabled: pageSync.context?.aiAssessmentEnabled ?? false,
    available: pageSync.context?.aiAssessmentAvailable ?? false,
    readSubmissionForArchive: pageSync.submission.readSubmissionForArchive,
    readArchivedSubmission: pageSync.submission.readArchivedSubmission,
  })

  const implementation = useLeetCodeCodeImplementation(analysis.state)

  // Start on the first Notes visit or when an archived assessment can be saved.
  // Keep the same owned editor above the visual modes for the rest of the visit.
  const notesSlug =
    pageSync.location?.slug === overlay.activeProblemSlug
      ? overlay.activeProblemSlug
      : null
  const [notesSessionSlug, setNotesSessionSlug] = useState<string | null>(null)
  const [notesNavigationError, setNotesNavigationError] = useState<{
    problemSlug: string
    message: string
  } | null>(null)
  const notesRequested =
    (overlay.visualMode === 'expanded' && overlay.expandedTab === 'notes') ||
    (analysis.state.status === 'ready' &&
      analysis.state.archive?.status === 'saved')
  const notesEnabled =
    !!notesSlug && (notesRequested || notesSessionSlug === notesSlug)
  if (notesSlug && notesRequested && notesSessionSlug !== notesSlug)
    setNotesSessionSlug(notesSlug)
  const notesEditor = useProblemNotesController({
    surface: 'content-script',
    problemSlug: notesSlug,
    target: { kind: 'problem' },
    enabled: notesEnabled,
  })
  const savedAi = useSavedAiNotes({
    surface: 'content-script',
    problemSlug: notesEnabled ? notesSlug : null,
    scope: notesEditor.scope,
    readScope: notesEditor.view.scope,
    editLeaseId: notesEditor.editLeaseId,
  })
  const openProblemDetails = (
    view: 'notes' | 'history',
    submissionId?: string,
  ) => {
    if (!notesSlug) return
    setNotesNavigationError(null)
    void openDashboardViaRuntime({
      kind: 'problem',
      problemSlug: notesSlug,
      view,
      ...(submissionId ? { submissionId } : {}),
    }).catch(() => {
      setNotesNavigationError({
        problemSlug: notesSlug,
        message: uiMessage(msgCouldNotOpenProblemDetailsTryAgain),
      })
    })
  }

  const hintConnection = useAiHintConnection(Boolean(pageSync.location))
  const hints = useLeetCodeCodeHints({
    activeSlug: overlay.activeProblemSlug,
    capture: pageSync.capture,
    connection: hintConnection.status,
    connectionError: hintConnection.isError,
    readCapture: pageSync.readCapture,
    readSyncToken: () => pageSync.syncTokenRef.current,
    publishCapture: pageSync.publishHintCapture,
    readConnection: hintConnection.readStatus,
    refreshConnection: hintConnection.refresh,
  })

  const actions = useOverlayReviewActions({
    contextRef: pageSync.latestContextRef,
    dispatch,
    overlayRef: latestOverlayRef,
    refreshContext: pageSync.refreshContext,
    syncTokenRef: pageSync.syncTokenRef,
    timer,
    onRestart: () => {
      analysis.reset()
      hints.reset()
    },
  })

  const preview = useOverlayReviewPreview({
    overlay,
  })

  useLeetCodeSubmissionAutomation({
    activeProblemSlug: overlay.activeProblemSlug,
    autoDetectSolved: pageSync.context?.automation.autoDetectSolved ?? false,
    problemSlug: pageSync.context?.problem?.problemSlug ?? null,
    reviewStatus: overlay.reviewStatus,
    saveLeetCodeSubmissionResult: actions.saveLeetCodeSubmissionResult,
    startTimer: timer.start,
    submittedSession: overlay.submittedSession,
    submissionResult: pageSync.submission.result,
  })

  const targetSeconds = getTargetSeconds(pageSync.context)
  const elapsedSeconds = timer.elapsedSeconds

  return {
    location: pageSync.location,
    metadata: pageSync.metadata,
    context: pageSync.context,
    status: pageSync.status,
    feedback: pageSync.feedback,
    overlay,
    preview,
    notes:
      notesEnabled && notesSlug
        ? {
            surface: 'content-script',
            problemSlug: notesSlug,
            editor: notesEditor,
            savedAi,
            capture: pageSync.submission.archive,
            onRetryCapture: (attemptId) => {
              void pageSync.submission.retryArchive(attemptId)
            },
            onOpenDetails: () => openProblemDetails('notes'),
            onOpenHistory: () => openProblemDetails('history'),
            onOpenSubmission: (id) => openProblemDetails('history', id),
            navigationError:
              notesNavigationError?.problemSlug === notesSlug
                ? notesNavigationError.message
                : null,
          }
        : null,
    timer: {
      elapsedSeconds,
      targetSeconds,
      isOverTarget: elapsedSeconds > targetSeconds,
      status: timer.status,
    },
    actions: {
      ...actions,
      toggleHints: hints.toggle,
      revealNextHint: hints.revealNext,
      retryHints: hints.retry,
    },
    hints: hints.state,
    aiAnalysis: analysis.state,
    aiImplementation: implementation.state,
    generateAiImplementation: implementation.generate,
    retryAiAnalysis: analysis.retry,
    retryAiAnalysisArchive: analysis.retryArchive,
    retryAiImplementationArchive: implementation.retryArchive,
  }
}

function getTargetSeconds(context: LeetCodeOverlayContext | null) {
  const problem = context?.problem

  if (!problem) {
    return 0
  }

  return getLeetCodeSolveTimeTargetSeconds(problem.difficulty, context.timing)
}

export type { OverlaySyncStatus } from './use-leetcode-page-sync'
