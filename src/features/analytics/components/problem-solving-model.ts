import { displayNumber, displayPercent, message as uiMessage } from '@/lib/i18n'
import {
  msgEasy,
  msgGoodEasy,
  msgHard,
  msgHardGoodEasy,
  msgMedium,
  msgPp3e37b8,
  msgSparseComparison,
  msgUnavailableComparison,
  msgUnknown,
} from '@/lib/i18n/messages'
import type { AnalyticsViews } from '../api/analytics-contracts'
import { targetMetrics } from './analytics-target-metrics'

export type ProblemView = AnalyticsViews['problemSolving']
export type ProblemCohort = keyof ProblemView['cohorts']
export type ProblemRow = ProblemView['cohorts']['newProblems']['rows'][number]
export type DifficultyStats = ProblemRow['difficulties']['easy']
export type KnownDifficulty = 'easy' | 'medium' | 'hard'
export type OutcomeMeasure = 'successRate' | 'goodEasyRate'
export type TimeUnits = 'targetPercent' | 'minutes'
export type TimingPopulation = 'all' | 'successful'

export const difficulties = [
  {
    key: 'easy',
    label: uiMessage(msgEasy),
    shape: 'circle',
    symbol: '●',
    color: 'var(--cp-analytics-first-success)',
  },
  {
    key: 'medium',
    label: uiMessage(msgMedium),
    shape: 'diamond',
    symbol: '◆',
    color: 'var(--cp-analytics-first-good-easy)',
  },
  {
    key: 'hard',
    label: uiMessage(msgHard),
    shape: 'triangle',
    symbol: '▲',
    color: 'var(--cp-analytics-attention)',
  },
] as const
export const mixDifficulties = [
  ...difficulties,
  {
    key: 'unknown',
    label: uiMessage(msgUnknown),
    symbol: '■',
    color: 'var(--cp-analytics-first-shared-target)',
  },
] as const

export function outcomeLabel(measure: OutcomeMeasure) {
  return measure === 'successRate'
    ? uiMessage(msgHardGoodEasy)
    : uiMessage(msgGoodEasy)
}
export function outcomeNumerator(
  stats: DifficultyStats,
  measure: OutcomeMeasure,
) {
  return measure === 'successRate' ? stats.hardGoodEasy : stats.goodEasy
}
export function problemGoal(
  view: ProblemView,
  cohort: ProblemCohort,
  measure: OutcomeMeasure,
) {
  const metric =
    cohort === 'newProblems'
      ? measure === 'successRate'
        ? 'firstAttemptSuccess'
        : 'firstAttemptGoodEasy'
      : measure === 'successRate'
        ? 'recall'
        : 'reviewSuccess'
  const { key, label } = targetMetrics[metric]
  return { metric, key, label, value: view.targets[key] } as const
}
export function timeValue(
  seconds: number | null,
  difficulty: KnownDifficulty,
  units: TimeUnits,
  targets: ProblemView['timeTargetsMinutes'],
) {
  return seconds === null
    ? null
    : units === 'minutes'
      ? seconds / 60
      : (seconds / (targets[difficulty] * 60)) * 100
}
export function outcomeText(value: number | null) {
  return value === null
    ? '—'
    : displayPercent(value, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      })
}
export function timeText(value: number | null, units: TimeUnits) {
  return value === null
    ? '—'
    : units === 'minutes'
      ? displayNumber(value, {
          style: 'unit',
          unit: 'minute',
          unitDisplay: 'short',
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })
      : displayPercent(value / 100, {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        })
}
export function comparisonText(
  current: DifficultyStats,
  previous: DifficultyStats,
  measure: OutcomeMeasure,
) {
  if (current.validRatings < 10 || previous.validRatings < 10)
    return uiMessage(msgSparseComparison)
  const now = current[measure]
  const before = previous[measure]
  if (now === null || before === null)
    return uiMessage(msgUnavailableComparison)
  const delta = (now - before) * 100
  return uiMessage(msgPp3e37b8, {
    value: delta > 0 ? '+' : '',
    toFixed: displayNumber(delta, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }),
  })
}
export function mixShares(row: ProblemRow, measure: 'assessments' | 'time') {
  const values = mixDifficulties.map(({ key }) =>
    measure === 'assessments'
      ? row.difficulties[key].recordedAssessments
      : row.difficulties[key].time.all.totalSeconds,
  )
  const total = values.reduce((sum, value) => sum + value, 0)
  return values.map((value) => (total > 0 ? value / total : null))
}
