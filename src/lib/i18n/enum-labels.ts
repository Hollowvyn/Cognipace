import { msgComparisonFlat } from '@/lib/i18n/messages'
import {
  msgPanDirectionLeft,
  msgPanDirectionRight,
  msgPanDirectionUp,
  msgPanDirectionDown,
} from './messages'
import {
  msgGroupingDay,
  msgGroupingWeek,
  msgGroupingMonth,
  msgGroupingYear,
} from './messages'
import { message } from './index'
import {
  msgAgain,
  msgComparison,
  msgEasy,
  msgError,
  msgEvidence,
  msgGoals,
  msgGood,
  msgHard,
  msgHeavy,
  msgIntervals,
  msgLearning,
  msgLight,
  msgMedium,
  msgMethod,
  msgNew,
  msgRatings,
  msgRecall,
  msgRelearning,
  msgReview,
  msgSaved,
  msgScores,
  msgScope,
  msgSummary,
  msgSuspended,
  msgUnknown,
  msgWarning,
} from './messages'

// State values remain invariant. Only their rendered English labels use messages.
const labels = {
  left: msgPanDirectionLeft,
  right: msgPanDirectionRight,
  up: msgPanDirectionUp,
  down: msgPanDirectionDown,
  flat: msgComparisonFlat,
  again: msgAgain,
  comparison: msgComparison,
  easy: msgEasy,
  error: msgError,
  evidence: msgEvidence,
  goals: msgGoals,
  good: msgGood,
  hard: msgHard,
  heavy: msgHeavy,
  intervals: msgIntervals,
  learning: msgLearning,
  light: msgLight,
  medium: msgMedium,
  method: msgMethod,
  new: msgNew,
  ratings: msgRatings,
  recall: msgRecall,
  relearning: msgRelearning,
  review: msgReview,
  saved: msgSaved,
  scores: msgScores,
  scope: msgScope,
  summary: msgSummary,
  suspended: msgSuspended,
  unknown: msgUnknown,
  warning: msgWarning,
} as const

export function displayEnumLabel(value: string | null | undefined): string {
  return message(
    value && Object.hasOwn(labels, value)
      ? labels[value as keyof typeof labels]
      : msgUnknown,
  )
}

const groupingMessages = {
  day: msgGroupingDay,
  week: msgGroupingWeek,
  month: msgGroupingMonth,
  year: msgGroupingYear,
} as const
export function displayGrouping(
  count: number,
  unit: keyof typeof groupingMessages,
): string {
  return message(groupingMessages[unit], { count })
}
