import type { DashboardAppShellData } from '@/features/app-shell'
import type { AppShellQueueItem } from '@/features/app-shell/api/app-shell-contracts'

export function createDashboardAppShellData(
  overrides: Partial<DashboardAppShellData> = {},
): DashboardAppShellData {
  const queueItem = createAppShellQueueItem()
  const practiceProgress = {
    completedToday: 1,
    recordedSecondsToday: 0,
    dailyGoal: 4,
    currentStreak: 0,
  } satisfies DashboardAppShellData['overview']['practiceProgress']

  return {
    surface: 'dashboard',
    generatedAt: '2026-05-25T16:30:00.000Z',
    recommendation: {
      title: queueItem.problem.title,
      detail: 'Review easy.',
      category: 'due',
      reason: queueItem.reason,
      isOverdue: queueItem.state.isOverdue,
      problem: queueItem.problem,
      dueAt: queueItem.state.dueAt,
    },
    activeTrack: {
      state: 'ready',
      trackId: 'bytebytego-coding-patterns-101',
      title: 'ByteByteGo Coding Patterns 101',
      description: "ByteByteGo's coding patterns path.",
      groupTitle: 'Two Pointers',
      dueAt: null,
      progress: {
        completedCount: 1,
        totalCount: 101,
        percent: 1,
      },
      detail: 'Next: Pair Sum - Sorted',
      nextProblem: {
        problemSlug: 'two-sum-ii-input-array-is-sorted',
        title: 'Pair Sum - Sorted',
        difficulty: 'medium',
        isPremium: false,
      },
    },
    queue: {
      dueCount: 1,
    },
    overview: {
      practiceProgress,
      queuePreview: [queueItem],
    },
    ...overrides,
  }
}

export function createAppShellQueueItem(
  overrides: Partial<AppShellQueueItem> = {},
): AppShellQueueItem {
  const problem = {
    problemSlug: 'add-binary',
    title: 'Add Binary',
    difficulty: 'easy',
    isPremium: false,
    ...overrides.problem,
  } satisfies AppShellQueueItem['problem']

  return {
    category: 'due',
    reason: 'overdue',
    problem,
    state: {
      cardId: `${problem.problemSlug}:default`,
      isOverdue: true,
      dueAt: '2026-05-18T00:00:00.000Z',
    },
    ...overrides,
  }
}
