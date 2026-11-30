import { msgCardDetails } from '@/lib/i18n/messages'
import {
  getSystemTimeZone,
  getDateFormatter,
  message as uiMessage,
} from '@/lib/i18n'
import {
  msgAllTime,
  msgAnalyticsReportStatus,
  msgAwaitingReport,
  msgAwaitingReport7c54d4,
  msgBacklog,
  msgBreakdown,
  msgCurrentFSRSMemoryLandscape,
  msgCurrentState,
  msgDailyOverdueLast30Days,
  msgDaysOfAvailableHistory,
  msgDaysb6d8d6,
  msgDetails,
  msgFailedToLoadAnalytics,
  msgFallback,
  msgLast30Days,
  msgLoadingAnalytics,
  msgMedianTimeByDifficulty,
  msgMemorySignals,
  msgMemorySignals1ff4fd,
  msgMemoryStrength,
  msgNext14Days,
  msgObservedRecallAndFSRSEstimate,
  msgOverdueBacklog,
  msgPerformance,
  msgPerformanceBreakdown,
  msgPeriod,
  msgPostReviewFSRSStability,
  msgPractice,
  msgProblemsThatNeedAttention,
  msgRangePeriodAwaitingReportTimeZoneAsOfAwaiting,
  msgRangeTimeZoneAsOf,
  msgRatingMixAndCompletedReviews,
  msgRecall,
  msgRefreshFailedShowingTheLastReport,
  msgReportReady,
  msgReportUnavailable,
  msgRetentionMap,
  msgRetentionMapfb4076,
  msgRetry49ce3f,
  msgScheduledReviewsNext14Days,
  msgSelectedPairedHistory,
  msgSelectedPeriod,
  msgText1b9379,
  msgTime,
  msgTimeVsTarget,
  msgTopicPerformance,
  msgTopics,
  msgUnknownDate,
  msgUpcoming,
  msgUpcomingReviews,
  msgUpdatingAnalytics,
  msgWeightedAssessmentScore,
  msgWeightedScoresAcrossAllAssessments,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { RefreshCw } from 'lucide-react'
import { lazy } from 'react'

import { Button } from '@/components/ui/button'
import {
  useAnalyticsSummary,
  useUpdateAnalyticsTargets,
} from '../api/analytics-api'
import type {
  AnalyticsRange,
  SerializedAnalyticsSummary,
} from '../api/analytics-contracts'
import { AnalyticsChartPanel } from './analytics-chart-panel'
import { AnalyticsMetricRow } from './analytics-metric-row'
import { DeferredAnalyticsCard } from './deferred-analytics-card'
const PerformanceCard = lazy(() =>
  import('./cards/performance-card').then((module) => ({
    default: module.PerformanceCard,
  })),
)
const TimeTargetCard = lazy(() =>
  import('./cards/time-target-card').then((module) => ({
    default: module.TimeTargetCard,
  })),
)
const PracticeCard = lazy(() =>
  import('./cards/practice-card').then((module) => ({
    default: module.PracticeCard,
  })),
)
const TopicsCard = lazy(() =>
  import('./cards/topics-card').then((module) => ({
    default: module.TopicsCard,
  })),
)
const RecallCard = lazy(() =>
  import('./cards/recall-card').then((module) => ({
    default: module.RecallCard,
  })),
)
const MemoryStrengthCard = lazy(() =>
  import('./cards/memory-strength-card').then((module) => ({
    default: module.MemoryStrengthCard,
  })),
)
const RetentionCard = lazy(() =>
  import('./cards/retention-card').then((module) => ({
    default: module.RetentionCard,
  })),
)
const MemorySignalsCard = lazy(() =>
  import('./cards/memory-signals-card').then((module) => ({
    default: module.MemorySignalsCard,
  })),
)
const BacklogCard = lazy(() =>
  import('./cards/backlog-card').then((module) => ({
    default: module.BacklogCard,
  })),
)
const UpcomingCard = lazy(() =>
  import('./cards/upcoming-card').then((module) => ({
    default: module.UpcomingCard,
  })),
)

type ReportState = 'loading' | 'error' | 'ready' | 'updating' | 'refresh-failed'

const reportMessages: Record<ReportState, string> = {
  loading: uiMessage(msgLoadingAnalytics),
  error: uiMessage(msgFailedToLoadAnalytics),
  ready: uiMessage(msgReportReady),
  updating: uiMessage(msgUpdatingAnalytics),
  'refresh-failed': uiMessage(msgRefreshFailedShowingTheLastReport),
}

export function AnalyticsScreen({
  range = 30,
}: {
  range?: AnalyticsRange | undefined
}) {
  const query = useAnalyticsSummary(range)
  // The hook's range/timezone query key owns compatibility; placeholder data
  // must never give a new request the previous report's values or dates.
  const data =
    query.data?.range === range && !query.isPlaceholderData
      ? query.data
      : undefined
  const state: ReportState = data
    ? query.isFetching
      ? 'updating'
      : query.isError
        ? 'refresh-failed'
        : 'ready'
    : query.isError
      ? 'error'
      : 'loading'
  const retry = state === 'error' || state === 'refresh-failed'

  return (
    <div
      className="cp-analytics-page flex min-w-0 flex-col gap-4"
      data-report-state={state}
    >
      <div className="cp-analytics-report-metadata">
        <AnalyticsScopeMetadata data={data} range={range} />
        <div className="cp-analytics-report-status">
          <p
            role="status"
            aria-live="polite"
            aria-label={uiMessage(msgAnalyticsReportStatus)}
          >
            {reportMessages[state]}
          </p>
          <Button
            aria-hidden={!retry}
            tabIndex={retry ? undefined : -1}
            style={{ visibility: retry ? 'visible' : 'hidden' }}
            disabled={!retry}
            onClick={() => {
              void query.refetch()
            }}
            size="sm"
            variant="outline"
          >
            {uiMessageParts(msgRetry49ce3f, {
              refreshCw: <RefreshCw aria-hidden="true" />,
            })}
          </Button>
        </div>
      </div>
      <AnalyticsMetricRow
        summary={data}
        state={state === 'error' ? 'error' : 'loading'}
      />
      <div className="cp-analytics-card-grid">
        {data ? (
          <AnalyticsCards data={data} />
        ) : (
          <AnalyticsPendingCards failed={state === 'error'} />
        )}
      </div>
    </div>
  )
}

function AnalyticsCards({ data }: { data: SerializedAnalyticsSummary }) {
  const updateTargets = useUpdateAnalyticsTargets()
  const targets = data.views.problemSolving.targets
  const reportContext = {
    asOf: data.timeFrame.asOf,
    timeZone: data.timeFrame.timeZone,
    timeZoneFallback: data.timeFrame.timeZoneFallback,
  }

  const cards = [
    <PerformanceCard
      key="performance"
      view={data.views.problemSolving}
      timeFrame={data.timeFrame}
      onSaveTarget={updateTargets.mutateAsync}
      historicalReadiness={data.historicalReadiness}
      activity={data.activity}
    />,
    <TimeTargetCard
      key="time-target"
      view={data.views.problemSolving}
      timeFrame={data.timeFrame}
    />,
    <PracticeCard
      key="practice"
      view={data.views.practiceRhythm}
      ratingsView={data.views.ratingsMix}
      timeFrame={data.timeFrame}
      targets={targets}
      onSaveTarget={updateTargets.mutateAsync}
      practiceReadiness={data.historicalReadiness.practiceRhythm}
      ratingsReadiness={data.historicalReadiness.ratingsMix}
    />,
    <TopicsCard
      key="topics"
      view={data.views.topicPerformance}
      timeFrame={data.timeFrame}
      targets={targets}
      onSaveTarget={updateTargets.mutateAsync}
    />,
    <RecallCard
      key="recall"
      view={data.views.observedRecallVsFsrs}
      targets={targets}
      onSaveTarget={updateTargets.mutateAsync}
      readiness={data.historicalReadiness.recallQuality}
    />,
    <MemoryStrengthCard
      key="memory-strength"
      view={data.views.memoryStrength}
      timeFrame={data.timeFrame}
      readiness={data.historicalReadiness.stability}
    />,
    <RetentionCard
      key="retention"
      view={data.views.retentionMap}
      timeFrame={data.timeFrame}
    />,
    <MemorySignalsCard
      key="memory-signals"
      view={data.views.memorySignals}
      reportContext={reportContext}
    />,
    <BacklogCard key="backlog" view={data.views.overdueBacklog} />,
    <UpcomingCard
      key="upcoming"
      view={data.views.upcomingReviewLoad}
      reportContext={reportContext}
    />,
  ]

  return cards.map((card, index) => {
    const item = pendingCards[index]!
    return (
      <DeferredAnalyticsCard
        key={item[0]}
        className={
          item[0] === 'retention-map'
            ? 'cp-retention-card-reservation'
            : undefined
        }
        label={item[1]}
        placeholder={<AnalyticsCardPlaceholder item={item} />}
      >
        {card}
      </DeferredAnalyticsCard>
    )
  })
}

const pendingCards = [
  [
    'performance',
    uiMessage(msgPerformance),
    uiMessage(msgWeightedAssessmentScore),
    uiMessage(msgPerformance),
    uiMessage(msgSelectedPeriod),
  ],
  [
    'time-target',
    uiMessage(msgTimeVsTarget),
    uiMessage(msgMedianTimeByDifficulty),
    uiMessage(msgTime),
    uiMessage(msgSelectedPeriod),
  ],
  [
    'practice',
    uiMessage(msgPractice),
    uiMessage(msgRatingMixAndCompletedReviews),
    uiMessage(msgPractice),
    uiMessage(msgSelectedPeriod),
  ],
  [
    'topics',
    uiMessage(msgTopicPerformance),
    uiMessage(msgWeightedScoresAcrossAllAssessments),
    uiMessage(msgTopics),
    uiMessage(msgSelectedPeriod),
  ],
  [
    'recall',
    uiMessage(msgRecall),
    uiMessage(msgObservedRecallAndFSRSEstimate),
    uiMessage(msgRecall),
    uiMessage(msgSelectedPairedHistory),
  ],
  [
    'memory-strength',
    uiMessage(msgMemoryStrength),
    uiMessage(msgPostReviewFSRSStability),
    uiMessage(msgMemoryStrength),
    uiMessage(msgSelectedPeriod),
  ],
  [
    'retention-map',
    uiMessage(msgRetentionMap),
    uiMessage(msgCurrentFSRSMemoryLandscape),
    uiMessage(msgRetentionMapfb4076),
    uiMessage(msgCurrentState),
  ],
  [
    'memory-signals',
    uiMessage(msgMemorySignals),
    uiMessage(msgProblemsThatNeedAttention),
    uiMessage(msgMemorySignals1ff4fd),
    uiMessage(msgCurrentState),
  ],
  [
    'backlog',
    uiMessage(msgOverdueBacklog),
    uiMessage(msgDailyOverdueLast30Days),
    uiMessage(msgBacklog),
    uiMessage(msgLast30Days),
  ],
  [
    'upcoming',
    uiMessage(msgUpcomingReviews),
    uiMessage(msgScheduledReviewsNext14Days),
    uiMessage(msgUpcoming),
    uiMessage(msgNext14Days),
  ],
] as const

function AnalyticsPendingCards({ failed }: { failed: boolean }) {
  return pendingCards.map((item) => (
    <AnalyticsCardPlaceholder item={item} failed={failed} key={item[0]} />
  ))
}

function AnalyticsCardPlaceholder({
  item: [id, title, description, control, scope],
  failed = false,
}: {
  item: (typeof pendingCards)[number]
  failed?: boolean
}) {
  return (
    <AnalyticsChartPanel
      compact
      id={`analytics-${id}`}
      title={title}
      description={description}
      headerAction={
        <Button
          disabled
          aria-label={
            id === 'performance'
              ? uiMessage(msgPerformanceBreakdown)
              : uiMessage(msgCardDetails, { control })
          }
          className="cp-analytics-card-control"
          size="sm"
          variant="ghost"
        >
          {id === 'performance'
            ? uiMessage(msgBreakdown)
            : uiMessage(msgDetails)}
        </Button>
      }
      hero={
        <strong className="text-2xl font-semibold text-muted-foreground">
          {uiMessage(msgText1b9379)}
        </strong>
      }
      footer={
        <span>{uiMessageParts(msgAwaitingReport7c54d4, { scope: scope })}</span>
      }
    >
      <div className="grid h-full place-items-center text-base text-muted-foreground">
        {failed
          ? uiMessage(msgReportUnavailable)
          : uiMessage(msgAwaitingReport)}
      </div>
    </AnalyticsChartPanel>
  )
}

function AnalyticsScopeMetadata({
  data,
  range,
}: {
  data?: SerializedAnalyticsSummary | undefined
  range: AnalyticsRange
}) {
  if (!data)
    return (
      <p className="cp-analytics-scope">
        {uiMessageParts(msgRangePeriodAwaitingReportTimeZoneAsOfAwaiting, {
          value:
            range === 'all'
              ? uiMessage(msgAllTime)
              : uiMessage(msgDaysb6d8d6, { range: range }),
          value2: getSystemTimeZone(),
        })}
      </p>
    )
  const finalBucketEndKey = data.timeFrame.buckets.at(-1)?.endKey
  return (
    <p className="cp-analytics-scope">
      {uiMessageParts(msgRangeTimeZoneAsOf, {
        value:
          data.range === 'all'
            ? uiMessage(msgAllTime)
            : uiMessage(msgDaysb6d8d6, { range: data.range }),
        value2: finalBucketEndKey
          ? uiMessage(msgPeriod, {
              scopeDateTime: formatScopeDateTime(
                data.timeFrame.periodStart,
                data.timeFrame.timeZone,
              ),
              scopeDateKey: formatScopeDateKey(finalBucketEndKey),
            })
          : '',
        value3: data.timeFrame.history
          ? uiMessage(msgDaysOfAvailableHistory, {
              availableDays: data.timeFrame.history.availableDays,
            })
          : '',
        timeZone: data.timeFrame.timeZone,
        value4: data.timeFrame.timeZoneFallback ? uiMessage(msgFallback) : '',
        scopeAsOf: formatScopeAsOf(
          data.timeFrame.asOf,
          data.timeFrame.timeZone,
        ),
      })}
    </p>
  )
}

function formatScopeDateTime(value: string, timeZone: string) {
  return getDateFormatter({
    day: '2-digit',
    month: '2-digit',
    timeZone,
    year: '2-digit',
  }).format(new Date(value))
}
function formatScopeDateKey(value: string) {
  return getDateFormatter({
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
    year: '2-digit',
  }).format(new Date(`${value}T00:00:00.000Z`))
}
function formatScopeAsOf(value: string, timeZone: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return uiMessage(msgUnknownDate)
  return getDateFormatter({
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(date)
}
