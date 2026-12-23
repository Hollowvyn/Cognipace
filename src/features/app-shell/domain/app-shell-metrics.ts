import { displayNumber, message as uiMessage } from '@/lib/i18n'
import { msgDayCount } from '@/lib/i18n/quantity-messages'
import { msgReviewsDue, msgStreak } from '@/lib/i18n/messages'
import type { PracticeProgressSummary } from '@/features/practice'

export interface AppShellMetricsInput {
  dueCount: number
  practiceProgress: Pick<PracticeProgressSummary, 'currentStreak'>
}

export function createAppShellMetrics(input: AppShellMetricsInput) {
  return [
    { label: uiMessage(msgReviewsDue), value: displayNumber(input.dueCount) },
    {
      label: uiMessage(msgStreak),
      value: formatPracticeStreakValue(input.practiceProgress.currentStreak),
    },
  ]
}

function formatPracticeStreakValue(streak: number) {
  const normalizedStreak = Math.max(0, Math.round(streak))

  return uiMessage(msgDayCount, { count: normalizedStreak })
}
