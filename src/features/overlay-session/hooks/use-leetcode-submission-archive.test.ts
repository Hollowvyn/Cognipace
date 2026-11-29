import { describe, expect, it, vi } from 'vitest'

import type {
  LeetCodeSubmissionAttempt,
  LeetCodeSubmissionResult,
} from '@/lib/leetcode'
import type { LeetCodeSubmissionResultRemoteRequest } from '@/lib/leetcode'
import type {
  SubmissionCapturePollRequest,
  SubmissionCapturePollResponse,
} from '@/features/leetcode-capture'
import type {
  ArchiveCaptureResult,
  BeginSubmissionCaptureInput,
  BeginSubmissionCaptureResult,
} from '@/features/notes/api/submission-capture-contracts'

import { createSubmissionArchiveCapture } from './use-leetcode-submission-archive'

const location = {
  slug: 'two-sum',
  url: 'https://leetcode.com/problems/two-sum/',
  host: 'leetcode.com',
}
const originalScope = { datasetToken: 'dataset', problemToken: 'before-reset' }
const replacementScope = { ...originalScope, problemToken: 'after-reset' }
const leaseA = '019aaa00-0000-7000-8000-000000000001'
const leaseB = '019aaa00-0000-7000-8000-000000000002'

function attempt(attemptId: string, code = 'return original') {
  return {
    attemptId,
    location,
    clickedAt: 5000,
    submitButtonText: 'Submit',
    submittedCodeSnapshot: {
      capturedAt: 5000,
      code,
      language: 'JavaScript',
      source: 'textarea',
      completeness: 'complete',
    },
  } satisfies LeetCodeSubmissionAttempt
}

function pollRequest(attempt: LeetCodeSubmissionAttempt) {
  return {
    attemptId: attempt.attemptId,
    location: attempt.location,
    click: {
      location: attempt.location,
      clickedAt: attempt.clickedAt,
      buttonText: attempt.submitButtonText,
    },
    submittedCodeSnapshot: attempt.submittedCodeSnapshot,
  } satisfies LeetCodeSubmissionResultRemoteRequest
}

function terminal(source: LeetCodeSubmissionResult['source']) {
  return {
    location,
    submissionId: source === 'api' ? '17' : null,
    source,
    status: 'wrong-answer',
    statusText: 'Wrong Answer',
    checkedAt: 6000,
    runtime: null,
    memory: null,
    passedTestCount: null,
    totalTestCount: null,
    failingTestcase: null,
    errorMessage: null,
    compileError: null,
    runtimeError: null,
    lastTestcase: null,
    codeOutput: null,
    expectedOutput: null,
    stdOutput: null,
    resultCodeSnapshot: {
      capturedAt: 6000,
      code: null,
      language: null,
      source: 'none',
      completeness: 'missing',
    },
  } satisfies LeetCodeSubmissionResult
}

function pending<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((finish) => {
    resolve = finish
  })
  return { promise, resolve }
}

type PollResponse = SubmissionCapturePollResponse
const emptyPoll = { result: null, debugEvents: [] }

function setup(options: { withScope?: boolean; leaseWaitMs?: number } = {}) {
  let scope = options.withScope === false ? undefined : originalScope
  let activeSlug: string | null = location.slug
  const begin = vi
    .fn<
      (
        input: BeginSubmissionCaptureInput,
      ) => Promise<BeginSubmissionCaptureResult>
    >()
    .mockResolvedValue({ status: 'ready', captureLeaseId: leaseA })
  const captureDom = vi
    .fn<() => Promise<ArchiveCaptureResult>>()
    .mockResolvedValue({ status: 'saved', submissionId: 'dom-saved' })
  const poll = vi
    .fn<(request: SubmissionCapturePollRequest) => Promise<PollResponse>>()
    .mockResolvedValue(emptyPoll)
  const onState = vi.fn()
  const archive = createSubmissionArchiveCapture({
    readScope: () => scope,
    isCurrentProblem: (slug) => activeSlug === slug,
    begin,
    archiveDom: captureDom,
    poll,
    onState,
    leaseWaitMs: options.leaseWaitMs ?? 50,
  })
  return {
    archive,
    begin,
    captureDom,
    poll,
    onState,
    setScope(next: typeof originalScope | undefined) {
      scope = next
      archive.replaceScope(location.slug, next)
    },
    leave() {
      activeSlug = null
      archive.clear()
    },
  }
}

describe('submission archive capture', () => {
  it('issues the raw begin synchronously and keeps overlapping terminal results tied to the original attempt', async () => {
    const s = setup()
    s.begin.mockResolvedValueOnce({ status: 'ready', captureLeaseId: leaseA })
    s.begin.mockResolvedValueOnce({ status: 'ready', captureLeaseId: leaseB })
    const older = pending<PollResponse>()
    const newer = pending<PollResponse>()
    s.poll.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
    const first = attempt('older')
    const second = attempt('newer', 'return next')

    s.archive.observeAttempt(first)
    s.archive.observeAttempt(second)
    expect(s.begin.mock.calls).toEqual([
      [{ expectedScope: originalScope, attempt: first }],
      [{ expectedScope: originalScope, attempt: second }],
    ])
    const readOlder = s.archive.readSubmissionResult(pollRequest(first))
    const readNewer = s.archive.readSubmissionResult(pollRequest(second))
    const newResult: PollResponse = {
      ...emptyPoll,
      result: terminal('api'),
      archive: { status: 'saved', submissionId: 'new-id' },
    }
    newer.resolve(newResult)
    expect(await readNewer).toEqual(newResult)
    older.resolve({
      ...newResult,
      archive: { status: 'saved', submissionId: 'old-id' },
    })
    await readOlder

    expect(s.poll.mock.calls).toEqual([
      [{ ...pollRequest(first), captureLeaseId: leaseA }],
      [{ ...pollRequest(second), captureLeaseId: leaseB }],
    ])
    expect(s.archive.readState('older')).toMatchObject({
      status: 'saved',
      submissionId: 'old-id',
    })
    expect(s.archive.readArchivedSubmission('newer')).toEqual({
      captureLeaseId: leaseB,
      archiveSubmissionId: 'new-id',
    })
  })

  it('keeps earlier failed captures visible and retries their exact observation after another submission succeeds', async () => {
    const s = setup()
    const first = attempt('older')
    const newer = attempt('newer', 'return next')
    s.begin.mockResolvedValueOnce({ status: 'ready', captureLeaseId: leaseA })
    s.begin.mockResolvedValueOnce({ status: 'ready', captureLeaseId: leaseB })
    const olderResult = pending<PollResponse>()
    s.poll.mockReturnValueOnce(olderResult.promise).mockResolvedValueOnce({
      ...emptyPoll,
      result: terminal('api'),
      archive: { status: 'saved', submissionId: 'new-id' },
    })

    s.archive.observeAttempt(first)
    const olderRead = s.archive.readSubmissionResult(pollRequest(first))
    s.archive.observeAttempt(newer)
    await s.archive.readSubmissionResult(pollRequest(newer))
    olderResult.resolve({
      ...emptyPoll,
      result: terminal('api'),
      archive: { status: 'unsaved' },
    })
    await olderRead
    const failure = {
      status: 'unsaved',
      attemptId: first.attemptId,
      clickedAt: first.clickedAt,
      canRetry: true,
    }
    expect(s.onState).toHaveBeenLastCalledWith({
      saving: false,
      issues: [failure],
    })
    s.archive.observeAttempt(attempt('newest'))
    expect(s.onState).toHaveBeenLastCalledWith({
      saving: false,
      issues: [failure],
    })

    s.poll.mockResolvedValueOnce({
      ...emptyPoll,
      result: terminal('api'),
      archive: { status: 'saved', submissionId: 'old-id' },
    })
    await s.archive.retryArchive(first.attemptId)
    expect(s.poll).toHaveBeenLastCalledWith({
      ...pollRequest(first),
      captureLeaseId: leaseA,
    })
    expect(s.onState).toHaveBeenLastCalledWith({ saving: false, issues: [] })
  })

  it('marks expired captures terminal even when a poll returns no new result', async () => {
    const s = setup()
    const source = attempt('expired')
    s.poll.mockResolvedValueOnce({
      ...emptyPoll,
      archive: { status: 'expired' },
    })
    s.archive.observeAttempt(source)
    await s.archive.readSubmissionResult(pollRequest(source))
    expect(s.onState).toHaveBeenLastCalledWith({
      saving: false,
      issues: [
        {
          status: 'expired',
          attemptId: source.attemptId,
          clickedAt: source.clickedAt,
        },
      ],
    })
    await s.archive.retryArchive(source.attemptId)
    expect(s.poll).toHaveBeenCalledTimes(1)
    const beforeLease = attempt('expired-before-lease')
    s.begin.mockResolvedValueOnce({ status: 'expired' })
    s.archive.observeAttempt(beforeLease)
    await s.archive.readSubmissionResult(pollRequest(beforeLease))
    expect(s.onState).toHaveBeenLastCalledWith({
      saving: false,
      issues: [
        {
          status: 'expired',
          attemptId: source.attemptId,
          clickedAt: source.clickedAt,
        },
        {
          status: 'expired',
          attemptId: beforeLease.attemptId,
          clickedAt: beforeLease.clickedAt,
        },
      ],
    })
  })

  it('keeps legacy results available when the pre-observation scope is unavailable', async () => {
    const s = setup({ withScope: false })
    const source = attempt('before-scope')
    const legacy = { ...emptyPoll, result: terminal('api') }
    s.poll.mockResolvedValue(legacy)
    s.archive.observeAttempt(source)
    expect(await s.archive.readSubmissionResult(pollRequest(source))).toEqual(
      legacy,
    )
    s.setScope(originalScope)
    await s.archive.retryArchive(source.attemptId)
    expect(s.begin).not.toHaveBeenCalled()
    expect(s.poll).toHaveBeenCalledExactlyOnceWith(pollRequest(source))
    expect(s.archive.readState(source.attemptId)).toMatchObject({
      status: 'unsaved',
      canRetry: false,
    })
  })

  it('fences an in-flight begin at scope replacement and uses fresh scope only for new observations', async () => {
    const s = setup()
    const first = attempt('old-scope')
    const unfinished = pending<BeginSubmissionCaptureResult>()
    s.begin.mockReturnValueOnce(unfinished.promise)
    s.archive.observeAttempt(first)
    const readOld = s.archive.readSubmissionResult(pollRequest(first))
    s.setScope(replacementScope)
    unfinished.resolve({ status: 'ready', captureLeaseId: leaseA })
    await readOld
    expect(s.poll).toHaveBeenCalledExactlyOnceWith(pollRequest(first))
    await s.archive.publishDomTerminal(first, terminal('dom'))
    expect(s.captureDom).not.toHaveBeenCalled()
    expect(s.archive.readState(first.attemptId)).toEqual({ status: 'idle' })

    const second = attempt('new-scope')
    s.archive.observeAttempt(second)
    expect(s.begin).toHaveBeenLastCalledWith({
      expectedScope: replacementScope,
      attempt: second,
    })
  })

  it('allows review to finish while begin is pending and recovers through the same attempt when the lease arrives', async () => {
    vi.useFakeTimers()
    try {
      const s = setup()
      const source = attempt('slow-begin')
      const unfinished = pending<BeginSubmissionCaptureResult>()
      s.begin.mockReturnValueOnce(unfinished.promise)
      const legacy = { ...emptyPoll, result: terminal('api') }
      s.poll.mockResolvedValueOnce(legacy).mockResolvedValueOnce({
        ...legacy,
        archive: { status: 'saved', submissionId: 'recovered-id' },
      })
      s.archive.observeAttempt(source)
      const read = s.archive.readSubmissionResult(pollRequest(source))
      await vi.advanceTimersByTimeAsync(50)
      expect(await read).toEqual(legacy)
      expect(s.poll).toHaveBeenCalledExactlyOnceWith(pollRequest(source))

      unfinished.resolve({ status: 'ready', captureLeaseId: leaseA })
      await vi.advanceTimersByTimeAsync(0)
      expect(s.poll).toHaveBeenLastCalledWith({
        ...pollRequest(source),
        captureLeaseId: leaseA,
      })
      expect(s.archive.readState(source.attemptId)).toEqual({
        status: 'saved',
        attemptId: source.attemptId,
        submissionId: 'recovered-id',
      })
    } finally {
      vi.useRealTimers()
    }
  })

  it('replays the original DOM terminal under the same lease and ignores stale route callbacks', async () => {
    const s = setup()
    const source = attempt('dom-source')
    s.captureDom.mockRejectedValueOnce(new Error('worker restarted'))
    s.archive.observeAttempt(source)
    const result = terminal('dom')
    await s.archive.publishDomTerminal(source, result)
    expect(s.archive.readState(source.attemptId)).toMatchObject({
      status: 'unsaved',
      canRetry: true,
    })
    await s.archive.retryArchive(source.attemptId)
    expect(s.captureDom.mock.calls).toEqual([
      [{ captureLeaseId: leaseA, attempt: source, result }],
      [{ captureLeaseId: leaseA, attempt: source, result }],
    ])
    expect(s.archive.readState(source.attemptId)).toMatchObject({
      status: 'saved',
      submissionId: 'dom-saved',
    })

    s.leave()
    await s.archive.publishDomTerminal(source, result)
    await s.archive.retryArchive(source.attemptId)
    expect(s.captureDom).toHaveBeenCalledTimes(2)
    expect(s.archive.readState(source.attemptId)).toEqual({ status: 'idle' })
  })

  it('keeps the original lease and source for later API enrichment of a saved DOM entry', async () => {
    const s = setup()
    const source = attempt('dom-led')
    s.archive.observeAttempt(source)
    await s.archive.publishDomTerminal(source, terminal('dom'))
    const saved = {
      status: 'saved',
      attemptId: source.attemptId,
      submissionId: 'dom-saved',
    }
    const legacy = { ...emptyPoll, result: terminal('api') }
    s.poll.mockResolvedValueOnce({
      ...legacy,
      archive: { status: 'unsaved' },
    })
    s.poll.mockResolvedValueOnce({
      ...legacy,
      archive: { status: 'saved', submissionId: 'canonical-id' },
    })
    const laterRead = {
      ...pollRequest(attempt(source.attemptId, 'return edited')),
      refresh: true,
    }

    await s.archive.readSubmissionResult(laterRead)
    expect(s.archive.readState(source.attemptId)).toEqual(saved)
    await s.archive.readSubmissionResult(laterRead)
    expect(s.poll.mock.calls).toEqual([
      [{ ...pollRequest(source), refresh: true, captureLeaseId: leaseA }],
      [{ ...pollRequest(source), refresh: true, captureLeaseId: leaseA }],
    ])
    expect(s.archive.readArchivedSubmission(source.attemptId)).toEqual({
      captureLeaseId: leaseA,
      archiveSubmissionId: 'canonical-id',
    })
    const canonical = { ...saved, submissionId: 'canonical-id' }
    expect(s.archive.readState(source.attemptId)).toEqual(canonical)

    s.poll.mockResolvedValueOnce({
      ...legacy,
      archive: { status: 'stale-scope' },
    })
    await s.archive.readSubmissionResult(laterRead)
    expect(s.archive.readArchivedSubmission(source.attemptId)).toBeNull()
    expect(s.archive.readState(source.attemptId)).toEqual(canonical)
  })
})
