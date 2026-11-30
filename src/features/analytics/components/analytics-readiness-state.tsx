import {
  msgDayCount,
  msgWeekCount,
  msgMonthCount,
  msgQuarterCount,
  msgYearCount,
  msgYearIntervalCount,
  msgAdaptiveBucketCount,
} from '@/lib/i18n/quantity-messages'
import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgAPracticeGapIsLongerThanThisTrendCan,
  msgAllTime,
  msgAllTimeRange,
  msgAnalyticsReadiness,
  msgCompleteYourFirstEligibleReviewToBeginThisView,
  msgDayRange,
  msgMoreActiveBucketsNeeded,
  msgMoreAssessmentsNeeded,
  msgMoreBucketsOfHistoryNeeded,
  msgPracticeIsTooFragmentedForAReliableTrend,
  msgReadiness,
  msgShowingOfUsableHistoryFromYourSelected,
  msgUseReadyDayView,
  msgAnalyticsDayWindow,
} from '@/lib/i18n/messages'
import { InlineStatus } from '@/components/ui/inline-status'
import { Link } from '@tanstack/react-router'
import type {
  AnalyticsRange,
  AnalyticsReadiness,
  ReadinessFailure,
} from '@/features/analytics/api/analytics-contracts'
import { getMinimumEffectiveBuckets } from '../domain/analytics-readiness'

const readinessMessages: Record<
  ReadinessFailure,
  (readiness: AnalyticsReadiness) => string
> = {
  'no-evidence': () =>
    uiMessage(msgCompleteYourFirstEligibleReviewToBeginThisView),
  'insufficient-span': (readiness) =>
    uiMessage(msgMoreBucketsOfHistoryNeeded, {
      deficit: deficit(
        getMinimumEffectiveBuckets(readiness.requestedBuckets),
        readiness.effectiveBuckets,
      ),
    }),
  'insufficient-assessments': (readiness) =>
    uiMessage(msgMoreAssessmentsNeeded, {
      deficit: deficit(readiness.minimumAssessments, readiness.assessments),
    }),
  'insufficient-active-buckets': (readiness) =>
    uiMessage(msgMoreActiveBucketsNeeded, {
      deficit: deficit(readiness.minimumActiveBuckets, readiness.activeBuckets),
    }),
  'gap-too-long': () => uiMessage(msgAPracticeGapIsLongerThanThisTrendCan),
  'too-many-gaps': () => uiMessage(msgPracticeIsTooFragmentedForAReliableTrend),
}

export interface AnalyticsReadinessStateProps {
  readiness: AnalyticsReadiness
  recommendedRange: Extract<AnalyticsRange, number> | null
  compact?: boolean
  title?: string
}

export function getAnalyticsReadinessMessages(
  readiness: AnalyticsReadiness,
): string[] {
  const messages = readiness.failingReasons.map((reason) =>
    readinessMessages[reason](readiness),
  )
  if (
    readiness.effectiveStart !== null &&
    readiness.effectiveBuckets < readiness.requestedBuckets
  ) {
    messages.push(
      uiMessage(msgShowingOfUsableHistoryFromYourSelected, {
        buckets: bucketQuantity(readiness),
        range:
          readiness.requestedDays === null
            ? uiMessage(msgAllTimeRange)
            : uiMessage(msgDayRange, {
                requestedDays: readiness.requestedDays,
              }),
      }),
    )
  }
  return messages
}

export function AnalyticsReadinessState({
  readiness,
  recommendedRange,
  compact = false,
  title,
}: AnalyticsReadinessStateProps) {
  const failures = readiness.failingReasons.map((reason) => ({
    message: readinessMessages[reason](readiness),
    reason,
  }))
  const accessibleName = title
    ? uiMessage(msgReadiness, { title: title })
    : uiMessage(msgAnalyticsReadiness, {
        value:
          readiness.requestedDays === null
            ? uiMessage(msgAllTime)
            : uiMessage(msgAnalyticsDayWindow, {
                days: readiness.requestedDays,
              }),
      })

  return (
    <InlineStatus
      aria-label={accessibleName}
      className={compact ? 'grid gap-1' : 'grid gap-2'}
      role="status"
      tone="warning"
    >
      {title && !compact ? (
        <h2 className="m-0 text-[length:var(--cp-section-title-font-size)] font-bold leading-tight text-foreground">
          <bdi>{title}</bdi>
        </h2>
      ) : null}
      {failures.length > 0 ? (
        <ul
          className={
            compact
              ? 'm-0 flex flex-wrap gap-x-3 gap-y-1 ps-4'
              : 'm-0 grid list-none gap-1 p-0'
          }
        >
          {failures.map(({ message, reason }) => (
            <li key={reason}>{message}</li>
          ))}
        </ul>
      ) : null}
      <EffectiveWindowCopy readiness={readiness} />
      {recommendedRange !== null ? (
        <Link
          className="w-fit font-medium text-foreground underline underline-offset-4 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
          search={(previous) => ({ ...previous, range: recommendedRange })}
          to="/analytics"
        >
          {uiMessageParts(msgUseReadyDayView, {
            recommendedRange: recommendedRange,
          })}
        </Link>
      ) : null}
    </InlineStatus>
  )
}

function EffectiveWindowCopy({ readiness }: { readiness: AnalyticsReadiness }) {
  if (
    readiness.effectiveStart === null ||
    readiness.effectiveBuckets >= readiness.requestedBuckets
  ) {
    return null
  }

  return (
    <p className="m-0">
      {uiMessageParts(msgShowingOfUsableHistoryFromYourSelected, {
        buckets: bucketQuantity(readiness),
        range:
          readiness.requestedDays === null
            ? uiMessage(msgAllTimeRange)
            : uiMessage(msgDayRange, {
                requestedDays: readiness.requestedDays,
              }),
      })}
    </p>
  )
}

function bucketQuantity(readiness: AnalyticsReadiness): string {
  const count = readiness.effectiveBuckets
  if (readiness.grouping?.unit === 'month')
    return uiMessage(
      readiness.grouping.step === 3 ? msgQuarterCount : msgMonthCount,
      { count },
    )
  if (readiness.grouping?.unit === 'year')
    return uiMessage(
      readiness.grouping.step === 1 ? msgYearCount : msgYearIntervalCount,
      { count, step: readiness.grouping.step },
    )
  return uiMessage(
    readiness.bucketDays === 1
      ? msgDayCount
      : readiness.bucketDays === 7
        ? msgWeekCount
        : msgAdaptiveBucketCount,
    { count },
  )
}

function deficit(minimum: number, actual: number): number {
  return Math.max(0, minimum - actual)
}
