import { message as uiMessage, displayPercent, displayNumber } from '@/lib/i18n'
import {
  msgAgain,
  msgAgain0Hard50Good80Easy100Points,
  msgAllRetainedSelectedPeriodAssessmentsIndependentOfPerformancePopulation,
  msgAssessmentDaysRecordedDistinctProblems,
  msgAssessmentShare,
  msgAssessments,
  msgBacklog,
  msgBreakdown,
  msgChange64fbd9,
  msgCompare,
  msgCompletedConfidently,
  msgCompletedEasily,
  msgCompletedWithDifficulty,
  msgContext,
  msgCount,
  msgCumulativeScore,
  msgCumulativeValid,
  msgCumulativeValidPointsUnits,
  msgDescription,
  msgDifficulty,
  msgDifficultyMixMeasure,
  msgDifficultyOutcomeDisplay,
  msgDifficultyOutcomes,
  msgEasy,
  msgEnd,
  msgEvidence,
  msgEvidenceUnavailable,
  msgExactRecordedSuccessfulSeconds,
  msgExactValues,
  msgExactWeightedScore,
  msgFirstAttempts,
  msgFixedPoints,
  msgFollowUpPractice,
  msgGoals,
  msgGood,
  msgGoodEasy,
  msgGoodEasyValidInvalidExcluded,
  msgGuidance,
  msgHard,
  msgHardGoodEasy,
  msgHeld,
  msgHintsRetriesAndEarlierExposureAreUnknownFollowUp,
  msgInfluence,
  msgInterval,
  msgIntervalDifficulty,
  msgIntervalScore,
  msgIntervalWeightedPoints,
  msgIntervalWeightedUnits,
  msgIntervals,
  msgInvalidExcluded,
  msgLastUpdate,
  msgLastUpdate282b26,
  msgLastUpdatee9e836,
  msgMemoryStrength,
  msgMethod,
  msgMix,
  msgMixDisplay,
  msgMixMeasure,
  msgMixSettings,
  msgMore,
  msgNeedsMorePractice,
  msgNewProblems,
  msgNewProblemsUsesTheEarliestRetainedRawAssessmentPer,
  msgNewValid,
  msgNewValidIntervalScore,
  msgNoNewRatings,
  msgNoPreviousPeriod,
  msgNoPreviousPeriodForAllTime,
  msgNoValidRatingsInThisPeriodInvalidRecordedRatings,
  msgNoValidRatingsYet,
  msgNone,
  msgNumeratorValid,
  msgOutcomeMeasure,
  msgOutcomeMeasure1794f8,
  msgOutcomeSettings,
  msgOverview,
  msgPartial,
  msgPerformance,
  msgPerformanceCumulativeChart,
  msgPerformanceDetailSection,
  msgPerformanceBreakdown,
  msgPerformanceDifficultyExactValues,
  msgPerformanceDifficultyOutcomesExactValues,
  msgPerformanceEvidenceExactValues,
  msgPerformanceEvidenceScope,
  msgPerformanceGoal,
  msgPerformanceIntervalsExactValues,
  msgPerformanceMethodPages,
  msgPerformanceMixExactValues,
  msgPerformanceOverview,
  msgPerformancePooledOutcomesExactValues,
  msgPerformancePopulation,
  msgPerformanceRatingsExactValues,
  msgPerformanceRows,
  msgPoints,
  msgPoints537e4e,
  msgPooledOutcomeDisplay,
  msgPooledOutcomes,
  msgPopulation,
  msgPractice,
  msgPriorAgain,
  msgPriorEasy,
  msgPriorGood,
  msgPriorHard,
  msgPriorInvalid,
  msgPriorPeriod,
  msgPriorRate,
  msgPriorRecorded,
  msgPriorScore,
  msgPriorValid,
  msgPriorValidComparison,
  msgRating,
  msgRatings,
  msgRawOutcomeBridgesCrossMissingEvidenceWithoutCreatingObservations,
  msgReadyShorterView,
  msgRecall,
  msgRecorded,
  msgRecordedInvalidExcluded,
  msgRecordedSeconds1d052a,
  msgRecordedTimeShare,
  msgReportAsOf,
  msgReportContext,
  msgSavedGoalsApplyToRawOutcomes,
  msgScore,
  msgScore0100,
  msgSelectedActivity,
  msgSelectedPeriod,
  msgSelectedRange,
  msgShare,
  msgSparseComparison,
  msgStart,
  msgState,
  msgStatus,
  msgSumRatingPointsInfluenceThenDivideByValidWeighted,
  msgText2c38b4,
  msgText3753af,
  msgText64684f,
  msgText93e13c,
  msgTimezone,
  msgTopics,
  msgTrend,
  msgTrendVisibilityPreservesDatesAndScalesCompareAlwaysShows,
  msgUnavailable,
  msgUnclassified,
  msgUpdated,
  msgUpdatedIntervalsAddValidRatingsHeldIntervalsAddNone,
  msgUseReadyDayViewfb1079,
  msgValid,
  msgValidRatings,
  msgValue,
  msgWeightedAssessmentScore,
  msgWeightedContribution,
  msgWeightedCumulativeAssessmentScore0100ValidRatingsInvalid,
  msgWeightedPoints,
  msgWeightedPointsUnits,
  msgWeightedUnits,
  msgOutcomePercentFraction,
  msgCompactCountRatio,
  msgScoreOutOfMaximum,
} from '@/lib/i18n/messages'
import { displayEnumLabel } from '@/lib/i18n/enum-labels'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Link } from '@tanstack/react-router'
import type { SerializedAnalyticsSummary } from '../../api/analytics-contracts'
import { getAnalyticsReadinessMessages } from '../analytics-readiness-state'
import type { AnalyticsTargets } from '@/features/settings/domain'
import {
  buildPerformancePresentation,
  performanceDifficultyInfluence,
  performanceRatingPoints,
} from '../../domain/performance-presentation'
import {
  AnalyticsChartPanel,
  type AnalyticsCardGeometry,
} from '../analytics-chart-panel'
import { AnalyticsCardPager } from '../analytics-card-controls'
import { AnalyticsExactTable } from '../analytics-exact-table'
import { AnalyticsTargetEditor } from '../analytics-target-editor'
import { targetMetrics, type TargetMetric } from '../analytics-target-metrics'
import {
  CombinedProblemOutcomesPlot,
  combinedProblemOutcomeRows,
} from '../combined-problem-outcomes-view'
import {
  HistoricalChart,
  type HistoricalChartTimeFrame,
} from '../charts/historical-chart'
import { CumulativeTrend } from '../charts/cumulative-trend'
import {
  formatHistoricalBucket,
  historicalIntervalContext,
  historicalReportContext,
  trimHistoricalEmptyEdges,
} from '../charts/historical-chart-model'
import {
  ComparisonChart,
  DifficultyMixChart,
  ProblemTrendChart,
} from '../problem-solving-charts'
import {
  comparisonText,
  difficulties,
  mixDifficulties,
  mixShares,
  outcomeLabel,
  outcomeNumerator,
  outcomeText,
  problemGoal,
} from '../problem-solving-model'
import type {
  DifficultyStats,
  OutcomeMeasure,
  ProblemCohort,
  ProblemView,
} from '../problem-solving-model'

type Section =
  | 'ratings'
  | 'difficulty'
  | 'mix'
  | 'intervals'
  | 'pooled'
  | 'difficultyOutcomes'
  | 'goals'
  | 'evidence'
  | 'method'
type DetailRow = {
  id: string
  label: string
  values: Record<string, ReactNode>
}
type Field = { key: string; label: string }
const ratingDescriptions = {
  again: uiMessage(msgNeedsMorePractice),
  hard: uiMessage(msgCompletedWithDifficulty),
  good: uiMessage(msgCompletedConfidently),
  easy: uiMessage(msgCompletedEasily),
}
const ratings = Object.keys(performanceRatingPoints) as Array<
  keyof typeof performanceRatingPoints
>
const goalMetrics: TargetMetric[] = [
  'firstAttemptSuccess',
  'firstAttemptGoodEasy',
  'recall',
  'reviewSuccess',
]
const scoreText = (score: number | null) =>
  score === null ? uiMessage(msgUnavailable) : displayNumber(score)
const fieldsFor = (labels: readonly string[]): Field[] =>
  labels.map((label) => ({ key: label, label }))
const pageSizeFor = (geometry: AnalyticsCardGeometry) =>
  Math.min(geometry.tablePageSize, geometry.width >= 480 ? 2 : 1)
function difficultyScore(stats: DifficultyStats) {
  return stats.validRatings
    ? ratings.reduce(
        (sum, rating) => sum + stats[rating] * performanceRatingPoints[rating],
        0,
      ) / stats.validRatings
    : null
}

export interface PerformanceCardProps {
  view: ProblemView
  timeFrame?: HistoricalChartTimeFrame | undefined
  onSaveTarget?:
    | ((patch: Partial<AnalyticsTargets>) => Promise<unknown>)
    | undefined
  historicalReadiness?:
    | SerializedAnalyticsSummary['historicalReadiness']
    | undefined
  activity?: SerializedAnalyticsSummary['activity'] | undefined
}

export function PerformanceCard({
  view,
  timeFrame,
  onSaveTarget,
  historicalReadiness,
  activity,
}: PerformanceCardProps) {
  const [mode, setMode] = useState<'overview' | 'details' | 'goals'>('overview')
  const [cohort, setCohort] = useState<ProblemCohort>('newProblems')
  const [section, setSection] = useState<Section>('ratings')
  const [beforeGoals, setBeforeGoals] = useState<Section>('ratings')
  const [pagination, setPagination] = useState({ key: '', page: 0, method: 0 })
  const [evidenceScope, setEvidenceScope] = useState<
    keyof NonNullable<PerformanceCardProps['historicalReadiness']> | 'activity'
  >('requested')
  const [pooledDisplay, setPooledDisplay] = useState<'trend' | 'values'>(
    'trend',
  )
  const [pooledVisible, setPooledVisible] = useState({
    successRate: true,
    goodEasyRate: true,
  })
  const [outcomeDisplay, setOutcomeDisplay] = useState<
    'trend' | 'compare' | 'values' | 'settings'
  >('trend')
  const [outcomeMode, setOutcomeMode] = useState<'trend' | 'compare'>('trend')
  const [measure, setMeasure] = useState<OutcomeMeasure>('successRate')
  const [visible, setVisible] = useState({
    easy: true,
    medium: true,
    hard: true,
  })
  const [mixDisplay, setMixDisplay] = useState<'values' | 'trend' | 'settings'>(
    'values',
  )
  const [mixMeasure, setMixMeasure] = useState<'assessments' | 'time'>(
    'assessments',
  )
  const [goalMetric, setGoalMetric] = useState<TargetMetric>(
    'firstAttemptSuccess',
  )
  const headerRef = useRef<HTMLButtonElement>(null)
  const selected = view.cohorts[cohort]
  const presentation = buildPerformancePresentation(selected, {
    previousPeriod: view.previousPeriod,
  })
  const totals = presentation.totals
  const context = historicalReportContext(timeFrame)
  const shown = difficulties.filter(({ key }) => visible[key])
  const activityRows = trimHistoricalEmptyEdges(selected.rows, (row) =>
    difficulties.some(
      ({ key }) => row.difficulties[key].recordedAssessments > 0,
    ),
  )
  const pooledRows = trimHistoricalEmptyEdges(
    combinedProblemOutcomeRows(selected.rows),
    (row) => row.validRatings > 0,
  )
  const goal = problemGoal(view, cohort, measure)
  const resetKey = `${timeFrame?.asOf}:${timeFrame?.requestedDays}:${timeFrame?.timeZone}:${timeFrame?.grouping?.unit}:${timeFrame?.grouping?.step}:${cohort}:${section}:${evidenceScope}:${outcomeMode}:${measure}:${mixMeasure}:${shown.map(({ key }) => key).join(':')}`
  // The report can refresh while Overview has unmounted its exact table.
  if (pagination.key !== resetKey)
    setPagination({ key: resetKey, page: 0, method: 0 })
  const page = pagination.key === resetKey ? pagination.page : 0
  const setPage = (page: number) =>
    setPagination((current) => ({ ...current, key: resetKey, page }))
  const methodPage = pagination.key === resetKey ? pagination.method : 0
  const setMethodPage = (method: number) =>
    setPagination((current) => ({ ...current, key: resetKey, method }))
  const lastUpdate = presentation.rows.at(-1)?.lastUpdatedInterval
  const chooseSection = (next: Section) => {
    if (next === 'goals' && section !== 'goals') setBeforeGoals(section)
    setSection(next)
    setMode(next === 'goals' ? 'goals' : 'details')
    setPage(0)
    setMethodPage(0)
  }
  const plotOptions = {
    view,
    cohort,
    measure,
    units: 'targetPercent' as const,
    timing: 'all' as const,
    goal: goal.value,
    timeFrame,
    resetKey,
  }
  let exactRows: DetailRow[] = []
  let labels: string[] = []
  let tableLabel = ''
  let rowHeading = ''
  if (section === 'evidence') {
    tableLabel = uiMessage(msgPerformanceEvidenceExactValues)
    rowHeading = uiMessage(msgEvidence)
    labels = [uiMessage(msgValue)]
    const evidence =
      evidenceScope === 'activity'
        ? activity
        : historicalReadiness?.[evidenceScope]
    const entries: Array<[string, ReactNode]> = []
    if (evidenceScope === 'activity') {
      entries.push(
        [
          uiMessage(msgPopulation),
          uiMessage(
            msgAllRetainedSelectedPeriodAssessmentsIndependentOfPerformancePopulation,
          ),
        ],
        [
          uiMessage(msgExactRecordedSuccessfulSeconds),
          activity?.successfulRecordedSeconds ?? uiMessage(msgUnavailable),
        ],
      )
    } else if (
      evidenceScope === 'requested' &&
      historicalReadiness?.recommendedRange
    ) {
      const recommendation = historicalReadiness.recommendedRange
      entries.push([
        uiMessage(msgReadyShorterView),
        <Link
          search={(previous) => ({ ...previous, range: recommendation })}
          to="/analytics"
        >
          {uiMessageParts(msgUseReadyDayViewfb1079, {
            recommendation: recommendation,
          })}
        </Link>,
      ])
    }
    if (evidence && typeof evidence === 'object') {
      if ('failingReasons' in evidence)
        getAnalyticsReadinessMessages(evidence).forEach((message, index) =>
          entries.push([uiMessage(msgGuidance, { value: index + 1 }), message]),
        )
      entries.push(
        ...Object.entries(evidence).map(([key, value]): [string, ReactNode] => [
          key,
          typeof value === 'object' ? JSON.stringify(value) : String(value),
        ]),
      )
    } else
      entries.push([uiMessage(msgStatus), uiMessage(msgEvidenceUnavailable)])
    entries.push(
      [uiMessage(msgReportContext), context],
      [uiMessage(msgReportAsOf), timeFrame?.asOf ?? uiMessage(msgUnavailable)],
      [
        uiMessage(msgTimezone),
        timeFrame?.timeZone ?? uiMessage(msgUnavailable),
      ],
    )
    exactRows = entries.map(([label, value]) => ({
      id: label,
      label,
      values: { Value: value },
    }))
  } else if (section === 'ratings') {
    tableLabel = uiMessage(msgPerformanceRatingsExactValues)
    rowHeading = uiMessage(msgRating)
    labels = [
      uiMessage(msgDescription),
      uiMessage(msgCount),
      uiMessage(msgFixedPoints),
      uiMessage(msgWeightedContribution),
    ]
    exactRows = ratings.map((rating) => ({
      id: rating,
      label: displayEnumLabel(rating),
      values: {
        Description: ratingDescriptions[rating],
        Count: mixDifficulties.reduce(
          (sum, { key }) => sum + totals.difficulties[key][rating],
          0,
        ),
        'Fixed points': performanceRatingPoints[rating],
        'Weighted contribution': mixDifficulties.reduce(
          (sum, { key }) =>
            sum +
            totals.difficulties[key][rating] *
              performanceDifficultyInfluence[key] *
              performanceRatingPoints[rating],
          0,
        ),
      },
    }))
  } else if (section === 'difficulty') {
    tableLabel = uiMessage(msgPerformanceDifficultyExactValues)
    rowHeading = uiMessage(msgDifficulty)
    labels = [
      uiMessage(msgRecorded),
      uiMessage(msgValid),
      uiMessage(msgInvalidExcluded),
      uiMessage(msgInfluence),
      uiMessage(msgScore),
      uiMessage(msgAgain),
      uiMessage(msgHard),
      uiMessage(msgGood),
      uiMessage(msgEasy),
      uiMessage(msgPriorValid),
      uiMessage(msgPriorScore),
      uiMessage(msgChange64fbd9),
      uiMessage(msgPriorPeriod),
      uiMessage(msgPriorRecorded),
      uiMessage(msgPriorInvalid),
      uiMessage(msgPriorAgain),
      uiMessage(msgPriorHard),
      uiMessage(msgPriorGood),
      uiMessage(msgPriorEasy),
    ]
    exactRows = mixDifficulties.map(({ key, label }) => {
      const current = totals.difficulties[key],
        prior = view.previousPeriod ? selected.previous.difficulties[key] : null
      const score = difficultyScore(current),
        previousScore = prior ? difficultyScore(prior) : null
      const change =
        prior === null
          ? uiMessage(msgNoPreviousPeriod)
          : current.validRatings < 10 || prior.validRatings < 10
            ? uiMessage(msgSparseComparison)
            : score === null || previousScore === null
              ? uiMessage(msgUnavailable)
              : uiMessage(msgPoints, { value: score - previousScore })
      return {
        id: key,
        label: key === 'unknown' ? uiMessage(msgUnclassified) : label,
        values: {
          Recorded: current.recordedAssessments,
          Valid: current.validRatings,
          'Invalid excluded': current.excludedInvalidRatings,
          Influence: performanceDifficultyInfluence[key],
          Score: scoreText(score),
          Again: current.again,
          Hard: current.hard,
          Good: current.good,
          Easy: current.easy,
          'Prior valid': prior?.validRatings ?? uiMessage(msgUnavailable),
          'Prior score': scoreText(previousScore),
          Change: change,
          'Prior period': priorPeriod(view),
          'Prior recorded':
            prior?.recordedAssessments ?? uiMessage(msgUnavailable),
          'Prior invalid':
            prior?.excludedInvalidRatings ?? uiMessage(msgUnavailable),
          'Prior Again': prior?.again ?? uiMessage(msgUnavailable),
          'Prior Hard': prior?.hard ?? uiMessage(msgUnavailable),
          'Prior Good': prior?.good ?? uiMessage(msgUnavailable),
          'Prior Easy': prior?.easy ?? uiMessage(msgUnavailable),
        },
      }
    })
  } else if (section === 'intervals') {
    tableLabel = uiMessage(msgPerformanceIntervalsExactValues)
    rowHeading = uiMessage(msgInterval)
    labels = [
      'ID',
      uiMessage(msgStart),
      uiMessage(msgEnd),
      uiMessage(msgPartial),
      uiMessage(msgIntervalScore),
      uiMessage(msgNewValid),
      uiMessage(msgCumulativeValid),
      uiMessage(msgWeightedPoints),
      uiMessage(msgWeightedUnits),
      uiMessage(msgCumulativeScore),
      uiMessage(msgState),
      uiMessage(msgLastUpdate),
      uiMessage(msgRecorded),
      uiMessage(msgInvalidExcluded),
      uiMessage(msgIntervalWeightedPoints),
      uiMessage(msgIntervalWeightedUnits),
      uiMessage(msgContext),
      uiMessage(msgReportAsOf),
      uiMessage(msgTimezone),
    ]
    exactRows = presentation.rows.map((row) => ({
      id: row.id,
      label: formatHistoricalBucket(row, timeFrame),
      values: {
        ID: row.id,
        Start: row.bucketStart,
        End: row.bucketEnd,
        Partial: String(row.isPartial),
        'Interval score': scoreText(row.intervalStats.score),
        'New valid': row.intervalStats.validRatings,
        'Cumulative valid': row.cumulativeStats.validRatings,
        'Weighted points': row.cumulativeStats.weightedPoints,
        'Weighted units': row.cumulativeStats.weightedUnits,
        'Cumulative score': scoreText(row.cumulativeStats.score),
        State: row.state,
        'Last update': row.lastUpdatedInterval
          ? `${row.lastUpdatedInterval.id}: ${row.lastUpdatedInterval.bucketStart}–${row.lastUpdatedInterval.bucketEnd}`
          : uiMessage(msgNone),
        Recorded: mixDifficulties.reduce(
          (sum, { key }) => sum + row.difficulties[key].recordedAssessments,
          0,
        ),
        'Invalid excluded': mixDifficulties.reduce(
          (sum, { key }) => sum + row.difficulties[key].excludedInvalidRatings,
          0,
        ),
        'Interval weighted points': row.intervalStats.weightedPoints,
        'Interval weighted units': row.intervalStats.weightedUnits,
        Context: historicalIntervalContext(row, timeFrame),
        'Report as of': timeFrame?.asOf ?? uiMessage(msgUnavailable),
        Timezone: timeFrame?.timeZone ?? uiMessage(msgUnavailable),
      },
    }))
  } else if (section === 'pooled' && pooledDisplay === 'values') {
    tableLabel = uiMessage(msgPerformancePooledOutcomesExactValues)
    rowHeading = uiMessage(msgInterval)
    const successGoal = problemGoal(view, cohort, 'successRate'),
      goodGoal = problemGoal(view, cohort, 'goodEasyRate')
    labels = [
      uiMessage(msgRecorded),
      uiMessage(msgValid),
      uiMessage(msgInvalidExcluded),
      uiMessage(msgAgain),
      uiMessage(msgHard),
      uiMessage(msgGood),
      uiMessage(msgEasy),
      uiMessage(msgHardGoodEasy),
      uiMessage(msgGoodEasy),
      successGoal.label,
      goodGoal.label,
      uiMessage(msgContext),
      uiMessage(msgReportAsOf),
      uiMessage(msgTimezone),
    ]
    exactRows = pooledRows.map((row) => ({
      id: row.id,
      label: formatHistoricalBucket(row, timeFrame),
      values: {
        Recorded: row.recordedAssessments,
        Valid: row.validRatings,
        'Invalid excluded': row.excludedInvalidRatings,
        Again: row.again,
        Hard: row.hard,
        Good: row.good,
        Easy: row.easy,
        'Hard + Good + Easy': uiMessage(msgOutcomePercentFraction, {
          percent: outcomeText(row.successRate),
          numerator: row.hardGoodEasy,
          denominator: row.validRatings,
        }),
        'Good + Easy': uiMessage(msgOutcomePercentFraction, {
          percent: outcomeText(row.goodEasyRate),
          numerator: row.goodEasy,
          denominator: row.validRatings,
        }),
        [successGoal.label]: outcomeText(successGoal.value),
        [goodGoal.label]: outcomeText(goodGoal.value),
        Context: historicalIntervalContext(row, timeFrame),
        'Report as of': timeFrame?.asOf ?? uiMessage(msgUnavailable),
        Timezone: timeFrame?.timeZone ?? uiMessage(msgUnavailable),
      },
    }))
  } else if (section === 'difficultyOutcomes' && outcomeDisplay === 'values') {
    tableLabel = uiMessage(msgPerformanceDifficultyOutcomesExactValues)
    rowHeading =
      outcomeMode === 'trend'
        ? uiMessage(msgIntervalDifficulty)
        : uiMessage(msgDifficulty)
    labels = [
      uiMessage(msgRecorded),
      uiMessage(msgValid),
      uiMessage(msgInvalidExcluded),
      outcomeLabel(measure),
      uiMessage(msgNumeratorValid),
      goal.label,
      uiMessage(msgContext),
      uiMessage(msgReportAsOf),
      uiMessage(msgTimezone),
      ...(outcomeMode === 'compare'
        ? [
            uiMessage(msgPriorRate),
            uiMessage(msgPriorValid),
            uiMessage(msgChange64fbd9),
            uiMessage(msgPriorPeriod),
          ]
        : []),
    ]
    const rows =
      outcomeMode === 'trend'
        ? activityRows.flatMap((interval) =>
            shown.map((difficulty) => ({
              id: `${interval.id}:${difficulty.key}`,
              difficulty,
              stats: interval.difficulties[difficulty.key],
              interval,
              prior: null,
            })),
          )
        : difficulties.map((difficulty) => ({
            id: difficulty.key,
            difficulty,
            stats: totals.difficulties[difficulty.key],
            interval: null,
            prior: selected.previous.difficulties[difficulty.key],
          }))
    exactRows = rows.map(({ id, difficulty, stats, interval, prior }) => ({
      id,
      label: interval
        ? `${formatHistoricalBucket(interval, timeFrame)} · ${difficulty.label}`
        : difficulty.label,
      values: {
        Recorded: stats.recordedAssessments,
        Valid: stats.validRatings,
        'Invalid excluded': stats.excludedInvalidRatings,
        [outcomeLabel(measure)]: outcomeText(stats[measure]),
        'Numerator / valid': uiMessage(msgCompactCountRatio, {
          numerator: outcomeNumerator(stats, measure),
          denominator: stats.validRatings,
        }),
        [goal.label]: outcomeText(goal.value),
        Context: interval
          ? historicalIntervalContext(interval, timeFrame)
          : uiMessage(msgSelectedPeriod),
        'Report as of': timeFrame?.asOf ?? uiMessage(msgUnavailable),
        Timezone: timeFrame?.timeZone ?? uiMessage(msgUnavailable),
        'Prior rate':
          prior && view.previousPeriod
            ? outcomeText(prior[measure])
            : uiMessage(msgUnavailable),
        'Prior valid':
          prior && view.previousPeriod
            ? prior.validRatings
            : uiMessage(msgUnavailable),
        Change:
          view.previousPeriod === null
            ? uiMessage(msgNoPreviousPeriod)
            : prior
              ? comparisonText(stats, prior, measure)
              : uiMessage(msgUnavailable),
        'Prior period': priorPeriod(view),
      },
    }))
  } else if (section === 'mix' && mixDisplay === 'values') {
    tableLabel = uiMessage(msgPerformanceMixExactValues)
    rowHeading = uiMessage(msgIntervalDifficulty)
    labels = [
      uiMessage(msgAssessments),
      uiMessage(msgRecordedSeconds1d052a),
      uiMessage(msgShare),
      uiMessage(msgContext),
      uiMessage(msgReportAsOf),
      uiMessage(msgTimezone),
    ]
    const period = {
      id: 'selected-period',
      bucketStart: selected.rows[0]?.bucketStart ?? '',
      bucketEnd: selected.rows.at(-1)?.bucketEnd ?? '',
      isPartial: false,
      difficulties: totals.difficulties,
    }
    exactRows = [period, ...selected.rows].flatMap((row) =>
      mixDifficulties.map(({ key, label }, index) => ({
        id: `${row.id}:${key}`,
        label: uiMessage(msgText64684f, {
          value:
            row.id === 'selected-period'
              ? uiMessage(msgSelectedPeriod)
              : formatHistoricalBucket(row, timeFrame),
          value2: key === 'unknown' ? uiMessage(msgUnclassified) : label,
        }),
        values: {
          Assessments: row.difficulties[key].recordedAssessments,
          'Recorded seconds': row.difficulties[key].time.all.totalSeconds,
          Share:
            mixShares(row, mixMeasure)[index] === null
              ? '—'
              : displayPercent(mixShares(row, mixMeasure)[index]!),
          Context:
            row.id === 'selected-period'
              ? uiMessage(msgSelectedPeriod)
              : historicalIntervalContext(row, timeFrame),
          'Report as of': timeFrame?.asOf ?? uiMessage(msgUnavailable),
          Timezone: timeFrame?.timeZone ?? uiMessage(msgUnavailable),
        },
      })),
    )
  }
  const fields = fieldsFor(labels)
  const isTable = tableLabel !== ''
  const methodPages = [
    <div className="cp-performance-method" key="evidence">
      <p>
        {uiMessageParts(msgExactWeightedScore, {
          strong: <strong>{scoreText(totals.score)}</strong>,
        })}
      </p>
      <p>
        {uiMessageParts(msgWeightedPointsUnits, {
          strong: (
            <strong>
              {uiMessageParts(msgText93e13c, {
                weightedPoints: totals.weightedPoints,
                weightedUnits: totals.weightedUnits,
              })}
            </strong>
          ),
        })}
      </p>
      <p>
        {uiMessageParts(msgAssessmentDaysRecordedDistinctProblems, {
          assessmentDays: totals.assessmentDays,
          recordedAssessments: totals.recordedAssessments,
          distinctProblems: totals.distinctProblems,
        })}
      </p>
      <p>
        {uiMessageParts(msgGoodEasyValidInvalidExcluded, {
          goodEasy: totals.goodEasy,
          validRatings: totals.validRatings,
          outcomeText: outcomeText(totals.goodEasyRate),
          excludedInvalidRatings: totals.excludedInvalidRatings,
        })}
      </p>
      <p>
        {uiMessageParts(msgPriorValidComparison, {
          value:
            presentation.comparison.previousStats?.validRatings ??
            uiMessage(msgUnavailable),
          state: presentation.comparison.state,
          value2:
            presentation.comparison.differencePoints === null
              ? ''
              : uiMessage(msgPoints537e4e, {
                  differencePoints: presentation.comparison.differencePoints,
                }),
        })}
      </p>
    </div>,
    <div className="cp-performance-method" key="rubric">
      <p>{uiMessage(msgAgain0Hard50Good80Easy100Points)}</p>
      <p>{uiMessage(msgSumRatingPointsInfluenceThenDivideByValidWeighted)}</p>
    </div>,
    <div className="cp-performance-method" key="cohort">
      <p>{uiMessage(msgNewProblemsUsesTheEarliestRetainedRawAssessmentPer)}</p>
      <p>{uiMessage(msgHintsRetriesAndEarlierExposureAreUnknownFollowUp)}</p>
    </div>,
    <div className="cp-performance-method" key="holds">
      <p>{uiMessage(msgUpdatedIntervalsAddValidRatingsHeldIntervalsAddNone)}</p>
      <p>
        {uiMessageParts(
          msgRawOutcomeBridgesCrossMissingEvidenceWithoutCreatingObservations,
          { context: context },
        )}
      </p>
    </div>,
  ]
  return (
    <AnalyticsChartPanel
      compact
      className="cp-historical-view cp-historical-problem-solving"
      historical
      id="analytics-performance"
      title={uiMessage(msgPerformance)}
      description={uiMessage(msgWeightedAssessmentScore)}
      mode={mode}
      headerAction={
        <Button
          ref={headerRef}
          aria-label={
            mode === 'overview'
              ? uiMessage(msgPerformanceBreakdown)
              : uiMessage(msgPerformanceOverview)
          }
          className="cp-analytics-card-control"
          size="sm"
          variant="ghost"
          onClick={() =>
            setMode(
              mode === 'overview'
                ? section === 'goals'
                  ? 'goals'
                  : 'details'
                : 'overview',
            )
          }
        >
          {mode === 'overview'
            ? uiMessage(msgBreakdown)
            : uiMessage(msgOverview)}
        </Button>
      }
      hero={
        <div className="cp-performance-hero">
          <strong data-testid="performance-score">
            {totals.score === null
              ? uiMessage(msgUnavailable)
              : uiMessage(msgScoreOutOfMaximum, {
                  score: Math.round(totals.score),
                  maximum: 100,
                })}
          </strong>
          <span>
            {uiMessageParts(msgValidRatings, {
              validRatings: totals.validRatings,
            })}
          </span>
        </div>
      }
      footer={(geometry) =>
        mode === 'overview' ? (
          <>
            <span className="cp-performance-hold-key">
              {uiMessage(msgNoNewRatings)}
            </span>
            <span>
              {lastUpdate
                ? uiMessage(msgLastUpdate282b26, {
                    historicalBucket: formatHistoricalBucket(
                      lastUpdate,
                      timeFrame,
                    ),
                  })
                : uiMessage(msgNoValidRatingsYet)}
            </span>
          </>
        ) : section === 'method' ? (
          <AnalyticsCardPager
            label={uiMessage(msgPerformanceMethodPages)}
            page={methodPage}
            pageSize={1}
            rowCount={methodPages.length}
            onPageChange={setMethodPage}
          />
        ) : isTable ? (
          <AnalyticsCardPager
            label={uiMessage(msgPerformanceRows)}
            page={page}
            pageSize={pageSizeFor(geometry)}
            rowCount={exactRows.length}
            onPageChange={setPage}
          />
        ) : (
          <span>
            {section === 'goals'
              ? uiMessage(msgSavedGoalsApplyToRawOutcomes)
              : uiMessage(msgRecordedInvalidExcluded, {
                  recordedAssessments: totals.recordedAssessments,
                  excludedInvalidRatings: totals.excludedInvalidRatings,
                })}
          </span>
        )
      }
    >
      {(geometry) => (
        <div className="cp-performance-content">
          {mode === 'overview' ? (
            <>
              <label className="sr-only" htmlFor="performance-population">
                {uiMessage(msgPerformancePopulation)}
              </label>
              <select
                id="performance-population"
                className="cp-analytics-adapter-select"
                value={cohort}
                onChange={(event) =>
                  setCohort(event.target.value as ProblemCohort)
                }
              >
                <option value="newProblems">{uiMessage(msgNewProblems)}</option>
                <option value="followupPractice">
                  {uiMessage(msgFollowUpPractice)}
                </option>
              </select>
              {totals.score === null ? (
                <p className="m-0 text-base text-muted-foreground">
                  {uiMessage(
                    msgNoValidRatingsInThisPeriodInvalidRecordedRatings,
                  )}
                </p>
              ) : (
                <HistoricalChart
                  compact={{
                    height: Math.max(0, geometry.bodyHeight - 40),
                    showGroupingLabel: false,
                  }}
                  cumulativeAsOf
                  rows={presentation.rows}
                  config={{}}
                  name={uiMessage(msgPerformanceCumulativeChart)}
                  description={uiMessage(
                    msgWeightedCumulativeAssessmentScore0100ValidRatingsInvalid,
                    {
                      validRatings: totals.validRatings,
                      excludedInvalidRatings: totals.excludedInvalidRatings,
                      unclassifiedRatings: totals.unclassifiedRatings,
                      context: context,
                    },
                  )}
                  timeFrame={timeFrame}
                  yAxes={[
                    {
                      label: uiMessage(msgScore0100),
                      scale: { domain: [0, 100], ticks: [0, 50, 100] },
                      format: String,
                    },
                  ]}
                  tooltip={(row) => (
                    <div className="rounded border border-border bg-popover p-2 text-xs shadow-md">
                      <p className="m-0">
                        {uiMessageParts(msgText3753af, {
                          historicalBucket: formatHistoricalBucket(
                            row,
                            timeFrame,
                          ),
                          value:
                            row.state === 'held'
                              ? uiMessage(msgHeld)
                              : row.state === 'updated'
                                ? uiMessage(msgUpdated)
                                : uiMessage(msgUnavailable),
                        })}
                      </p>
                      <p className="m-0">
                        {uiMessageParts(msgNewValidIntervalScore, {
                          validRatings: row.intervalStats.validRatings,
                          scoreText: scoreText(row.intervalStats.score),
                        })}
                      </p>
                      <p className="m-0">
                        {uiMessageParts(msgCumulativeValidPointsUnits, {
                          scoreText: scoreText(row.cumulativeStats.score),
                          validRatings: row.cumulativeStats.validRatings,
                          weightedPoints: row.cumulativeStats.weightedPoints,
                          weightedUnits: row.cumulativeStats.weightedUnits,
                        })}
                      </p>
                      <p className="m-0">
                        {uiMessageParts(msgLastUpdatee9e836, {
                          value: row.lastUpdatedInterval
                            ? formatHistoricalBucket(
                                row.lastUpdatedInterval,
                                timeFrame,
                              )
                            : uiMessage(msgNone),
                          historicalIntervalContext: historicalIntervalContext(
                            row,
                            timeFrame,
                          ),
                          context: context,
                        })}
                      </p>
                    </div>
                  )}
                >
                  {(rows, selectedRow, tooltipVisible) => (
                    <CumulativeTrend
                      rows={rows}
                      value={(row) => row.cumulativeStats.score}
                      state={(row) => row.state}
                      visibleEnd={rows.at(-1)?.endX ?? 0}
                      color="var(--cp-analytics-first-success)"
                      selectedRow={tooltipVisible ? selectedRow : null}
                      area
                      testId="performance-trend"
                    />
                  )}
                </HistoricalChart>
              )}
            </>
          ) : (
            <>
              <select
                className="cp-analytics-adapter-select"
                aria-label={uiMessage(msgPerformanceDetailSection)}
                value={section}
                onChange={(event) =>
                  chooseSection(event.target.value as Section)
                }
              >
                <optgroup label={uiMessage(msgEvidence)}>
                  <option value="ratings">{uiMessage(msgRatings)}</option>
                  <option value="difficulty">{uiMessage(msgDifficulty)}</option>
                  <option value="mix">{uiMessage(msgMix)}</option>
                  <option value="intervals">{uiMessage(msgIntervals)}</option>
                </optgroup>
                <optgroup label={uiMessage(msgMore)}>
                  <option value="pooled">{uiMessage(msgPooledOutcomes)}</option>
                  <option value="difficultyOutcomes">
                    {uiMessage(msgDifficultyOutcomes)}
                  </option>
                  <option value="goals">{uiMessage(msgGoals)}</option>
                  <option value="evidence">{uiMessage(msgEvidence)}</option>
                  <option value="method">{uiMessage(msgMethod)}</option>
                </optgroup>
              </select>
              {section === 'evidence' ? (
                <select
                  className="cp-analytics-adapter-select"
                  aria-label={uiMessage(msgPerformanceEvidenceScope)}
                  value={evidenceScope}
                  onChange={(event) =>
                    setEvidenceScope(event.target.value as typeof evidenceScope)
                  }
                >
                  <option value="requested">
                    {uiMessage(msgSelectedRange)}
                  </option>
                  <option value="firstAttemptOutcomes">
                    {uiMessage(msgFirstAttempts)}
                  </option>
                  <option value="recallQuality">{uiMessage(msgRecall)}</option>
                  <option value="practiceRhythm">
                    {uiMessage(msgPractice)}
                  </option>
                  <option value="ratingsMix">{uiMessage(msgRatings)}</option>
                  <option value="topics">{uiMessage(msgTopics)}</option>
                  <option value="stability">
                    {uiMessage(msgMemoryStrength)}
                  </option>
                  <option value="overdueBacklog">
                    {uiMessage(msgBacklog)}
                  </option>
                  <option value="activity">
                    {uiMessage(msgSelectedActivity)}
                  </option>
                </select>
              ) : null}
              {section === 'pooled' ? (
                <div className="cp-performance-pooled-controls">
                  <select
                    className="cp-analytics-adapter-select"
                    aria-label={uiMessage(msgPooledOutcomeDisplay)}
                    value={pooledDisplay}
                    onChange={(event) => {
                      setPooledDisplay(
                        event.target.value as typeof pooledDisplay,
                      )
                      setPage(0)
                    }}
                  >
                    <option value="trend">{uiMessage(msgTrend)}</option>
                    <option value="values">{uiMessage(msgExactValues)}</option>
                  </select>
                  {pooledDisplay === 'trend' ? (
                    <div className="cp-performance-series">
                      {(['successRate', 'goodEasyRate'] as const).map((key) => (
                        <button
                          type="button"
                          key={key}
                          aria-pressed={pooledVisible[key]}
                          onClick={() =>
                            setPooledVisible((current) => ({
                              ...current,
                              [key]: !current[key],
                            }))
                          }
                        >
                          <bdi>{outcomeLabel(key)}</bdi>
                        </button>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
              {section === 'difficultyOutcomes' ? (
                <select
                  className="cp-analytics-adapter-select"
                  aria-label={uiMessage(msgDifficultyOutcomeDisplay)}
                  value={outcomeDisplay}
                  onChange={(event) => {
                    const next = event.target.value as typeof outcomeDisplay
                    setOutcomeDisplay(next)
                    if (next === 'trend' || next === 'compare')
                      setOutcomeMode(next)
                    setPage(0)
                  }}
                >
                  <option value="trend">{uiMessage(msgTrend)}</option>
                  <option value="compare">{uiMessage(msgCompare)}</option>
                  <option value="values">{uiMessage(msgExactValues)}</option>
                  <option value="settings">
                    {uiMessage(msgOutcomeSettings)}
                  </option>
                </select>
              ) : null}
              {section === 'mix' ? (
                <select
                  className="cp-analytics-adapter-select"
                  aria-label={uiMessage(msgMixDisplay)}
                  value={mixDisplay}
                  onChange={(event) => {
                    setMixDisplay(event.target.value as typeof mixDisplay)
                    setPage(0)
                  }}
                >
                  <option value="values">{uiMessage(msgExactValues)}</option>
                  <option value="trend">{uiMessage(msgTrend)}</option>
                  <option value="settings">{uiMessage(msgMixSettings)}</option>
                </select>
              ) : null}
              {isTable ? (
                <AnalyticsExactTable
                  key={`${tableLabel}:${outcomeMode}:${measure}`}
                  label={tableLabel}
                  rows={exactRows}
                  rowKey={(row) => row.id}
                  rowLabel={(row) => row.label}
                  rowLabelHeading={rowHeading}
                  fields={fields.map((field) => ({
                    ...field,
                    value: (row: DetailRow) => row.values[field.key],
                  }))}
                  width={geometry.width}
                  page={page}
                  pageSize={pageSizeFor(geometry)}
                  onPageChange={setPage}
                  resetKey={resetKey}
                />
              ) : null}
              {section === 'method' ? methodPages[methodPage] : null}
              {section === 'pooled' && pooledDisplay === 'trend' ? (
                <CombinedProblemOutcomesPlot
                  view={view}
                  cohort={cohort}
                  visible={pooledVisible}
                  timeFrame={timeFrame}
                  compact={{
                    height: Math.max(0, geometry.bodyHeight - 116),
                    showGroupingLabel: false,
                  }}
                />
              ) : null}
              {section === 'difficultyOutcomes' &&
              (outcomeDisplay === 'trend' || outcomeDisplay === 'compare') ? (
                outcomeDisplay === 'trend' ? (
                  <ProblemTrendChart
                    kind="outcome"
                    rows={activityRows}
                    shown={shown}
                    {...plotOptions}
                    compact={{
                      height: Math.max(0, geometry.bodyHeight - 80),
                      showGroupingLabel: false,
                    }}
                  />
                ) : (
                  <ComparisonChart
                    kind="outcome"
                    {...plotOptions}
                    compact={{
                      height: Math.max(0, geometry.bodyHeight - 80),
                      showGroupingLabel: false,
                    }}
                  />
                )
              ) : null}
              {section === 'difficultyOutcomes' &&
              outcomeDisplay === 'settings' ? (
                <div className="cp-performance-method">
                  <label>
                    {uiMessageParts(msgOutcomeMeasure1794f8, {
                      select: (
                        <select
                          className="cp-analytics-adapter-select"
                          aria-label={uiMessage(msgOutcomeMeasure)}
                          value={measure}
                          onChange={(event) =>
                            setMeasure(event.target.value as OutcomeMeasure)
                          }
                        >
                          <option value="successRate">
                            {uiMessage(msgHardGoodEasy)}
                          </option>
                          <option value="goodEasyRate">
                            {uiMessage(msgGoodEasy)}
                          </option>
                        </select>
                      ),
                    })}
                  </label>
                  <div className="cp-performance-series">
                    {difficulties.map(({ key, label }) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={visible[key]}
                        onClick={() =>
                          setVisible((current) => ({
                            ...current,
                            [key]: !current[key],
                          }))
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p>
                    {uiMessageParts(
                      msgTrendVisibilityPreservesDatesAndScalesCompareAlwaysShows,
                      {
                        label: goal.label,
                        outcomeText: outcomeText(goal.value),
                      },
                    )}
                  </p>
                </div>
              ) : null}
              {section === 'mix' && mixDisplay === 'settings' ? (
                <label>
                  {uiMessageParts(msgMixMeasure, {
                    select: (
                      <select
                        className="cp-analytics-adapter-select"
                        aria-label={uiMessage(msgDifficultyMixMeasure)}
                        value={mixMeasure}
                        onChange={(event) =>
                          setMixMeasure(event.target.value as typeof mixMeasure)
                        }
                      >
                        <option value="assessments">
                          {uiMessage(msgAssessmentShare)}
                        </option>
                        <option value="time">
                          {uiMessage(msgRecordedTimeShare)}
                        </option>
                      </select>
                    ),
                  })}
                </label>
              ) : null}
              {section === 'mix' && mixDisplay === 'trend' ? (
                <DifficultyMixChart
                  rows={selected.rows}
                  measure={mixMeasure}
                  timeFrame={timeFrame}
                  resetKey={resetKey}
                  compact={{
                    height: Math.max(0, geometry.bodyHeight - 80),
                    showGroupingLabel: false,
                  }}
                />
              ) : null}
              {section === 'goals' ? (
                <>
                  <select
                    className="cp-analytics-adapter-select"
                    aria-label={uiMessage(msgPerformanceGoal)}
                    value={goalMetric}
                    onChange={(event) =>
                      setGoalMetric(event.target.value as TargetMetric)
                    }
                  >
                    {goalMetrics.map((metric) => (
                      <option dir="auto" value={metric} key={metric}>
                        {targetMetrics[metric].label}
                      </option>
                    ))}
                  </select>
                  {!onSaveTarget ? (
                    <p className="m-0 text-base">
                      {uiMessageParts(msgText2c38b4, {
                        label: targetMetrics[goalMetric].label,
                        outcomeText: outcomeText(
                          view.targets[targetMetrics[goalMetric].key],
                        ),
                      })}
                    </p>
                  ) : null}
                </>
              ) : null}
            </>
          )}
          {onSaveTarget
            ? goalMetrics.map((metric) => (
                <AnalyticsTargetEditor
                  key={metric}
                  surface="goals"
                  metric={metric}
                  targets={view.targets}
                  onSave={onSaveTarget}
                  open={mode === 'goals' && goalMetric === metric}
                  onOpenChange={(open) => {
                    if (!open && mode === 'goals' && goalMetric === metric) {
                      setSection(beforeGoals)
                      setMode('details')
                    }
                  }}
                  returnFocusRef={headerRef}
                />
              ))
            : null}
        </div>
      )}
    </AnalyticsChartPanel>
  )
}

function priorPeriod(view: ProblemView) {
  return view.previousPeriod
    ? `${view.previousPeriod.start}–${view.previousPeriod.asOf}`
    : uiMessage(msgNoPreviousPeriodForAllTime)
}
