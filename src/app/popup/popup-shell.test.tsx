import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { createPopupAppShellView } from '@/features/app-shell'
import type {
  AppShellProblemSummary,
  PopupAppShellController,
  PopupAppShellData,
} from '@/features/app-shell'
import { createSerializedNormalizedPracticeState } from '@/testing/practice-fixtures'

import { PopupShell } from './popup-shell'

const twoSum = {
  problemSlug: 'two-sum',
  title: 'Two Sum',
  difficulty: 'easy',
  isPremium: false,
} satisfies AppShellProblemSummary

const validParentheses = {
  problemSlug: 'valid-parentheses',
  title: 'Valid Parentheses',
  difficulty: 'easy',
  isPremium: false,
} satisfies AppShellProblemSummary

const shellGeneratedAt = new Date(2026, 0, 1, 12, 0, 0).toISOString()

const shellData = {
  surface: 'popup',
  generatedAt: shellGeneratedAt,
  status: {
    label: 'Practice ready',
    detail: '1 due, 1 new, 0 reinforcement available.',
  },
  metrics: [
    { label: 'Reviews Due', value: '1' },
    { label: 'Streak', value: '0 days' },
  ],
  practiceProgress: {
    completedToday: 0,
    recordedSecondsToday: 0,
    dailyGoal: 4,
    currentStreak: 0,
    goalMetToday: false,
    todayDateKey: '2026-01-01',
  },
  recommendation: {
    title: 'Valid Parentheses',
    detail: 'Review easy.',
    category: 'due',
    problem: validParentheses,
    dueAt: '2025-12-31T00:00:00.000Z',
  },
  activeTrack: {
    state: 'ready',
    trackId: 'leetcode-75',
    title: 'LeetCode 75',
    description: 'Focused starter track for interview patterns.',
    groupTitle: 'Arrays and Hashing',
    dueAt: '2026-03-01T00:00:00.000Z',
    progress: {
      completedCount: 0,
      totalCount: 1,
      percent: 0,
    },
    detail: 'Next: Two Sum',
    nextProblem: twoSum,
  },
  queue: {
    dueCount: 1,
    newCount: 1,
    reinforcementCount: 0,
    items: [
      {
        category: 'due',
        reason: 'overdue',
        problem: validParentheses,
        state: {
          problemSlug: 'valid-parentheses',
          cardId: 'valid-parentheses:default',
          status: 'review',
          phase: 'review',
          dueAt: '2025-12-31T00:00:00.000Z',
          eligibleOn: '2025-12-31',
          lastReviewedAt: '2025-12-01T00:00:00.000Z',
          reviewCount: 1,
          lapses: 0,
          difficulty: 5,
          stability: 1,
          scheduledDays: 1,
          isSuspended: false,
          isStarted: true,
          isDue: true,
          isOverdue: true,
          overdueDays: 1,
          retrievability: 0.4,
          reviewHistory: [],
          recentAttempts: [],
          latestAttempt: null,
        },
      },
    ],
  },
  settings: {
    appearance: {
      themeMode: 'system',
    },
    practice: {
      dailyGoal: 4,
      mode: 'studyPlan',
      problemFilters: {
        skipPremium: false,
      },
    },
    review: {
      targetRetention: 0.9,
      order: 'dueFirst',
    },
    assessment: {
      requireSolveTime: false,
      strictTiming: false,
      timeTargetsMinutes: {
        easy: 20,
        medium: 35,
        hard: 50,
      },
    },
    aiAssessment: { enabled: false, provider: 'openai', model: '' },
  },
  popup: {
    queuePreview: [],
  },
} satisfies PopupAppShellData

describe('PopupShell', () => {
  it('offers retry without claiming the queue is clear after a failed shell read', async () => {
    const controller = createController({
      loadState: 'error',
      view: {
        ...createPopupAppShellView(shellData),
        recommendation: {
          title: 'Queue Clear',
          emptyCopy:
            'No review pressure right now. Your review queue is clear.',
          problem: null,
          reason: null,
          difficulty: null,
        },
      },
      status: {
        scope: 'surface',
        message: 'Practice data could not load.',
        isError: true,
      },
    })
    render(<PopupShell controller={controller} />)
    expect(
      screen.queryByRole('heading', { name: 'Queue Clear' }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText(
        'No review pressure right now. Your review queue is clear.',
      ),
    ).not.toBeInTheDocument()
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Retry loading practice' }))
    expect(controller.actions.retryLoad).toHaveBeenCalledOnce()
    expect(screen.getByRole('button', { name: 'Open Settings' })).toBeEnabled()
  })

  it('keeps the mode action focused when its label and view change', async () => {
    const controller = createController()
    const { rerender } = render(<PopupShell controller={controller} />)
    const action = screen.getByRole('button', { name: 'Start freestyle mode' })
    await userEvent.setup().click(action)
    rerender(
      <PopupShell controller={createController({ isUpdatingStudyMode: true })} />,
    )
    expect(action).toBeEnabled()
    expect(action).toHaveAttribute('aria-disabled', 'true')
    expect(action).toHaveFocus()
    rerender(
      <PopupShell
        controller={createController({
          view: {
            ...controller.view,
            studyMode: {
              kind: 'freePractice',
              title: 'Freestyle',
              body: 'Practice freely.',
              modeActionLabel: 'Start study mode',
            },
          },
        })}
      />,
    )
    expect(
      screen.getByRole('button', { name: 'Start study mode' }),
    ).toHaveFocus()
  })

  it('announces a shuffled title and reason in the same persistent live region', async () => {
    const controller = createController({ canShuffleRecommendation: true })
    const { rerender } = render(<PopupShell controller={controller} />)
    const status = screen.getByRole('status', { name: 'Recommendation update' })
    expect(status).toBeEmptyDOMElement()
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Shuffle recommendation' }))
    rerender(
      <PopupShell
        controller={createController({
          canShuffleRecommendation: true,
          view: {
            ...controller.view,
            recommendation: {
              ...controller.view.recommendation,
              title: 'Two Sum',
              problem: twoSum,
              reason: { label: 'New', tone: 'info' },
            },
          },
        })}
      />,
    )
    expect(status).toHaveTextContent('Two Sum. New')
    expect(status).toHaveAttribute('aria-live', 'polite')
  })

  it('uses meaningful heading and progress text without an unsupported generic label', () => {
    render(<PopupShell controller={createController()} />)
    expect(
      screen.getByRole('heading', { level: 1, name: 'CogniPace practice' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Track progress:')).toBeInTheDocument()
    expect(
      screen.queryByLabelText('Track progress 0 percent complete'),
    ).not.toBeInTheDocument()
  })

  it('offers Extra Practice separately from the automatic recommendation', async () => {
    const user = userEvent.setup()
    const controller = createController({
      extraPractice: {
        item: {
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
        isLoading: false,
        hasRequested: true,
        error: null,
      },
    })

    render(<PopupShell controller={controller} />)
    expect(screen.getByText('Valid Parentheses')).toBeVisible()
    expect(screen.getByText('Future Card')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Extra Practice' }))
    expect(controller.actions.requestExtraPractice).toHaveBeenCalledOnce()
    await user.click(
      screen.getByRole('button', { name: 'Open Extra Practice' }),
    )
    expect(controller.actions.openProblem).toHaveBeenCalledWith(
      expect.objectContaining({ problemSlug: 'future-card' }),
      'recommendation',
    )
  })

  it.each([
    [true, false, null, 'Finding extra practice...'],
    [false, true, null, 'No future review cards available for extra practice.'],
    [false, false, 'Queue read failed', 'Queue read failed'],
  ] as const)(
    'shows Extra Practice loading, empty, and error states',
    (isLoading, hasRequested, error, message) => {
      render(
        <PopupShell
          controller={createController({
            extraPractice: { item: null, isLoading, hasRequested, error },
          })}
        />,
      )
      expect(screen.getByText(message)).toBeVisible()
    },
  )

  it('applies the saved appearance theme to the popup surface', () => {
    render(
      <PopupShell
        controller={createController({
          data: {
            ...shellData,
            settings: {
              ...shellData.settings,
              appearance: {
                themeMode: 'dark',
              },
            },
          },
        })}
      />,
    )

    expect(screen.getByRole('main')).toHaveAttribute('data-cp-theme', 'dark')
  })

  it('renders real popup data and routes user actions through callbacks', async () => {
    const user = userEvent.setup()
    const controller = createController({ canShuffleRecommendation: true })

    render(<PopupShell controller={controller} />)

    expect(
      screen.getByRole('heading', { name: 'CogniPace practice' }),
    ).toBeInTheDocument()
    const metrics = screen.getByRole('region', { name: 'Practice Metrics' })
    expect(within(metrics).getByText('Reviews Due')).toBeInTheDocument()
    expect(within(metrics).getByText('0 days')).toBeInTheDocument()

    const recommendation = screen.getByRole('region', {
      name: 'Valid Parentheses',
    })
    expect(within(recommendation).queryByText('Due')).toBeNull()
    expect(within(recommendation).queryByText('Due today')).toBeNull()
    expect(within(recommendation).getByText('Easy')).toBeInTheDocument()
    expect(within(recommendation).getAllByText('Overdue')).toHaveLength(1)

    const activeTrack = screen.getByRole('region', { name: 'LeetCode 75' })
    expect(within(activeTrack).getByText('59 days left')).toBeInTheDocument()
    expect(within(activeTrack).queryByText('Due Mar 1, 2026')).toBeNull()
    expect(
      within(activeTrack).getByText('Arrays and Hashing'),
    ).toBeInTheDocument()
    expect(screen.getByText('Track progress:')).toBeInTheDocument()
    expect(within(activeTrack).getByText('Two Sum')).toBeInTheDocument()
    expect(within(activeTrack).getByText('Continue track')).toBeVisible()
    expect(
      screen.queryByText(/Open the current best review target/i),
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', { name: 'CogniPace, open Overview' }),
    )
    await user.click(screen.getByRole('button', { name: 'Open Settings' }))
    await user.click(screen.getByRole('button', { name: 'Open Tracks' }))
    await user.click(
      within(recommendation).getByRole('button', {
        name: 'View problem details',
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Open Problem' }))
    await user.click(
      within(activeTrack).getByRole('button', { name: 'Continue track' }),
    )
    await user.click(
      screen.getByRole('button', { name: 'Shuffle recommendation' }),
    )
    await user.click(
      screen.getByRole('button', { name: 'Start freestyle mode' }),
    )

    expect(controller.actions.openOverview).toHaveBeenCalledTimes(1)
    expect(controller.actions.openSettings).toHaveBeenCalledTimes(1)
    expect(controller.actions.openTracks).toHaveBeenCalledTimes(1)
    expect(controller.actions.openProblemDetails).toHaveBeenCalledWith(
      validParentheses.problemSlug,
    )
    expect(controller.actions.openProblem).toHaveBeenNthCalledWith(
      1,
      validParentheses,
      'recommendation',
    )
    expect(controller.actions.openProblem).toHaveBeenNthCalledWith(
      2,
      twoSum,
      'track',
    )
    expect(controller.actions.shuffleRecommendation).toHaveBeenCalledTimes(1)
    expect(controller.actions.toggleStudyMode).toHaveBeenCalledTimes(1)
  })

  it('renders exactly one Due today badge for a due-today recommendation', () => {
    const dueTodayData = {
      ...shellData,
      recommendation: {
        ...shellData.recommendation,
        dueAt: '2026-01-01T00:00:00.000Z',
      },
      queue: {
        ...shellData.queue,
        items: shellData.queue.items.map((item) => ({
          ...item,
          reason: 'due-today' as const,
          state: { ...item.state, isOverdue: false },
        })),
      },
    }

    render(<PopupShell controller={createController({ data: dueTodayData })} />)

    const recommendation = screen.getByRole('region', {
      name: 'Valid Parentheses',
    })
    expect(within(recommendation).getAllByText('Due today')).toHaveLength(1)
    expect(within(recommendation).queryByText('Overdue')).toBeNull()
  })

  it('uses the popup preview reason when the aggregate queue omits the recommendation', () => {
    const previewOnlyData = {
      ...shellData,
      queue: { ...shellData.queue, items: [] },
      popup: {
        queuePreview: [
          {
            ...shellData.queue.items[0]!,
            reason: 'overdue' as const,
          },
        ],
      },
    }

    render(
      <PopupShell controller={createController({ data: previewOnlyData })} />,
    )

    const recommendation = screen.getByRole('region', {
      name: 'Valid Parentheses',
    })
    expect(within(recommendation).getAllByText('Overdue')).toHaveLength(1)
  })

  it('renders the freestyle card without active-track affordances in freestyle mode', () => {
    render(
      <PopupShell
        controller={createController({
          data: {
            ...shellData,
            settings: {
              ...shellData.settings,
              practice: {
                ...shellData.settings.practice,
                mode: 'freePractice',
              },
            },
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
          },
          studyMode: 'freePractice',
        })}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'Track guidance disabled' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Freestyle Mode')).toBeInTheDocument()
    expect(
      screen.getByText('Queue-first practice without track guidance.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Start study mode' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Open Tracks' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Continue track' })).toBeNull()
    expect(screen.queryByText('Active Track')).toBeNull()
    expect(screen.queryByText('Up Next')).toBeNull()
    expect(screen.queryByText('Two Sum')).toBeNull()
    expect(screen.queryByText('Arrays and Hashing')).toBeNull()
    const freePractice = screen.getByRole('region', {
      name: 'Track guidance disabled',
    })
    expect(within(freePractice).queryByText('59 days left')).toBeNull()
    expect(within(freePractice).queryByText('Overdue')).toBeNull()
    expect(
      within(freePractice).queryByLabelText(
        /Track progress .* percent complete/i,
      ),
    ).toBeNull()
  })

  it('renders overdue active-track target status without a full due date', () => {
    render(
      <PopupShell
        controller={createController({
          data: {
            ...shellData,
            generatedAt: new Date(2026, 2, 2, 12, 0, 0).toISOString(),
          },
        })}
      />,
    )

    const activeTrack = screen.getByRole('region', { name: 'LeetCode 75' })
    expect(within(activeTrack).getByText('Overdue')).toBeInTheDocument()
    expect(within(activeTrack).queryByText('Due Mar 1, 2026')).toBeNull()
  })

  it('derives the study card from active-track state when settings mode is stale', () => {
    render(
      <PopupShell
        controller={createController({
          data: {
            ...shellData,
            settings: {
              ...shellData.settings,
              practice: {
                ...shellData.settings.practice,
                mode: 'freePractice',
              },
            },
          },
        })}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'LeetCode 75' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Free Practice' }),
    ).not.toBeInTheDocument()
  })

  it('guards the mode action while saving and keeps it keyboard focusable', async () => {
    const controller = createController({ isUpdatingStudyMode: true })
    render(
      <PopupShell controller={controller} />,
    )
    const action = screen.getByRole('button', { name: 'Start freestyle mode' })
    expect(action).toBeEnabled()
    expect(action).toHaveAttribute('aria-disabled', 'true')
    const user = userEvent.setup()
    await user.click(action)
    await user.keyboard('{Enter} ')
    expect(controller.actions.toggleStudyMode).not.toHaveBeenCalled()
  })

  it('renders compact empty and no-active-track states', () => {
    render(
      <PopupShell
        controller={createController({
          data: {
            ...shellData,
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
              title: 'No active track',
              description: null,
              groupTitle: null,
              dueAt: null,
              progress: {
                completedCount: 0,
                totalCount: 0,
                percent: 0,
              },
              detail: 'Choose a track to restore guided progression.',
              nextProblem: null,
            },
            queue: {
              ...shellData.queue,
              dueCount: 0,
              newCount: 0,
              reinforcementCount: 0,
              items: [],
            },
            popup: { queuePreview: [] },
          },
        })}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'Queue Clear' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'No active track' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Your review queue is clear/i)).toBeInTheDocument()
    expect(screen.queryByText('Up Next')).not.toBeInTheDocument()
  })

  it('surfaces load failure and disables study mode changes', () => {
    render(
      <PopupShell
        controller={createController({
          status: {
            scope: 'surface',
            message: 'Failed to load popup data.',
            isError: true,
          },
          canToggleStudyMode: false,
        })}
      />,
    )

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Failed to load popup data.',
    )
    expect(
      screen.getByRole('button', { name: 'Start freestyle mode' }),
    ).toHaveAttribute('aria-disabled', 'true')
  })
})

function createController(
  overrides: Partial<PopupAppShellController> = {},
): PopupAppShellController {
  const data = overrides.data ?? shellData
  const studyMode = overrides.studyMode ?? data.settings.practice.mode
  const view = overrides.view ?? createPopupAppShellView(data)

  return {
    data,
    view,
    studyMode,
    status: null,
    loadState: 'ready',
    isUpdatingStudyMode: false,
    canToggleStudyMode: true,
    canShuffleRecommendation: false,
    extraPractice: {
      item: null,
      isLoading: false,
      hasRequested: false,
      error: null,
    },
    actions: {
      retryLoad: vi.fn(),
      openOverview: vi.fn(),
      openSettings: vi.fn(),
      openTracks: vi.fn(),
      openProblemDetails: vi.fn(),
      openProblem: vi.fn(),
      shuffleRecommendation: vi.fn(),
      requestExtraPractice: vi.fn(),
      toggleStudyMode: vi.fn(),
    },
    ...overrides,
  }
}
