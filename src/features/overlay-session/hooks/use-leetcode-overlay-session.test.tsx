import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { sendMessage } from '@/extension/runtime-client'
import type { OverlayAppShellData } from '@/features/app-shell'
import { openDashboardViaRuntime } from '@/features/app-shell/client'
import {
  analyzeLeetCodeSubmissionViaRuntime,
  generateLeetCodeImplementationViaRuntime,
  cancelLeetCodeImplementationViaRuntime,
  implementationIdentity,
  cancelLeetCodeAnalysisViaRuntime,
  generateLeetCodeHintsViaRuntime,
  cancelLeetCodeHintsViaRuntime,
  type AnalyzeLeetCodeSubmissionResponse,
} from '@/features/leetcode-review-assistant'
import { makeCompleteCapture } from '@/features/leetcode-capture/testing/code-analysis-capture-fixtures'
import { analysisIdentity } from '@/features/leetcode-review-assistant/api/code-analysis-contracts'
import {
  makeValidFeedback,
  makeValidAnalysis,
} from '@/features/leetcode-review-assistant/testing'
import {
  overrideLastReviewResultViaRuntime,
  saveReviewResultViaRuntime,
} from '@/features/practice'
import type {
  PracticeReviewCommandResult,
  SerializedPracticeDetails,
} from '@/features/practice/api/practice-contracts'
import { upsertProblemFromPageViaRuntime } from '@/features/problems'
import type {
  LeetCodePageEvent,
  LeetCodePageWatcherOptions,
  LeetCodeProblemLocation,
  LeetCodeProblemMetadata,
  LeetCodeSubmissionResult,
} from '@/lib/leetcode'
import { invalidateTaggedQueries } from '@/platform/query/cache-invalidation'
import { queryKeys } from '@/platform/query/query-keys'
import { createQueryTestHarness } from '@/testing/query-test-harness'

import { useLeetCodeOverlaySession } from './use-leetcode-overlay-session'

type LeetCodeMockState = {
  onEvent: ((event: LeetCodePageEvent) => void) | null
  onArchiveTerminal: LeetCodePageWatcherOptions['onArchiveTerminal']
  problemLocation: LeetCodeProblemLocation
}

const leetcodeMockState = vi.hoisted<LeetCodeMockState>(() => ({
  onEvent: null,
  onArchiveTerminal: undefined,
  problemLocation: {
    slug: 'two-sum',
    url: 'https://leetcode.com/problems/two-sum/',
    host: 'leetcode.com',
  },
}))

const browserMocks = vi.hoisted(() => ({
  getURL: vi.fn((path: string) => `chrome-extension://extension-id${path}`),
}))

vi.mock('wxt/browser', () => ({
  browser: {
    runtime: { getURL: browserMocks.getURL },
  },
}))

vi.mock('@/extension/runtime-client', () => ({
  sendMessage: vi.fn(),
}))

vi.mock('@/lib/leetcode', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/leetcode')>()

  return {
    ...actual,
    readCompleteLeetCodeEditorSnapshot: vi.fn(() =>
      Promise.resolve({
        code: 'function solution() {}',
        language: 'typescript',
        capturedAt: 1,
      }),
    ),
    createLeetCodePageWatcher: vi.fn((options: LeetCodePageWatcherOptions) => {
      leetcodeMockState.onEvent = options.onEvent
      leetcodeMockState.onArchiveTerminal = options.onArchiveTerminal

      return {
        start: vi.fn(),
        stop: vi.fn(),
      }
    }),
    parseLeetCodeProblemLocation: vi.fn(
      () => leetcodeMockState.problemLocation,
    ),
  }
})

const remote = vi.hoisted(() => ({
  readProblemMetadata: vi.fn(),
  readProblemContent: vi.fn(),
  readSubmissionResult: vi.fn(),
}))
vi.mock('@/features/leetcode-capture', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/leetcode-capture')>()),
  createLeetCodeCaptureRemoteClient: vi.fn(() => remote),
}))

vi.mock('@/features/problems', () => ({
  upsertProblemFromPageViaRuntime: vi.fn(),
}))

vi.mock('@/features/leetcode-review-assistant', async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import('@/features/leetcode-review-assistant')
    >()

  return {
    ...actual,
    analyzeLeetCodeSubmissionViaRuntime: vi.fn(),
    generateLeetCodeImplementationViaRuntime: vi.fn(),
    cancelLeetCodeImplementationViaRuntime: vi.fn(),
    cancelLeetCodeAnalysisViaRuntime: vi.fn(),
    generateLeetCodeHintsViaRuntime: vi.fn(),
    cancelLeetCodeHintsViaRuntime: vi.fn(),
  }
})

vi.mock('@/features/practice', () => ({
  overrideLastReviewResultViaRuntime: vi.fn(),
  saveReviewResultViaRuntime: vi.fn(),
}))

// Keep the production query hook, keys, enabled policy and query function.
// Only the navigation side effect is replaced; shell data crosses the RPC stub.
vi.mock('@/features/app-shell/client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/app-shell/client')>()),
  openDashboardViaRuntime: vi.fn(),
}))

const problemLocation =
  leetcodeMockState.problemLocation satisfies LeetCodeProblemLocation

const problemMetadata = {
  location: problemLocation,
  title: 'Two Sum',
  frontendId: '1',
  difficulty: 'Easy',
  isPremium: false,
  topics: [{ name: 'Array', slug: 'array' }],
  source: 'graphql',
  confidence: 'high',
  capturedAt: 1,
} satisfies LeetCodeProblemMetadata

const defaultTiming = {
  requireSolveTime: false,
  strictTiming: false,
  timeTargetsMinutes: {
    easy: 20,
    medium: 35,
    hard: 50,
  },
}

const overlayProblem = {
  difficulty: 'easy',
  isPremium: false,
  problemSlug: 'two-sum',
  title: 'Two Sum',
} satisfies NonNullable<OverlayAppShellData['overlay']['problem']>

const nextStep = {
  category: null,
  detail: 'Next in track · easy',
  dueAt: null,
  kind: 'track',
  problem: {
    difficulty: 'easy',
    isPremium: false,
    problemSlug: 'valid-parentheses',
    title: 'Valid Parentheses',
  },
  title: 'Valid Parentheses',
} satisfies NonNullable<OverlayAppShellData['overlay']['nextStep']>

const analyze = vi.mocked(analyzeLeetCodeSubmissionViaRuntime)
const saveReview = vi.mocked(saveReviewResultViaRuntime)
const overrideReview = vi.mocked(overrideLastReviewResultViaRuntime)
const loadOverlayData =
  vi.fn<(problemSlug?: string | null) => Promise<OverlayAppShellData>>()

const generateHints = vi.mocked(generateLeetCodeHintsViaRuntime)
const hintConnection = {
  available: true,
  provider: 'gemini',
  revision: '11111111-1111-4111-8111-111111111111',
} as const
const hintPointers = ['Notice repeated lookup.', 'Consider a lookup table.']

const AI_PROBE_SUMMARY = '__AI_PROBE_summary__'
describe('useLeetCodeOverlaySession', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    vi.clearAllMocks()
    leetcodeMockState.onEvent = null
    leetcodeMockState.onArchiveTerminal = undefined
    vi.mocked(upsertProblemFromPageViaRuntime).mockResolvedValue(problemRecord)
    saveReview.mockResolvedValue(createSavedResult())
    overrideReview.mockResolvedValue(createSavedResult())
    loadOverlayData.mockReset().mockResolvedValue(createOverlayData())
    remote.readProblemContent.mockReset().mockResolvedValue({
      ok: true,
      content: makeCompleteCapture().problemContent,
    })
    remote.readSubmissionResult.mockReset().mockResolvedValue({
      result: makeCompleteCapture().submissionResult,
      debugEvents: [],
    })
    vi.mocked(cancelLeetCodeImplementationViaRuntime)
      .mockReset()
      .mockResolvedValue({ requestId: 'ignored', cancelled: true })
    vi.mocked(generateLeetCodeImplementationViaRuntime)
      .mockReset()
      .mockImplementation((request) =>
        Promise.resolve({
          status: 'ready',
          ...implementationIdentity(request),
          report: {
            version: 'leetcode-code-implementation-v1',
            status: 'ready',
            implementation: makeValidAnalysis().suggestedImplementation!,
          },
          providerMetadata: {
            provider: 'gemini',
            model: 'fixture',
            durationMs: 1,
          },
        }),
      )
    analyze.mockReset().mockImplementation((request) =>
      Promise.resolve({
        status: 'ready',
        ...analysisIdentity(request),
        report: makeValidFeedback({ summary: AI_PROBE_SUMMARY }),
        providerMetadata: {
          provider: 'openai',
          model: 'fixture',
          durationMs: 10,
        },
      }),
    )
    vi.mocked(cancelLeetCodeAnalysisViaRuntime)
      .mockReset()
      .mockResolvedValue({ requestId: 'ignored', cancelled: true })
    generateHints.mockReset().mockImplementation((request) =>
      Promise.resolve({
        status: 'ready',
        requestId: request.requestId,
        hint: {
          text: hintPointers[request.history.length]!,
          strength: request.history.length ? 'medium' : 'light',
          progress: request.history.length ? 'stuck' : 'initial',
        },
      }),
    )
    vi.mocked(cancelLeetCodeHintsViaRuntime)
      .mockReset()
      .mockResolvedValue({ requestId: 'ignored', cancelled: true })
    vi.mocked(sendMessage)
      .mockReset()
      .mockImplementation((method, data) => {
        if (method === 'app.getShellData')
          return loadOverlayData((data as { problemSlug?: string }).problemSlug)
        return Promise.resolve(
          method === 'genai.getHintConnection' ? hintConnection : undefined,
        )
      })
  })

  it('loads only after a known slug and refetches through the production app-shell key', async () => {
    const { queryClient, result } = renderOverlaySession()
    await flushEffects()
    expect(loadOverlayData).not.toHaveBeenCalled()
    emitPageReady()
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(loadOverlayData).toHaveBeenCalledExactlyOnceWith('two-sum')
    expect(
      queryClient.getQueryData(queryKeys.appShell.overlay('two-sum')),
    ).toEqual(createOverlayData())
    loadOverlayData.mockResolvedValueOnce(
      createOverlayData({ timing: { strictTiming: true } }),
    )
    await act(async () => {
      await invalidateTaggedQueries(queryClient, ['app-shell'])
    })
    await waitFor(() =>
      expect(result.current.context?.timing.strictTiming).toBe(true),
    )
    expect(loadOverlayData).toHaveBeenCalledTimes(2)
    expect(vi.mocked(sendMessage)).toHaveBeenCalledWith('app.getShellData', {
      surface: 'overlay',
      problemSlug: 'two-sum',
    })
  })

  it.each([
    { aiAssessmentEnabled: false, autoDetectSolved: false },
    { aiAssessmentEnabled: false, autoDetectSolved: true },
    { aiAssessmentEnabled: true, autoDetectSolved: false },
    { aiAssessmentEnabled: true, autoDetectSolved: true },
  ])(
    'archives raw terminals with AI $aiAssessmentEnabled and auto-detection $autoDetectSolved',
    async (settings) => {
      const scope = { datasetToken: 'dataset', problemToken: 'problem' }
      const captureLeaseId = '019aaa00-0000-7000-8000-000000000001'
      vi.mocked(sendMessage).mockImplementation((method, data) => {
        if (method === 'app.getShellData')
          return loadOverlayData((data as { problemSlug?: string }).problemSlug)
        if (method === 'notes.getSubmissionCaptureScope')
          return Promise.resolve({ scope })
        if (method === 'notes.beginSubmissionCapture')
          return Promise.resolve({ status: 'ready', captureLeaseId })
        if (method === 'notes.archiveSubmission')
          return Promise.resolve({ status: 'saved', submissionId: 'retained' })
        return Promise.resolve(
          method === 'genai.getHintConnection' ? hintConnection : undefined,
        )
      })
      const { queryClient } = await renderReadySession({
        ...settings,
        aiAssessmentAvailable: true,
      })
      await waitFor(() =>
        expect(
          queryClient.getQueryData([
            ...queryKeys.notes.all,
            'submission-capture-scope',
            problemLocation.slug,
          ]),
        ).toEqual(scope),
      )
      const capture = makeCompleteCapture()
      const accepted = {
        ...capture.submissionResult,
        source: 'dom',
        status: 'accepted',
      } as const
      const rejected = {
        ...accepted,
        status: 'wrong-answer',
        statusText: 'Wrong Answer',
      } as const
      const first = { ...capture.submissionAttempt, attemptId: 'accepted' }
      const second = { ...capture.submissionAttempt, attemptId: 'rejected' }
      act(() => {
        leetcodeMockState.onEvent?.({
          type: 'submission-started',
          attempt: first,
        })
        leetcodeMockState.onEvent?.({
          type: 'submission-started',
          attempt: second,
        })
        leetcodeMockState.onArchiveTerminal?.(second, rejected)
        leetcodeMockState.onArchiveTerminal?.(first, accepted)
      })
      await waitFor(() => {
        const writes = vi
          .mocked(sendMessage)
          .mock.calls.filter(([method]) => method === 'notes.archiveSubmission')
        expect(writes).toHaveLength(2)
        expect(writes).toContainEqual([
          'notes.archiveSubmission',
          {
            surface: 'content-script',
            captureLeaseId,
            attempt: second,
            result: rejected,
          },
        ])
        expect(writes).toContainEqual([
          'notes.archiveSubmission',
          {
            surface: 'content-script',
            captureLeaseId,
            attempt: first,
            result: accepted,
          },
        ])
      })
      expect(saveReview).not.toHaveBeenCalled()
      expect(analyze).not.toHaveBeenCalled()
    },
  )

  it('requests hints explicitly with assessment disabled and retains them through modes, refetch, save and update', async () => {
    const { queryClient, result } = await renderReadySession({
      aiAssessmentEnabled: false,
    })
    await waitFor(() =>
      expect(
        queryClient.getQueryData(queryKeys.genai.hintConnection()),
      ).toEqual(hintConnection),
    )
    expect(generateHints).not.toHaveBeenCalled()
    emitCompleteProblemContent()
    await flushEffects()
    expect(generateHints).not.toHaveBeenCalled()
    act(() => result.current.actions.toggleHints())
    await waitFor(() => expect(result.current.hints.status).toBe('ready'))
    act(() => result.current.actions.revealNextHint())
    await waitFor(() =>
      expect(result.current.hints).toMatchObject({
        status: 'ready',
        history: [expect.anything(), expect.anything()],
      }),
    )
    const expected = result.current.hints
    act(() => result.current.actions.selectExpandedTab('ai'))
    for (const action of ['collapse', 'dock', 'restore', 'expand'] as const) {
      act(() => result.current.actions[action]())
      expect(result.current.hints).toEqual(expected)
    }
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.appShell.all })
    })
    expect(result.current.hints).toEqual(expected)
    await runOverlayAction(result.current.actions.submitReview)
    act(() => result.current.actions.selectRating('hard'))
    await runOverlayAction(result.current.actions.updateReview)
    expect(result.current.hints).toEqual(expected)
    expect(analyze).not.toHaveBeenCalled()
    expect(generateHints).toHaveBeenCalledTimes(2)
    expect(saveReview).toHaveBeenCalledOnce()
    expect(overrideReview).toHaveBeenCalledOnce()
    expect(JSON.stringify(saveReview.mock.calls)).not.toContain(hintPointers[0])
    expect(JSON.stringify(overrideReview.mock.calls)).not.toContain(
      hintPointers[1],
    )
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
  })

  it('saves immediately while hints are pending and cancels on restart without generating on navigation', async () => {
    generateHints.mockImplementation(() => new Promise(() => {}))
    const { queryClient, result } = await renderReadySession()
    await waitFor(() =>
      expect(
        queryClient.getQueryData(queryKeys.genai.hintConnection()),
      ).toEqual(hintConnection),
    )
    emitCompleteProblemContent()
    act(() => result.current.actions.toggleHints())
    await waitFor(() => expect(generateHints).toHaveBeenCalledOnce())
    expect(result.current.hints).toMatchObject({
      status: 'pending',
      phase: 'generation',
    })
    await runOverlayAction(result.current.actions.submitReview)
    expect(saveReview).toHaveBeenCalledOnce()
    expect(result.current.overlay.reviewStatus).toBe('submitted-clean')
    expect(result.current.hints.status).toBe('pending')
    act(() => result.current.actions.restartLocalSession())
    expect(result.current.hints).toEqual({ status: 'idle', isOpen: false })
    expect(cancelLeetCodeHintsViaRuntime).toHaveBeenCalledOnce()
    emitNextPage()
    await flushEffects()
    expect(result.current.hints).toEqual({ status: 'idle', isOpen: false })
    expect(generateHints).toHaveBeenCalledOnce()
  })

  it.each(['hang', 'fail'] as const)(
    'discards a ready hint batch during full local data replacement when metadata recovery will %s',
    async (recovery) => {
      const { queryClient, result } = await renderReadySession()
      await waitFor(() =>
        expect(
          queryClient.getQueryData(queryKeys.genai.hintConnection()),
        ).toEqual(hintConnection),
      )
      emitCompleteProblemContent()
      act(() => result.current.actions.toggleHints())
      await waitFor(() => expect(result.current.hints.status).toBe('ready'))
      vi.mocked(sendMessage).mockImplementation(async (method, data) => {
        if (method === 'app.getShellData')
          return loadOverlayData((data as { problemSlug?: string }).problemSlug)
        if (method !== 'genai.getHintConnection') return undefined
        if (recovery === 'fail') throw new Error('Fresh metadata unavailable')
        return new Promise(() => {})
      })
      await act(async () => {
        await invalidateTaggedQueries(
          queryClient,
          [
            'settings',
            'genai',
            'problems',
            'practice',
            'queue',
            'tracks',
            'app-shell',
          ],
          { resetHintConnection: true },
        )
      })
      expect(
        queryClient.getQueryData(queryKeys.genai.hintConnection()),
      ).toBeUndefined()
      expect(
        vi
          .mocked(sendMessage)
          .mock.calls.filter(
            ([method]) => method === 'genai.getHintConnection',
          ),
      ).toHaveLength(2)
      // Query observers schedule their React notification after cache reset.
      await waitFor(() =>
        expect(result.current.hints).toEqual({ status: 'idle', isOpen: false }),
      )
      await flushEffects()
      expect(result.current.hints).toEqual({ status: 'idle', isOpen: false })
      expect(generateHints).toHaveBeenCalledOnce()
    },
  )

  it('preserves selected tab across mode changes without AI or review calls', async () => {
    const startTime = Date.now()
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(startTime)
    const { result } = await renderReadySession()

    act(() => result.current.actions.startTimer())
    act(() => result.current.actions.selectExpandedTab('ai'))

    for (const action of [
      'expand',
      'collapse',
      'dock',
      'restore',
      'expand',
    ] as const) {
      act(() => result.current.actions[action]())
      expect(result.current.overlay.expandedTab).toBe('ai')
      expect(result.current.timer.status).toBe('running')
    }

    for (const tab of ['notes', 'solve', 'ai'] as const) {
      act(() => result.current.actions.selectExpandedTab(tab))
      expect(result.current.timer.status).toBe('running')
    }

    nowSpy.mockReturnValue(startTime + 17000)
    act(() => result.current.actions.pauseTimer())
    expect(result.current.timer.elapsedSeconds).toBe(17)
    expect(analyze).not.toHaveBeenCalled()
    expect(saveReview).not.toHaveBeenCalled()
    expect(overrideReview).not.toHaveBeenCalled()

    act(() => result.current.actions.restartLocalSession())
    expect(result.current.overlay.expandedTab).toBe('solve')
  })

  it('preserves the tab selected while a review is saving', async () => {
    const pending = createDeferred<PracticeReviewCommandResult>()
    saveReview.mockReturnValueOnce(pending.promise)
    const { result } = await renderReadySession()

    act(() => {
      result.current.actions.expand()
      result.current.actions.selectExpandedTab('ai')
    })

    let saving!: Promise<void>
    act(() => {
      saving = result.current.actions.submitReview()
    })
    await waitFor(() =>
      expect(result.current.overlay.reviewStatus).toBe('saving'),
    )
    act(() => result.current.actions.selectExpandedTab('notes'))
    await act(async () => {
      pending.resolve(createSavedResult())
      await saving
    })

    expect(result.current.overlay.expandedTab).toBe('notes')
    expect(result.current.overlay.reviewStatus).toBe('submitted-clean')
    expect(saveReview).toHaveBeenCalledOnce()
  })

  it.each([
    ['quick submit', 'prepareQuickSubmit', null, 'good', null, {}],
    [
      'untimed manual',
      'submitReview',
      null,
      'hard',
      null,
      { requireSolveTime: true },
    ],
    ['timed manual', 'submitReview', 73, 'good', null, {}],
    [
      'strict overtime',
      'submitReview',
      1260,
      'again',
      'hard-mode-overtime',
      { strictTiming: true },
    ],
    ['explicit failure', 'failReview', null, 'again', 'failed', {}],
    ['accepted autosave', 'auto', 95, 'good', null, {}],
    ['failed autosave', 'auto', null, 'again', 'failed', {}],
  ] as const)(
    '%s persists before analysis finishes and retains its rating, timing and lock',
    async (_name, action, elapsedSeconds, rating, lockReason, timing) => {
      const analysis = createPendingAnalysis()
      const now = Date.now()
      const clock = vi.spyOn(Date, 'now').mockReturnValue(now)
      const expected = { rating, elapsedSeconds, isCorrect: rating !== 'again' }
      saveReview.mockResolvedValueOnce(
        createSavedResult({ latestAttempt: expected }),
      )
      const { result } = await renderReadySession({
        aiAssessmentEnabled: true,
        aiAssessmentAvailable: true,
        autoDetectSolved: action === 'auto',
        timing,
      })
      if (elapsedSeconds !== null) {
        if (action !== 'auto') act(() => result.current.actions.startTimer())
        clock.mockReturnValue(now + elapsedSeconds * 1000)
      }
      const submission = makeCompleteCapture().submissionResult
      if (lockReason === 'failed')
        Object.assign(submission, {
          status: 'wrong-answer',
          statusText: 'Wrong Answer',
        })
      emitCompleteAnalysisSubmission(submission)
      await expectPendingAnalysis(result)
      if (action !== 'auto') {
        act(() =>
          result.current.actions.selectRating(lockReason ? 'good' : rating),
        )
        await runOverlayAction(result.current.actions[action])
      }
      await waitFor(() =>
        expect(result.current.overlay.reviewStatus).toBe('submitted-clean'),
      )
      expect(latestSavedReviewRequest()).toMatchObject({
        surface: 'content-script',
        problemSlug: 'two-sum',
        reviewMode: 'leetcode',
        ...expected,
      })
      for (const status of ['pending', 'ready'] as const) {
        if (status === 'ready') await completePendingAnalysis(analysis, result)
        expect(result.current.aiAnalysis.status).toBe(status)
        expect(result.current.overlay.submittedSession).toMatchObject({
          ...expected,
          lockReason,
        })
        expect(result.current.overlay.visualMode).toBe('expanded')
        expect(result.current.overlay.reviewStatus).toBe('submitted-clean')
        if (elapsedSeconds !== null)
          expect(result.current.timer).toMatchObject({
            status: 'locked',
            elapsedSeconds,
          })
        if (lockReason) {
          act(() => result.current.actions.selectRating('easy'))
          await runOverlayAction(result.current.actions.updateReview)
        }
        expect(result.current.overlay.selectedRating).toBe(rating)
        expect(result.current.overlay.ratingLockReason).toBe(lockReason)
        expect(saveReview).toHaveBeenCalledOnce()
        expect(overrideReview).not.toHaveBeenCalled()
      }
      expect(result.current.overlay.nextStep.value).toEqual(nextStep)
    },
  )

  it.each([
    [1800, 'easy'],
    [null, 'good'],
  ] as const)(
    'quick-submit Easy gate with prior solve %j selects %s',
    async (prior, rating) => {
      const startTime = Date.now()
      const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(startTime)
      const { result } = await renderReadySession({
        practice:
          prior === null
            ? null
            : createSavedPracticeDetails({
                latestAttempt: { elapsedSeconds: prior },
              }),
      })
      act(() => result.current.actions.startTimer())
      nowSpy.mockReturnValue(startTime + 600_000)
      await runOverlayAction(result.current.actions.prepareQuickSubmit)
      expect(latestSavedReviewRequest()).toMatchObject({
        rating,
        elapsedSeconds: 600,
        isCorrect: true,
      })
    },
  )

  it('keeps a saved review submitted when the next-step refresh fails', async () => {
    loadOverlayData
      .mockResolvedValueOnce(createOverlayData())
      .mockRejectedValueOnce(
        new Error('private synthetic next-step path /user/secret-token'),
      )
    const { result } = await renderReadySession()

    await runOverlayAction(result.current.actions.submitReview)

    expect(result.current.overlay.reviewStatus).toBe('submitted-clean')
    expect(result.current.overlay.submittedSession?.rating).toBe('good')
    expect(result.current.overlay.nextStep.status).toBe('error')
    expect(result.current.overlay.nextStep.message).toBe(
      'Review saved, but the next recommendation did not load.',
    )
  })

  it('ignores LeetCode submission results when auto-detect is disabled', async () => {
    await renderReadySession()

    emitSubmissionResult()
    await flushEffects()

    expect(saveReview).not.toHaveBeenCalled()
  })

  it('starts the timer once the current problem is ready when auto-detect is enabled', async () => {
    const { result } = await renderReadySession({ autoDetectSolved: true })

    await waitFor(() => {
      expect(result.current.timer.status).toBe('running')
    })
  })

  it('does not append a duplicate auto-detected terminal result', async () => {
    await renderReadySession({ autoDetectSolved: true })
    const submissionResult = createSubmissionResult({
      submissionId: 'duplicate-result',
    })

    emitSubmissionResult(submissionResult)
    await waitFor(() => {
      expect(saveReview).toHaveBeenCalledOnce()
    })

    emitSubmissionResult(submissionResult)
    await flushEffects()

    expect(saveReview).toHaveBeenCalledOnce()
  })

  it('can retry the same terminal result after an auto-save failure', async () => {
    saveReview
      .mockRejectedValueOnce(new Error('Review save failed.'))
      .mockResolvedValueOnce(createSavedResult())
    const { result } = await renderReadySession({ autoDetectSolved: true })
    const submissionResult = createSubmissionResult({
      submissionId: 'retry-result',
    })

    emitSubmissionResult(submissionResult)

    await waitFor(() => {
      expect(saveReview).toHaveBeenCalledOnce()
      expect(result.current.overlay.feedback?.message).toBe(
        'Review could not be confirmed. Retry to confirm it is saved.',
      )
    })

    await runOverlayAction(result.current.actions.retryReview)

    await waitFor(() => {
      expect(saveReview).toHaveBeenCalledTimes(2)
      expect(result.current.overlay.reviewStatus).toBe('submitted-clean')
    })
  })

  it('ignores stale LeetCode submission results after SPA navigation', async () => {
    await renderReadySession({ autoDetectSolved: true })

    emitNextPage()
    emitSubmissionResult()
    await flushEffects()

    expect(saveReview).not.toHaveBeenCalled()
  })

  it('updates the latest submitted review while analysis is pending instead of appending another attempt', async () => {
    const analysis = createPendingAnalysis()
    const startTime = Date.now()
    const nowSpy = vi.spyOn(Date, 'now').mockReturnValue(startTime)
    saveReview.mockResolvedValueOnce(
      createSavedResult({ latestAttempt: { elapsedSeconds: 95 } }),
    )
    overrideReview.mockResolvedValueOnce(
      createSavedResult({
        latestAttempt: {
          rating: 'again',
          elapsedSeconds: 95,
          isCorrect: false,
        },
      }),
    )
    const { result } = await renderReadySession({
      aiAssessmentEnabled: true,
      aiAssessmentAvailable: true,
    })
    act(() => result.current.actions.startTimer())
    nowSpy.mockReturnValue(startTime + 95_000)
    emitCompleteAnalysisSubmission()
    await expectPendingAnalysis(result)
    await runOverlayAction(result.current.actions.submitReview)
    act(() => result.current.actions.selectRating('again'))
    await runOverlayAction(result.current.actions.updateReview)

    expect(latestSavedReviewRequest()).not.toHaveProperty('log')
    expect(overrideReview.mock.calls[0]?.[0]).toMatchObject({
      surface: 'content-script',
      problemSlug: 'two-sum',
      rating: 'again',
      elapsedSeconds: 95,
      isCorrect: false,
    })
    expect(result.current.aiAnalysis.status).toBe('pending')
    await completePendingAnalysis(analysis, result)
    expect(saveReview).toHaveBeenCalledOnce()
    expect(overrideReview).toHaveBeenCalledOnce()
    expect(result.current.overlay.submittedSession).toMatchObject({
      rating: 'again',
      elapsedSeconds: 95,
      isCorrect: false,
      lockReason: null,
    })
    expect(result.current.overlay.selectedRating).toBe('again')
    expect(result.current.overlay.reviewStatus).toBe('submitted-clean')
    expect(result.current.timer).toMatchObject({
      status: 'locked',
      elapsedSeconds: 95,
    })
    expect(result.current.overlay.nextStep.value).toEqual(nextStep)
  })

  it.each(['collapse', 'dock'] as const)(
    'does not write historical logs when using %s',
    async (action) => {
      const { result } = await renderReadySession({
        practice: createPracticeDetails({
          currentLog: { ...emptyPracticeLog, notes: 'Keep this saved note.' },
        }),
      })
      act(() => {
        result.current.actions[action]()
      })
      await flushEffects()
      expect(
        vi
          .mocked(sendMessage)
          .mock.calls.filter(
            ([method]) =>
              method !== 'app.getShellData' &&
              method !== 'genai.getHintConnection' &&
              method !== 'notes.getSubmissionCaptureScope',
          ),
      ).toHaveLength(0)
      expect(saveReview).not.toHaveBeenCalled()
      expect(result.current.context?.practice).not.toHaveProperty('currentLog')
    },
  )

  it('asks the background service worker to open dashboard settings', async () => {
    const openSpy = vi.spyOn(window, 'open').mockReturnValue(null)
    const { result } = await renderReadySession()

    act(() => {
      result.current.actions.openSettings()
    })

    expect(openDashboardViaRuntime).toHaveBeenCalledWith('settings')
    expect(openSpy).not.toHaveBeenCalled()
    expect(result.current.overlay.feedback).toBeNull()
  })

  it('opens the selected submission in Dashboard and reports navigation failures in Notes', async () => {
    const { result } = await renderReadySession()
    const open = vi.mocked(openDashboardViaRuntime)
    open.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('offline'))

    act(() => {
      result.current.actions.expand()
      result.current.actions.selectExpandedTab('notes')
    })
    act(() => result.current.notes?.onOpenSubmission?.('submission-1'))

    expect(open).toHaveBeenCalledWith({
      kind: 'problem',
      problemSlug: 'two-sum',
      view: 'history',
      submissionId: 'submission-1',
    })

    act(() => result.current.notes?.onOpenDetails?.())

    await waitFor(() =>
      expect(result.current.notes?.navigationError).toBe(
        'Could not open problem details. Try again.',
      ),
    )
  })

  it('refreshes live overlay context after cross-surface cache invalidation', async () => {
    const mark = vi.spyOn(performance, 'mark')
    mark.mockClear()
    const { queryClient, result } = await renderReadySession()
    const readyMarks = () =>
      mark.mock.calls.filter(
        ([name]) => name === 'cognipace.overlay.context-ready',
      )
    expect(readyMarks()).toHaveLength(1)
    loadOverlayData.mockResolvedValueOnce(
      createOverlayData({ timing: { strictTiming: true } }),
    )

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.appShell.all,
      })
    })

    await waitFor(() => {
      expect(result.current.context?.timing.strictTiming).toBe(true)
    })
    expect(loadOverlayData).toHaveBeenLastCalledWith('two-sum')
    expect(readyMarks()).toHaveLength(1)
  })

  it('sends captured topic labels when syncing the LeetCode page', async () => {
    renderOverlaySession()

    emitPageReady()

    await waitFor(() =>
      expect(upsertProblemFromPageViaRuntime).toHaveBeenCalledWith(
        expect.objectContaining({
          topicLabels: ['Array'],
        }),
      ),
    )
  })

  it('finishes page upsert timing before a valid context becomes ready', async () => {
    const measure = vi.spyOn(performance, 'measure')
    const mark = vi.spyOn(performance, 'mark')
    const pending = createDeferred<typeof problemRecord>()
    vi.mocked(upsertProblemFromPageViaRuntime).mockReturnValue(pending.promise)
    const { result } = renderOverlaySession()

    emitPageReady()
    expect(measure).not.toHaveBeenCalledWith(
      'cognipace.overlay.page.upsert',
      expect.any(Object),
    )
    expect(mark).not.toHaveBeenCalledWith('cognipace.overlay.context-ready')

    await act(async () => {
      pending.resolve(problemRecord)
      await pending.promise
    })
    await waitFor(() => expect(result.current.context?.problem).toBeTruthy())
    expect(measure).toHaveBeenCalledWith(
      'cognipace.overlay.page.upsert',
      expect.any(Object),
    )
    expect(mark).toHaveBeenCalledWith('cognipace.overlay.context-ready')
  })

  it.each([
    {
      outcome: 'result',
      finishSave: (deferred: DeferredReviewResult) =>
        deferred.resolve(createSavedResult()),
    },
    {
      outcome: 'error',
      finishSave: (deferred: DeferredReviewResult) =>
        deferred.reject(new Error('Old save failed.')),
    },
  ] as const)(
    'ignores an in-flight submit $outcome after page navigation',
    async ({ finishSave }) => {
      const deferredSave = createDeferred<PracticeReviewCommandResult>()
      saveReview.mockReturnValueOnce(deferredSave.promise)
      const { result } = await renderReadySession()

      let savePromise!: Promise<void>
      act(() => {
        savePromise = result.current.actions.submitReview()
      })
      expect(saveReview).toHaveBeenCalledOnce()
      emitNextPage()
      await act(async () => {
        finishSave(deferredSave)
        await savePromise
      })

      expect(result.current.status).toBe('reading-page')
      expect(result.current.overlay.submittedSession).toBeNull()
      expect(loadOverlayData).toHaveBeenCalledTimes(1)
    },
  )

  it('runs one scored report for a full matching attempt without preselecting a rating', async () => {
    const { result } = await renderReadySession({
      aiAssessmentEnabled: true,
      aiAssessmentAvailable: true,
    })
    act(() => result.current.actions.selectRating('easy'))
    emitCompleteAnalysisSubmission()
    await waitFor(() => expect(result.current.aiAnalysis.status).toBe('ready'))
    const request = analyze.mock.calls[0]![0]
    const capture = makeCompleteCapture()
    expect(request).toMatchObject({
      attemptId: capture.submissionAttempt.attemptId,
      submissionId: capture.submissionResult.submissionId,
      problemSlug: 'two-sum',
      submission: { code: capture.submissionResult.resultCodeSnapshot.code },
      problem: { followUps: capture.problemContent.followUps },
    })
    expect(result.current.overlay.selectedRating).toBe('easy')
    expect(
      vi
        .mocked(sendMessage)
        .mock.calls.filter(
          ([method]) =>
            method !== 'app.getShellData' &&
            method !== 'genai.getHintConnection' &&
            method !== 'notes.getSubmissionCaptureScope',
        ),
    ).toHaveLength(0)
    for (const action of ['expand', 'collapse', 'dock', 'restore'] as const) {
      act(() => result.current.actions[action]())
      await flushEffects()
      expect(result.current.aiAnalysis.status).toBe('ready')
    }
    for (const tab of ['ai', 'notes', 'solve', 'ai'] as const) {
      act(() => result.current.actions.selectExpandedTab(tab))
      await flushEffects()
      expect(result.current.aiAnalysis.status).toBe('ready')
    }
    expect(analyze).toHaveBeenCalledOnce()
    expect(result.current.overlay.selectedRating).toBe('easy')
  })

  it('exposes Retry for the same pinned attempt with a new request identity', async () => {
    const { result } = await renderReadySession({
      aiAssessmentEnabled: true,
      aiAssessmentAvailable: true,
    })
    emitCompleteAnalysisSubmission()
    await waitFor(() => expect(result.current.aiAnalysis.status).toBe('ready'))
    const first = analyze.mock.calls[0]![0]
    act(() => result.current.retryAiAnalysis())
    await waitFor(() => expect(analyze).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.aiAnalysis.status).toBe('ready'))
    const second = analyze.mock.calls[1]![0]
    expect(second.requestId).not.toBe(first.requestId)
    expect(second.attemptId).toBe(first.attemptId)
    expect(second.submissionId).toBe(first.submissionId)
    expect(remote.readProblemContent).toHaveBeenCalledOnce()
  })

  it('keeps disabled analysis separate from provider availability', async () => {
    const { result } = await renderReadySession({
      aiAssessmentEnabled: false,
      aiAssessmentAvailable: true,
    })
    emitCompleteAnalysisSubmission()
    await flushEffects()
    expect(result.current.aiAnalysis.status).toBe('disabled')
    expect(analyze).not.toHaveBeenCalled()
  })

  it.each(['restart', 'navigation'] as const)(
    'clears ready analysis on %s',
    async (action) => {
      const { result } = await renderReadySession({
        aiAssessmentEnabled: true,
        aiAssessmentAvailable: true,
        autoDetectSolved: true,
      })
      emitCompleteAnalysisSubmission()
      await waitFor(() =>
        expect(result.current.aiAnalysis.status).toBe('ready'),
      )
      if (action === 'restart') {
        // Auto-detection must finish the durable save before restarting is allowed.
        await waitFor(() =>
          expect(result.current.overlay.reviewStatus).toBe('submitted-clean'),
        )
        act(() => result.current.actions.restartLocalSession())
      } else emitNextPage()
      expect(result.current.aiAnalysis.status).toBe(
        action === 'restart' ? 'idle' : 'disabled',
      )
    },
  )

  it.each(['network', 'persistence-pending'] as const)(
    'retries a frozen %s command after Settings refetch without success feedback',
    async (failure) => {
      if (failure === 'network')
        saveReview.mockRejectedValueOnce(new Error('Acknowledgement lost.'))
      else
        saveReview.mockResolvedValueOnce({
          ...createSavedResult(),
          status: 'persistence-pending',
        })
      const { result, queryClient } = await renderReadySession()
      await runOverlayAction(result.current.actions.submitReview)
      const frozen = structuredClone(latestSavedReviewRequest())
      expect(result.current.overlay.submittedSession).toBeNull()
      expect(result.current.timer.status).not.toBe('locked')
      expect(result.current.overlay.nextStep.status).toBe('hidden')
      expect(result.current.overlay.acceptedCommand).not.toBeNull()
      act(() => {
        result.current.actions.selectRating('easy')
        result.current.actions.restartLocalSession()
      })
      expect(result.current.overlay.selectedRating).toBe('good')
      loadOverlayData.mockResolvedValue(
        createOverlayData({ timing: { strictTiming: true } }),
      )
      await act(async () => {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.appShell.all,
        })
      })
      await runOverlayAction(result.current.actions.retryReview)
      expect(saveReview.mock.calls[1]![0]).toEqual(frozen)
      expect(result.current.overlay.submittedSession?.rating).toBe('good')
      expect(result.current.overlay.acceptedCommand).toBeNull()
    },
  )

  it('guards same-tick double click and watcher overlap before the first await', async () => {
    const pending = createDeferred<PracticeReviewCommandResult>()
    saveReview.mockReturnValueOnce(pending.promise)
    const { result } = await renderReadySession()
    let first!: Promise<void>
    act(() => {
      first = result.current.actions.submitReview()
      void result.current.actions.submitReview()
      void result.current.actions.saveLeetCodeSubmissionResult(
        createSubmissionResult(),
      )
    })
    expect(saveReview).toHaveBeenCalledOnce()
    await act(async () => {
      pending.resolve(createSavedResult())
      await first
    })
  })

  it('pins acknowledged target and rating across later two-tab reviews and refuses stale Update without losing the draft', async () => {
    const { result, queryClient } = await renderReadySession()
    await runOverlayAction(result.current.actions.submitReview)
    const original = result.current.overlay.submittedSession
    const later = createSavedPracticeDetails({
      latestAttempt: {
        id: 'attempt-other-tab',
        rating: 'easy',
        reviewedAt: '2026-01-02T10:00:00.000Z',
      },
    })
    loadOverlayData.mockResolvedValue(createOverlayData({ practice: later }))
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.appShell.all })
    })
    expect(result.current.overlay.submittedSession).toEqual(original)
    expect(result.current.overlay.selectedRating).toBe('good')
    act(() => result.current.actions.selectRating('hard'))
    overrideReview.mockResolvedValueOnce({
      status: 'conflict',
      reason: 'stale-review',
      message: 'Another review was saved. Restart to begin a new review.',
      current: later,
    })
    await runOverlayAction(result.current.actions.updateReview)
    expect(overrideReview.mock.calls[0]![0]).toMatchObject({
      targetAttemptId: 'attempt-1',
      expectedRevision: 0,
      reviewedAt: original!.reviewedAt,
      rating: 'hard',
    })
    expect(result.current.overlay.selectedRating).toBe('hard')
    expect(result.current.overlay.submittedSession).toEqual(original)
    expect(result.current.overlay.acceptedCommand).toBeNull()
    expect(result.current.overlay.reviewStatus).toBe('submitted-dirty')
  })

  it('uses post-bootstrap generation for Update while retaining acknowledged event identity', async () => {
    const { result } = await renderReadySession()
    await runOverlayAction(result.current.actions.submitReview)
    expect(
      latestSavedReviewRequest().generation.problemGenerationToken,
    ).toBeNull()
    act(() => result.current.actions.selectRating('hard'))
    await runOverlayAction(result.current.actions.updateReview)
    expect(overrideReview.mock.calls[0]![0]).toMatchObject({
      generation: {
        localGenerationToken: 'local-1',
        problemGenerationToken: 'problem-1',
      },
      targetAttemptId: 'attempt-1',
      expectedRevision: 0,
      reviewedAt: '2026-01-01T10:00:00.000Z',
    })
  })

  it('keeps the acknowledged generation when restore refetch retains the same target identity and revision', async () => {
    const { result, queryClient } = await renderReadySession()
    await runOverlayAction(result.current.actions.submitReview)
    const original = result.current.overlay.submittedSession!
    const restored = createSavedPracticeDetails()
    restored.generation = {
      localGenerationToken: 'local-restored',
      problemGenerationToken: 'problem-restored',
    }
    loadOverlayData.mockResolvedValue(createOverlayData({ practice: restored }))
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.appShell.all })
    })
    act(() => result.current.actions.selectRating('hard'))
    overrideReview.mockResolvedValueOnce({
      status: 'conflict',
      reason: 'stale-generation',
      message: 'Practice was replaced. Restart for a new review.',
      current: restored,
    })
    await runOverlayAction(result.current.actions.updateReview)
    expect(overrideReview.mock.calls[0]![0]).toMatchObject({
      generation: original.generation,
      targetAttemptId: original.reviewAttemptId,
      expectedRevision: original.revision,
      reviewedAt: original.reviewedAt,
    })
    expect(result.current.overlay.submittedSession).toEqual(original)
    expect(result.current.overlay.selectedRating).toBe('hard')
  })

  it('retries an Update with its original target, revision, time and manual evidence', async () => {
    const { result } = await renderReadySession()
    await runOverlayAction(result.current.actions.submitReview)
    act(() => result.current.actions.selectRating('hard'))
    overrideReview.mockRejectedValueOnce(
      new Error('Update acknowledgement lost.'),
    )
    const corrected = createSavedResult({ latestAttempt: { rating: 'hard' } })
    corrected.acknowledgement.operation = 'update'
    corrected.acknowledgement.revision = 1
    overrideReview.mockResolvedValueOnce(corrected)
    await runOverlayAction(result.current.actions.updateReview)
    const frozen = structuredClone(overrideReview.mock.calls[0]![0])
    expect(result.current.overlay.commandStatus).toBe('error')
    expect(result.current.overlay.nextStep.status).toBe('hidden')
    act(() => result.current.actions.selectRating('easy'))
    await runOverlayAction(result.current.actions.retryReview)
    expect(overrideReview.mock.calls[1]![0]).toEqual(frozen)
    expect(frozen.assessmentEvidence).toMatchObject({
      source: 'manual',
      policyVersion: null,
      finalRating: 'hard',
    })
    expect(result.current.overlay.submittedSession).toMatchObject({
      reviewAttemptId: 'attempt-1',
      revision: 1,
      rating: 'hard',
      reviewedAt: frozen.reviewedAt,
    })
  })

  it('uses original acknowledgement and frozen timing when pending retry returns a later current review', async () => {
    saveReview.mockResolvedValueOnce({
      ...createSavedResult(),
      status: 'persistence-pending',
    })
    const { result, queryClient } = await renderReadySession()
    await runOverlayAction(result.current.actions.submitReview)
    const later = createSavedPracticeDetails({
      latestAttempt: { id: 'later-event', rating: 'easy', elapsedSeconds: 777 },
    })
    loadOverlayData.mockResolvedValue(createOverlayData({ practice: later }))
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.appShell.all })
    })
    expect(result.current.overlay.submittedSession).toBeNull()
    expect(result.current.overlay.selectedRating).toBe('good')
    saveReview.mockResolvedValueOnce({ ...createSavedResult(), current: later })
    await runOverlayAction(result.current.actions.retryReview)
    expect(result.current.overlay.submittedSession).toMatchObject({
      reviewAttemptId: 'attempt-1',
      rating: 'good',
      elapsedSeconds: null,
      isCorrect: true,
    })
    act(() => result.current.actions.selectRating('hard'))
    await runOverlayAction(result.current.actions.updateReview)
    expect(overrideReview.mock.calls[0]![0].targetAttemptId).toBe('attempt-1')
  })

  it.each(['local', 'problem'] as const)(
    'ends a stale %s generation retry after reset without applying saved feedback or discarding the draft',
    async (scope) => {
      saveReview.mockRejectedValueOnce(new Error('Transport failed.'))
      const { result } = await renderReadySession()
      act(() => result.current.actions.selectRating('hard'))
      await runOverlayAction(result.current.actions.submitReview)
      const accepted = structuredClone(latestSavedReviewRequest())
      const reset = createPracticeDetails({
        generation: {
          localGenerationToken: scope === 'local' ? 'local-reset' : 'local-1',
          problemGenerationToken: 'problem-reset',
        },
      })
      saveReview.mockResolvedValueOnce({
        status: 'conflict',
        reason: 'stale-generation',
        message: 'Practice was reset. Restart for a new review.',
        current: reset,
      })
      await runOverlayAction(result.current.actions.retryReview)
      expect(saveReview.mock.calls[1]![0]).toEqual(accepted)
      expect(result.current.overlay.acceptedCommand).toBeNull()
      expect(result.current.overlay.submittedSession).toBeNull()
      expect(result.current.overlay.selectedRating).toBe('hard')
      expect(result.current.timer.status).not.toBe('locked')
      act(() => result.current.actions.restartLocalSession())
      expect(result.current.overlay.reviewStatus).toBe('draft')
    },
  )

  it('does not let an old request response or finally clobber a newer problem command', async () => {
    const old = createDeferred<PracticeReviewCommandResult>()
    const fresh = createDeferred<PracticeReviewCommandResult>()
    saveReview
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(fresh.promise)
    const { result } = await renderReadySession()
    let oldSave!: Promise<void>
    act(() => {
      oldSave = result.current.actions.submitReview()
    })
    emitNextPage()
    const nextLocation = {
      ...problemLocation,
      slug: 'add-two-numbers',
      url: 'https://leetcode.com/problems/add-two-numbers/',
    }
    loadOverlayData.mockResolvedValue(
      createOverlayData({
        overlay: {
          problem: { ...overlayProblem, problemSlug: 'add-two-numbers' },
          practice: {
            ...createPracticeDetails(),
            problemSlug: 'add-two-numbers',
          },
        },
      }),
    )
    act(() => {
      leetcodeMockState.onEvent?.({
        type: 'page-ready',
        location: nextLocation,
        snapshot: {
          location: nextLocation,
          title: 'Add Two Numbers',
          frontendId: '2',
          difficulty: 'Easy',
          isPremium: false,
          topics: [],
          isReady: true,
          capturedAt: 2,
        },
        metadata: {
          ...problemMetadata,
          location: nextLocation,
          title: 'Add Two Numbers',
        },
        pageReadyAt: Date.now(),
      })
    })
    await waitFor(() =>
      expect(result.current.overlay.activeProblemSlug).toBe('add-two-numbers'),
    )
    let freshSave!: Promise<void>
    act(() => {
      freshSave = result.current.actions.submitReview()
    })
    const freshCommand = result.current.overlay.acceptedCommand
    await act(async () => {
      old.resolve(createSavedResult())
      await oldSave
    })
    expect(result.current.overlay.acceptedCommand).toBe(freshCommand)
    expect(result.current.overlay.submittedSession).toBeNull()
    act(() => {
      void result.current.actions.retryReview()
      void result.current.actions.submitReview()
    })
    expect(saveReview).toHaveBeenCalledTimes(2)
    const saved = createSavedResult()
    saved.acknowledgement.problemSlug = 'add-two-numbers'
    saved.current.problemSlug = 'add-two-numbers'
    await act(async () => {
      fresh.resolve(saved)
      await freshSave
    })
    expect(result.current.overlay.activeProblemSlug).toBe('add-two-numbers')
    expect(result.current.overlay.reviewStatus).toBe('submitted-clean')
  })

  it('keeps explicit Restart as a new draft after unrelated refetch of the previous review', async () => {
    const { result, queryClient } = await renderReadySession()
    await runOverlayAction(result.current.actions.submitReview)
    act(() => result.current.actions.restartLocalSession())
    act(() => result.current.actions.selectRating('hard'))
    loadOverlayData.mockResolvedValue(
      createOverlayData({ practice: createSavedPracticeDetails() }),
    )
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.appShell.all })
    })
    expect(result.current.overlay.submittedSession).toBeNull()
    expect(result.current.overlay.selectedRating).toBe('hard')
    expect(result.current.overlay.reviewStatus).toBe('draft')
    await runOverlayAction(result.current.actions.submitReview)
    expect(saveReview).toHaveBeenCalledTimes(2)
    expect(overrideReview).not.toHaveBeenCalled()
    expect(saveReview.mock.calls[1]![0].commandId).not.toBe(
      saveReview.mock.calls[0]![0].commandId,
    )
  })

  it('allows a new review after durable acknowledgement while ignoring the restarted session old next-step request', async () => {
    const pendingContext = createDeferred<OverlayAppShellData>()
    const { result } = await renderReadySession()
    loadOverlayData.mockReturnValueOnce(pendingContext.promise)
    let first!: Promise<void>
    act(() => {
      first = result.current.actions.submitReview()
    })
    await waitFor(() =>
      expect(result.current.overlay.reviewStatus).toBe('submitted-clean'),
    )
    act(() => result.current.actions.restartLocalSession())
    expect(result.current.overlay.nextStep.status).toBe('hidden')
    let second!: Promise<void>
    act(() => {
      second = result.current.actions.submitReview()
    })
    expect(saveReview).toHaveBeenCalledTimes(2)
    await act(async () => {
      pendingContext.resolve(createOverlayData())
      await first
      await second
    })
    expect(result.current.overlay.reviewStatus).toBe('submitted-clean')
  })

  it('generates code explicitly from the assessed pin, reuses it through local save and update, and keeps writes manual', async () => {
    const { result } = await renderReadySession({
      aiAssessmentEnabled: true,
      aiAssessmentAvailable: true,
    })
    emitCompleteAnalysisSubmission()
    await waitFor(() => expect(result.current.aiAnalysis.status).toBe('ready'))
    const generate = vi.mocked(generateLeetCodeImplementationViaRuntime)
    expect(generate).not.toHaveBeenCalled()
    await act(async () => {
      result.current.generateAiImplementation()
      result.current.generateAiImplementation()
      await Promise.resolve()
    })
    await waitFor(() =>
      expect(result.current.aiImplementation.status).toBe('ready'),
    )
    expect(generate).toHaveBeenCalledTimes(1)
    expect(generate.mock.calls[0]![0].assessment).toEqual(
      analyze.mock.calls[0]![0],
    )
    expect(saveReview).not.toHaveBeenCalled()
    expect(overrideReview).not.toHaveBeenCalled()
    await runOverlayAction(result.current.actions.submitReview)
    act(() => result.current.actions.selectRating('hard'))
    await runOverlayAction(result.current.actions.updateReview)
    expect(result.current.aiAnalysis.status).toBe('ready')
    expect(result.current.aiImplementation.status).toBe('ready')
    await act(async () => {
      result.current.generateAiImplementation()
      await Promise.resolve()
    })
    expect(generate).toHaveBeenCalledTimes(1)
    expect(analyze).toHaveBeenCalledTimes(1)
    for (const payload of [
      latestSavedReviewRequest(),
      overrideReview.mock.calls[0]![0],
    ]) {
      expect(JSON.stringify(payload)).not.toContain(
        makeValidAnalysis().suggestedImplementation!.code,
      )
      expect(payload).not.toHaveProperty('implementation')
    }
  })

  it('excludes a ready AI report from both save and update payloads', async () => {
    const { result } = await renderReadySession({
      aiAssessmentEnabled: true,
      aiAssessmentAvailable: true,
    })
    emitCompleteAnalysisSubmission()
    await waitFor(() => expect(result.current.aiAnalysis.status).toBe('ready'))
    await runOverlayAction(result.current.actions.submitReview)
    act(() => result.current.actions.selectRating('hard'))
    await runOverlayAction(result.current.actions.updateReview)
    expect(overrideReview).toHaveBeenCalledOnce()
    for (const payload of [
      latestSavedReviewRequest(),
      overrideReview.mock.calls[0]![0],
    ]) {
      expect(JSON.stringify(payload)).not.toContain(AI_PROBE_SUMMARY)
      expect(payload).not.toHaveProperty('log')
    }
  })
})

type RenderedOverlaySession = ReturnType<typeof renderOverlaySession>
type DeferredReviewResult = ReturnType<
  typeof createDeferred<PracticeReviewCommandResult>
>

async function renderReadySession(
  options: Parameters<typeof createOverlayData>[0] = {},
): Promise<RenderedOverlaySession> {
  if (Object.keys(options).length)
    loadOverlayData.mockResolvedValue(createOverlayData(options))

  const session = renderOverlaySession()

  emitPageReady()
  await waitFor(() =>
    expect(session.result.current).toMatchObject({
      status: 'ready',
      overlay: { activeProblemSlug: 'two-sum' },
    }),
  )

  return session
}

function createPendingAnalysis() {
  const analysis = createDeferred<AnalyzeLeetCodeSubmissionResponse>()
  analyze.mockReturnValueOnce(analysis.promise)
  return analysis
}

async function expectPendingAnalysis(result: RenderedOverlaySession['result']) {
  await waitFor(() => expect(analyze).toHaveBeenCalledOnce())
  expect(result.current.aiAnalysis.status).toBe('pending')
}

async function completePendingAnalysis(
  analysis: ReturnType<typeof createPendingAnalysis>,
  result: RenderedOverlaySession['result'],
) {
  const request = analyze.mock.calls[0]![0]
  act(() => {
    analysis.resolve({
      status: 'ready',
      ...analysisIdentity(request),
      report: makeValidFeedback(),
      providerMetadata: {
        provider: 'openai',
        model: 'fixture',
        durationMs: 10,
      },
    })
  })
  await waitFor(() => expect(result.current.aiAnalysis.status).toBe('ready'))
}

function runOverlayAction(action: () => Promise<void>) {
  return act(async () => {
    await action()
  })
}

function flushEffects() {
  return act(async () => {
    await Promise.resolve()
  })
}

function latestSavedReviewRequest() {
  expect(saveReview).toHaveBeenCalled()
  return saveReview.mock.calls.at(-1)![0]
}

function emitCompleteProblemContent() {
  act(() =>
    leetcodeMockState.onEvent?.({
      type: 'problem-content-updated',
      location: problemLocation,
      content: makeCompleteCapture().problemContent,
    }),
  )
}

function emitNextPage() {
  emitPageChanged({
    ...problemLocation,
    slug: 'add-two-numbers',
    url: 'https://leetcode.com/problems/add-two-numbers/',
  })
}

function renderOverlaySession() {
  const { queryClient, wrapper } = createQueryTestHarness()

  return {
    ...renderHook(() => useLeetCodeOverlaySession(), {
      wrapper,
    }),
    queryClient,
  }
}

function emitPageReady() {
  act(() => {
    leetcodeMockState.onEvent?.({
      type: 'page-ready',
      location: problemLocation,
      snapshot: {
        location: problemLocation,
        title: problemMetadata.title,
        frontendId: problemMetadata.frontendId,
        difficulty: problemMetadata.difficulty,
        isPremium: problemMetadata.isPremium,
        topics: problemMetadata.topics,
        isReady: true,
        capturedAt: problemMetadata.capturedAt,
      },
      metadata: problemMetadata,
      pageReadyAt: Date.now(),
    })
  })
}

function emitPageChanged(location: LeetCodeProblemLocation) {
  act(() => {
    leetcodeMockState.onEvent?.({
      type: 'page-changed',
      location,
      previousLocation: problemLocation,
      changedAt: Date.now(),
    })
  })
}

function emitSubmissionResult(result = createSubmissionResult()) {
  act(() => {
    const event = {
      type: 'submission-result-updated',
      result,
    } satisfies Extract<
      LeetCodePageEvent,
      { type: 'submission-result-updated' }
    >

    leetcodeMockState.onEvent?.(event)
  })
}

function emitCompleteAnalysisSubmission(
  submissionResult?: LeetCodeSubmissionResult,
) {
  const capture = makeCompleteCapture()
  act(() => {
    leetcodeMockState.onEvent?.({
      type: 'problem-content-updated',
      location: capture.location,
      content: capture.problemContent,
    })
    leetcodeMockState.onEvent?.({
      type: 'submission-started',
      attempt: capture.submissionAttempt,
    })
    leetcodeMockState.onEvent?.({
      type: 'submission-result-updated',
      result: submissionResult ?? capture.submissionResult,
    })
  })
}

function createOverlayData(options?: {
  autoDetectSolved?: boolean
  aiAssessmentEnabled?: boolean
  aiAssessmentAvailable?: boolean
  overlay?: Partial<OverlayAppShellData['overlay']>
  practice?: OverlayAppShellData['overlay']['practice']
  timing?: Partial<OverlayAppShellData['overlay']['timing']>
}): OverlayAppShellData {
  return {
    generatedAt: '2026-01-01T10:00:00.000Z',
    surface: 'overlay',
    overlay: {
      appearance: {
        themeMode: 'system',
      },
      automation: {
        autoDetectSolved: options?.autoDetectSolved ?? false,
      },
      problem: overlayProblem,
      practice: toPracticeDisplaySummary(
        options?.practice ?? createPracticeDetails(),
      ),
      timing: {
        ...defaultTiming,
        ...options?.timing,
      },
      nextStep,
      aiAssessmentEnabled: options?.aiAssessmentEnabled ?? false,
      aiAssessmentAvailable: options?.aiAssessmentAvailable ?? false,
      ...options?.overlay,
    },
  }
}

function toPracticeDisplaySummary(
  details: NonNullable<OverlayAppShellData['overlay']['practice']>,
) {
  return {
    problemSlug: details.problemSlug,
    phase: details.phase,
    isStarted: details.isStarted,
    isDue: details.isDue,
    isOverdue: details.isOverdue,
    dueAt: details.dueAt,
    lastReviewedAt: details.lastReviewedAt,
    generation: details.generation,
    latestAttempt: details.latestAttempt
      ? {
          id: details.latestAttempt.id,
          rating: details.latestAttempt.rating,
          isCorrect: details.latestAttempt.isCorrect,
          elapsedSeconds: details.latestAttempt.elapsedSeconds,
          reviewedAt: details.latestAttempt.reviewedAt,
        }
      : null,
    practice: details.practice
      ? {
          lastRating: details.practice.lastRating,
          bestElapsedSeconds: details.practice.bestElapsedSeconds,
        }
      : null,
  }
}

function createSubmissionResult(
  overrides: Partial<LeetCodeSubmissionResult> = {},
): LeetCodeSubmissionResult {
  return {
    ...makeCompleteCapture().submissionResult,
    checkedAt: Date.now(),
    ...overrides,
  }
}

type PracticeAttempt = NonNullable<SerializedPracticeDetails['latestAttempt']>

function createPracticeDetails(
  overrides: Partial<SerializedPracticeDetails> = {},
): SerializedPracticeDetails {
  return {
    problemSlug: 'two-sum',
    cardId: 'fsrs:two-sum',
    status: 'new',
    isSuspended: false,
    phase: 'new',
    isStarted: false,
    isDue: false,
    isOverdue: false,
    overdueDays: 0,
    dueAt: null,
    eligibleOn: null,
    lastReviewedAt: null,
    retrievability: null,
    stability: null,
    difficulty: null,
    scheduledDays: null,
    lapses: 0,
    reviewCount: 0,
    reviewHistory: [],
    practice: null,
    card: null,
    currentLog: emptyPracticeLog,
    recentAttempts: [],
    latestAttempt: null,
    canOverrideLatestReview: false,
    generation: {
      localGenerationToken: 'local-1',
      problemGenerationToken: null,
    },
    latestReview: null,
    ...overrides,
  }
}

function createSavedPracticeDetails(options?: {
  latestAttempt?: Partial<PracticeAttempt>
}): SerializedPracticeDetails {
  const latestAttempt = createPracticeAttempt(options?.latestAttempt)

  return createPracticeDetails({
    status: 'learning',
    phase: 'learning',
    dueAt: '2026-01-02T10:00:00.000Z',
    lastReviewedAt: latestAttempt.reviewedAt,
    reviewCount: 1,
    difficulty: 5,
    stability: 1,
    scheduledDays: 1,
    isStarted: true,
    retrievability: 1,
    practice: {
      status: 'learning',
      lastReviewedAt: latestAttempt.reviewedAt,
      attemptCount: 1,
      solvedCount: latestAttempt.isCorrect ? 1 : 0,
      isSuspended: false,
      lastRating: latestAttempt.rating,
      lastElapsedSeconds: latestAttempt.elapsedSeconds,
      bestElapsedSeconds: latestAttempt.elapsedSeconds,
      log: latestAttempt.log,
    },
    currentLog: latestAttempt.log,
    recentAttempts: [latestAttempt],
    latestAttempt,
    canOverrideLatestReview: true,
    generation: {
      localGenerationToken: 'local-1',
      problemGenerationToken: 'problem-1',
    },
    latestReview: {
      reviewAttemptId: latestAttempt.id,
      applicationSequence: 1,
      revision: 0,
      reviewedAt: latestAttempt.reviewedAt,
    },
  })
}

function createPracticeAttempt(
  overrides: Partial<PracticeAttempt> = {},
): PracticeAttempt {
  return {
    id: 'attempt-1',
    problemSlug: 'two-sum',
    cardId: 'fsrs:two-sum',
    rating: 'good',
    reviewMode: 'leetcode',
    reviewedAt: '2026-01-01T10:00:00.000Z',
    elapsedSeconds: null,
    isCorrect: true,
    log: emptyPracticeLog,
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-01T10:00:00.000Z',
    ...overrides,
  }
}

function createDeferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((resolver, rejecter) => {
    resolve = resolver
    reject = rejecter
  })

  return {
    promise,
    reject,
    resolve,
  }
}

const problemRecord = {
  slug: overlayProblem.problemSlug,
  title: overlayProblem.title,
  difficulty: overlayProblem.difficulty,
  isPremium: overlayProblem.isPremium,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
} as const

const emptyPracticeLog = {
  interviewPattern: null,
  timeComplexity: null,
  spaceComplexity: null,
  languages: null,
  notes: null,
} satisfies SerializedPracticeDetails['currentLog']

function createSavedResult(
  options?: Parameters<typeof createSavedPracticeDetails>[0],
): Extract<
  PracticeReviewCommandResult,
  { status: 'saved' | 'persistence-pending' }
> {
  const current = createSavedPracticeDetails(options)
  const attempt = current.latestAttempt!
  return {
    status: 'saved',
    current: toPracticeDisplaySummary(current),
    acknowledgement: {
      schemaVersion: 1,
      operation: 'save',
      problemSlug: current.problemSlug,
      cardId: current.cardId,
      reviewAttemptId: attempt.id,
      applicationSequence: 1,
      revision: 0,
      rating: attempt.rating,
      reviewedAt: attempt.reviewedAt,
      dueAt: current.dueAt!,
      status: current.status,
      schedulingEvidenceKind: 'unknown',
      schedulerProfileId: null,
      fsrsReviewLog: null,
      card: {
        dueAt: current.dueAt!,
        stability: 1,
        difficulty: 5,
        elapsedDays: 0,
        scheduledDays: 1,
        learningSteps: 0,
        reps: 1,
        lapses: 0,
        state: 'learning',
        lastReviewAt: attempt.reviewedAt,
      },
    },
  }
}
