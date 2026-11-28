import type {
  LeetCodePageEvent,
  LeetCodeProblemLocation,
  LeetCodeSubmissionAttempt,
  LeetCodeSubmissionPollingDebug,
  LeetCodeSubmissionPollingPhase,
  LeetCodeSubmissionResult,
} from '../domain/types'
import { readLeetCodeRemoteAuthFromDocument } from '../remote/leetcode-remote-auth'
import type { LeetCodeRemoteClient } from '../remote/leetcode-remote-client'
import {
  createLeetCodeSubmissionResultFingerprint,
  readLeetCodeSubmissionResult,
} from '../submission/submission-result-reader'

export type LeetCodeArchiveTerminalHandler = (
  attempt: LeetCodeSubmissionAttempt,
  result: LeetCodeSubmissionResult,
) => void

const finalPollGraceMs = 5_000

export type LeetCodeSubmissionResultWatch = {
  start: (attempt: LeetCodeSubmissionAttempt, token: number) => void
  clear: () => void
  readAfterMutation: (location: LeetCodeProblemLocation) => void
  isWatchingLocation: (location: LeetCodeProblemLocation) => boolean
}

type ActiveSubmissionResultWatch = {
  attempt: LeetCodeSubmissionAttempt
  token: number
  expiresAt: number
  submissionId: string | null
  checkState: string | null
  statusText: string | null
  timers: Set<number>
  reading: boolean
  reviewFinished: boolean
  canArchiveUnpinnedDom: boolean
  previousDomResult: {
    submissionId: string | null
    fingerprint: string
  } | null
}

export function createLeetCodeSubmissionResultWatch(options: {
  windowRef: Window
  documentRef: Document
  onEvent: (event: LeetCodePageEvent) => void
  onArchiveTerminal?: LeetCodeArchiveTerminalHandler | undefined
  isStaleRead: (token: number, location: LeetCodeProblemLocation) => boolean
  remoteClient: LeetCodeRemoteClient
  now: () => number
  submissionResultReadDelays: readonly number[]
  submissionResultWatchDurationMs: number
  domSubmissionResultFallbackDelayMs: number
}): LeetCodeSubmissionResultWatch {
  const watches = new Map<string, ActiveSubmissionResultWatch>()
  let latestWatch: ActiveSubmissionResultWatch | null = null

  function start(attempt: LeetCodeSubmissionAttempt, token: number) {
    const observedAt = options.now()
    if (options.onArchiveTerminal) {
      for (const pending of watches.values()) {
        if (observedAt >= pending.expiresAt) completeWatch(pending)
      }
    } else {
      clear()
    }
    const previousDomResult = options.onArchiveTerminal
      ? readDomResult(attempt.location)
      : null
    const watch: ActiveSubmissionResultWatch = {
      attempt,
      token,
      expiresAt: observedAt + options.submissionResultWatchDurationMs,
      submissionId: null,
      checkState: null,
      statusText: null,
      timers: new Set(),
      reading: false,
      reviewFinished: false,
      canArchiveUnpinnedDom: watches.size === 0,
      previousDomResult: previousDomResult && {
        submissionId: previousDomResult.submissionId,
        fingerprint:
          createLeetCodeSubmissionResultFingerprint(previousDomResult),
      },
    }
    watches.set(attempt.attemptId, watch)
    latestWatch = watch

    const watchDuration = options.submissionResultWatchDurationMs
    const delays = options.submissionResultReadDelays
    const pollDelays =
      options.onArchiveTerminal && !delays.includes(watchDuration)
        ? [...delays, watchDuration]
        : delays
    for (const delay of pollDelays) {
      const timer = options.windowRef.setTimeout(() => {
        watch.timers.delete(timer)
        if (watch !== latestWatch && options.now() >= watch.expiresAt) {
          completeWatch(watch)
          return
        }
        if (
          options.onArchiveTerminal &&
          delay === watchDuration &&
          tryDomFallback(watch, true)
        )
          return
        void readAndEmitSubmissionResult(watch)
      }, delay)
      watch.timers.add(timer)
    }
    if (options.onArchiveTerminal) {
      // A network request that never settles cannot own the watch lifetime.
      const expiry = options.windowRef.setTimeout(() => {
        if (isCurrent(watch) && !tryDomFallback(watch, true)) timeOut(watch)
      }, watchDuration + finalPollGraceMs)
      watch.timers.add(expiry)
    }
  }

  function completeWatch(watch: ActiveSubmissionResultWatch) {
    for (const timer of watch.timers) {
      options.windowRef.clearTimeout(timer)
    }
    watch.timers.clear()
    watches.delete(watch.attempt.attemptId)
    if (watch === latestWatch) latestWatch = null
  }

  function clear() {
    for (const watch of watches.values()) completeWatch(watch)
  }

  function readAfterMutation(location: LeetCodeProblemLocation) {
    const watch = latestWatch
    if (!watch || watch.attempt.location.slug !== location.slug) return
    if (options.now() > watch.expiresAt) {
      if (options.onArchiveTerminal && tryDomFallback(watch, true)) return
      timeOut(watch)
      return
    }
    void readAndEmitSubmissionResult(watch)
  }

  function isWatchingLocation(location: LeetCodeProblemLocation) {
    return latestWatch?.attempt.location.slug === location.slug
  }

  function isCurrent(watch: ActiveSubmissionResultWatch) {
    return (
      watches.get(watch.attempt.attemptId) === watch &&
      !options.isStaleRead(watch.token, watch.attempt.location)
    )
  }

  async function readAndEmitSubmissionResult(
    watch: ActiveSubmissionResultWatch,
  ) {
    if (watch.reading || !isCurrent(watch)) return

    watch.reading = true
    const apiResponse = await readSubmissionResultFromRemoteClient(watch)
    watch.reading = false
    if (!isCurrent(watch)) return

    if (apiResponse) {
      for (const debug of apiResponse.debugEvents) {
        if (
          watch.submissionId &&
          debug.submissionId &&
          debug.submissionId !== watch.submissionId
        ) {
          continue
        }
        watch.submissionId ??= debug.submissionId
        watch.checkState = debug.checkState ?? watch.checkState
        watch.statusText = debug.statusText ?? watch.statusText
        emitPollingDebug(watch, { ...debug, submissionId: watch.submissionId })
      }
    }

    const apiResult = apiResponse?.result
    if (
      apiResult &&
      apiResult.location.slug === watch.attempt.location.slug &&
      (!watch.submissionId || apiResult.submissionId === watch.submissionId)
    ) {
      publishResult(watch, apiResult, true)
      return
    }

    // The result panel describes the latest page activity, so it cannot
    // safely supply a missing terminal for an older attempt.
    tryDomFallback(watch, false)
    if (isCurrent(watch) && options.now() >= watch.expiresAt) timeOut(watch)
  }

  function tryDomFallback(
    watch: ActiveSubmissionResultWatch,
    archiveOnly: boolean,
  ) {
    if (
      !isCurrent(watch) ||
      watch !== latestWatch ||
      options.now() - watch.attempt.clickedAt <
        options.domSubmissionResultFallbackDelayMs
    )
      return false

    if (!archiveOnly) emitPollingPhase(watch, 'dom-fallback-used')
    const result = readDomResult(watch.attempt.location)
    if (
      !result ||
      (watch.submissionId && result.submissionId !== watch.submissionId)
    )
      return false

    const canArchive = canArchiveDomResult(watch, result)
    if (archiveOnly && !canArchive) return false
    if (archiveOnly) emitPollingPhase(watch, 'dom-fallback-used')
    publishResult(watch, result, canArchive)
    return true
  }

  function readDomResult(location: LeetCodeProblemLocation) {
    return readLeetCodeSubmissionResult(options.documentRef, {
      location,
      now: options.now,
    })
  }

  function canArchiveDomResult(
    watch: ActiveSubmissionResultWatch,
    result: LeetCodeSubmissionResult,
  ) {
    if (!options.onArchiveTerminal) return false
    if (!watch.submissionId && !watch.canArchiveUnpinnedDom) return false

    const previous = watch.previousDomResult
    return (
      previous === null ||
      ((previous.submissionId === null ||
        previous.submissionId !== result.submissionId) &&
        previous.fingerprint !==
          createLeetCodeSubmissionResultFingerprint(result))
    )
  }

  async function readSubmissionResultFromRemoteClient(
    watch: ActiveSubmissionResultWatch,
  ) {
    const { attempt } = watch
    try {
      return await options.remoteClient.readSubmissionResult({
        location: attempt.location,
        click: {
          location: attempt.location,
          clickedAt: attempt.clickedAt,
          buttonText: attempt.submitButtonText,
        },
        attemptId: attempt.attemptId,
        submissionId: watch.submissionId ?? undefined,
        submittedCodeSnapshot: attempt.submittedCodeSnapshot,
        auth: readLeetCodeRemoteAuthFromDocument(options.documentRef),
      })
    } catch {
      return null
    }
  }

  function emitPollingDebug(
    watch: ActiveSubmissionResultWatch,
    debug: LeetCodeSubmissionPollingDebug,
  ) {
    if (watch === latestWatch && !watch.reviewFinished) {
      options.onEvent({
        type: 'submission-polling-updated',
        location: watch.attempt.location,
        debug,
      })
    }
  }

  function emitPollingPhase(
    watch: ActiveSubmissionResultWatch,
    phase: LeetCodeSubmissionPollingPhase,
  ) {
    emitPollingDebug(watch, {
      phase,
      submissionId: watch.submissionId,
      checkState: watch.checkState,
      statusText: watch.statusText,
      checkedAt: options.now(),
    })
  }

  function timeOut(watch: ActiveSubmissionResultWatch) {
    emitPollingPhase(watch, 'timed-out')
    completeWatch(watch)
  }

  function publishResult(
    watch: ActiveSubmissionResultWatch,
    result: LeetCodeSubmissionResult,
    canArchive: boolean,
  ) {
    if (watch === latestWatch && !watch.reviewFinished) {
      watch.reviewFinished = true
      options.onEvent({ type: 'submission-result-updated', result })
    }
    if (canArchive || !options.onArchiveTerminal) completeWatch(watch)
    if (canArchive) options.onArchiveTerminal?.(watch.attempt, result)
  }

  return {
    start,
    clear,
    readAfterMutation,
    isWatchingLocation,
  }
}
