import { displayNumber, message as uiMessage } from '@/lib/i18n'
import {
  msgPracticeGoalProgress,
  msgCompletedToday,
  msgDailyGoalIsDisabled,
  msgGoalQualifiedDays,
  msgHM,
  msgNoReviewPressureIsWaitingTryExtraPracticeFor,
  msgOpenLibrarybcb71c,
  msgOpenProblem9b0e46,
  msgProblemsReadyForReview,
  msgQueueClear,
  msgRecordedTimeOnTodaySSubmissions,
  msgReview,
  msgReviewNow,
  msgReviewsDue,
  msgStreak,
  msgTimeToday,
  msgUniqueProblemsPracticed,
  msgCompactMinutes,
  msgCompactHours,
  msgLessThanCompactMinutes,
} from '@/lib/i18n/messages'
import type {
  AppShellQueueItem,
  DashboardAppShellData,
} from '../api/app-shell-contracts'

import { getQueueItemStatusPresentation } from './queue-item-status-presentation'

export interface DashboardOverviewMetricView {
  label: string
  value: string
  caption: string
}

export type DashboardOverviewPrimaryView =
  | {
      kind: 'problem'
      kicker: 'Review Now'
      title: string
      detail: string
      actionLabel: 'Open Problem'
      categoryLabel: string
      dueAt: string | null
      isOverdue: boolean
      problem: NonNullable<DashboardAppShellData['recommendation']['problem']>
    }
  | {
      kind: 'queue-clear'
      kicker: 'Review Now'
      title: 'Queue Clear'
      detail: string
      actionLabel: 'Open Library'
    }

export interface DashboardOverviewView {
  primary: DashboardOverviewPrimaryView
  metrics: DashboardOverviewMetricView[]
  activeTrack: DashboardAppShellData['activeTrack']
  queuePreview: AppShellQueueItem[]
}

export function createDashboardOverviewView(
  data: DashboardAppShellData,
): DashboardOverviewView {
  return {
    primary: createPrimaryView(data),
    metrics: createMetricViews(data),
    activeTrack: data.activeTrack,
    queuePreview: data.overview.queuePreview.slice(0, 5),
  }
}

function createPrimaryView(
  data: DashboardAppShellData,
): DashboardOverviewPrimaryView {
  const problem = data.recommendation.problem

  if (!problem) {
    return {
      kind: 'queue-clear',
      kicker: uiMessage(msgReviewNow),
      title: uiMessage(msgQueueClear),
      detail: uiMessage(msgNoReviewPressureIsWaitingTryExtraPracticeFor),
      actionLabel: uiMessage(msgOpenLibrarybcb71c),
    }
  }

  const queueItemStatus = data.recommendation.reason
    ? getQueueItemStatusPresentation(data.recommendation.reason)
    : null

  return {
    kind: 'problem',
    kicker: uiMessage(msgReviewNow),
    title: problem.title,
    detail: data.recommendation.detail,
    actionLabel: uiMessage(msgOpenProblem9b0e46),
    categoryLabel: queueItemStatus?.label ?? uiMessage(msgReview),
    dueAt: data.recommendation.dueAt,
    isOverdue: data.recommendation.isOverdue,
    problem,
  }
}

function createMetricViews(
  data: DashboardAppShellData,
): DashboardOverviewMetricView[] {
  const progress = data.overview.practiceProgress

  return [
    {
      label: uiMessage(msgReviewsDue),
      value: displayNumber(data.queue.dueCount),
      caption: uiMessage(msgProblemsReadyForReview),
    },
    {
      label: uiMessage(msgCompletedToday),
      value:
        progress.dailyGoal > 0
          ? uiMessage(msgPracticeGoalProgress, {
              completed: progress.completedToday,
              goal: progress.dailyGoal,
            })
          : displayNumber(progress.completedToday),
      caption:
        progress.dailyGoal > 0
          ? uiMessage(msgUniqueProblemsPracticed)
          : uiMessage(msgDailyGoalIsDisabled),
    },
    {
      label: uiMessage(msgStreak),
      value: displayNumber(progress.currentStreak),
      caption: uiMessage(msgGoalQualifiedDays),
    },
    {
      label: uiMessage(msgTimeToday),
      value: formatRecordedTime(progress.recordedSecondsToday),
      caption: uiMessage(msgRecordedTimeOnTodaySSubmissions),
    },
  ]
}

function formatRecordedTime(seconds: number) {
  if (seconds === 0) return uiMessage(msgCompactMinutes, { minutes: 0 })

  const totalMinutes = Math.floor(seconds / 60)
  if (totalMinutes === 0)
    return uiMessage(msgLessThanCompactMinutes, { minutes: 1 })

  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60

  if (hours === 0) return uiMessage(msgCompactMinutes, { minutes })

  return minutes === 0
    ? uiMessage(msgCompactHours, { hours })
    : uiMessage(msgHM, { hours: hours, minutes: minutes })
}
