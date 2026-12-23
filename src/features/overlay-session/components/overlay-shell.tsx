import { message as uiMessage } from '@/lib/i18n'
import {
  msgCollapseOverlay,
  msgOpenReview,
  msgReadingPage,
  msgShowOverlay,
} from '@/lib/i18n/messages'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'

import type { ThemeMode } from '@/features/settings'
import { markOverlayStartup } from '@/lib/performance/overlay-startup-timing'

import { selectOverlayHelpSearchQuery } from '../domain'
import type { LeetCodeOverlaySession } from '../hooks/use-leetcode-overlay-session'
import { useHostFocusReveal } from '../hooks/use-host-focus-reveal'
import { CollapsedOverlay } from './modes/collapsed/collapsed-overlay'
import { DockedOverlay } from './modes/docked/docked-overlay'
import { DeferredExpandedOverlay } from './modes/expanded/deferred-expanded-overlay'

type OverlayShellProps = LeetCodeOverlaySession

export function OverlayShell({
  actions,
  aiAnalysis,
  aiImplementation,
  generateAiImplementation,
  context,
  feedback,
  hints,
  location,
  metadata,
  notes,
  overlay,
  preview,
  retryAiAnalysis,
  retryAiAnalysisArchive,
  retryAiImplementationArchive,
  status,
  timer,
}: OverlayShellProps) {
  const problemTitle =
    metadata?.title ??
    context?.problem?.title ??
    location?.slug ??
    uiMessage(msgReadingPage)
  const helpSearchQuery = selectOverlayHelpSearchQuery({
    metadataTitle: metadata?.source !== 'fallback' ? metadata?.title : null,
    problemTitle: context?.problem?.title,
    problemSlug: location?.slug,
  })
  const canUseProblem = Boolean(context?.problem) && status === 'ready'
  const timerControlEnabled =
    canUseProblem &&
    timer.status !== 'locked' &&
    !overlay.submittedSession &&
    (overlay.visualMode === 'collapsed' ||
      (overlay.visualMode === 'expanded' && overlay.expandedTab === 'solve'))
  const themeMode: ThemeMode = context?.appearance.themeMode ?? 'system'
  const timerReadySlugRef = useRef<string | null>(null)
  const frameRef = useRef<HTMLDivElement>(null)
  const previousMode = useRef(overlay.visualMode)
  const revealHostFocus = useHostFocusReveal(frameRef, overlay.visualMode)

  useLayoutEffect(() => {
    if (previousMode.current === overlay.visualMode) return
    previousMode.current = overlay.visualMode
    const label =
      overlay.visualMode === 'expanded'
        ? uiMessage(msgCollapseOverlay)
        : overlay.visualMode === 'docked'
          ? uiMessage(msgShowOverlay)
          : uiMessage(msgOpenReview)
    frameRef.current
      ?.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
      ?.focus()
  }, [overlay.visualMode])

  function frame(children: ReactNode) {
    return (
      <div
        aria-hidden={revealHostFocus || undefined}
        className="contents"
        dir="ltr"
        inert={revealHostFocus || undefined}
        lang="en"
        ref={frameRef}
        style={revealHostFocus ? { visibility: 'hidden' } : undefined}
      >
        {children}
      </div>
    )
  }

  useEffect(() => {
    if (!location?.slug) {
      timerReadySlugRef.current = null
      return
    }
    if (timerControlEnabled && timerReadySlugRef.current !== location.slug) {
      timerReadySlugRef.current = location.slug
      markOverlayStartup('timer-ready')
    }
  }, [location?.slug, timerControlEnabled])

  if (overlay.visualMode === 'docked') {
    return frame(
      <DockedOverlay onRestore={actions.restore} themeMode={themeMode} />,
    )
  }

  if (overlay.visualMode === 'expanded') {
    return frame(
      <DeferredExpandedOverlay
        commands={{
          onCollapse: actions.collapse,
          onDock: actions.dock,
          onFail: () => void actions.failReview(),
          onPauseTimer: actions.pauseTimer,
          onResetTimer: actions.resetTimer,
          onRestart: actions.restartLocalSession,
          onRetryAiAnalysis: retryAiAnalysis,
          onRetryAiAnalysisArchive: retryAiAnalysisArchive,
          onRetryAiImplementationArchive: retryAiImplementationArchive,
          onGenerateImplementation: generateAiImplementation,
          onToggleHints: actions.toggleHints,
          onRevealNextHint: actions.revealNextHint,
          onRetryHints: actions.retryHints,
          onSelectExpandedTab: actions.selectExpandedTab,
          onSelectRating: actions.selectRating,
          onSettings: actions.openSettings,
          onStartTimer: actions.startTimer,
          onSubmit: () => void actions.submitReview(),
          onUpdate: () => void actions.updateReview(),
          onRetryReview: () => void actions.retryReview(),
        }}
        view={{
          aiAnalysis,
          aiImplementation,
          context,
          elapsedSeconds: timer.elapsedSeconds,
          helpSearchQuery,
          hints,
          notes,
          isOverTarget: timer.isOverTarget,
          overlay,
          preview,
          problemTitle,
          syncFeedback: feedback,
          syncStatus: status,
          targetSeconds: timer.targetSeconds,
          timerStatus: timer.status,
        }}
        themeMode={themeMode}
      />,
    )
  }

  return frame(
    <CollapsedOverlay
      commands={{
        onDock: actions.dock,
        onExpand: actions.expand,
        onFail: () => void actions.failReview(),
        onPauseTimer: actions.pauseTimer,
        onPrepareSubmit: () => void actions.prepareQuickSubmit(),
        onResetTimer: actions.resetTimer,
        onRestartLocalSession: actions.restartLocalSession,
        onStartTimer: actions.startTimer,
      }}
      view={{
        canUseProblem,
        elapsedSeconds: timer.elapsedSeconds,
        isOverTarget: timer.isOverTarget,
        overlay,
        timerStatus: timer.status,
      }}
      themeMode={themeMode}
    />,
  )
}
