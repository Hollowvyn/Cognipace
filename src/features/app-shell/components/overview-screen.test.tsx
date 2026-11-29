import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { sendMessage } from '@/extension/runtime-client'
import {
  createAppShellQueueItem,
  createDashboardAppShellData,
} from '@/testing/app-shell-fixtures'
import { createQueryTestHarness } from '@/testing/query-test-harness'
import { createSerializedNormalizedPracticeState } from '@/testing/practice-fixtures'

import { OverviewScreen } from './overview-screen'

vi.mock('@/extension/runtime-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/extension/runtime-client')>()),
  sendMessage: vi.fn(),
}))

describe('OverviewScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('loads Extra Practice on request while keeping the automatic recommendation', async () => {
    vi.mocked(sendMessage)
      .mockResolvedValueOnce(createDashboardAppShellData())
      .mockResolvedValueOnce({
        generatedAt: '2026-01-01T12:00:00.000Z',
        dueCount: 1,
        dueToday: 1,
        newCount: 0,
        newAvailable: 0,
        queueLoad: 1,
        reinforcementCount: 1,
        excludedCount: 0,
        recommendationReason: 'reinforcement',
        items: [
          {
            category: 'reinforcement',
            reason: 'reinforcement',
            problemSlug: 'future-card',
            title: 'Future Card',
            difficulty: 'easy',
            isPremium: false,
            state: createSerializedNormalizedPracticeState({
              problemSlug: 'future-card',
              status: 'review',
              phase: 'review',
              isStarted: true,
              dueAt: '2026-01-10T00:00:00.000Z',
              eligibleOn: '2026-01-10',
            }),
          },
        ],
        topRecommendation: null,
      } as never)

    renderOverviewScreen()
    expect(
      await screen.findByRole('heading', { name: 'Add Binary' }),
    ).toBeVisible()
    expect(screen.queryByText('Future Card')).toBeNull()
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Extra Practice' }))

    expect(await screen.findByText('Future Card')).toBeVisible()
    expect(screen.getByRole('heading', { name: 'Add Binary' })).toBeVisible()
    expect(
      screen.getByRole('link', { name: 'Open Extra Practice' }),
    ).toHaveAttribute('href', 'https://leetcode.com/problems/future-card/')
    expect(sendMessage).toHaveBeenCalledWith('queue.getTodayQueue', {
      surface: 'dashboard',
      intent: 'extra-practice',
    })
  })

  it('shows pending and empty Extra Practice feedback in Overview', async () => {
    const pending = createDeferred<unknown>()
    vi.mocked(sendMessage)
      .mockResolvedValueOnce(createDashboardAppShellData())
      .mockReturnValueOnce(pending.promise as never)

    renderOverviewScreen()
    await screen.findByRole('heading', { name: 'Add Binary' })
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Extra Practice' }))
    expect(screen.getByText('Finding extra practice...')).toBeVisible()
    expect(screen.queryByText('Future Card')).toBeNull()

    pending.resolve({
      generatedAt: '2026-01-01T12:00:00.000Z',
      dueCount: 1,
      dueToday: 1,
      newCount: 0,
      newAvailable: 0,
      queueLoad: 0,
      reinforcementCount: 0,
      excludedCount: 0,
      recommendationReason: null,
      items: [],
      topRecommendation: null,
    })

    expect(
      await screen.findByText(
        'No future review cards available for extra practice.',
      ),
    ).toBeVisible()
  })

  it('shows an Extra Practice read error without replacing the recommendation', async () => {
    vi.mocked(sendMessage)
      .mockResolvedValueOnce(createDashboardAppShellData())
      .mockRejectedValueOnce(new Error('Queue read failed'))

    renderOverviewScreen()
    await screen.findByRole('heading', { name: 'Add Binary' })
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Extra Practice' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Queue read failed',
    )
    expect(screen.getByRole('heading', { name: 'Add Binary' })).toBeVisible()
  })

  it('renders a populated due-review recommendation with practice progress', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(createDashboardAppShellData())

    renderOverviewScreen()

    expect(
      await screen.findByRole('heading', { name: 'Add Binary' }),
    ).toBeVisible()
    const primaryPanel = screen.getByRole('region', { name: 'Review Now' })

    expect(within(primaryPanel).getByText('Overdue')).toBeVisible()
    expect(within(primaryPanel).queryByText('Due today')).toBeNull()
    expect(within(primaryPanel).getByText('Easy')).toBeVisible()
    expect(
      within(primaryPanel).getByRole('link', { name: 'Open Problem' }),
    ).toHaveAttribute('href', 'https://leetcode.com/problems/add-binary/')

    const completedTodayMetric = screen.getByLabelText('Completed Today metric')

    expect(screen.getByLabelText('Reviews Due metric')).toBeVisible()
    expect(screen.queryByLabelText('Due metric')).not.toBeInTheDocument()

    expect(
      within(completedTodayMetric).getByText('Completed Today'),
    ).toBeVisible()
    expect(within(completedTodayMetric).getByText('1/4')).toBeVisible()
    const timeTodayMetric = screen.getByLabelText('Time Today metric')
    expect(within(timeTodayMetric).getByText('0m')).toBeVisible()
    expect(
      within(timeTodayMetric).getByText(
        "Recorded time on today's submissions.",
      ),
    ).toBeVisible()
  })

  it('shows saved daily time alongside completed problems', async () => {
    const data = createDashboardAppShellData()
    data.overview.practiceProgress.recordedSecondsToday = 5100
    vi.mocked(sendMessage).mockResolvedValueOnce(data)

    renderOverviewScreen()

    const metric = await screen.findByLabelText('Time Today metric')
    expect(within(metric).getByText('1h 25m')).toBeVisible()
    expect(
      within(screen.getByLabelText('Completed Today metric')).getByText('1/4'),
    ).toBeVisible()
  })

  it('renders queue clear as the primary action while keeping active-track next visible', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(
      createDashboardAppShellData({
        recommendation: {
          title: 'Queue is clear',
          detail: 'No due reviews or extra practice are queued right now.',
          category: null,
          problem: null,
          dueAt: null,
        },
        queue: {
          dueCount: 0,
          newCount: 0,
          reinforcementCount: 0,
          items: [],
        },
        overview: {
          practiceProgress: {
            completedToday: 4,
            recordedSecondsToday: 0,
            dailyGoal: 4,
            currentStreak: 3,
            goalMetToday: true,
            todayDateKey: '2026-05-25',
          },
          queuePreview: [],
        },
        dashboard: {
          queuePreview: [],
        },
      }),
    )

    renderOverviewScreen()

    expect(
      await screen.findByRole('heading', { name: 'Queue Clear' }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open Library' })).toHaveAttribute(
      'href',
      '#/library',
    )
    expect(
      screen.getByRole('heading', {
        name: 'ByteByteGo Coding Patterns 101',
      }),
    ).toBeVisible()
    expect(screen.getByText('Pair Sum - Sorted')).toBeVisible()
  })

  it('renders active-track and queue preview problem actions', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(
      createDashboardAppShellData({
        overview: {
          practiceProgress: {
            completedToday: 1,
            recordedSecondsToday: 0,
            dailyGoal: 4,
            currentStreak: 0,
            goalMetToday: false,
            todayDateKey: '2026-05-25',
          },
          queuePreview: [
            createAppShellQueueItem({
              problem: {
                problemSlug: 'jump-game-iv',
                title: 'Jump Game IV',
                difficulty: 'hard',
                isPremium: false,
              },
            }),
          ],
        },
      }),
    )

    renderOverviewScreen()

    expect(
      await screen.findByRole('heading', {
        name: 'ByteByteGo Coding Patterns 101',
      }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Continue Path' })).toHaveAttribute(
      'href',
      'https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/',
    )

    const todayQueue = screen.getByRole('region', { name: 'Today Queue' })

    expect(within(todayQueue).getAllByText('Today Queue')).toHaveLength(1)
    expect(within(todayQueue).getByText('Jump Game IV')).toBeVisible()
    expect(within(todayQueue).getByText('Showing 1')).toBeVisible()
    expect(
      within(todayQueue).getByRole('link', { name: 'Open Jump Game IV' }),
    ).toHaveAttribute('href', 'https://leetcode.com/problems/jump-game-iv/')
  })

  it('labels queue preview items by their FSRS timing state', async () => {
    const overdue = createAppShellQueueItem({
      problem: {
        problemSlug: 'overdue-problem',
        title: 'Overdue Problem',
        difficulty: 'easy',
        isPremium: false,
      },
      state: {
        ...createAppShellQueueItem().state,
        problemSlug: 'overdue-problem',
        cardId: 'overdue-problem:default',
        dueAt: '2026-05-18T00:00:00.000Z',
        isDue: true,
        isOverdue: true,
      },
    })
    const dueToday = createAppShellQueueItem({
      reason: 'due-today',
      problem: {
        problemSlug: 'due-today-problem',
        title: 'Due Today Problem',
        difficulty: 'medium',
        isPremium: false,
      },
      state: {
        ...createAppShellQueueItem().state,
        problemSlug: 'due-today-problem',
        cardId: 'due-today-problem:default',
        dueAt: '2026-05-25T20:00:00.000Z',
        isDue: true,
        isOverdue: false,
      },
    })
    const reinforcement = createAppShellQueueItem({
      category: 'reinforcement',
      reason: 'reinforcement',
      problem: {
        problemSlug: 'reinforcement-problem',
        title: 'Reinforcement Problem',
        difficulty: 'hard',
        isPremium: false,
      },
      state: {
        ...createAppShellQueueItem().state,
        problemSlug: 'reinforcement-problem',
        cardId: 'reinforcement-problem:default',
        dueAt: '2026-06-01T00:00:00.000Z',
        isDue: false,
        isOverdue: false,
      },
    })
    const newProblem = createAppShellQueueItem({
      category: 'new',
      reason: 'new-problem',
      problem: {
        problemSlug: 'new-problem',
        title: 'New Problem',
        difficulty: 'easy',
        isPremium: false,
      },
      state: {
        ...createAppShellQueueItem().state,
        problemSlug: 'new-problem',
        cardId: 'new-problem:default',
        phase: 'new',
        status: 'new',
        isStarted: false,
        isDue: false,
        isOverdue: false,
        dueAt: null,
      },
    })

    vi.mocked(sendMessage).mockResolvedValueOnce(
      createDashboardAppShellData({
        recommendation: {
          title: overdue.problem.title,
          detail: 'Review overdue problem.',
          category: 'due',
          problem: overdue.problem,
          dueAt: overdue.state.dueAt,
        },
        queue: {
          dueCount: 2,
          newCount: 1,
          reinforcementCount: 1,
          items: [overdue, dueToday, reinforcement, newProblem],
        },
        overview: {
          practiceProgress: createDashboardAppShellData().practiceProgress,
          queuePreview: [overdue, dueToday, reinforcement, newProblem],
        },
        dashboard: {
          queuePreview: [overdue, dueToday, reinforcement, newProblem],
        },
      }),
    )

    renderOverviewScreen()

    const todayQueue = await screen.findByRole('region', {
      name: 'Today Queue',
    })

    expect(within(todayQueue).getByText('Overdue · May 18, 2026')).toBeVisible()
    expect(
      within(todayQueue).getByText('Due today · May 25, 2026'),
    ).toBeVisible()
    expect(within(todayQueue).getByText('Extra Practice')).toBeVisible()
    expect(within(todayQueue).getByText('New')).toBeVisible()
  })

  it('renders disabled free-practice track guidance without a path CTA', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(
      createDashboardAppShellData({
        activeTrack: {
          state: 'disabled-free-practice',
          trackId: null,
          title: 'Track guidance disabled',
          description: null,
          groupTitle: null,
          dueAt: null,
          progress: {
            completedCount: 0,
            totalCount: 0,
            percent: 0,
          },
          detail: 'Free Practice uses queue recommendations only.',
          nextProblem: null,
        },
      }),
    )

    renderOverviewScreen()

    expect(
      await screen.findByRole('heading', {
        name: 'Track guidance disabled',
      }),
    ).toBeVisible()
    expect(
      screen.getByText('Free Practice uses queue recommendations only.'),
    ).toBeVisible()
    expect(
      screen.queryByRole('link', { name: 'Continue Path' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open Tracks' })).toHaveAttribute(
      'href',
      '#/tracks',
    )
  })

  it('renders exhausted active-track guidance without a path CTA', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(
      createDashboardAppShellData({
        activeTrack: {
          state: 'exhausted',
          trackId: 'bytebytego-coding-patterns-101',
          title: 'ByteByteGo Coding Patterns 101',
          description: "ByteByteGo's coding patterns path.",
          groupTitle: 'Two Pointers',
          dueAt: null,
          progress: {
            completedCount: 101,
            totalCount: 101,
            percent: 100,
          },
          detail: 'No more problems in track.',
          nextProblem: null,
        },
      }),
    )

    renderOverviewScreen()

    expect(
      await screen.findByRole('heading', {
        name: 'ByteByteGo Coding Patterns 101',
      }),
    ).toBeVisible()
    expect(screen.getByText('No more problems in track.')).toBeVisible()
    expect(screen.getByLabelText('Active track progress')).toHaveAttribute(
      'aria-valuenow',
      '100',
    )
    expect(
      screen.queryByRole('link', { name: 'Continue Path' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open Tracks' })).toHaveAttribute(
      'href',
      '#/tracks',
    )
  })

  it('renders the empty new-user overview state', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(
      createDashboardAppShellData({
        recommendation: {
          title: 'Queue is clear',
          detail: 'No due reviews or extra practice are queued right now.',
          category: null,
          problem: null,
          dueAt: null,
        },
        activeTrack: {
          state: 'no-active-track',
          trackId: null,
          title: 'No active track selected.',
          description: null,
          groupTitle: null,
          dueAt: null,
          progress: {
            completedCount: 0,
            totalCount: 0,
            percent: 0,
          },
          detail: 'Choose a track when you want guided practice.',
          nextProblem: null,
        },
        queue: {
          dueCount: 0,
          newCount: 0,
          reinforcementCount: 0,
          items: [],
        },
        overview: {
          practiceProgress: {
            completedToday: 0,
            recordedSecondsToday: 0,
            dailyGoal: 4,
            currentStreak: 0,
            goalMetToday: false,
            todayDateKey: '2026-05-25',
          },
          queuePreview: [],
        },
        dashboard: {
          queuePreview: [],
        },
      }),
    )

    renderOverviewScreen()

    expect(
      await screen.findByRole('heading', { name: 'Queue Clear' }),
    ).toBeVisible()
    expect(screen.getByText('No active track selected.')).toBeVisible()
    expect(
      screen.getByText("No items are waiting in today's queue."),
    ).toBeVisible()
  })

  it('renders loading and error states, then retries the overview query', async () => {
    const user = userEvent.setup()
    const deferred = createDeferred<never>()
    vi.mocked(sendMessage)
      .mockReturnValueOnce(deferred.promise)
      .mockResolvedValueOnce(createDashboardAppShellData())

    renderOverviewScreen()

    expect(screen.getByText('Loading overview...')).toBeVisible()

    deferred.reject(new Error('offline'))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load Overview.',
    )

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(
      await screen.findByRole('heading', { name: 'Add Binary' }),
    ).toBeVisible()
    await waitFor(() => {
      expect(sendMessage).toHaveBeenCalledTimes(2)
    })
  })
})

function renderOverviewScreen() {
  const harness = createQueryTestHarness()

  render(
    <OverviewScreen
      libraryAction={<a href="#/library">Open Library</a>}
      tracksAction={<a href="#/tracks">Open Tracks</a>}
    />,
    { wrapper: harness.wrapper },
  )

  return harness
}

function createDeferred<T>() {
  let reject!: (reason?: unknown) => void
  let resolve!: (value: T | PromiseLike<T>) => void
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })

  return { promise, reject, resolve }
}
