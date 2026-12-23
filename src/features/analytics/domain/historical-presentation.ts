import { compareDisplayText, message as uiMessage } from '@/lib/i18n'
import { msgMeasured } from '@/lib/i18n/messages'

import {
  isReviewRating,
  type NormalizedFsrsSchedulingOptions,
  type ReviewRating,
} from '@/lib/fsrs'
import {
  resolveHistoricalSchedulingEvidence,
  summarizeHistoricalSchedulingProvenance,
  type HistoricalSchedulingEvidenceResolver,
  type HistoricalSchedulingProvenance,
} from './historical-scheduling-evidence'
import {
  normalizeTopicLabelList,
  normalizeTopicLookupKey,
} from '@/features/problems/domain/topic-taxonomy'
import {
  defaultAnalyticsTargets,
  defaultUserSettings,
  type AnalyticsTargets,
  type UserSettings,
} from '@/features/settings/domain'
import {
  problemDifficulties,
  type ProblemDifficulty,
} from '@/features/problems/domain'

import {
  buildAnalyticsBucketsFromTimeFrame,
  type AnalyticsBucket,
} from './analytics-range-policy'
import {
  calculateAnalyticsReadiness,
  type AnalyticsReadiness,
} from './analytics-readiness'
import {
  addAnalyticsCalendarDays,
  buildAnalyticsTimeFrame,
  getAnalyticsPreviousPeriod,
  getAnalyticsDateKey,
  type AnalyticsTimeFrame,
} from './analytics-time'
import {
  buildAdaptiveDurationScale,
  buildAdaptivePercentageDomain,
  buildMagnitudeScale,
  type AnalyticsScale,
} from './analytics-scales'
import type { CurrentStateAnalyticsViews } from './current-state-presentation'
import type { WorkloadAnalyticsViews } from './workload-presentation'
import { buildAnalyticsHistoryTimeFrame } from './analytics-history-frame'
import {
  aggregatePerformance,
  type PerformanceCountMatrix,
} from './performance-presentation'
import {
  buildRepeatReviewPairs,
  selectFirstRecordedAttempts,
  selectLaterRecordedAttempts,
  type RepeatReviewPair,
} from './review-cohorts'

export interface HistoricalAnalyticsReviewEvent {
  id: string
  cardId: string
  problemSlug: string
  topicLabels: string[]
  rating: string
  reviewedAt: Date
  fsrsReviewLog: string | null
  applicationSequence?: number | null
  schedulingEvidenceKind?: 'captured' | 'legacy-derived' | 'unknown'
  schedulerProfileJson?: string | null
  preCardJson?: string | null
  problemDifficulty?: ProblemDifficulty | undefined
  elapsedSeconds?: number | null | undefined
}

export interface HistoricalPresentationOptions {
  start: Date
  end: Date
  buckets: readonly AnalyticsBucket[]
  fsrsOptions: NormalizedFsrsSchedulingOptions
  timeZone: string
  timeFrame: AnalyticsTimeFrame
  pairedReviews?: readonly RepeatReviewPair[]
  analyticsTargets?: AnalyticsTargets
  timeTargetsMinutes?: UserSettings['assessment']['timeTargetsMinutes']
  resolveEvidence?: HistoricalSchedulingEvidenceResolver
}

export interface HistoricalPresentationScale {
  domain: [number, number]
  ticks: number[]
}

export interface ProblemSolvingOutcomeStats {
  again: number
  hard: number
  good: number
  easy: number
  recordedAssessments: number
  excludedInvalidRatings: number
  validRatings: number
  hardGoodEasy: number
  goodEasy: number
  successRate: number | null
  goodEasyRate: number | null
}

export interface ProblemSolvingTimeStats {
  eligibleAssessments: number
  timedAssessments: number
  totalSeconds: number
  medianSeconds: number | null
  q1Seconds: number | null
  q3Seconds: number | null
}

export interface ProblemSolvingDifficultyStats extends ProblemSolvingOutcomeStats {
  time: { all: ProblemSolvingTimeStats; successful: ProblemSolvingTimeStats }
}

export type ProblemSolvingDifficulties = Record<
  ProblemDifficulty,
  ProblemSolvingDifficultyStats
>

export interface ProblemSolvingRow {
  id: string
  bucketStart: string
  bucketEnd: string
  isPartial: boolean
  difficulties: ProblemSolvingDifficulties
}

export interface ProblemSolvingPeriodStats extends ProblemSolvingOutcomeStats {
  assessmentDays: number
  distinctProblems: number
  difficulties: ProblemSolvingDifficulties
}

export interface ProblemSolvingCohortView {
  rows: ProblemSolvingRow[]
  totals: ProblemSolvingPeriodStats
  previous: ProblemSolvingPeriodStats
  outcomeScale: HistoricalPresentationScale
  timeScales: Record<
    'all' | 'successful',
    {
      minutes: HistoricalPresentationScale
      targetPercent: HistoricalPresentationScale
    }
  >
}

export interface ProblemSolvingView {
  cohorts: {
    newProblems: ProblemSolvingCohortView
    followupPractice: ProblemSolvingCohortView
  }
  targets: AnalyticsTargets
  timeTargetsMinutes: UserSettings['assessment']['timeTargetsMinutes']
  previousPeriod: { start: string; asOf: string } | null
}

const knownProblemDifficulties = ['easy', 'medium', 'hard'] as const

export interface ObservedRecallVsFsrsRow {
  id: string
  bucketStart: string
  bucketEnd: string
  isPartial: boolean
  recalledCount: number
  pairedReviews: number
  observedRecall: number | null
  fsrsEstimate: number | null
  difference: number | null
  modelSampleSize?: number | undefined
  modelProvenance?:
    | 'captured'
    | 'legacy-derived'
    | 'mixed'
    | 'unknown'
    | undefined
  provenance: 'reconstructed'
  evidence: 'measured' | 'not-measured'
}

export interface MemoryStrengthRow {
  id: string
  bucketStart: string
  bucketEnd: string
  isPartial: boolean
  medianStrengthDays: number | null
  q1: number | null
  q3: number | null
  eligibleReviews: number
  observedReviews?: number | undefined
  modelProvenance?: HistoricalSchedulingProvenance | undefined
  medianChangeDays: number | null
  provenance: 'reconstructed'
  evidence: 'measured' | 'not-measured'
}

export interface PracticeRhythmRow {
  id: string
  bucketStart: string
  bucketEnd: string
  isPartial: boolean
  completedReviews: number
  goodEasy: number
  validRatings: number
  reviewSuccess: number | null
  evidence: 'measured' | 'not-measured'
}

export interface RatingsMixRow {
  id: string
  bucketStart: string
  bucketEnd: string
  isPartial: boolean
  again: number
  hard: number
  good: number
  easy: number
  againShare: number | null
  hardShare: number | null
  goodShare: number | null
  easyShare: number | null
  validRatings: number
  challengingReviews: number
  evidence: 'measured' | 'not-measured'
}

export interface TopicPerformanceRow {
  id: string
  topic: string
  reviewSuccess: number
  goodEasy: number
  validRatings: number
  distinctProblems: number
  ratingCountsByDifficulty: PerformanceCountMatrix
  evidence: 'Measured'
}

export interface LowEvidenceTopicRow {
  topic: string
  validRatings: number
  distinctProblems: number
}

export interface HistoricalAnalyticsViews {
  problemSolving: ProblemSolvingView
  observedRecallVsFsrs: {
    timeFrame: AnalyticsTimeFrame
    rows: ObservedRecallVsFsrsRow[]
    scale: HistoricalPresentationScale
    targetRecall: number
  }
  memoryStrength: {
    rows: MemoryStrengthRow[]
    scale: HistoricalPresentationScale
  }
  practiceRhythm: {
    rows: PracticeRhythmRow[]
    countScale: HistoricalPresentationScale
    percentageScale: HistoricalPresentationScale
    targetReviewSuccess: number
  }
  ratingsMix: {
    rows: RatingsMixRow[]
    selectedHardAgain: number
    selectedValidRatings: number
    comparison: RatingsMixComparison
  }
  topicPerformance: {
    rows: TopicPerformanceRow[]
    strongerQualifyingTopics: number
    lowEvidenceTopics: LowEvidenceTopicRow[]
    additionalLowEvidenceTopics: number
  }
  retentionMap: CurrentStateAnalyticsViews['retentionMap']
  memorySignals: CurrentStateAnalyticsViews['memorySignals']
  overdueBacklog: WorkloadAnalyticsViews['overdueBacklog']
  upcomingReviewLoad: WorkloadAnalyticsViews['upcomingReviewLoad']
}

export interface RatingsMixComparison {
  previousHardAgainShare: number | null
  previousValidRatings: number
  difference: number | null
  direction: 'up' | 'down' | 'flat' | null
}

export function buildHistoricalAnalyticsViews(
  events: readonly HistoricalAnalyticsReviewEvent[],
  options: HistoricalPresentationOptions,
): HistoricalAnalyticsViews {
  const pairedByEvent =
    options.pairedReviews ??
    buildRepeatReviewPairs(events, {
      ...options,
      start: new Date(options.timeFrame.history?.nominalStart ?? options.start),
    })
  const recallTimeFrame = options.timeFrame.history
    ? buildAnalyticsHistoryTimeFrame({
        selection: options.timeFrame.history.selection,
        asOf: new Date(options.timeFrame.asOf),
        timeZone: options.timeZone,
        history: pairedByEvent,
      })
    : options.timeFrame
  if (options.timeFrame.history && recallTimeFrame.history) {
    recallTimeFrame.timeZoneFallback = options.timeFrame.timeZoneFallback
    recallTimeFrame.history.timeZoneFallback =
      options.timeFrame.timeZoneFallback
  }
  const recallBuckets = options.timeFrame.history
    ? buildAnalyticsBucketsFromTimeFrame(recallTimeFrame)
    : options.buckets
  const stabilityByEvent = buildStabilityObservations(events, options)
  const observedRows = recallBuckets.map((bucket) => {
    const pairs = pairedByEvent.filter((pair) =>
      inBucket(pair.reviewedAt, bucket),
    )
    const pairedReviews = pairs.length
    const recalledCount = pairs.filter((pair) => pair.rating !== 'again').length
    const observedRecall =
      pairedReviews === 0 ? null : recalledCount / pairedReviews
    const modeledPairs = pairs.filter((pair) => pair.estimate !== null)
    const fsrsEstimate = mean(modeledPairs.map((pair) => pair.estimate!))
    const knownKinds = new Set(modeledPairs.map((pair) => pair.provenance))
    const provenance =
      modeledPairs.length === 0
        ? ('unknown' as const)
        : modeledPairs.length < pairedReviews || knownKinds.size > 1
          ? ('mixed' as const)
          : modeledPairs[0]!.provenance

    return {
      ...bucketRow(bucket, options.end),
      recalledCount,
      pairedReviews,
      observedRecall,
      fsrsEstimate,
      modelSampleSize: modeledPairs.length,
      difference:
        observedRecall === null ||
        fsrsEstimate === null ||
        modeledPairs.length !== pairedReviews
          ? null
          : observedRecall - fsrsEstimate,
      modelProvenance: provenance,
      provenance: 'reconstructed' as const,
      evidence:
        pairedReviews === 0 ? ('not-measured' as const) : ('measured' as const),
    }
  })
  const memoryRows = options.buckets.map((bucket) => {
    const observed = events.filter(
      (event) =>
        isReviewRating(event.rating) &&
        event.reviewedAt >= options.start &&
        event.reviewedAt <= options.end &&
        inBucket(event.reviewedAt, bucket),
    )
    const observations = stabilityByEvent.filter((sample) =>
      inBucket(sample.reviewedAt, bucket),
    )
    const modelProvenance = summarizeHistoricalSchedulingProvenance(
      observed.map((event) => {
        const evidence = (
          options.resolveEvidence ?? resolveHistoricalSchedulingEvidence
        )(event)
        return evidence.postCard?.stability &&
          Number.isFinite(evidence.postCard.stability)
          ? evidence.kind
          : 'unknown'
      }),
    )
    const strengths = observations.map((sample) => sample.postReviewStability)
    const changes = observations.flatMap((sample) =>
      sample.preReviewStability === null
        ? []
        : [sample.postReviewStability - sample.preReviewStability],
    )
    const [q1, q3] =
      strengths.length >= 4 ? tukeyHinges(strengths) : [null, null]

    return {
      ...bucketRow(bucket, options.end),
      medianStrengthDays: median(strengths),
      q1,
      q3,
      eligibleReviews: strengths.length,
      observedReviews: observed.length,
      modelProvenance,
      medianChangeDays: median(changes),
      provenance: 'reconstructed' as const,
      evidence:
        strengths.length === 0
          ? ('not-measured' as const)
          : ('measured' as const),
    }
  })
  const rhythmRows = options.buckets.map((bucket) => {
    const ratings = events.filter(
      (event) =>
        event.reviewedAt >= options.start &&
        event.reviewedAt <= options.end &&
        inBucket(event.reviewedAt, bucket) &&
        isReviewRating(event.rating),
    )
    const goodEasy = ratings.filter(
      (event) => event.rating === 'good' || event.rating === 'easy',
    ).length

    return {
      ...bucketRow(bucket, options.end),
      completedReviews: ratings.length,
      goodEasy,
      validRatings: ratings.length,
      reviewSuccess: ratings.length === 0 ? null : goodEasy / ratings.length,
      evidence: 'measured' as const,
    }
  })
  const ratingsMixRows = options.buckets.map((bucket) => {
    const counts = { again: 0, hard: 0, good: 0, easy: 0 }
    for (const event of events) {
      if (
        event.reviewedAt < options.start ||
        event.reviewedAt > options.end ||
        !inBucket(event.reviewedAt, bucket) ||
        !isReviewRating(event.rating)
      )
        continue
      counts[event.rating] += 1
    }
    const validRatings = counts.again + counts.hard + counts.good + counts.easy
    const shares =
      validRatings === 0
        ? { again: null, hard: null, good: null, easy: null }
        : {
            again: counts.again / validRatings,
            hard: counts.hard / validRatings,
            good: counts.good / validRatings,
            easy: counts.easy / validRatings,
          }

    return {
      ...bucketRow(bucket, options.end),
      again: counts.again,
      hard: counts.hard,
      good: counts.good,
      easy: counts.easy,
      againShare: shares.again,
      hardShare: shares.hard,
      goodShare: shares.good,
      easyShare: shares.easy,
      validRatings,
      challengingReviews: counts.again + counts.hard,
      evidence:
        validRatings === 0 ? ('not-measured' as const) : ('measured' as const),
    }
  })
  const topicPerformance = buildTopicPerformance(events, options)
  const selectedHardAgain = ratingsMixRows.reduce(
    (total, row) => total + row.challengingReviews,
    0,
  )
  const selectedValidRatings = ratingsMixRows.reduce(
    (total, row) => total + row.validRatings,
    0,
  )

  const durationScale = buildAdaptiveDurationScale(
    memoryRows.flatMap((row) =>
      [row.medianStrengthDays, row.q1, row.q3].filter(
        (value): value is number => value !== null,
      ),
    ),
  )
  const countScale = buildMagnitudeScale(
    rhythmRows.map((row) => row.completedReviews),
  )

  return applyHistoricalChartTargets(
    {
      problemSolving: buildProblemSolvingView(events, options),
      observedRecallVsFsrs: {
        timeFrame: recallTimeFrame,
        rows: observedRows,
      },
      memoryStrength: {
        rows: memoryRows,
        scale: toPresentationScale(durationScale),
      },
      practiceRhythm: {
        rows: rhythmRows,
        countScale: toPresentationScale(countScale),
      },
      ratingsMix: {
        rows: ratingsMixRows,
        selectedHardAgain,
        selectedValidRatings,
        comparison: buildRatingsMixComparison(
          events,
          options,
          selectedHardAgain,
          selectedValidRatings,
        ),
      },
      topicPerformance,
      retentionMap: {
        rows: [],
        totalEligible: 0,
        statusCounts: { onTarget: 0, watch: 0, needsAttention: 0 },
        recallScale: { domain: [0, 1] as const, ticks: [0, 1] },
        durationScale: { domain: [1, 10] as const, ticks: [1, 10] },
        targetRetention: options.fsrsOptions.targetRetention,
      },
      memorySignals: { rows: [], totalQualifying: 0 },
      overdueBacklog: {
        timeFrame: options.timeFrame,
        rows: [],
        knownDays: 0,
        withinWatchDays: 0,
        aboveWatchDays: 0,
        selectedDays: 0,
        currentBacklog: null,
        peak: null,
        scale: { domain: [0, 5] as const, ticks: [0, 5] },
      },
      upcomingReviewLoad: {
        rows: Array.from({ length: 14 }, (_, index) => ({
          date: addAnalyticsCalendarDays(
            options.timeFrame.buckets.at(-1)?.endKey ?? '1970-01-01',
            index,
          ),
          dueCount: 0,
          overdueCount: 0,
          today: index === 0,
        })),
        scale: { domain: [0, 1] as const, ticks: [0, 1] },
      },
    },
    options.analyticsTargets ?? defaultAnalyticsTargets,
  )
}

type HistoricalChartTargetViews = {
  problemSolving: ProblemSolvingView
  observedRecallVsFsrs: Pick<
    HistoricalAnalyticsViews['observedRecallVsFsrs'],
    'rows'
  >
  practiceRhythm: Pick<HistoricalAnalyticsViews['practiceRhythm'], 'rows'>
}

export function applyHistoricalChartTargets<
  T extends HistoricalChartTargetViews,
>(views: T, targets: AnalyticsTargets) {
  return {
    ...views,
    problemSolving: {
      ...views.problemSolving,
      targets,
      cohorts: {
        newProblems: {
          ...views.problemSolving.cohorts.newProblems,
          outcomeScale: problemSolvingOutcomeScale(
            views.problemSolving.cohorts.newProblems.rows,
            [
              targets.targetFirstAttemptSuccess,
              targets.targetFirstAttemptGoodEasy,
            ],
          ),
        },
        followupPractice: {
          ...views.problemSolving.cohorts.followupPractice,
          outcomeScale: problemSolvingOutcomeScale(
            views.problemSolving.cohorts.followupPractice.rows,
            [targets.targetRecall, targets.targetReviewSuccess],
          ),
        },
      },
    },
    observedRecallVsFsrs: {
      ...views.observedRecallVsFsrs,
      targetRecall: targets.targetRecall,
      scale: percentageScale(
        views.observedRecallVsFsrs.rows.flatMap((row) => [
          row.observedRecall,
          row.fsrsEstimate,
        ]),
        [targets.targetRecall],
      ),
    },
    practiceRhythm: {
      ...views.practiceRhythm,
      targetReviewSuccess: targets.targetReviewSuccess,
      percentageScale: percentageScale(
        views.practiceRhythm.rows.map((row) => row.reviewSuccess),
        [targets.targetReviewSuccess],
      ),
    },
  }
}

function buildRatingsMixComparison(
  events: readonly HistoricalAnalyticsReviewEvent[],
  options: HistoricalPresentationOptions,
  selectedHardAgain: number,
  selectedValidRatings: number,
): RatingsMixComparison {
  const previous = getAnalyticsPreviousPeriod(options.timeFrame)
  if (previous === null || options.timeFrame.requestedDays === null)
    return {
      previousHardAgainShare: null,
      previousValidRatings: 0,
      difference: null,
      direction: null,
    }
  const previousStart = previous.start
  const previousEnd = previous.asOf
  const previousTimeFrame = options.timeFrame.history
    ? buildAnalyticsHistoryTimeFrame({
        selection: options.timeFrame.history.selection,
        asOf: previousEnd,
        timeZone: options.timeFrame.timeZone,
        history: events,
      })
    : buildAnalyticsTimeFrame({
        asOf: previousEnd,
        requestedDays: options.timeFrame.requestedDays,
        timeZone: options.timeFrame.timeZone,
      })
  const previousBuckets = buildAnalyticsBucketsFromTimeFrame(previousTimeFrame)
  const previousRatings = events.filter(
    (event) =>
      event.reviewedAt >= previousStart &&
      event.reviewedAt <= previousEnd &&
      isReviewRating(event.rating),
  )
  const previousHardAgain = previousRatings.filter(
    (event) => event.rating === 'again' || event.rating === 'hard',
  ).length
  const previousValidRatings = previousRatings.length
  const qualifies =
    isRatingsMixComparisonReady(
      selectedValidRatings,
      calculateRatingsMixReadiness(events, options.buckets, options),
    ) &&
    isRatingsMixComparisonReady(
      previousValidRatings,
      calculateRatingsMixReadiness(events, previousBuckets, {
        ...options,
        end: previousEnd,
        timeFrame: previousTimeFrame,
      }),
    )
  const selectedShare =
    selectedValidRatings === 0 ? null : selectedHardAgain / selectedValidRatings
  const previousHardAgainShare =
    qualifies && previousValidRatings > 0
      ? previousHardAgain / previousValidRatings
      : null
  const difference =
    selectedShare === null || previousHardAgainShare === null
      ? null
      : selectedShare - previousHardAgainShare

  return {
    previousHardAgainShare,
    previousValidRatings,
    difference,
    direction:
      difference === null
        ? null
        : difference > 0
          ? 'up'
          : difference < 0
            ? 'down'
            : 'flat',
  }
}

function calculateRatingsMixReadiness(
  events: readonly HistoricalAnalyticsReviewEvent[],
  buckets: readonly AnalyticsBucket[],
  options: Pick<HistoricalPresentationOptions, 'end' | 'timeFrame'>,
): AnalyticsReadiness {
  return calculateAnalyticsReadiness({
    requestedDays: options.timeFrame.requestedDays,
    grouping: options.timeFrame.grouping,
    availableDays: options.timeFrame.history?.availableDays,
    evidenceCounts: buckets.map(
      (bucket) =>
        events.filter(
          (event) =>
            event.reviewedAt >= bucket.start &&
            event.reviewedAt <= bucket.end &&
            event.reviewedAt <= options.end &&
            isReviewRating(event.rating),
        ).length,
    ),
    bucketKeys: buckets.map((bucket) => bucket.key),
  })
}

function isRatingsMixComparisonReady(
  validRatings: number,
  readiness: AnalyticsReadiness,
): boolean {
  return validRatings >= 10 && readiness.ready
}

function buildTopicPerformance(
  events: readonly HistoricalAnalyticsReviewEvent[],
  options: HistoricalPresentationOptions,
): HistoricalAnalyticsViews['topicPerformance'] {
  const topics = new Map<
    string,
    {
      topic: string
      normalizedTopic: string
      goodEasy: number
      validRatings: number
      ratingCountsByDifficulty: Record<
        ProblemDifficulty,
        Record<ReviewRating, number>
      >
      problems: Set<string>
    }
  >()

  for (const event of events) {
    if (
      event.reviewedAt < options.start ||
      event.reviewedAt > options.end ||
      !isReviewRating(event.rating)
    )
      continue

    for (const label of uniqueNormalizedTopics(event.topicLabels)) {
      const entry = topics.get(label.normalizedTopic) ?? {
        topic: label.topic,
        normalizedTopic: label.normalizedTopic,
        goodEasy: 0,
        validRatings: 0,
        ratingCountsByDifficulty: {
          easy: { again: 0, hard: 0, good: 0, easy: 0 },
          medium: { again: 0, hard: 0, good: 0, easy: 0 },
          hard: { again: 0, hard: 0, good: 0, easy: 0 },
          unknown: { again: 0, hard: 0, good: 0, easy: 0 },
        },
        problems: new Set<string>(),
      }
      entry.validRatings += 1
      entry.ratingCountsByDifficulty[event.problemDifficulty ?? 'unknown'][
        event.rating
      ] += 1
      if (event.rating === 'good' || event.rating === 'easy')
        entry.goodEasy += 1
      entry.problems.add(event.problemSlug)
      topics.set(label.normalizedTopic, entry)
    }
  }

  const entries = [...topics.values()].map((entry) => ({
    ...entry,
    distinctProblems: entry.problems.size,
    reviewSuccess: entry.goodEasy / entry.validRatings,
    weightedScore: aggregatePerformance(entry.ratingCountsByDifficulty).score!,
  }))
  const qualifying = entries
    .filter((entry) => entry.validRatings >= 10 && entry.distinctProblems >= 3)
    .sort(
      (left, right) =>
        left.weightedScore - right.weightedScore ||
        right.validRatings - left.validRatings ||
        compareDisplayText(left.normalizedTopic, right.normalizedTopic),
    )
  const lowEvidence = entries
    .filter((entry) => entry.validRatings < 10 || entry.distinctProblems < 3)
    .sort((left, right) =>
      compareDisplayText(left.normalizedTopic, right.normalizedTopic),
    )

  return {
    rows: qualifying.map((entry) => ({
      id: entry.normalizedTopic,
      topic: entry.topic,
      reviewSuccess: entry.reviewSuccess,
      goodEasy: entry.goodEasy,
      validRatings: entry.validRatings,
      distinctProblems: entry.distinctProblems,
      ratingCountsByDifficulty: entry.ratingCountsByDifficulty,
      evidence: uiMessage(msgMeasured),
    })),
    strongerQualifyingTopics: 0,
    lowEvidenceTopics: lowEvidence.slice(0, 5).map((entry) => ({
      topic: entry.topic,
      validRatings: entry.validRatings,
      distinctProblems: entry.distinctProblems,
    })),
    additionalLowEvidenceTopics: Math.max(0, lowEvidence.length - 5),
  }
}

function uniqueNormalizedTopics(labels: readonly string[]) {
  const topics = new Map<string, { topic: string; normalizedTopic: string }>()
  for (const topic of normalizeTopicLabelList(labels)) {
    const normalizedTopic = normalizeTopicLookupKey(topic)
    if (!topics.has(normalizedTopic))
      topics.set(normalizedTopic, { topic, normalizedTopic })
  }
  return [...topics.values()]
}

function aggregateRatingOutcomes(
  events: readonly HistoricalAnalyticsReviewEvent[],
): ProblemSolvingOutcomeStats {
  const counts = { again: 0, hard: 0, good: 0, easy: 0 }
  for (const event of events) {
    if (isReviewRating(event.rating)) counts[event.rating] += 1
  }
  const validRatings = counts.again + counts.hard + counts.good + counts.easy
  const hardGoodEasy = counts.hard + counts.good + counts.easy
  const goodEasy = counts.good + counts.easy
  return {
    ...counts,
    recordedAssessments: events.length,
    excludedInvalidRatings: events.length - validRatings,
    validRatings,
    hardGoodEasy,
    goodEasy,
    successRate: validRatings === 0 ? null : hardGoodEasy / validRatings,
    goodEasyRate: validRatings === 0 ? null : goodEasy / validRatings,
  }
}

function buildProblemSolvingView(
  events: readonly HistoricalAnalyticsReviewEvent[],
  options: HistoricalPresentationOptions,
): ProblemSolvingView {
  const targets = options.analyticsTargets ?? defaultAnalyticsTargets
  const timeTargetsMinutes =
    options.timeTargetsMinutes ??
    defaultUserSettings.assessment.timeTargetsMinutes
  const previousPeriod = getAnalyticsPreviousPeriod(options.timeFrame)
  const cohort = (
    raw: readonly HistoricalAnalyticsReviewEvent[],
    references: readonly number[],
  ): ProblemSolvingCohortView => {
    const selected = raw.filter(
      (event) =>
        event.reviewedAt >= options.start && event.reviewedAt <= options.end,
    )
    const previous = raw.filter(
      (event) =>
        previousPeriod !== null &&
        event.reviewedAt >= previousPeriod.start &&
        event.reviewedAt <= previousPeriod.asOf,
    )
    const rows = options.buckets.map((bucket) => ({
      ...bucketRow(bucket, options.end),
      difficulties: aggregateDifficulties(
        selected.filter((event) => inBucket(event.reviewedAt, bucket)),
      ),
    }))
    const scale = (successful: boolean) => {
      const timed = selected.filter(
        (event) =>
          event.problemDifficulty !== undefined &&
          event.problemDifficulty !== 'unknown' &&
          (!successful || isSuccessfulRating(event)) &&
          positiveRecordedSeconds(event) !== null,
      )
      return {
        minutes: toPresentationScale(
          buildAdaptiveDurationScale([
            ...timed.map((event) => event.elapsedSeconds! / 60),
            ...Object.values(timeTargetsMinutes),
          ]),
        ),
        targetPercent: toPresentationScale(
          buildAdaptiveDurationScale([
            ...timed.map(
              (event) =>
                (event.elapsedSeconds! /
                  (timeTargetsMinutes[
                    event.problemDifficulty as keyof typeof timeTargetsMinutes
                  ] *
                    60)) *
                100,
            ),
            100,
          ]),
        ),
      }
    }
    return {
      rows,
      totals: aggregateProblemSolvingPeriod(selected, options.timeZone),
      previous: aggregateProblemSolvingPeriod(previous, options.timeZone),
      outcomeScale: problemSolvingOutcomeScale(rows, references),
      timeScales: { all: scale(false), successful: scale(true) },
    }
  }
  return {
    cohorts: {
      newProblems: cohort(selectFirstRecordedAttempts(events), [
        targets.targetFirstAttemptSuccess,
        targets.targetFirstAttemptGoodEasy,
      ]),
      followupPractice: cohort(selectLaterRecordedAttempts(events), [
        targets.targetRecall,
        targets.targetReviewSuccess,
      ]),
    },
    targets,
    timeTargetsMinutes,
    previousPeriod:
      previousPeriod === null
        ? null
        : {
            start: previousPeriod.start.toISOString(),
            asOf: previousPeriod.asOf.toISOString(),
          },
  }
}

function aggregateProblemSolvingPeriod(
  events: readonly HistoricalAnalyticsReviewEvent[],
  timeZone: string,
): ProblemSolvingPeriodStats {
  return {
    ...aggregateRatingOutcomes(events),
    assessmentDays: new Set(
      events.map((event) => getAnalyticsDateKey(event.reviewedAt, timeZone)),
    ).size,
    distinctProblems: new Set(events.map((event) => event.problemSlug)).size,
    difficulties: aggregateDifficulties(events),
  }
}

function aggregateDifficulties(
  events: readonly HistoricalAnalyticsReviewEvent[],
): ProblemSolvingDifficulties {
  const stats = (
    difficulty: ProblemDifficulty,
  ): ProblemSolvingDifficultyStats => {
    const selected = events.filter(
      (event) => (event.problemDifficulty ?? 'unknown') === difficulty,
    )
    return {
      ...aggregateRatingOutcomes(selected),
      time: {
        all: aggregateRecordedTime(selected),
        successful: aggregateRecordedTime(selected.filter(isSuccessfulRating)),
      },
    }
  }
  return Object.fromEntries(
    problemDifficulties.map((difficulty) => [difficulty, stats(difficulty)]),
  ) as ProblemSolvingDifficulties
}

function isSuccessfulRating(event: HistoricalAnalyticsReviewEvent): boolean {
  return isReviewRating(event.rating) && event.rating !== 'again'
}

function positiveRecordedSeconds(
  event: HistoricalAnalyticsReviewEvent,
): number | null {
  return typeof event.elapsedSeconds === 'number' &&
    Number.isFinite(event.elapsedSeconds) &&
    event.elapsedSeconds > 0
    ? event.elapsedSeconds
    : null
}

function aggregateRecordedTime(
  events: readonly HistoricalAnalyticsReviewEvent[],
): ProblemSolvingTimeStats {
  const durations = events.flatMap((event) => {
    const seconds = positiveRecordedSeconds(event)
    return seconds === null ? [] : [seconds]
  })
  const [q1Seconds, q3Seconds] =
    durations.length >= 4 ? tukeyHinges(durations) : [null, null]
  return {
    eligibleAssessments: events.length,
    timedAssessments: durations.length,
    totalSeconds: durations.reduce((sum, seconds) => sum + seconds, 0),
    medianSeconds: median(durations),
    q1Seconds,
    q3Seconds,
  }
}

function problemSolvingOutcomeScale(
  rows: readonly ProblemSolvingRow[],
  references: readonly number[],
): HistoricalPresentationScale {
  return percentageScale(
    rows.flatMap((row) =>
      knownProblemDifficulties.flatMap((difficulty) => [
        row.difficulties[difficulty].successRate,
        row.difficulties[difficulty].goodEasyRate,
      ]),
    ),
    references,
  )
}

function buildStabilityObservations(
  events: readonly HistoricalAnalyticsReviewEvent[],
  options: HistoricalPresentationOptions,
) {
  const observations: Array<{
    reviewedAt: Date
    postReviewStability: number
    preReviewStability: number | null
  }> = []
  for (const event of events) {
    if (event.reviewedAt < options.start || event.reviewedAt > options.end)
      continue
    const evidence = (
      options.resolveEvidence ?? resolveHistoricalSchedulingEvidence
    )(event)
    const postReviewStability = evidence.postCard?.stability
    if (!postReviewStability || !Number.isFinite(postReviewStability)) continue
    const preReviewStability = evidence.preCard?.stability
    observations.push({
      reviewedAt: event.reviewedAt,
      postReviewStability,
      preReviewStability:
        preReviewStability && Number.isFinite(preReviewStability)
          ? preReviewStability
          : null,
    })
  }
  return observations
}

function bucketRow(bucket: AnalyticsBucket, end: Date) {
  return {
    id: bucket.key,
    bucketStart: bucket.startKey ?? bucket.key,
    bucketEnd: bucket.endKey ?? bucket.key,
    isPartial: bucket.end.getTime() >= end.getTime(),
  }
}

function percentageScale(
  values: readonly (number | null)[],
  references: readonly number[] = [],
): { domain: [number, number]; ticks: number[] } {
  const domain = buildAdaptivePercentageDomain(
    values.filter((value): value is number => value !== null),
    references,
  )
  const ticks = Array.from(
    { length: Math.round((domain[1] - domain[0]) / 0.05) + 1 },
    (_, index) => Number((domain[0] + index * 0.05).toFixed(2)),
  )
  return { domain: [domain[0], domain[1]], ticks }
}

function toPresentationScale(
  scale: AnalyticsScale,
): HistoricalPresentationScale {
  return { domain: [scale.domain[0], scale.domain[1]], ticks: [...scale.ticks] }
}

function inBucket(date: Date, bucket: AnalyticsBucket): boolean {
  return date >= bucket.start && date <= bucket.end
}

function mean(values: readonly number[]): number | null {
  return values.length === 0
    ? null
    : values.reduce((sum, value) => sum + value, 0) / values.length
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 === 0
    ? (sorted[middle - 1]! + sorted[middle]!) / 2
    : sorted[middle]!
}

function tukeyHinges(values: readonly number[]): [number, number] {
  const sorted = [...values].sort((a, b) => a - b)
  const split = Math.floor(sorted.length / 2)
  const lower = sorted.slice(0, split)
  const upper = sorted.slice(sorted.length % 2 === 0 ? split : split + 1)
  return [median(lower)!, median(upper)!]
}
