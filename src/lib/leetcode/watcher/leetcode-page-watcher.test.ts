import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'

import type {
  LeetCodePageEvent,
  LeetCodeSubmissionResultRemoteResponse,
  LeetCodeSubmissionPollingDebug,
} from '../index'
import type { LeetCodeSubmissionResultRemoteRequest } from '../remote/leetcode-remote-client'
import {
  createLeetCodeSubmissionApiFixtureFetcher,
  leetcodeAcceptedSubmissionApiFixture,
  leetcodePendingSubmissionApiFixture,
} from '../testing/submission-result-fixtures'
import { createLeetCodeProblemContentFingerprint } from '../content/content-fingerprint'
import { createLeetCodeFetchRemoteClient } from '../remote/leetcode-fetch-remote-client'
import { createLeetCodePageWatcher } from './leetcode-page-watcher'

type ReadSubmissionResult = (
  request: LeetCodeSubmissionResultRemoteRequest,
) => Promise<LeetCodeSubmissionResultRemoteResponse>

type PageWatcherOptions = Parameters<typeof createLeetCodePageWatcher>[0]
type PageWatcherTestOptions = Omit<Partial<PageWatcherOptions>, 'onEvent'>

const problemUrl = 'https://leetcode.com/problems/two-sum/'
const problemLocation = {
  slug: 'two-sum',
  url: problemUrl,
  host: 'leetcode.com',
}

describe('createLeetCodePageWatcher', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('notifies consumers when an SPA leaves a problem without unmounting the watcher', () => {
    let currentUrl = problemUrl
    const onProblemDeparture = vi.fn()
    const { watcher } = createWatcherTestHarness({
      getCurrentUrl: () => currentUrl,
      onProblemDeparture,
    })
    watcher.start()
    currentUrl = 'https://leetcode.com/problemset/'
    watcher.refresh()
    watcher.refresh()
    watcher.stop()
    expect(onProblemDeparture).toHaveBeenCalledExactlyOnceWith(problemLocation)
  })

  it('can exclude an overlay textarea shortcut using the composed event path', () => {
    renderProblemEditorPage()
    const host = document.createElement('cognipace-overlay')
    const notesTextarea = document.createElement('textarea')
    host.attachShadow({ mode: 'open' }).append(notesTextarea)
    document.body.append(host)
    const shouldIgnoreSubmitShortcut = (event: KeyboardEvent) =>
      event.composedPath().includes(host)
    const { watcher, events } = createWatcherTestHarness({
      shouldIgnoreSubmitShortcut,
    })
    watcher.start()
    const shortcut = () =>
      new KeyboardEvent('keydown', {
        key: 'Enter',
        ctrlKey: true,
        bubbles: true,
        composed: true,
      })
    notesTextarea.dispatchEvent(shortcut())
    expect(filterEvents(events, 'submission-started')).toHaveLength(0)
    document.querySelector('.view-lines')?.dispatchEvent(shortcut())
    expect(filterEvents(events, 'submission-started')).toHaveLength(1)
    watcher.stop()
  })

  it('emits page and metadata events for a LeetCode problem page', async () => {
    renderProblemHeader()
    const fetcher = createQuestionMetadataFetcher()
    const { events, watcher } = createWatcherTestHarness({
      fetch: fetcher,
      now: () => 1000,
    })

    watcher.start()
    await vi.runAllTimersAsync()
    watcher.stop()

    expect(readEventTypes(events)).toEqual([
      'page-changed',
      'page-ready',
      'metadata-updated',
    ])
    expect(findEvent(events, 'page-ready')).toMatchObject({
      location: { slug: 'two-sum' },
      pageReadyAt: 1000,
      metadata: { title: 'Two Sum', source: 'graphql' },
    })
  })

  it('finishes the DOM snapshot measure while metadata remains pending', async () => {
    renderProblemHeader()
    const measure = vi.spyOn(performance, 'measure')
    let finishMetadata!: (response: Response) => void
    const metadata = new Promise<Response>((resolve) => {
      finishMetadata = resolve
    })
    const { watcher } = createWatcherTestHarness({ fetch: () => metadata })

    watcher.start()
    vi.advanceTimersByTime(0)
    expect(measure).toHaveBeenCalledWith(
      'cognipace.overlay.page.snapshot',
      expect.any(Object),
    )
    expect(measure).not.toHaveBeenCalledWith(
      'cognipace.overlay.page.metadata',
      expect.any(Object),
    )

    finishMetadata(createQuestionMetadataResponse())
    await vi.runAllTimersAsync()
    watcher.stop()
    expect(measure).toHaveBeenCalledWith(
      'cognipace.overlay.page.metadata',
      expect.any(Object),
    )
  })

  it('marks page readiness before notifying the consumer', async () => {
    renderProblemHeader()
    const mark = vi.spyOn(performance, 'mark')
    let markedAtEmission = false
    const watcher = createLeetCodePageWatcher({
      getCurrentUrl: () => problemUrl,
      hydrationDelays: [0],
      fetch: createQuestionMetadataFetcher(),
      onEvent: (event) => {
        if (event.type === 'page-ready') {
          markedAtEmission = mark.mock.calls.some(
            ([name]) => name === 'cognipace.overlay.page-ready',
          )
        }
      },
    })

    watcher.start()
    await vi.runAllTimersAsync()
    watcher.stop()
    expect(markedAtEmission).toBe(true)
  })

  it('does not measure unrelated page clicks as Submit work', () => {
    renderProblemEditorPage()
    const measure = vi.spyOn(performance, 'measure')
    measure.mockClear()
    const { watcher } = createWatcherTestHarness()
    watcher.start()

    document
      .querySelector('h1')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    watcher.stop()
    expect(measure).not.toHaveBeenCalledWith(
      'cognipace.overlay.page.submit-event',
      expect.any(Object),
    )
  })

  it('emits problem content when LeetCode content is readable', async () => {
    renderProblemHeader()
    const { events, watcher } = createWatcherTestHarness({
      fetch: createQuestionContentFetcher(),
      now: () => 1000,
    })

    watcher.start()
    await vi.runAllTimersAsync()
    watcher.stop()

    expect(findEvent(events, 'problem-content-updated')).toMatchObject({
      location: { slug: 'two-sum' },
      content: {
        statement: 'Return indices.',
        examples: [
          {
            input: 'nums = [2,7]',
            output: '[0,1]',
          },
        ],
        constraints: ['2 <= nums.length'],
        hints: ['Use a hash map.'],
        source: 'graphql',
        confidence: 'high',
      },
    })
  })

  it('emits an identical-text content update when partial capture becomes complete', async () => {
    renderProblemHeader()
    const content = {
      location: problemLocation,
      statement: 'Return indices.',
      examples: [],
      constraints: [],
      hints: [],
      followUps: [],
      source: 'dom' as const,
      confidence: 'medium' as const,
      completeness: 'partial' as const,
      capturedAt: 1000,
    }
    const completeContent = {
      ...content,
      completeness: 'complete' as const,
      source: 'graphql' as const,
    }
    const remoteClient = {
      readProblemMetadata: vi.fn().mockResolvedValue({
        ok: true as const,
        metadata: {
          location: problemLocation,
          title: 'Two Sum',
          frontendId: '1',
          difficulty: 'Easy' as const,
          isPremium: false,
          topics: [],
          source: 'graphql' as const,
          confidence: 'high' as const,
          capturedAt: 1000,
        },
      }),
      readProblemContent: vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          content: {
            ...content,
            contentFingerprint:
              createLeetCodeProblemContentFingerprint(content),
          },
        })
        .mockResolvedValueOnce({
          ok: true,
          content: {
            ...completeContent,
            contentFingerprint:
              createLeetCodeProblemContentFingerprint(completeContent),
          },
        }),
      readSubmissionResult: vi.fn(),
    }
    const { events, watcher } = createWatcherTestHarness({ remoteClient })
    watcher.start()
    await vi.runAllTimersAsync()
    watcher.refresh()
    await vi.runAllTimersAsync()
    watcher.stop()
    expect(
      filterEvents(events, 'problem-content-updated').map(
        (event) => event.content.completeness,
      ),
    ).toEqual(['partial', 'complete'])
  })

  it('reads problem details once for a slug across hydration retries', async () => {
    renderProblemHeader()
    const fetcher = createQuestionContentFetcher()
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [0, 500, 1500],
      fetch: fetcher,
    })

    watcher.start()
    await vi.runAllTimersAsync()
    watcher.stop()

    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(filterEvents(events, 'metadata-updated')).toHaveLength(1)
    expect(filterEvents(events, 'problem-content-updated')).toHaveLength(1)
  })

  it('emits page changes when the active slug changes', async () => {
    let currentUrl = problemUrl
    const { events, watcher } = createWatcherTestHarness({
      getCurrentUrl: () => currentUrl,
    })

    watcher.start()
    await vi.runAllTimersAsync()
    currentUrl = 'https://leetcode.com/problems/valid-parentheses/'
    watcher.refresh()
    await vi.runAllTimersAsync()
    watcher.stop()

    expect(
      filterEvents(events, 'page-changed').map((event) => event.location.slug),
    ).toEqual(['two-sum', 'valid-parentheses'])
  })

  it('does not schedule full hydration refreshes for noisy same-page mutations', async () => {
    renderProblemHeader()
    const fetcher = createQuestionMetadataFetcher({ topicTags: [] })
    const { watcher } = createWatcherTestHarness({
      fetch: fetcher,
      mutationRefreshDebounceMs: 100,
      samePageSnapshotRefreshCooldownMs: 4000,
    })

    watcher.start()
    await vi.runOnlyPendingTimersAsync()
    document.body.append(
      document.createElement('div'),
      document.createElement('section'),
      document.createElement('aside'),
    )
    await vi.advanceTimersByTimeAsync(1000)
    watcher.stop()

    expect(fetcher).toHaveBeenCalledTimes(2)
  })

  it('emits submit-clicked without saving a review', async () => {
    const measure = vi.spyOn(performance, 'measure')
    renderProblemEditorPage()
    const { events, watcher } = createWatcherTestHarness({
      now: () => 2000,
    })

    watcher.start()
    await vi.runAllTimersAsync()
    dispatchSubmitClick()
    watcher.stop()

    expect(measure).toHaveBeenCalledWith(
      'cognipace.overlay.page.submit-capture',
      expect.any(Object),
    )
    expect(measure).toHaveBeenCalledWith(
      'cognipace.overlay.page.submit-event',
      expect.any(Object),
    )

    expect(events).toContainEqual({
      type: 'submit-clicked',
      click: {
        location: problemLocation,
        clickedAt: 2000,
        buttonText: 'Submit',
      },
    })
    expect(events).toContainEqual({
      type: 'submission-started',
      attempt: {
        location: problemLocation,
        attemptId: expect.any(String) as string,
        clickedAt: 2000,
        submitButtonText: 'Submit',
        submittedCodeSnapshot: {
          code: 'class Solution:\n    pass',
          language: 'Python3',
          source: 'monaco',
          completeness: 'partial',
          capturedAt: 2000,
        },
      },
    })
  })

  it('emits a recognized Submit click and captured attempt when timing throws', () => {
    renderProblemEditorPage()
    vi.spyOn(performance, 'measure').mockImplementation(() => {
      throw new Error('timing unavailable')
    })
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [],
      now: () => 2000,
    })

    watcher.start()
    dispatchSubmitClick()
    watcher.stop()

    expect(readEventTypes(events)).toEqual([
      'page-changed',
      'submit-clicked',
      'submission-started',
    ])
    expect(findEvent(events, 'submission-started')?.attempt).toMatchObject({
      location: problemLocation,
      clickedAt: 2000,
      submittedCodeSnapshot: {
        code: 'class Solution:\n    pass',
      },
    })
  })

  it('mints one identity per submit and forwards the same identity on every poll', async () => {
    renderProblemEditorPage()
    const readSubmissionResult = vi
      .fn<ReadSubmissionResult>()
      .mockResolvedValue({ result: null, debugEvents: [] })
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [0, 1000],
      now: () => 5000,
      remoteClient: submissionRemote(readSubmissionResult),
    })
    watcher.start()
    dispatchSubmitClick()
    await vi.runAllTimersAsync()
    dispatchSubmitClick()
    await vi.runAllTimersAsync()
    watcher.stop()
    const attempts = filterEvents(events, 'submission-started').map(
      (event) => event.attempt,
    )
    expect(attempts[0]?.attemptId).toMatch(/^[0-9a-f-]{36}$/)
    expect(attempts[1]?.attemptId).not.toBe(attempts[0]?.attemptId)
    expect(
      readSubmissionResult.mock.calls.map(([request]) => request.attemptId),
    ).toEqual([
      attempts[0]?.attemptId,
      attempts[0]?.attemptId,
      attempts[1]?.attemptId,
      attempts[1]?.attemptId,
    ])
  })

  it('pins the first discovered submission on later polls', async () => {
    renderProblemEditorPage()
    const readSubmissionResult = vi
      .fn<ReadSubmissionResult>()
      .mockResolvedValueOnce({
        result: null,
        debugEvents: [
          pollingDebug('1234567890', {
            checkState: 'STARTED',
            statusText: null,
          }),
        ],
      })
      .mockResolvedValue({
        result: null,
        debugEvents: [
          pollingDebug(null, {
            phase: 'finding-submission',
            checkState: null,
            statusText: null,
            checkedAt: 6000,
          }),
          pollingDebug('1234567891', {
            phase: 'checking-result',
            statusText: null,
            checkedAt: 6000,
          }),
        ],
      })
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [0, 1000, 2000],
      now: () => 5000,
      remoteClient: submissionRemote(readSubmissionResult),
    })

    watcher.start()
    dispatchSubmitClick()
    await vi.runAllTimersAsync()
    watcher.stop()

    expect(
      readSubmissionResult.mock.calls.map(([request]) => request.submissionId),
    ).toEqual([undefined, '1234567890', '1234567890'])
    expect(
      filterEvents(events, 'submission-polling-updated').map(
        (event) => event.debug.submissionId,
      ),
    ).toEqual(['1234567890', '1234567890', '1234567890'])
  })

  it.each(['new-attempt', 'navigation'])(
    'ignores late pinned polling diagnostics after %s',
    async (supersedingEvent) => {
      renderProblemEditorPage()
      let currentUrl = problemUrl
      let finishOldRead!: (
        response: LeetCodeSubmissionResultRemoteResponse,
      ) => void
      const readSubmissionResult = vi
        .fn<ReadSubmissionResult>()
        .mockResolvedValueOnce({
          result: null,
          debugEvents: [
            pollingDebug('1234567890', {
              checkState: 'STARTED',
              statusText: null,
            }),
          ],
        })
        .mockImplementationOnce(
          () =>
            new Promise<LeetCodeSubmissionResultRemoteResponse>((resolve) => {
              finishOldRead = resolve
            }),
        )
        .mockResolvedValue({
          result: null,
          debugEvents: [
            pollingDebug('1234567891', {
              checkState: 'STARTED',
              statusText: null,
              checkedAt: 6000,
            }),
          ],
        })
      const { events, watcher } = createWatcherTestHarness({
        getCurrentUrl: () => currentUrl,
        hydrationDelays: [],
        submissionResultReadDelays: [0, 1000],
        now: () => 5000,
        remoteClient: submissionRemote(readSubmissionResult),
      })
      watcher.start()
      dispatchSubmitClick()
      await vi.advanceTimersByTimeAsync(1000)
      if (supersedingEvent === 'navigation') {
        currentUrl = 'https://leetcode.com/problems/valid-parentheses/'
        watcher.refresh()
      }
      dispatchSubmitClick()
      finishOldRead({
        result: null,
        debugEvents: [
          pollingDebug('9999999999', {
            phase: 'checking-result',
            checkState: 'SUCCESS',
            statusText: 'Old result',
            checkedAt: 6000,
          }),
        ],
      })
      await vi.advanceTimersByTimeAsync(1000)
      watcher.stop()

      const attempts = filterEvents(events, 'submission-started').map(
        (event) => event.attempt,
      )
      expect(
        readSubmissionResult.mock.calls.map(([request]) => ({
          attemptId: request.attemptId,
          submissionId: request.submissionId,
        })),
      ).toEqual([
        { attemptId: attempts[0]?.attemptId, submissionId: undefined },
        { attemptId: attempts[0]?.attemptId, submissionId: '1234567890' },
        { attemptId: attempts[1]?.attemptId, submissionId: undefined },
        { attemptId: attempts[1]?.attemptId, submissionId: '1234567891' },
      ])
      expect(
        filterEvents(events, 'submission-polling-updated').map(
          (event) => event.debug.submissionId,
        ),
      ).toEqual(['1234567890', '1234567891', '1234567891'])
      expect(filterEvents(events, 'submission-result-updated')).toHaveLength(0)
    },
  )

  it('suppresses a delayed non-null result after a rapid new attempt', async () => {
    renderProblemEditorPage()
    const fetchedResponse = await acceptedApiResponse(
      6000,
      'class Solution:\n    pass',
      'old-attempt',
    )
    if (!fetchedResponse.result)
      throw new Error('Expected a terminal fixture result.')
    let finishOldRead!: (
      response: LeetCodeSubmissionResultRemoteResponse,
    ) => void
    const readSubmissionResult = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<LeetCodeSubmissionResultRemoteResponse>((resolve) => {
            finishOldRead = resolve
          }),
      )
      .mockResolvedValueOnce({
        result: { ...fetchedResponse.result, submissionId: '1234567891' },
        debugEvents: [],
      })
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [0],
      now: () => 5000,
      remoteClient: submissionRemote(readSubmissionResult),
    })
    watcher.start()
    dispatchSubmitClick()
    await vi.advanceTimersByTimeAsync(0)
    dispatchSubmitClick()
    finishOldRead(fetchedResponse)
    await vi.advanceTimersByTimeAsync(0)
    watcher.stop()
    expect(filterEvents(events, 'submission-started')).toHaveLength(2)
    expect(
      filterEvents(events, 'submission-result-updated').map(
        (event) => event.result.submissionId,
      ),
    ).toEqual(['1234567891'])
  })

  it('emits submission-result-updated after LeetCode renders the result', async () => {
    renderProblemEditorPage()
    const { events, watcher } = createWatcherTestHarness({
      submissionResultReadDelays: [0],
      domSubmissionResultFallbackDelayMs: 0,
      now: () => 3000,
    })

    watcher.start()
    await vi.runAllTimersAsync()
    dispatchSubmitClick()
    appendAcceptedSubmissionResult({ runtime: '8 ms', memory: '17.4 MB' })
    await vi.runAllTimersAsync()
    watcher.stop()

    expect(events).toContainEqual({
      type: 'submission-polling-updated',
      location: problemLocation,
      debug: pollingDebug(null, {
        phase: 'dom-fallback-used',
        checkState: null,
        statusText: 'No matching submission found',
        checkedAt: 3000,
      }),
    })
    expect(findEvent(events, 'submission-result-updated')).toMatchObject({
      result: {
        location: problemLocation,
        source: 'dom',
        status: 'accepted',
        statusText: 'Accepted',
        runtime: '8 ms',
        memory: '17.4 MB',
        passedTestCount: 58,
        totalTestCount: 58,
        resultCodeSnapshot: {
          code: 'class Solution:\n    pass',
          language: 'Python3',
          source: 'code-block',
          completeness: 'partial',
        },
      },
    })
  })

  it.each([
    { shortcut: 'Command+Enter', metaKey: true },
    { shortcut: 'Ctrl+Enter', ctrlKey: true },
  ])('polls for the API result after $shortcut', async (shortcut) => {
    renderProblemEditorPage()
    const fetcher = createLeetCodeSubmissionApiFixtureFetcher(
      leetcodeAcceptedSubmissionApiFixture,
    )
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [0, 1000],
      fetch: fetcher,
      now: () => 5000,
    })
    const editor = document.querySelector('.view-lines')
    expect(editor).not.toBeNull()
    const event = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
      ...shortcut,
    })
    // Monaco can stop bubbling; the page watcher must observe capture events.
    const stopBubbling = (event: Event) => event.stopPropagation()
    editor?.addEventListener('keydown', stopBubbling)

    watcher.start()
    editor?.dispatchEvent(event)
    await vi.runAllTimersAsync()
    watcher.stop()

    expect(event.defaultPrevented).toBe(false)
    expect(filterEvents(events, 'submission-started')).toHaveLength(1)
    expect(findEvent(events, 'submission-started')).toMatchObject({
      attempt: {
        location: problemLocation,
        clickedAt: 5000,
        submittedCodeSnapshot: {
          code: 'class Solution:\n    pass',
          language: 'Python3',
          source: 'monaco',
          completeness: 'partial',
          capturedAt: 5000,
        },
      },
    })
    expect(readSubmissionPollingPhases(events)).toContain('api-result-found')
    expect(filterEvents(events, 'submission-result-updated')).toHaveLength(1)
    expect(findEvent(events, 'submission-result-updated')).toMatchObject({
      result: { source: 'api', status: 'accepted' },
    })
    expect(fetcher).toHaveBeenCalledTimes(3)
  })

  it.each([
    { key: 'Enter' },
    { key: "'", metaKey: true },
    { key: 'Enter', metaKey: true, shiftKey: true },
    { key: 'Enter', ctrlKey: true, altKey: true },
    { key: 'Enter', metaKey: true, repeat: true },
    { key: 'Enter', ctrlKey: true, isComposing: true },
  ])('ignores non-submit or repeated keyboard input: %j', async (input) => {
    renderProblemEditorPage()
    const fetcher = createLeetCodeSubmissionApiFixtureFetcher(
      leetcodeAcceptedSubmissionApiFixture,
    )
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [0],
      fetch: fetcher,
    })

    watcher.start()
    document.dispatchEvent(new KeyboardEvent('keydown', input))
    await vi.runAllTimersAsync()
    watcher.stop()

    expect(filterEvents(events, 'submission-started')).toHaveLength(0)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('removes the shortcut listener and clears its polling on stop', async () => {
    renderProblemEditorPage()
    const fetcher = createLeetCodeSubmissionApiFixtureFetcher(
      leetcodeAcceptedSubmissionApiFixture,
    )
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [1000],
      fetch: fetcher,
    })

    watcher.start()
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', metaKey: true }),
    )
    watcher.stop()
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', metaKey: true }),
    )
    await vi.runAllTimersAsync()

    expect(filterEvents(events, 'submission-started')).toHaveLength(1)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('ignores the shortcut after navigating away from problem pages', async () => {
    renderProblemEditorPage()
    let currentUrl = problemUrl
    const fetcher = createLeetCodeSubmissionApiFixtureFetcher(
      leetcodeAcceptedSubmissionApiFixture,
    )
    const { events, watcher } = createWatcherTestHarness({
      getCurrentUrl: () => currentUrl,
      hydrationDelays: [],
      submissionResultReadDelays: [0],
      fetch: fetcher,
    })

    watcher.start()
    currentUrl = 'https://leetcode.com/problemset/'
    watcher.refresh()
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', metaKey: true }),
    )
    await vi.runAllTimersAsync()
    watcher.stop()

    expect(filterEvents(events, 'submission-started')).toHaveLength(0)
    expect(fetcher).not.toHaveBeenCalled()
  })

  it('emits API submission details after LeetCode finishes judging', async () => {
    renderProblemEditorPage()
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [0],
      fetch: createLeetCodeSubmissionApiFixtureFetcher(
        leetcodeAcceptedSubmissionApiFixture,
      ),
      now: () => 5000,
    })

    watcher.start()
    dispatchSubmitClick()
    await vi.runAllTimersAsync()
    watcher.stop()

    expect(readSubmissionPollingPhases(events)).toEqual([
      'finding-submission',
      'submission-found',
      'checking-result',
      'api-result-found',
      'graphql-details-found',
    ])
    expect(findEvent(events, 'submission-result-updated')).toMatchObject({
      result: {
        location: problemLocation,
        submissionId: '1234567890',
        source: 'api',
        status: 'accepted',
        statusText: 'Accepted',
        runtime: '4 ms',
        memory: '20.62 MB',
        passedTestCount: 63,
        totalTestCount: 63,
        resultCodeSnapshot: {
          code: 'class Solution:\n    def twoSum(self):\n        return []',
          language: 'Python3',
          source: 'api',
          completeness: 'complete',
        },
      },
    })
  })

  it('delivers overlapping terminals against their own raw attempts without replaying an older review', async () => {
    renderProblemEditorPage()
    const { result } = await acceptedApiResponse(5000)
    if (!result) throw new Error('Expected a terminal fixture result.')
    const first = pendingSubmissionResult()
    const second = pendingSubmissionResult()
    const readSubmissionResult = vi
      .fn<ReadSubmissionResult>()
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise)
    const onArchiveTerminal = vi.fn()
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [0],
      remoteClient: submissionRemote(readSubmissionResult),
      onArchiveTerminal,
    })

    watcher.start()
    dispatchSubmitClick()
    const editorLine = document.querySelector('.view-line:last-child')
    if (editorLine) editorLine.textContent = '    return []'
    dispatchSubmitClick()
    const attempts = filterEvents(events, 'submission-started').map(
      (event) => event.attempt,
    )
    expect(attempts).toHaveLength(2)
    expect(attempts[0]?.submittedCodeSnapshot.code).toContain('pass')
    expect(attempts[1]?.submittedCodeSnapshot.code).toContain('return []')
    await vi.advanceTimersByTimeAsync(0)

    const newer = { ...result, submissionId: '222' }
    const older = {
      ...result,
      submissionId: '111',
      status: 'wrong-answer' as const,
      statusText: 'Wrong Answer',
    }
    second.resolve({ result: newer, debugEvents: [pollingDebug('222')] })
    await vi.advanceTimersByTimeAsync(0)
    first.resolve({ result: older, debugEvents: [pollingDebug('111')] })
    await vi.advanceTimersByTimeAsync(0)
    watcher.stop()

    expect(
      readSubmissionResult.mock.calls.map(([request]) => request.attemptId),
    ).toEqual(attempts.map((attempt) => attempt.attemptId))
    expect(onArchiveTerminal.mock.calls).toEqual([
      [attempts[1], newer],
      [attempts[0], older],
    ])
    expect(filterEvents(events, 'submission-result-updated')).toEqual([
      { type: 'submission-result-updated', result: newer },
    ])
    expect(filterEvents(events, 'submission-polling-updated')).toHaveLength(1)
  })

  it('retains latest-only polling when archive delivery is absent', async () => {
    renderProblemEditorPage()
    const readSubmissionResult = vi
      .fn<ReadSubmissionResult>()
      .mockResolvedValue({ result: null, debugEvents: [] })
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [0],
      remoteClient: submissionRemote(readSubmissionResult),
    })
    watcher.start()
    dispatchSubmitClick()
    dispatchSubmitClick()
    await vi.advanceTimersByTimeAsync(0)
    watcher.stop()

    expect(readSubmissionResult).toHaveBeenCalledTimes(1)
    expect(readSubmissionResult.mock.calls[0]?.[0].attemptId).toBe(
      filterEvents(events, 'submission-started').at(-1)?.attempt.attemptId,
    )
  })

  it('issues independent attempt identities for the same observation time across watchers', () => {
    renderProblemEditorPage()
    const watchOptions = {
      hydrationDelays: [],
      submissionResultReadDelays: [],
      now: () => 5000,
    }
    const first = createWatcherTestHarness(watchOptions)
    first.watcher.start()
    dispatchSubmitClick()
    first.watcher.stop()

    const second = createWatcherTestHarness(watchOptions)
    second.watcher.start()
    dispatchSubmitClick()
    second.watcher.stop()

    const firstAttempt = findEvent(first.events, 'submission-started')?.attempt
    const secondAttempt = findEvent(
      second.events,
      'submission-started',
    )?.attempt
    expect(firstAttempt?.clickedAt).toBe(secondAttempt?.clickedAt)
    expect(firstAttempt?.attemptId).toBeTruthy()
    expect(secondAttempt?.attemptId).toBeTruthy()
    expect(firstAttempt?.attemptId).not.toBe(secondAttempt?.attemptId)
  })

  it('drops in-flight terminals when leaving the problem route and resets on re-entry', async () => {
    renderProblemEditorPage()
    let currentUrl = problemUrl
    const terminal = await acceptedApiResponse(5000)
    const pending = pendingSubmissionResult()
    const readSubmissionResult = vi
      .fn<ReadSubmissionResult>()
      .mockReturnValue(pending.promise)
    const onArchiveTerminal = vi.fn()
    const { events, watcher } = createWatcherTestHarness({
      getCurrentUrl: () => currentUrl,
      hydrationDelays: [],
      submissionResultReadDelays: [0, 1000],
      remoteClient: submissionRemote(readSubmissionResult),
      onArchiveTerminal,
    })
    watcher.start()
    dispatchSubmitClick()
    await vi.advanceTimersByTimeAsync(0)

    currentUrl = 'https://leetcode.com/problemset/'
    watcher.refresh()
    dispatchSubmitClick()
    pending.resolve(terminal)
    await vi.advanceTimersByTimeAsync(1000)
    expect(readSubmissionResult).toHaveBeenCalledTimes(1)
    expect(onArchiveTerminal).not.toHaveBeenCalled()
    expect(filterEvents(events, 'submission-started')).toHaveLength(1)
    expect(filterEvents(events, 'submission-result-updated')).toHaveLength(0)

    currentUrl = problemUrl
    watcher.refresh()
    watcher.stop()
    expect(filterEvents(events, 'page-changed')).toHaveLength(2)
  })

  it('only archives a fresh unpinned DOM terminal', async () => {
    renderProblemEditorPage()
    appendAcceptedSubmissionResult({ runtime: '7 ms' })
    const readSubmissionResult = vi
      .fn<ReadSubmissionResult>()
      .mockResolvedValue({ result: null, debugEvents: [] })
    const onArchiveTerminal = vi.fn()
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [0, 1000],
      domSubmissionResultFallbackDelayMs: 0,
      remoteClient: submissionRemote(readSubmissionResult),
      onArchiveTerminal,
    })
    watcher.start()
    dispatchSubmitClick()
    await vi.advanceTimersByTimeAsync(0)
    expect(onArchiveTerminal).not.toHaveBeenCalled()

    document.querySelector('[data-e2e-locator="submission-result"]')?.remove()
    appendRuntimeErrorSubmissionResult()
    await vi.advanceTimersByTimeAsync(1000)
    watcher.stop()

    expect(onArchiveTerminal).toHaveBeenCalledExactlyOnceWith(
      findEvent(events, 'submission-started')?.attempt,
      expect.objectContaining({ source: 'dom', status: 'runtime-error' }),
    )
    expect(filterEvents(events, 'submission-result-updated')).toHaveLength(1)
  })

  it('keeps an unpinned DOM terminal out of the archive when attempts overlap', async () => {
    renderProblemEditorPage()
    const readSubmissionResult = vi
      .fn<ReadSubmissionResult>()
      .mockResolvedValue({ result: null, debugEvents: [] })
    const onArchiveTerminal = vi.fn()
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [0, 1000],
      domSubmissionResultFallbackDelayMs: 0,
      remoteClient: submissionRemote(readSubmissionResult),
      onArchiveTerminal,
    })
    watcher.start()
    dispatchSubmitClick()
    dispatchSubmitClick()
    appendRuntimeErrorSubmissionResult()
    await vi.advanceTimersByTimeAsync(1000)
    watcher.stop()

    expect(onArchiveTerminal).not.toHaveBeenCalled()
    expect(filterEvents(events, 'submission-result-updated')).toHaveLength(1)
    expect(
      findEvent(events, 'submission-result-updated')?.result,
    ).toMatchObject({
      source: 'dom',
      status: 'runtime-error',
    })
  })

  it('archives a fresh DOM terminal at the fallback deadline during a stalled API poll', async () => {
    renderProblemEditorPage()
    const readSubmissionResult = vi
      .fn<ReadSubmissionResult>()
      .mockImplementation(() => new Promise(() => {}))
    const onArchiveTerminal = vi.fn()
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      now: Date.now,
      submissionResultReadDelays: [0, 1_000],
      submissionResultWatchDurationMs: 1_000,
      domSubmissionResultFallbackDelayMs: 1_000,
      remoteClient: submissionRemote(readSubmissionResult),
      onArchiveTerminal,
    })
    watcher.start()
    dispatchSubmitClick()
    await vi.advanceTimersByTimeAsync(0)
    appendRuntimeErrorSubmissionResult()
    await vi.advanceTimersByTimeAsync(1_000)
    watcher.stop()

    expect(readSubmissionResult).toHaveBeenCalledOnce()
    expect(onArchiveTerminal).toHaveBeenCalledExactlyOnceWith(
      findEvent(events, 'submission-started')?.attempt,
      expect.objectContaining({ source: 'dom', status: 'runtime-error' }),
    )
    expect(filterEvents(events, 'submission-result-updated')).toHaveLength(1)
  })

  it('expires an archive-enabled watch when the last poll stalls without a terminal', async () => {
    renderProblemEditorPage()
    const onArchiveTerminal = vi.fn()
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      now: Date.now,
      submissionResultReadDelays: [1_000],
      submissionResultWatchDurationMs: 1_000,
      domSubmissionResultFallbackDelayMs: 1_000,
      remoteClient: submissionRemote(() => new Promise(() => {})),
      onArchiveTerminal,
    })
    watcher.start()
    dispatchSubmitClick()
    await vi.advanceTimersByTimeAsync(6_000)
    watcher.stop()

    expect(onArchiveTerminal).not.toHaveBeenCalled()
    expect(
      filterEvents(events, 'submission-polling-updated').map(
        (event) => event.debug.phase,
      ),
    ).toContain('timed-out')
  })

  it.each(['9999999999', null])(
    'rejects conflicting API result ID %j while retaining the pin',
    async (conflictingId) => {
      renderProblemEditorPage()
      const response = await acceptedApiResponse(5000)
      if (!response.result)
        throw new Error('Expected a terminal fixture result.')
      const readSubmissionResult = vi
        .fn<ReadSubmissionResult>()
        .mockResolvedValueOnce({
          result: null,
          debugEvents: [pollingDebug('1234567890')],
        })
        .mockResolvedValueOnce({
          result: { ...response.result, submissionId: conflictingId },
          debugEvents: [],
        })
        .mockResolvedValue(response)
      const { events, watcher } = createWatcherTestHarness({
        hydrationDelays: [],
        submissionResultReadDelays: [0, 1000, 2000],
        now: () => 5000,
        remoteClient: submissionRemote(readSubmissionResult),
      })
      watcher.start()
      dispatchSubmitClick()
      await vi.advanceTimersByTimeAsync(1000)
      expect(filterEvents(events, 'submission-result-updated')).toHaveLength(0)
      await vi.advanceTimersByTimeAsync(1000)
      watcher.stop()
      expect(
        readSubmissionResult.mock.calls.map(
          ([request]) => request.submissionId,
        ),
      ).toEqual([undefined, '1234567890', '1234567890'])
      expect(
        filterEvents(events, 'submission-result-updated').map(
          (event) => event.result.submissionId,
        ),
      ).toEqual(['1234567890'])
      expect(
        filterEvents(events, 'submission-polling-updated')
          .map((event) => event.debug.submissionId)
          .every((id) => id === '1234567890'),
      ).toBe(true)
    },
  )

  it.each(['9999999999', null, '1234567890'])(
    'accepts only DOM ID matching the API pin after fallback: %j',
    async (domId) => {
      renderProblemEditorPage()
      appendAcceptedSubmissionResult({ runtime: '4 ms' })
      const resultRoot = document.querySelector(
        '[data-e2e-locator="submission-result"]',
      )
      if (domId)
        resultRoot?.insertAdjacentHTML(
          'beforeend',
          `<a href="/submissions/detail/${domId}/">Details</a>`,
        )
      const code = resultRoot?.querySelector('pre')
      if (code && domId !== '1234567890') code.textContent = 'old solution B'
      let currentTime = 5000
      const readSubmissionResult = vi
        .fn<ReadSubmissionResult>()
        .mockResolvedValue({
          result: null,
          debugEvents: [pollingDebug('1234567890')],
        })
      const { events, watcher } = createWatcherTestHarness({
        hydrationDelays: [],
        submissionResultReadDelays: [0, 45000, 46000, 47000],
        domSubmissionResultFallbackDelayMs: 45000,
        submissionResultWatchDurationMs: 47000,
        now: () => currentTime,
        remoteClient: submissionRemote(readSubmissionResult),
      })
      watcher.start()
      dispatchSubmitClick()
      await vi.advanceTimersByTimeAsync(0)
      currentTime = 50000
      await vi.advanceTimersByTimeAsync(45000)
      if (domId === '1234567890') {
        watcher.stop()
        expect(
          findEvent(events, 'submission-result-updated')?.result,
        ).toMatchObject({
          submissionId: '1234567890',
          source: 'dom',
          resultCodeSnapshot: { completeness: 'partial', source: 'code-block' },
        })
        expect(readSubmissionPollingPhases(events)).not.toContain('timed-out')
        return
      }
      expect(filterEvents(events, 'submission-result-updated')).toHaveLength(0)
      currentTime = 51000
      await vi.advanceTimersByTimeAsync(1000)
      expect(
        readSubmissionResult.mock.calls.map(
          ([request]) => request.submissionId,
        ),
      ).toEqual([undefined, '1234567890', '1234567890'])
      currentTime = 52000
      await vi.advanceTimersByTimeAsync(1000)
      watcher.stop()
      expect(filterEvents(events, 'submission-result-updated')).toHaveLength(0)
      expect(
        filterEvents(events, 'submission-polling-updated').at(-1)?.debug,
      ).toMatchObject({
        phase: 'timed-out',
        submissionId: '1234567890',
        statusText: 'Pending',
      })
    },
  )

  it('keeps waiting instead of emitting DOM fallback while API polling is active', async () => {
    renderProblemEditorPage()
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [0],
      fetch: createLeetCodeSubmissionApiFixtureFetcher(
        leetcodePendingSubmissionApiFixture,
      ),
      now: () => 5000,
    })

    watcher.start()
    dispatchSubmitClick()
    appendRuntimeErrorSubmissionResult()
    await vi.runAllTimersAsync()
    watcher.stop()

    expect(filterEvents(events, 'submission-result-updated')).toHaveLength(0)
    expect(readSubmissionPollingPhases(events)).not.toContain(
      'dom-fallback-used',
    )
  })

  it('emits polling timeout debug when no result becomes available', async () => {
    renderProblemEditorPage()
    let currentTime = 0
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [1000],
      submissionResultWatchDurationMs: 1000,
      domSubmissionResultFallbackDelayMs: 1000,
      now: () => currentTime,
    })

    watcher.start()
    dispatchSubmitClick()
    currentTime = 1000
    await vi.advanceTimersByTimeAsync(1000)
    watcher.stop()

    expect(readSubmissionPollingPhases(events)).toEqual([
      'finding-submission',
      'submission-not-found',
      'dom-fallback-used',
      'timed-out',
    ])
  })

  it('stops polling after an API submission result is emitted', async () => {
    renderProblemEditorPage()
    let currentTime = 5000
    const fetcher = createLeetCodeSubmissionApiFixtureFetcher(
      leetcodeAcceptedSubmissionApiFixture,
    )
    const { events, watcher } = createWatcherTestHarness({
      hydrationDelays: [],
      submissionResultReadDelays: [0, 1000, 2000],
      fetch: fetcher,
      now: () => currentTime,
    })

    watcher.start()
    dispatchSubmitClick()
    await vi.advanceTimersByTimeAsync(0)

    expect(filterEvents(events, 'submission-result-updated')).toHaveLength(1)
    expect(fetcher).toHaveBeenCalledTimes(3)

    currentTime = 8000
    await vi.advanceTimersByTimeAsync(3000)
    watcher.stop()

    expect(fetcher).toHaveBeenCalledTimes(3)
    expect(filterEvents(events, 'submission-result-updated')).toHaveLength(1)
  })

  it('reads the submission result when LeetCode updates the page after submit', async () => {
    renderProblemEditorPage()
    const { events, watcher } = createWatcherTestHarness({
      submissionResultReadDelays: [10000],
      domSubmissionResultFallbackDelayMs: 0,
      mutationRefreshDebounceMs: 100,
      now: () => 4000,
    })

    watcher.start()
    await vi.runOnlyPendingTimersAsync()
    dispatchSubmitClick()
    appendAcceptedSubmissionResult({ runtime: '11 ms', includeCode: false })
    await vi.advanceTimersByTimeAsync(100)
    watcher.stop()

    expect(findEvent(events, 'submission-result-updated')).toMatchObject({
      result: {
        status: 'accepted',
        runtime: '11 ms',
      },
    })
  })
})

function submissionRemote(readSubmissionResult: ReadSubmissionResult) {
  return {
    readSubmissionResult,
    readProblemMetadata: vi.fn(),
    readProblemContent: vi.fn(),
  }
}

function pendingSubmissionResult() {
  let resolve!: (result: LeetCodeSubmissionResultRemoteResponse) => void
  const promise = new Promise<LeetCodeSubmissionResultRemoteResponse>(
    (finish) => {
      resolve = finish
    },
  )
  return { promise, resolve }
}

function pollingDebug(
  submissionId: string | null,
  overrides: Partial<LeetCodeSubmissionPollingDebug> = {},
): LeetCodeSubmissionPollingDebug {
  return {
    phase: 'submission-found',
    submissionId,
    checkState: 'PENDING',
    statusText: 'Pending',
    checkedAt: 5000,
    ...overrides,
  }
}

function acceptedApiResponse(
  now: number,
  code = 'fragment',
  attemptId = 'fixture-attempt',
) {
  return createLeetCodeFetchRemoteClient({
    fetch: createLeetCodeSubmissionApiFixtureFetcher(
      leetcodeAcceptedSubmissionApiFixture,
    ),
    now: () => now,
  }).readSubmissionResult({
    attemptId,
    location: problemLocation,
    click: { location: problemLocation, clickedAt: 5000, buttonText: 'Submit' },
    submittedCodeSnapshot: {
      code,
      language: 'Python3',
      source: 'monaco',
      completeness: 'partial',
      capturedAt: 5000,
    },
  })
}

function createWatcherTestHarness(options: PageWatcherTestOptions = {}) {
  const events: LeetCodePageEvent[] = []
  const watcher = createLeetCodePageWatcher({
    getCurrentUrl: () => problemUrl,
    hydrationDelays: [0],
    fetch: () => Promise.resolve(new Response('', { status: 500 })),
    ...options,
    onEvent: (event) => events.push(event),
  })

  return { events, watcher }
}

function createQuestionMetadataFetcher(
  question: {
    topicTags?: { name: string; slug: string }[] | undefined
  } = {},
) {
  return vi.fn(() =>
    Promise.resolve(createQuestionMetadataResponse(question.topicTags)),
  )
}

function createQuestionContentFetcher() {
  return vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
    const requestBody = typeof init?.body === 'string' ? init.body : ''

    if (requestBody.includes('questionContent')) {
      return Promise.resolve(
        Response.json({
          data: {
            question: {
              content:
                '<p>Return indices.</p><p><strong>Example 1:</strong></p><pre>Input: nums = [2,7]\nOutput: [0,1]</pre><p><strong>Constraints:</strong></p><ul><li>2 <= nums.length</li></ul>',
              hints: ['Use a hash map.'],
            },
          },
        }),
      )
    }

    return Promise.resolve(createQuestionMetadataResponse())
  })
}

function createQuestionMetadataResponse(
  topicTags: { name: string; slug: string }[] = [
    { name: 'Array', slug: 'array' },
  ],
) {
  return Response.json({
    data: {
      question: {
        title: 'Two Sum',
        questionFrontendId: '1',
        difficulty: 'Easy',
        isPaidOnly: false,
        topicTags,
      },
    },
  })
}

function renderProblemHeader() {
  document.body.innerHTML = '<main><h1>1. Two Sum</h1><span>Easy</span></main>'
}

function renderProblemEditorPage() {
  document.body.innerHTML = `
    <main>
      <h1>1. Two Sum</h1>
      <button data-cy="lang-select">Python3</button>
      <div class="view-lines">
        <div class="view-line">class Solution:</div>
        <div class="view-line">    pass</div>
      </div>
      <button data-e2e-locator="console-submit-button">Submit</button>
    </main>
  `
}

function dispatchSubmitClick() {
  const submitButton = document.querySelector(
    '[data-e2e-locator="console-submit-button"]',
  )

  expect(submitButton).not.toBeNull()
  submitButton?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

function appendAcceptedSubmissionResult(options: {
  runtime: string
  memory?: string | undefined
  includeCode?: boolean | undefined
}) {
  document.querySelector('main')?.insertAdjacentHTML(
    'beforeend',
    `
      <section data-e2e-locator="submission-result">
        <h3>Accepted</h3>
        <span>Runtime ${options.runtime}</span>
        <span>Memory ${options.memory ?? '18 MB'}</span>
        <span>58 / 58 testcases passed</span>
        ${
          options.includeCode === false
            ? ''
            : `<h3>Code | Python3</h3>
              <pre>class Solution:
    pass</pre>`
        }
      </section>
    `,
  )
}

function appendRuntimeErrorSubmissionResult() {
  document.querySelector('main')?.insertAdjacentHTML(
    'beforeend',
    `
      <section data-e2e-locator="submission-result">
        <h3>Runtime Error</h3>
      </section>
    `,
  )
}

function readEventTypes(events: LeetCodePageEvent[]) {
  return events.map((event) => event.type)
}

function findEvent<TEventType extends LeetCodePageEvent['type']>(
  events: LeetCodePageEvent[],
  type: TEventType,
) {
  return events.find(
    (event): event is Extract<LeetCodePageEvent, { type: TEventType }> =>
      event.type === type,
  )
}

function filterEvents<TEventType extends LeetCodePageEvent['type']>(
  events: LeetCodePageEvent[],
  type: TEventType,
) {
  return events.filter(
    (event): event is Extract<LeetCodePageEvent, { type: TEventType }> =>
      event.type === type,
  )
}

function readSubmissionPollingPhases(events: LeetCodePageEvent[]) {
  return filterEvents(events, 'submission-polling-updated').map(
    (event) => event.debug.phase,
  )
}
