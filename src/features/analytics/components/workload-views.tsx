import {
  displayNumber,
  getDateFormatter,
  message as uiMessage,
} from '@/lib/i18n'
import {
  msgAsOfab237d,
  msgAtLocalDayEnd,
  msgAtOrAbove5,
  msgAtOrAbove55,
  msgAtOrAbove5Amber,
  msgBacklogChartScope,
  msgBelow5,
  msgBelow5Green,
  msgBelowFiveWatchStatus,
  msgDailyOverdueProblemsOverTheLast30LocalDates,
  msgDailySummariesLast30Days,
  msgDailySummariesOverTheLast30DaysHistoricalScheduling,
  msgDate63b1e2,
  msgDate8be752,
  msgDue,
  msgDue88edec,
  msgDueOverdueTotal,
  msgDueOverduee3cc13,
  msgDueReviewsAreSolidGreenOverdueReviewsAreDiagonally,
  msgDueSolidGreen,
  msgDuef1b33a,
  msgFallback,
  msgFixed14DayActiveScheduleSnapshotWithDueAnd,
  msgFixedScheduleSnapshotForTodayPlusTheNext13,
  msgGreenIsBelowFiveProblemsAmberIsAtOr,
  msgHistoricalOverdueBacklogCouldNotBeReconstructedForThis,
  msgBacklogObservation,
  msgBacklogObservationInProgress,
  msgInProgress431cc1,
  msgInspect,
  msgInteractiveDailyLine,
  msgInteractiveStackedDailyColumns,
  msgKnownDaysBelow5ProblemsKnownDaysAtOr,
  msgKnownDaysOfCurrentBacklogKnownPeak,
  msgLegacyDerivedCompatibility,
  msgMixedSchedulingEvidence,
  msgNext14LocalDatesThroughFixedScheduleSnapshot,
  msgNextPage,
  msgNextbc9819,
  msgNoReviewsAreCurrentlyScheduledInTheNext14,
  msgNotMeasured,
  msgNotMeasuredWatchStatusUnknown,
  msgOverdue,
  msgOverdue0dc9af,
  msgOverdueCardsAppearOnlyInTodaySSegment,
  msgOverdueDiagonallyHatchedPink,
  msgOverdueProblems,
  msgOverdueProblems1ae43b,
  msgOverdueProblemsWatchZone,
  msgOverduef8c716,
  msgPrevious,
  msgPreviousPage,
  msgRecentOverdueBacklogChart,
  msgRecentOverdueBacklogDataTableDailySummariesLast30,
  msgRecordedSchedulingEvidence,
  msgScheduledReviewsInTheFixedNext14LocalDates,
  msgScopeActiveNonSuspendedOverdueProblemsEachInspectedDay,
  msgShowingOface291,
  msgTheYAxisCountsOverdueProblemsFromZeroTo,
  msgTheYAxisCountsScheduledReviewsFromZeroTo,
  msgThroughAsOfInProgress,
  msgToday,
  msgToday24345a,
  msgToday6daff7,
  msgToday82646c,
  msgTodayIsMeasuredThroughTheReportSAsOf,
  msgTotal11a312,
  msgUnavailableInsufficientSchedulingEvidence,
  msgUnknown,
  msgUpcomingChartScope,
  msgUpcomingReviewLoadChart,
  msgUpcomingReviewLoadDataTable,
  msgUpcomingReviewLoadLegend,
  msgUseLeftAndRightArrowsOrHomeAndEnd,
  msgWatchStatus,
} from '@/lib/i18n/messages'

import { displayPresentationLabel } from '@/lib/i18n/presentation-labels'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import {
  useId,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import {
  CartesianGrid,
  ComposedChart,
  ReferenceArea,
  ReferenceLine,
  XAxis,
  YAxis,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
} from 'recharts'

import { Button } from '@/components/ui/button'
import { ChartContainer } from '@/components/ui/chart'
import { ChartTable } from '@/components/ui/chart-table'

import type {
  AnalyticsViews,
  SerializedAnalyticsSummary,
} from '../api/analytics-contracts'
import { formatCount } from './charts/chart-shared'
import { historicalReportContext } from './charts/historical-chart-model'

const chartDimension = { width: 640, height: 272 }
const watchZone = 5
const overdueFill = '#d994aa'
type ReportTimeFrame = SerializedAnalyticsSummary['timeFrame']
type BacklogRow = AnalyticsViews['overdueBacklog']['rows'][number]
type UpcomingRow = AnalyticsViews['upcomingReviewLoad']['rows'][number]

export function backlogProvenanceText(row: BacklogRow) {
  switch (row.schedulingProvenance) {
    case 'captured':
      return uiMessage(msgRecordedSchedulingEvidence)
    case 'legacy-derived':
      return uiMessage(msgLegacyDerivedCompatibility)
    case 'mixed':
      return uiMessage(msgMixedSchedulingEvidence)
    default:
      return uiMessage(msgUnavailableInsufficientSchedulingEvidence)
  }
}

export function RecentOverdueBacklogView({
  view,
  timeFrame = view.timeFrame,
}: {
  view: AnalyticsViews['overdueBacklog']
  timeFrame?: ReportTimeFrame | undefined
}) {
  return (
    <div className="grid gap-2">
      <p className="m-0 text-base text-muted-foreground">
        {uiMessageParts(msgKnownDaysOfCurrentBacklogKnownPeak, {
          count: view.knownDays,
          count2: formatCount(view.selectedDays),
          value:
            view.currentBacklog === null
              ? uiMessage(msgNotMeasured)
              : formatCount(view.currentBacklog),
          value2:
            view.peak === null
              ? uiMessage(msgNotMeasured)
              : formatCount(view.peak),
        })}
      </p>
      <p className="m-0 text-base text-muted-foreground">
        {uiMessageParts(msgKnownDaysBelow5ProblemsKnownDaysAtOr, {
          count: view.withinWatchDays,
          count2: view.aboveWatchDays,
        })}
      </p>
      <ChartTable
        chart={<OverdueBacklogChart view={view} timeFrame={timeFrame} />}
        table={<OverdueBacklogTable rows={view.rows} />}
      />
    </div>
  )
}

export function UpcomingReviewLoadView({
  view,
  timeFrame,
}: {
  view: AnalyticsViews['upcomingReviewLoad']
  timeFrame?: ReportTimeFrame | undefined
}) {
  const noReviews = view.rows.every(
    (row) => row.dueCount === 0 && row.overdueCount === 0,
  )
  return (
    <div className="grid gap-2">
      <p className="m-0 text-base text-muted-foreground">
        {uiMessage(msgFixedScheduleSnapshotForTodayPlusTheNext13)}
      </p>
      <ul
        aria-label={uiMessage(msgUpcomingReviewLoadLegend)}
        className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-muted-foreground"
      >
        <li>{uiMessage(msgDueSolidGreen)}</li>
        <li>{uiMessage(msgOverdueDiagonallyHatchedPink)}</li>
      </ul>
      <ChartTable
        chart={
          noReviews ? (
            <p className="m-0 text-base text-muted-foreground">
              {uiMessage(msgNoReviewsAreCurrentlyScheduledInTheNext14)}
            </p>
          ) : (
            <UpcomingLoadChart view={view} timeFrame={timeFrame} />
          )
        }
        table={<UpcomingLoadTable rows={view.rows} />}
      />
    </div>
  )
}

function useWorkloadInspection(rowCount: number) {
  const [state, setState] = useState({
    index: 0,
    visible: false,
    pinned: false,
    announce: false,
  })
  const index = Math.max(0, Math.min(state.index, rowCount - 1))
  return {
    ...state,
    index,
    select: (next: number, visible = true, pinned = false, announce = false) =>
      setState({
        index: Math.max(0, Math.min(next, rowCount - 1)),
        visible,
        pinned,
        announce,
      }),
  }
}

export function OverdueBacklogChart({
  view,
  timeFrame,
  compact,
}: {
  view: AnalyticsViews['overdueBacklog']
  timeFrame?: ReportTimeFrame | undefined
  compact?: { width: number; height: number } | undefined
}) {
  const summaryId = useId()
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const inspection = useWorkloadInspection(view.rows.length)
  if (view.knownDays === 0 && !compact)
    return (
      <p className="m-0 text-base text-muted-foreground">
        {uiMessage(msgHistoricalOverdueBacklogCouldNotBeReconstructedForThis)}
      </p>
    )
  return (
    <div className="grid gap-2">
      <p className="sr-only" id={summaryId}>
        {uiMessage(msgDailyOverdueProblemsOverTheLast30LocalDates)}
      </p>
      <ul className="sr-only" aria-label={uiMessage(msgBacklogChartScope)}>
        <li>
          {uiMessage(msgScopeActiveNonSuspendedOverdueProblemsEachInspectedDay)}
        </li>
        <li>
          {uiMessageParts(msgTheYAxisCountsOverdueProblemsFromZeroTo, {
            count: formatCount(view.scale.domain[1]),
          })}
        </li>
        <li>{uiMessage(msgGreenIsBelowFiveProblemsAmberIsAtOr)}</li>
        <li>{uiMessage(msgTodayIsMeasuredThroughTheReportSAsOf)}</li>
      </ul>
      <ChartContainer
        accessibleDescription={uiMessage(
          msgDailySummariesOverTheLast30DaysHistoricalScheduling,
        )}
        accessibleName={uiMessage(msgRecentOverdueBacklogChart)}
        aria-describedby={summaryId}
        aria-label={uiMessage(msgRecentOverdueBacklogChart)}
        aria-roledescription={uiMessage(msgInteractiveDailyLine)}
        className={
          compact
            ? 'cp-workload-plot aspect-auto min-h-0'
            : 'aspect-auto h-72 min-h-[18rem]'
        }
        style={compact ? { height: compact.height, minHeight: 0 } : undefined}
        config={{
          overdue: {
            label: uiMessage(msgOverdueProblems1ae43b),
            color: 'var(--cp-analytics-attention)',
          },
        }}
        initialDimension={compact ?? chartDimension}
        ref={setHost}
        role="region"
      >
        <ComposedChart
          accessibilityLayer={false}
          data={view.rows.map((row, position) => ({ ...row, position }))}
          margin={{ bottom: 8, left: 0, right: 8, top: 16 }}
        >
          <CartesianGrid stroke="var(--color-border)" vertical={false} />
          <ReferenceArea
            fill="var(--cp-analytics-healthy)"
            fillOpacity={0.035}
            label={uiMessage(msgBelow5)}
            y1={0}
            y2={watchZone}
          />
          <ReferenceArea
            fill="var(--cp-analytics-attention)"
            fillOpacity={0.035}
            label={uiMessage(msgAtOrAbove5)}
            y1={watchZone}
            y2={view.scale.domain[1]}
          />
          <ReferenceLine
            stroke="var(--cp-analytics-target)"
            strokeDasharray="4 4"
            y={watchZone}
          />
          <XAxis
            axisLine={false}
            dataKey="position"
            domain={
              view.rows.length === 1 ? [-0.5, 0.5] : [0, view.rows.length - 1]
            }
            minTickGap={26}
            padding={{ left: 8, right: 8 }}
            tickFormatter={(position) =>
              formatShortDate(
                view.rows[Number(position)]?.date ?? view.rows[0]!.date,
              )
            }
            tickLine={false}
            ticks={view.rows.map((_, index) => index)}
            type="number"
          />
          <YAxis
            allowDataOverflow
            allowDecimals={false}
            axisLine={false}
            domain={view.scale.domain}
            padding={{ top: 8, bottom: 8 }}
            ticks={view.scale.ticks}
            tickLine={false}
            width={32}
          />
          <BacklogMarks
            rows={view.rows}
            selectedIndex={inspection.visible ? inspection.index : -1}
          />
          <WorkloadInspection
            host={host}
            inspection={inspection}
            name={uiMessage(msgRecentOverdueBacklogChart)}
            rows={view.rows}
            describe={(row) =>
              uiMessage(
                row.inProgress
                  ? msgBacklogObservationInProgress
                  : msgBacklogObservation,
                {
                  date: formatDate(row.date),
                  observation:
                    row.overdueCount === null
                      ? uiMessage(msgNotMeasuredWatchStatusUnknown)
                      : uiMessage(msgOverdueProblemsWatchZone, {
                          count: row.overdueCount,
                          value:
                            row.overdueCount < watchZone
                              ? uiMessage(msgBelow5Green)
                              : uiMessage(msgAtOrAbove5Amber),
                        }),
                  provenance: backlogProvenanceText(row),
                },
              )
            }
            tooltip={(row) => (
              <BacklogTooltip row={row} timeFrame={timeFrame} />
            )}
          />
        </ComposedChart>
      </ChartContainer>
    </div>
  )
}

interface ThresholdLinePoint {
  x: number | null
  y: number | null
}
interface ThresholdLineSegment {
  d: string
  status: 'within-watch' | 'above-watch'
}
export function getThresholdStatus(
  value: number,
): ThresholdLineSegment['status'] {
  return value < watchZone ? 'within-watch' : 'above-watch'
}

export function buildThresholdLineSegments(
  points: readonly ThresholdLinePoint[] | undefined,
  values: readonly (number | null)[],
): ThresholdLineSegment[] {
  const segments: ThresholdLineSegment[] = []
  if (!points) return segments
  const add = (
    from: ThresholdLinePoint,
    to: ThresholdLinePoint,
    status: ThresholdLineSegment['status'],
  ) => {
    if (from.x !== to.x || from.y !== to.y)
      segments.push({ d: `M${from.x},${from.y}L${to.x},${to.y}`, status })
  }
  for (let index = 0; index < values.length - 1; index += 1) {
    const a = values[index],
      b = values[index + 1],
      from = points[index],
      to = points[index + 1]
    if (
      typeof a !== 'number' ||
      typeof b !== 'number' ||
      !Number.isFinite(a) ||
      !Number.isFinite(b) ||
      !from ||
      !to ||
      typeof from.x !== 'number' ||
      typeof from.y !== 'number' ||
      typeof to.x !== 'number' ||
      typeof to.y !== 'number' ||
      !Number.isFinite(from.x) ||
      !Number.isFinite(from.y) ||
      !Number.isFinite(to.x) ||
      !Number.isFinite(to.y)
    )
      continue
    const fromStatus = getThresholdStatus(a),
      toStatus = getThresholdStatus(b)
    if (fromStatus === toStatus) {
      add(from, to, fromStatus)
      continue
    }
    const fraction = (watchZone - a) / (b - a)
    const crossing = {
      x: from.x + (to.x - from.x) * fraction,
      y: from.y + (to.y - from.y) * fraction,
    }
    add(from, crossing, fromStatus)
    add(crossing, to, toStatus)
  }
  return segments
}

function BacklogMarks({
  rows,
  selectedIndex,
}: {
  rows: BacklogRow[]
  selectedIndex: number
}) {
  const xScale = useXAxisScale(),
    yScale = useYAxisScale()
  if (!xScale || !yScale) return null
  const points = rows.map((row, index) => ({
    x: xScale(index) ?? null,
    y: row.overdueCount === null ? null : (yScale(row.overdueCount) ?? null),
  }))
  const segments = buildThresholdLineSegments(
    points,
    rows.map((row) => row.overdueCount),
  )
  return (
    <g aria-hidden="true">
      {segments.map((segment, index) => (
        <path
          d={segment.d}
          data-threshold-status={segment.status}
          fill="none"
          key={index}
          stroke={
            segment.status === 'within-watch'
              ? 'var(--cp-analytics-healthy)'
              : 'var(--cp-analytics-attention)'
          }
          strokeWidth={2}
        />
      ))}
      {rows.map((row, index) => {
        const point = points[index]!
        return row.overdueCount === null ||
          !Number.isFinite(row.overdueCount) ||
          point.x === null ||
          point.y === null ? null : (
          <circle
            cx={point.x}
            cy={point.y}
            data-date={row.date}
            data-selected={index === selectedIndex}
            data-workload-dot=""
            fill={
              row.overdueCount < watchZone
                ? 'var(--cp-analytics-healthy)'
                : 'var(--cp-analytics-attention)'
            }
            key={row.date}
            r={index === selectedIndex ? 4.5 : 2.5}
            stroke="var(--color-card)"
            strokeWidth={1.5}
          />
        )
      })}
    </g>
  )
}

export function UpcomingLoadChart({
  view,
  timeFrame,
  reportContext,
  compact,
}: {
  view: AnalyticsViews['upcomingReviewLoad']
  timeFrame?: ReportTimeFrame | undefined
  reportContext?:
    | Pick<ReportTimeFrame, 'asOf' | 'timeZone' | 'timeZoneFallback'>
    | undefined
  compact?: { width: number; height: number } | undefined
}) {
  const summaryId = useId(),
    hatchId = `overdue-hatch-${summaryId.replaceAll(':', '')}`
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const inspection = useWorkloadInspection(view.rows.length)
  return (
    <div className="grid gap-2">
      <p className="sr-only" id={summaryId}>
        {uiMessage(msgScheduledReviewsInTheFixedNext14LocalDates)}
      </p>
      <ul className="sr-only" aria-label={uiMessage(msgUpcomingChartScope)}>
        <li>
          {uiMessageParts(msgTheYAxisCountsScheduledReviewsFromZeroTo, {
            count: formatCount(view.scale.domain[1]),
          })}
        </li>
        <li>
          {uiMessage(msgDueReviewsAreSolidGreenOverdueReviewsAreDiagonally)}
        </li>
        <li>{uiMessage(msgOverdueCardsAppearOnlyInTodaySSegment)}</li>
      </ul>
      <ChartContainer
        accessibleDescription={uiMessage(
          msgFixed14DayActiveScheduleSnapshotWithDueAnd,
        )}
        accessibleName={uiMessage(msgUpcomingReviewLoadChart)}
        aria-describedby={summaryId}
        aria-label={uiMessage(msgUpcomingReviewLoadChart)}
        aria-roledescription={uiMessage(msgInteractiveStackedDailyColumns)}
        className={
          compact
            ? 'cp-workload-plot aspect-auto min-h-0'
            : 'aspect-auto h-72 min-h-[18rem]'
        }
        style={compact ? { height: compact.height, minHeight: 0 } : undefined}
        config={{
          due: {
            label: uiMessage(msgDue),
            color: 'var(--cp-analytics-healthy)',
          },
          overdue: { label: uiMessage(msgOverdue), color: overdueFill },
        }}
        initialDimension={compact ?? chartDimension}
        ref={setHost}
        role="region"
      >
        <ComposedChart
          accessibilityLayer={false}
          data={view.rows.map((row, position) => ({ ...row, position }))}
          margin={{
            bottom: 8,
            left: 0,
            right: 8,
            top:
              compact &&
              view.rows.every((row) => row.dueCount + row.overdueCount === 0)
                ? 16
                : 76,
          }}
        >
          <defs>
            <pattern
              height="6"
              id={hatchId}
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
              width="6"
            >
              <rect fill={overdueFill} height="6" width="6" />
              <line
                stroke="#381822"
                strokeOpacity={0.28}
                strokeWidth={1.5}
                x1="0"
                x2="0"
                y1="0"
                y2="6"
              />
            </pattern>
          </defs>
          <CartesianGrid stroke="var(--color-border)" vertical={false} />
          <XAxis
            axisLine={false}
            dataKey="position"
            domain={[-0.5, 13.5]}
            minTickGap={24}
            tickFormatter={(position) => {
              const row = view.rows[Number(position)]
              return row?.today
                ? uiMessage(msgToday24345a)
                : row
                  ? formatShortDate(row.date)
                  : ''
            }}
            tickLine={false}
            ticks={view.rows.map((_, index) => index)}
            type="number"
          />
          <YAxis
            allowDataOverflow
            allowDecimals={false}
            axisLine={false}
            domain={view.scale.domain}
            ticks={view.scale.ticks}
            tickLine={false}
            width={32}
          />
          <UpcomingMarks
            hatchId={hatchId}
            rows={view.rows}
            selectedIndex={inspection.visible ? inspection.index : -1}
          />
          <WorkloadInspection
            host={host}
            inspection={inspection}
            name={uiMessage(msgUpcomingReviewLoadChart)}
            rows={view.rows}
            describe={(row) =>
              uiMessage(msgDueOverdueTotal, {
                value: row.today ? uiMessage(msgToday6daff7) : '',
                date: formatDate(row.date),
                count: formatCount(row.dueCount),
                count2: formatCount(row.overdueCount),
                count3: formatCount(row.dueCount + row.overdueCount),
              })
            }
            tooltip={(row) => (
              <UpcomingTooltip
                row={row}
                reportContext={reportContext ?? timeFrame}
                firstDate={view.rows[0]?.date}
                lastDate={view.rows.at(-1)?.date}
              />
            )}
          />
        </ComposedChart>
      </ChartContainer>
    </div>
  )
}

function UpcomingMarks({
  hatchId,
  rows,
  selectedIndex,
}: {
  hatchId: string
  rows: UpcomingRow[]
  selectedIndex: number
}) {
  const plot = usePlotArea(),
    xScale = useXAxisScale(),
    yScale = useYAxisScale()
  const labelRefs = useRef(new Map<string, SVGTextElement>())
  const [measurements, setMeasurements] = useState<
    Record<string, { width: number; height: number }>
  >({})
  const labels = [
    ...new Set(
      rows.flatMap((row) => [
        displayNumber(row.dueCount),
        displayNumber(row.overdueCount),
        uiMessage(msgDue88edec, { dueCount: row.dueCount }),
        uiMessage(msgOverdue0dc9af, { overdueCount: row.overdueCount }),
        uiMessage(msgDueOverduee3cc13, {
          dueCount: row.dueCount,
          overdueCount: row.overdueCount,
        }),
      ]),
    ),
  ]
  const labelKey = labels.join('|')
  useLayoutEffect(() => {
    const next = Object.fromEntries(
      [...labelRefs.current].map(([text, element]) => [
        text,
        {
          width: element.getComputedTextLength?.() || text.length * 7,
          height: element.getBBox?.().height || 14,
        },
      ]),
    )
    setMeasurements((previous) =>
      Object.keys(next).every(
        (key) =>
          next[key]!.width === previous[key]?.width &&
          next[key]!.height === previous[key]?.height,
      )
        ? previous
        : next,
    )
  }, [labelKey, plot?.width])
  if (!plot || !xScale || !yScale) return null
  const widthOf = (text: string) => measurements[text]?.width ?? text.length * 7
  const heightOf = (text: string) => measurements[text]?.height ?? 14
  const slotWidth = plot.width / rows.length
  const gap = Math.min(14, Math.max(6, slotWidth * 0.12), slotWidth * 0.2)
  const width = Math.max(0, slotWidth - gap)
  const outside: Array<{
    index: number
    anchor: number
    x: number
    y: number
    top: number
    width: number
    lines: string[]
  }> = []
  const bars = rows.map((row, index) => {
    const center = xScale(index) ?? plot.x,
      baseline = yScale(0) ?? plot.y + plot.height
    const middle = yScale(row.overdueCount) ?? baseline,
      top = yScale(row.overdueCount + row.dueCount) ?? middle
    const dueFits =
      row.dueCount > 0 &&
      width >= widthOf(displayNumber(row.dueCount)) + 4 &&
      middle - top >= heightOf(displayNumber(row.dueCount)) + 4
    const overdueFits =
      row.overdueCount > 0 &&
      width >= widthOf(displayNumber(row.overdueCount)) + 4 &&
      baseline - middle >= heightOf(displayNumber(row.overdueCount)) + 4
    const parts: string[] = []
    if (row.dueCount > 0 && !dueFits)
      parts.push(
        row.overdueCount > 0
          ? uiMessage(msgDue88edec, { dueCount: row.dueCount })
          : displayNumber(row.dueCount),
      )
    if (row.overdueCount > 0 && !overdueFits)
      parts.push(
        uiMessage(msgOverdue0dc9af, { overdueCount: row.overdueCount }),
      )
    if (parts.length) {
      const joined = parts.join(' · ')
      const lines =
        widthOf(joined) > Math.min(plot.width - 8, plot.width / 3) &&
        parts.length > 1
          ? parts
          : [joined]
      const labelWidth = Math.max(...lines.map(widthOf))
      const x = Math.max(
        plot.x + labelWidth / 2 + 4,
        Math.min(center, plot.x + plot.width - labelWidth / 2 - 4),
      )
      let y = top - 8
      for (let attempt = 0; attempt < outside.length + 1; attempt += 1) {
        const collision = outside.find(
          (label) =>
            Math.abs(label.x - x) < (label.width + labelWidth) / 2 + 4 &&
            y - lines.length * 14 < label.y + 4 &&
            y > label.top - 4,
        )
        if (!collision) break
        y = collision.top - 4
      }
      outside.push({
        index,
        anchor: center,
        x,
        y,
        top: y - lines.length * 14,
        width: labelWidth,
        lines,
      })
    }
    return { row, index, center, baseline, middle, top, dueFits, overdueFits }
  })
  return (
    <g
      aria-hidden="true"
      fontSize="0.75rem"
      fontWeight={600}
      textAnchor="middle"
    >
      <g visibility="hidden">
        {labels.map((text) => (
          <text
            key={text}
            ref={(element) => {
              if (element) labelRefs.current.set(text, element)
              else labelRefs.current.delete(text)
            }}
          >
            {text}
          </text>
        ))}
      </g>
      {bars.map(
        ({
          row,
          index,
          center,
          baseline,
          middle,
          top,
          dueFits,
          overdueFits,
        }) => (
          <g
            data-date={row.date}
            data-selected={index === selectedIndex}
            data-workload-bar=""
            key={row.date}
          >
            {row.overdueCount > 0 ? (
              <rect
                fill={`url(#${hatchId})`}
                height={baseline - middle}
                width={width}
                x={center - width / 2}
                y={middle}
              />
            ) : null}
            {row.dueCount > 0 ? (
              <rect
                fill="var(--cp-analytics-healthy)"
                height={middle - top}
                width={width}
                x={center - width / 2}
                y={top}
              />
            ) : null}
            {index === selectedIndex && row.dueCount + row.overdueCount > 0 ? (
              <rect
                fill="none"
                height={baseline - top}
                stroke="var(--cp-analytics-target)"
                strokeWidth={2}
                width={width}
                x={center - width / 2}
                y={top}
              />
            ) : null}
            {dueFits ? (
              <text
                data-count-label="due"
                dominantBaseline="central"
                fill="var(--color-card)"
                x={center}
                y={(top + middle) / 2}
              >
                {displayNumber(row.dueCount)}
              </text>
            ) : null}
            {overdueFits ? (
              <text
                data-count-label="overdue"
                dominantBaseline="central"
                fill="#381822"
                paintOrder="stroke"
                stroke={overdueFill}
                strokeWidth={4}
                strokeLinejoin="round"
                x={center}
                y={(middle + baseline) / 2}
              >
                {displayNumber(row.overdueCount)}
              </text>
            ) : null}
          </g>
        ),
      )}
      {outside.map((label) => (
        <g key={label.index}>
          <path
            d={`M${label.anchor},${bars[label.index]!.top - 2}L${label.anchor},${label.y + 4}L${label.x},${label.y + 4}`}
            fill="none"
            stroke="var(--color-muted-foreground)"
            strokeOpacity={0.5}
          />
          <text
            data-count-label="outside"
            data-date={rows[label.index]!.date}
            fill="var(--color-foreground)"
            paintOrder="stroke"
            stroke="var(--color-card)"
            strokeWidth={3}
            strokeLinejoin="round"
            x={label.x}
            y={label.y - (label.lines.length - 1) * 14}
          >
            {label.lines.map((line, index) => (
              <tspan dy={index === 0 ? 0 : 14} key={line} x={label.x}>
                {line}
              </tspan>
            ))}
          </text>
        </g>
      ))}
    </g>
  )
}

function WorkloadInspection<Row extends { date: string }>({
  host,
  rows,
  inspection,
  name,
  tooltip,
  describe,
}: {
  host: HTMLDivElement | null
  rows: Row[]
  inspection: ReturnType<typeof useWorkloadInspection>
  name: string
  tooltip: (row: Row) => ReactNode
  describe: (row: Row) => string
}) {
  const plot = usePlotArea(),
    xScale = useXAxisScale()
  const instructionsId = useId(),
    tooltipId = useId()
  useEffect(() => {
    if (!inspection.visible) return
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape') inspection.select(inspection.index, false)
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [inspection])
  if (!host || !plot || !xScale || !rows.length) return null
  const row = rows[inspection.index]!,
    anchor = xScale(inspection.index) ?? plot.x
  const hostWidth =
    host.getBoundingClientRect().width || plot.x + plot.width + 8
  const tooltipWidth = Math.min(272, Math.max(0, hostWidth - 16))
  const pointerSelect = (
    event: PointerEvent<HTMLButtonElement>,
    pinned = false,
  ) => {
    const bounds = event.currentTarget.getBoundingClientRect()
    const x =
      plot.x +
      ((event.clientX - bounds.left) / (bounds.width || plot.width)) *
        plot.width
    let nearest = 0
    rows.forEach((_, index) => {
      if (
        Math.abs((xScale(index) ?? plot.x) - x) <
        Math.abs((xScale(nearest) ?? plot.x) - x)
      )
        nearest = index
    })
    inspection.select(nearest, true, pinned)
  }
  return (
    <>
      {inspection.visible ? (
        <line
          aria-hidden="true"
          data-workload-guide=""
          stroke="var(--color-muted-foreground)"
          strokeDasharray="3 5"
          strokeOpacity={0.35}
          x1={anchor}
          x2={anchor}
          y1={plot.y}
          y2={plot.y + plot.height}
        />
      ) : null}
      {createPortal(
        <>
          <span className="sr-only" id={instructionsId}>
            {uiMessage(msgUseLeftAndRightArrowsOrHomeAndEnd)}
          </span>
          <button
            aria-describedby={`${instructionsId}${inspection.visible ? ` ${tooltipId}` : ''}`}
            aria-label={uiMessage(msgInspect, { name: name })}
            className="absolute z-10 m-0 cursor-crosshair rounded-sm border-0 bg-transparent p-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onBlur={() => inspection.select(inspection.index, false)}
            onFocus={() =>
              inspection.select(inspection.index, true, false, true)
            }
            onKeyDown={(event) => {
              if (
                ![
                  'ArrowLeft',
                  'ArrowRight',
                  'Home',
                  'End',
                  'Enter',
                  ' ',
                  'Escape',
                ].includes(event.key)
              )
                return
              event.preventDefault()
              const next =
                event.key === 'Home'
                  ? 0
                  : event.key === 'End'
                    ? rows.length - 1
                    : inspection.index +
                      (event.key === 'ArrowLeft'
                        ? -1
                        : event.key === 'ArrowRight'
                          ? 1
                          : 0)
              inspection.select(next, event.key !== 'Escape', false, true)
            }}
            onPointerDown={(event) => {
              event.currentTarget.focus()
              pointerSelect(event, event.pointerType === 'touch')
            }}
            onPointerLeave={() => {
              if (!inspection.pinned) inspection.select(inspection.index, false)
            }}
            onPointerMove={(event) => {
              if (!inspection.pinned) pointerSelect(event)
            }}
            style={{
              left: plot.x,
              top: plot.y,
              width: plot.width,
              height: plot.height,
              touchAction: 'pan-y',
            }}
            type="button"
          />
          {inspection.visible ? (
            <div
              className="pointer-events-none absolute z-20 text-xs tabular-nums"
              id={tooltipId}
              role="tooltip"
              style={{
                left: Math.max(
                  8,
                  Math.min(anchor + 14, hostWidth - tooltipWidth - 8),
                ),
                top: plot.y + 8,
                width: tooltipWidth,
              }}
            >
              {tooltip(row)}
            </div>
          ) : null}
          <span aria-live="polite" className="sr-only" role="status">
            {inspection.announce && inspection.visible ? describe(row) : ''}
          </span>
        </>,
        host,
      )}
    </>
  )
}

function ReportContext({
  timeFrame,
}: {
  timeFrame?: ReportTimeFrame | undefined
}) {
  return timeFrame ? (
    <p className="m-0 text-muted-foreground">
      {historicalReportContext(timeFrame)}
    </p>
  ) : null
}
function BacklogTooltip({
  row,
  timeFrame,
}: {
  row: BacklogRow
  timeFrame?: ReportTimeFrame | undefined
}) {
  return (
    <div className="rounded border border-border bg-card px-3 py-2 text-xs shadow-overlay">
      <p className="m-0 font-medium">
        {uiMessageParts(msgDate8be752, { date: formatDate(row.date) })}
      </p>
      <p className="m-0">
        {uiMessageParts(msgOverdueProblems, {
          value:
            row.overdueCount === null
              ? uiMessage(msgNotMeasured)
              : formatCount(row.overdueCount),
        })}
      </p>
      <p className="m-0">
        {uiMessageParts(msgWatchStatus, {
          value:
            row.overdueCount === null
              ? uiMessage(msgUnknown)
              : row.overdueCount < watchZone
                ? uiMessage(msgBelowFiveWatchStatus)
                : uiMessage(msgAtOrAbove55),
        })}
      </p>
      <p className="m-0 text-muted-foreground">
        {uiMessageParts(msgDailySummariesLast30Days, {
          backlogProvenanceText: backlogProvenanceText(row),
          value: row.inProgress
            ? uiMessage(msgThroughAsOfInProgress)
            : uiMessage(msgAtLocalDayEnd),
        })}
      </p>
      <ReportContext timeFrame={timeFrame} />
    </div>
  )
}
function UpcomingTooltip({
  row,
  reportContext,
  firstDate,
  lastDate,
}: {
  row: UpcomingRow
  reportContext?:
    | Pick<ReportTimeFrame, 'asOf' | 'timeZone' | 'timeZoneFallback'>
    | undefined
  firstDate?: string | undefined
  lastDate?: string | undefined
}) {
  return (
    <div className="rounded border border-border bg-card px-3 py-2 text-xs shadow-overlay">
      <p className="m-0 font-medium">
        {uiMessageParts(msgDate63b1e2, {
          value: row.today
            ? uiMessage(msgToday82646c, { date: formatDate(row.date) })
            : formatDate(row.date),
        })}
      </p>
      <p className="m-0">
        {uiMessageParts(msgDuef1b33a, { count: formatCount(row.dueCount) })}
      </p>
      <p className="m-0">
        {uiMessageParts(msgOverduef8c716, {
          count: formatCount(row.overdueCount),
        })}
      </p>
      <p className="m-0">
        {uiMessageParts(msgTotal11a312, {
          count: formatCount(row.dueCount + row.overdueCount),
        })}
      </p>
      <p className="m-0 text-muted-foreground">
        {uiMessageParts(msgNext14LocalDatesThroughFixedScheduleSnapshot, {
          firstDate: firstDate,
          lastDate: lastDate,
        })}
      </p>
      {reportContext ? (
        <p className="m-0 text-muted-foreground">
          {uiMessageParts(msgAsOfab237d, {
            asOf: reportContext.asOf,
            timeZone: reportContext.timeZone,
            value: reportContext.timeZoneFallback ? uiMessage(msgFallback) : '',
          })}
        </p>
      ) : null}
    </div>
  )
}

function OverdueBacklogTable({
  rows,
}: {
  rows: AnalyticsViews['overdueBacklog']['rows']
}) {
  const page = usePage(rows, 7)
  return (
    <PaginatedTable
      caption={uiMessage(msgRecentOverdueBacklogDataTableDailySummariesLast30)}
      columns={['Date', 'Overdue problems', 'Scheduling provenance']}
      page={page}
      rows={page.visibleRows.map((row) => (
        <tr key={row.date}>
          <th className="px-2 py-2 font-medium" scope="row">
            {formatDate(row.date)}
            {row.inProgress ? uiMessage(msgInProgress431cc1) : ''}
          </th>
          <td className="px-2 py-2 text-end tabular-nums">
            {row.overdueCount === null
              ? uiMessage(msgNotMeasured)
              : formatCount(row.overdueCount)}
          </td>
          <td className="px-2 py-2 text-end">{backlogProvenanceText(row)}</td>
        </tr>
      ))}
    />
  )
}

function UpcomingLoadTable({
  rows,
}: {
  rows: AnalyticsViews['upcomingReviewLoad']['rows']
}) {
  const page = usePage(rows, 7)
  return (
    <PaginatedTable
      caption={uiMessage(msgUpcomingReviewLoadDataTable)}
      columns={['Date', 'Due', 'Overdue', 'Total']}
      page={page}
      rows={page.visibleRows.map((row) => (
        <tr key={row.date}>
          <th className="px-2 py-2 font-medium" scope="row">
            {row.today
              ? uiMessage(msgToday, { date: formatDate(row.date) })
              : formatDate(row.date)}
          </th>
          <td className="px-2 py-2 text-end tabular-nums">
            {formatCount(row.dueCount)}
          </td>
          <td className="px-2 py-2 text-end tabular-nums">
            {formatCount(row.overdueCount)}
          </td>
          <td className="px-2 py-2 text-end tabular-nums">
            {formatCount(row.dueCount + row.overdueCount)}
          </td>
        </tr>
      ))}
    />
  )
}

function usePage<T>(rows: readonly T[], pageSize: number) {
  const [index, setIndex] = useState(0)
  const [previousRows, setPreviousRows] = useState(rows)
  if (rows !== previousRows) {
    setPreviousRows(rows)
    setIndex(0)
  }
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const page = Math.min(index, pages - 1)
  const visibleRows = rows.slice(page * pageSize, page * pageSize + pageSize)
  const start = rows.length === 0 ? 0 : page * pageSize + 1
  return {
    page,
    pages,
    setIndex,
    visibleRows,
    start,
    end: start + visibleRows.length - 1,
    total: rows.length,
  }
}

function PaginatedTable<T>({
  caption,
  columns,
  page,
  rows,
}: {
  caption: string
  columns: string[]
  page: ReturnType<typeof usePage<T>>
  rows: ReactNode
}) {
  return (
    <div className="grid gap-3">
      <div className="overflow-x-auto">
        <table
          aria-label={caption}
          className="w-full min-w-[28rem] border-collapse text-start text-base"
        >
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-border text-xs uppercase text-muted-foreground">
              {columns.map((column) => (
                <th className="px-2 pb-2" key={column} scope="col">
                  {displayPresentationLabel(column)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{rows}</tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-2">
        <p
          aria-live="polite"
          className="m-0 text-base text-muted-foreground"
          role="status"
        >
          {uiMessageParts(msgShowingOface291, {
            start: page.start,
            end: page.end,
            total: page.total,
          })}
        </p>
        <div className="flex gap-2">
          <Button
            aria-label={uiMessage(msgPreviousPage)}
            disabled={page.page === 0}
            onClick={() => page.setIndex((value) => Math.max(0, value - 1))}
            size="sm"
            variant="outline"
          >
            {uiMessage(msgPrevious)}
          </Button>
          <Button
            aria-label={uiMessage(msgNextPage)}
            disabled={page.page >= page.pages - 1}
            onClick={() =>
              page.setIndex((value) => Math.min(page.pages - 1, value + 1))
            }
            size="sm"
            variant="outline"
          >
            {uiMessage(msgNextbc9819)}
          </Button>
        </div>
      </div>
    </div>
  )
}

function formatDate(date: string) {
  return getDateFormatter({
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
    year: '2-digit',
  }).format(new Date(`${date}T00:00:00.000Z`))
}
function formatShortDate(date: string) {
  return getDateFormatter({
    day: '2-digit',
    month: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00.000Z`))
}
