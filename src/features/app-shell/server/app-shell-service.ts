import { message as uiMessage } from '@/lib/i18n'
import {
  msgChooseATrackToRestoreGuidedProgression,
  msgExtraPractice,
  msgFreePracticeUsesQueueRecommendationsOnly,
  msgNext,
  msgNextInTrack,
  msgNoActiveTrack,
  msgNoMoreProblemsInTrack,
  msgNoNextProblemQueued,
  msgReview,
  msgReviewQueueIsClearForNow,
  msgStart,
  msgTrackGuidanceDisabled,
  msgUnhandledAppShellValue,
  msgUnknownDifficulty,
  msgNextProblemCategoryDifficulty,
  msgDifficultyEasyLowercase,
  msgDifficultyMediumLowercase,
  msgDifficultyHardLowercase,
} from '@/lib/i18n/messages'
import { isAiAssessmentAvailable } from '@/features/genai/server/genai-settings-service'
import { serializePracticeDisplaySummary } from '@/features/practice/api/practice-serializers'
import {
  getPracticeDetails,
  getPracticeProgressSummary,
} from '@/features/practice/server/practice-service'
import type { Problem } from '@/features/problems/domain'
import { getProblemContext } from '@/features/problems/server/problems-service'
import type { QueueItem } from '@/features/queue/domain'
import { getTodayQueue } from '@/features/queue/server/queue-service'
import type { UserSettings } from '@/features/settings/domain'
import { getSettings } from '@/features/settings/server/settings-service'
import type { ActiveTrack } from '@/features/tracks/domain'
import { getActiveTrack } from '@/features/tracks/server/tracks-service'
import { timeOverlayStartup } from '@/lib/performance/overlay-startup-timing'
import type { Db } from '@/platform/db'

import type {
  AppShellData,
  AppShellProblemSummary,
  AppShellQueueItem,
  AppShellRequest,
  OverlayNextStep,
} from '../api/app-shell-contracts'
import { createAppShellMetrics } from '../domain/app-shell-metrics'
import { buildAppShellRecommendation } from '../domain/popup-app-shell'

export async function getAppShellData(
  db: Db,
  request: AppShellRequest,
  now = new Date(),
): Promise<AppShellData> {
  switch (request.surface) {
    case 'popup':
      return getPopupAppShellData(db, now)
    case 'dashboard':
      return getDashboardAppShellData(db, now)
    case 'overlay':
      return getOverlayAppShellData(db, request, now)
    default:
      return assertNever(request)
  }
}

async function getPopupAppShellData(db: Db, now: Date) {
  const { settings, queue, activeTrack, practiceProgress } =
    await getMainAppShellData(db, now)

  return {
    generatedAt: now.toISOString(),
    surface: 'popup',
    metrics: createAppShellMetrics({
      dueCount: queue.dueCount,
      practiceProgress,
    }),
    recommendation: buildAppShellRecommendation(
      queue.topRecommendation
        ? serializeQueueItem(queue.topRecommendation)
        : null,
    ),
    activeTrack: serializeActiveTrack(activeTrack, settings.practice.mode),
    settings: {
      appearance: { themeMode: settings.appearance.themeMode },
      practice: { mode: settings.practice.mode },
    },
    popup: { queuePreview: queue.items.slice(0, 3).map(serializeQueueItem) },
  } satisfies AppShellData
}

async function getDashboardAppShellData(db: Db, now: Date) {
  const { settings, queue, activeTrack, practiceProgress } =
    await getMainAppShellData(db, now)

  return {
    generatedAt: now.toISOString(),
    surface: 'dashboard',
    recommendation: buildAppShellRecommendation(
      queue.topRecommendation
        ? serializeQueueItem(queue.topRecommendation)
        : null,
    ),
    activeTrack: serializeActiveTrack(activeTrack, settings.practice.mode),
    queue: { dueCount: queue.dueCount },
    overview: {
      practiceProgress: {
        completedToday: practiceProgress.completedToday,
        recordedSecondsToday: practiceProgress.recordedSecondsToday,
        dailyGoal: practiceProgress.dailyGoal,
        currentStreak: practiceProgress.currentStreak,
      },
      queuePreview: queue.items.slice(0, 5).map(serializeQueueItem),
    },
  } satisfies AppShellData
}

async function getMainAppShellData(db: Db, now: Date) {
  const [settings, queue] = await Promise.all([
    getSettings(db),
    getTodayQueue(db, now),
  ])
  const [activeTrack, practiceProgress] = await Promise.all([
    getActiveTrack(db, now),
    getPracticeProgressSummary(db, {
      dailyGoal: settings.practice.dailyGoal,
      now,
    }),
  ])
  return {
    settings,
    queue,
    activeTrack,
    practiceProgress,
  }
}

async function getOverlayAppShellData(
  db: Db,
  request: Extract<AppShellRequest, { surface: 'overlay' }>,
  now: Date,
) {
  const [settings, aiAssessmentAvailable] = await Promise.all([
    getSettings(db),
    isAiAssessmentAvailable(db),
  ])

  return {
    generatedAt: now.toISOString(),
    surface: 'overlay',
    overlay: {
      ...(await getOverlayPayload(db, request, now, settings)),
      aiAssessmentEnabled: settings.aiAssessment.enabled,
      aiAssessmentAvailable,
    },
  } satisfies AppShellData
}

async function getOverlayPayload(
  db: Db,
  request: Extract<AppShellRequest, { surface: 'overlay' }>,
  now: Date,
  settings: UserSettings,
) {
  if (!request.problemSlug) {
    return {
      appearance: settings.appearance,
      automation: serializeOverlayAutomation(settings),
      problem: null,
      practice: null,
      timing: settings.assessment,
      nextStep: null,
    }
  }

  const context = await getProblemContext(db, request.problemSlug)

  if (!context) {
    return {
      appearance: settings.appearance,
      automation: serializeOverlayAutomation(settings),
      problem: null,
      practice: null,
      timing: settings.assessment,
      nextStep: null,
    }
  }

  const [practice, queue, activeTrack] = await Promise.all([
    timeOverlayStartup('worker.overlay-practice', () =>
      getPracticeDetails(db, context.problem.slug, { now }),
    ),
    timeOverlayStartup('worker.overlay-queue', () => getTodayQueue(db, now)),
    timeOverlayStartup('worker.overlay-track', () => getActiveTrack(db, now)),
  ])
  const queueItems = queue.items.map(serializeQueueItem)
  const currentProblem = serializeProblemSummary(context.problem)
  const activeTrackNextProblem = activeTrack?.nextProblem
    ? serializeProblemSummary(activeTrack.nextProblem)
    : null

  return {
    appearance: settings.appearance,
    automation: serializeOverlayAutomation(settings),
    problem: currentProblem,
    practice: serializePracticeDisplaySummary(practice),
    timing: settings.assessment,
    nextStep: serializeOverlayNextStep({
      activeTrackNextProblem,
      currentProblem,
      queueItems,
    }),
  }
}

function serializeOverlayAutomation(settings: UserSettings) {
  return {
    autoDetectSolved: settings.overlay.autoDetectSolved,
  }
}

function serializeOverlayNextStep(input: {
  activeTrackNextProblem: AppShellProblemSummary | null
  currentProblem: AppShellProblemSummary
  queueItems: AppShellQueueItem[]
}): OverlayNextStep {
  if (
    input.activeTrackNextProblem &&
    input.activeTrackNextProblem.problemSlug !==
      input.currentProblem.problemSlug
  ) {
    return {
      kind: 'track',
      title: input.activeTrackNextProblem.title,
      detail: uiMessage(msgNextInTrack, {
        difficulty: formatDifficulty(input.activeTrackNextProblem.difficulty),
      }),
      problem: input.activeTrackNextProblem,
      category: null,
      dueAt: null,
    }
  }

  const recommendation = input.queueItems.find(
    (item) => item.problem.problemSlug !== input.currentProblem.problemSlug,
  )

  if (recommendation) {
    return {
      kind: 'recommendation',
      title: recommendation.problem.title,
      detail: uiMessage(msgNextProblemCategoryDifficulty, {
        category: formatQueueCategory(recommendation.category),
        difficulty: formatDifficulty(recommendation.problem.difficulty),
      }),
      problem: recommendation.problem,
      category: recommendation.category,
      dueAt: recommendation.state.dueAt,
    }
  }

  return {
    kind: 'empty',
    title: uiMessage(msgNoNextProblemQueued),
    detail: uiMessage(msgReviewQueueIsClearForNow),
    problem: null,
    category: null,
    dueAt: null,
  }
}

function serializeActiveTrack(
  activeTrack: ActiveTrack | null,
  practiceMode: UserSettings['practice']['mode'],
) {
  if (practiceMode === 'freePractice') {
    return {
      state: 'disabled-free-practice' as const,
      trackId: null,
      title: uiMessage(msgTrackGuidanceDisabled),
      description: null,
      groupTitle: null,
      dueAt: null,
      progress: {
        completedCount: 0,
        totalCount: 0,
        percent: 0,
      },
      detail: uiMessage(msgFreePracticeUsesQueueRecommendationsOnly),
      nextProblem: null,
    }
  }

  if (!activeTrack) {
    return {
      state: 'no-active-track' as const,
      trackId: null,
      title: uiMessage(msgNoActiveTrack),
      description: null,
      groupTitle: null,
      dueAt: null,
      progress: {
        completedCount: 0,
        totalCount: 0,
        percent: 0,
      },
      detail: uiMessage(msgChooseATrackToRestoreGuidedProgression),
      nextProblem: null,
    }
  }

  return {
    state: activeTrack.nextProblem
      ? ('ready' as const)
      : ('exhausted' as const),
    trackId: activeTrack.track.id,
    title: activeTrack.track.title,
    description: activeTrack.track.description,
    groupTitle: activeTrack.activeGroup?.title ?? null,
    dueAt: activeTrack.track.dueAt?.toISOString() ?? null,
    progress: activeTrack.progress,
    detail: readActiveTrackDetail(activeTrack),
    nextProblem: activeTrack.nextProblem
      ? serializeProblemSummary(activeTrack.nextProblem)
      : null,
  }
}

function readActiveTrackDetail(activeTrack: ActiveTrack) {
  if (activeTrack.nextProblem) {
    return uiMessage(msgNext, { title: activeTrack.nextProblem.title })
  }

  return uiMessage(msgNoMoreProblemsInTrack)
}

function serializeQueueItem(item: QueueItem): AppShellQueueItem {
  return {
    category: item.category,
    reason: item.reason,
    problem: {
      problemSlug: item.problemSlug,
      title: item.title,
      difficulty: item.difficulty,
      isPremium: item.isPremium,
    },
    state: {
      cardId: item.state.cardId,
      dueAt: item.state.dueAt?.toISOString() ?? null,
      isOverdue: item.state.isOverdue,
    },
  }
}

function serializeProblemSummary(problem: Problem): AppShellProblemSummary {
  return {
    problemSlug: problem.slug,
    title: problem.title,
    difficulty: problem.difficulty,
    isPremium: problem.isPremium,
  }
}

const queueCategoryLabelByCategory = {
  due: uiMessage(msgReview),
  new: uiMessage(msgStart),
  reinforcement: uiMessage(msgExtraPractice),
} as const satisfies Record<AppShellQueueItem['category'], string>

const difficultyLabelByDifficulty = {
  easy: msgDifficultyEasyLowercase,
  medium: msgDifficultyMediumLowercase,
  hard: msgDifficultyHardLowercase,
  unknown: uiMessage(msgUnknownDifficulty),
} as const satisfies Record<AppShellProblemSummary['difficulty'], string>

function formatQueueCategory(category: AppShellQueueItem['category']) {
  return queueCategoryLabelByCategory[category]
}

function formatDifficulty(difficulty: AppShellProblemSummary['difficulty']) {
  return uiMessage(difficultyLabelByDifficulty[difficulty])
}

function assertNever(value: never): never {
  void value
  throw new Error(uiMessage(msgUnhandledAppShellValue))
}
