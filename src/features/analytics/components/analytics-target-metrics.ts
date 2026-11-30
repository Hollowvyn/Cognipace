import { message as uiMessage } from '@/lib/i18n'
import {
  msgGoodEasyAtLeastRecall,
  msgGoodEasyValidFirstRecordedOutcomesIndependentGoal,
  msgHardGoodEasyUpToReviewSuccess,
  msgHardGoodEasyValidFirstRecordedOutcomesIndependentGoal,
  msgTargetFirstAttemptSuccess,
  msgTargetGoodEasy,
  msgTargetRecall,
  msgTargetReviewSuccess,
} from '@/lib/i18n/messages'
import type { AnalyticsTargets } from '@/features/settings/domain'

import { formatPercent } from './charts/chart-shared'

export const targetMetrics = {
  recall: {
    key: 'targetRecall',
    label: uiMessage(msgTargetRecall),
    color: 'var(--cp-analytics-target)',
    hint: (targets: AnalyticsTargets) =>
      uiMessage(msgHardGoodEasyUpToReviewSuccess, {
        percent: formatPercent(targets.targetReviewSuccess),
      }),
  },
  reviewSuccess: {
    key: 'targetReviewSuccess',
    label: uiMessage(msgTargetReviewSuccess),
    color: 'var(--cp-analytics-target)',
    hint: (targets: AnalyticsTargets) =>
      uiMessage(msgGoodEasyAtLeastRecall, {
        percent: formatPercent(targets.targetRecall),
      }),
  },
  firstAttemptSuccess: {
    key: 'targetFirstAttemptSuccess',
    label: uiMessage(msgTargetFirstAttemptSuccess),
    color: 'var(--cp-analytics-first-success)',
    hint: () =>
      uiMessage(msgHardGoodEasyValidFirstRecordedOutcomesIndependentGoal),
  },
  firstAttemptGoodEasy: {
    key: 'targetFirstAttemptGoodEasy',
    label: uiMessage(msgTargetGoodEasy),
    color: 'var(--cp-analytics-first-good-easy)',
    hint: () => uiMessage(msgGoodEasyValidFirstRecordedOutcomesIndependentGoal),
  },
} as const

export type TargetMetric = keyof typeof targetMetrics
