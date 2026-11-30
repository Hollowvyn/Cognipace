import { message as uiMessage } from '@/lib/i18n'
import {
  msgCogniPaceOnlyRunsOnLeetCodeProblemPages,
  msgFailedToLoadOverlayData,
} from '@/lib/i18n/messages'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'

import {
  appShellQueryKeys,
  getOverlayAppShellDataViaRuntime,
  useOverlayAppShellData,
  type OverlayAppShellData,
} from '@/features/app-shell/client'
import { createLeetCodeCaptureRemoteClient } from '@/features/leetcode-capture'
import { upsertProblemFromPageViaRuntime } from '@/features/problems'
import {
  createEmptyLeetCodeCaptureState,
  createLeetCodeProblemMetadataFingerprint,
  createLeetCodePageWatcher,
  parseLeetCodeProblemLocation,
  reduceLeetCodeCaptureState,
  type LeetCodeCaptureState,
  type LeetCodePageEvent,
} from '@/lib/leetcode'
import { readErrorMessage } from '@/utils/errors'
import {
  markOverlayStartup,
  timeOverlayStartup,
} from '@/lib/performance/overlay-startup-timing'
import { useLeetCodeSubmissionArchive } from './use-leetcode-submission-archive'

export type OverlaySyncStatus =
  | 'booting'
  | 'reading-page'
  | 'syncing-problem'
  | 'ready'
  | 'error'

export type LeetCodeOverlayContext = OverlayAppShellData['overlay']

type UseLeetCodePageSyncOptions = {
  activeProblemSlug: string | null
  onPageChanged: () => void
  onProblemContextRefreshed: (context: LeetCodeOverlayContext) => void
  onProblemLoaded: (context: LeetCodeOverlayContext) => void
}

export function useLeetCodePageSync({
  activeProblemSlug,
  onPageChanged,
  onProblemContextRefreshed,
  onProblemLoaded,
}: UseLeetCodePageSyncOptions) {
  const initialLocation = parseLeetCodeProblemLocation(window.location.href)
  const [captureState, setCaptureState] = useState(() =>
    createEmptyLeetCodeCaptureState(initialLocation),
  )
  const captureRef = useRef(captureState)
  const [syncedProblemSlug, setSyncedProblemSlug] = useState<string | null>(
    null,
  )
  const [status, setStatus] = useState<OverlaySyncStatus>(
    initialLocation ? 'booting' : 'error',
  )
  const [feedback, setFeedback] = useState<string | null>(
    initialLocation
      ? null
      : uiMessage(msgCogniPaceOnlyRunsOnLeetCodeProblemPages),
  )
  const syncTokenRef = useRef(0)
  const contextReadyTokenRef = useRef<number | null>(null)
  const requestedMetadataFingerprintRef = useRef<string | null>(null)
  const syncedMetadataFingerprintRef = useRef<string | null>(null)
  const latestContextRef = useRef<LeetCodeOverlayContext | null>(null)
  const activeProblemSlugRef = useRef(activeProblemSlug)
  const onPageChangedRef = useRef(onPageChanged)
  const queryClient = useQueryClient()
  const overlayShell = useOverlayAppShellData(syncedProblemSlug)
  const { controller: submissionArchive, state: submissionArchiveState } =
    useLeetCodeSubmissionArchive(syncedProblemSlug)
  const context = overlayShell.data?.overlay ?? null
  const resolvedStatus = overlayShell.isError
    ? 'error'
    : context
      ? 'ready'
      : status
  const resolvedFeedback = overlayShell.isError
    ? readErrorMessage(
        overlayShell.error,
        uiMessage(msgFailedToLoadOverlayData),
      )
    : context
      ? null
      : feedback

  useEffect(() => {
    activeProblemSlugRef.current = activeProblemSlug
  }, [activeProblemSlug])

  useEffect(() => {
    latestContextRef.current = context
  }, [context])

  useEffect(() => {
    onPageChangedRef.current = onPageChanged
  }, [onPageChanged])

  useEffect(() => {
    if (!context) {
      return
    }

    const problem = context.problem
    if (!problem) {
      return
    }

    if (
      syncedProblemSlug === problem.problemSlug &&
      captureRef.current.location?.slug === problem.problemSlug &&
      contextReadyTokenRef.current !== syncTokenRef.current
    ) {
      contextReadyTokenRef.current = syncTokenRef.current
      markOverlayStartup('context-ready')
    }

    if (activeProblemSlugRef.current === problem.problemSlug) {
      onProblemContextRefreshed(context)
      return
    }

    onProblemLoaded(context)
  }, [context, onProblemContextRefreshed, onProblemLoaded, syncedProblemSlug])

  const syncProblem = useCallback(
    async (
      event: LeetCodePageEvent & { type: 'page-ready' | 'metadata-updated' },
    ) => {
      const nextMetadata = event.metadata
      const fingerprint = createLeetCodeProblemMetadataFingerprint(nextMetadata)

      if (
        requestedMetadataFingerprintRef.current === fingerprint ||
        syncedMetadataFingerprintRef.current === fingerprint
      ) {
        return
      }

      const syncToken = syncTokenRef.current
      requestedMetadataFingerprintRef.current = fingerprint
      setStatus('syncing-problem')

      try {
        await timeOverlayStartup('page.upsert', () =>
          upsertProblemFromPageViaRuntime({
            surface: 'content-script',
            url: nextMetadata.location.url,
            slug: nextMetadata.location.slug,
            title: nextMetadata.title,
            difficulty: nextMetadata.difficulty,
            isPremium: nextMetadata.isPremium,
            topicLabels: nextMetadata.topics.map((topic) => topic.name),
          }),
        )
        if (syncTokenRef.current !== syncToken) {
          return
        }

        syncedMetadataFingerprintRef.current = fingerprint
        setSyncedProblemSlug(nextMetadata.location.slug)
      } catch (error) {
        if (syncTokenRef.current !== syncToken) {
          return
        }

        if (requestedMetadataFingerprintRef.current === fingerprint) {
          requestedMetadataFingerprintRef.current = null
        }

        setStatus('error')
        setFeedback(
          readErrorMessage(error, uiMessage(msgFailedToLoadOverlayData)),
        )
      }
    },
    [],
  )

  useEffect(() => {
    const watcher = createLeetCodePageWatcher({
      remoteClient: {
        ...createLeetCodeCaptureRemoteClient(),
        readSubmissionResult: submissionArchive.readSubmissionResult,
      },
      onEvent: handlePageEvent,
      onProblemDeparture: () => {
        captureRef.current = createEmptyLeetCodeCaptureState(null)
        setCaptureState(captureRef.current)
        resetPageContext('booting')
      },
      shouldIgnoreSubmitShortcut: (event) =>
        event
          .composedPath()
          .some(
            (entry) =>
              entry instanceof HTMLElement &&
              entry.localName === 'cognipace-overlay',
          ),
      onArchiveTerminal: (attempt, result) => {
        void submissionArchive.publishDomTerminal(attempt, result)
      },
    })

    watcher.start()

    return () => {
      watcher.stop()
      submissionArchive.clear()
    }

    function resetPageContext(nextStatus: OverlaySyncStatus) {
      submissionArchive.clear()
      syncTokenRef.current += 1
      setSyncedProblemSlug(null)
      onPageChangedRef.current()
      requestedMetadataFingerprintRef.current = null
      syncedMetadataFingerprintRef.current = null
      setStatus(nextStatus)
      setFeedback(null)
    }

    function handlePageEvent(event: LeetCodePageEvent) {
      if (event.type === 'submission-started') {
        submissionArchive.observeAttempt(event.attempt)
      }
      captureRef.current = reduceLeetCodeCaptureState(captureRef.current, event)
      setCaptureState(captureRef.current)

      switch (event.type) {
        case 'page-changed':
          resetPageContext('reading-page')
          return
        case 'page-ready':
        case 'metadata-updated':
          void syncProblem(event)
          return
        case 'problem-content-updated':
        case 'submit-clicked':
        case 'submission-started':
        case 'submission-polling-updated':
        case 'submission-result-updated':
          return
        case 'watcher-error':
          if (latestContextRef.current) {
            return
          }

          setStatus('error')
          setFeedback(
            readErrorMessage(
              event.error,
              uiMessage(msgFailedToLoadOverlayData),
            ),
          )
          return
      }
    }
  }, [submissionArchive, syncProblem])

  const refreshContext = useCallback(
    async (problemSlug: string, expectedSyncToken: number) => {
      setSyncedProblemSlug(problemSlug)

      const nextShellData = await queryClient.fetchQuery({
        queryKey: appShellQueryKeys.overlay(problemSlug),
        queryFn: () => getOverlayAppShellDataViaRuntime(problemSlug),
        staleTime: 0,
      })

      if (syncTokenRef.current !== expectedSyncToken) {
        return null
      }

      return nextShellData.overlay
    },
    [queryClient],
  )

  const readCapture = useCallback(() => captureRef.current, [])
  const publishHintCapture = useCallback(
    (prepared: LeetCodeCaptureState, expectedSyncToken: number) => {
      const current = captureRef.current
      if (
        syncTokenRef.current !== expectedSyncToken ||
        !prepared.location ||
        current.location?.host !== prepared.location.host ||
        current.location.slug !== prepared.location.slug
      )
        return false
      captureRef.current = {
        ...current,
        metadata: prepared.metadata,
        problemContent: prepared.problemContent,
      }
      setCaptureState(captureRef.current)
      return true
    },
    [],
  )

  return {
    capture: captureState,
    context,
    feedback: resolvedFeedback,
    latestContextRef,
    location: captureState.location,
    metadata: captureState.metadata,
    readCapture,
    publishHintCapture,
    refreshContext,
    submission: {
      result: captureState.submissionResult,
      archive: submissionArchiveState,
      readArchivedSubmission: submissionArchive.readArchivedSubmission,
      readSubmissionForArchive: submissionArchive.readSubmissionResult,
      retryArchive: submissionArchive.retryArchive,
    },
    status: resolvedStatus,
    syncTokenRef,
  }
}
