import { message as uiMessage } from '@/lib/i18n'
import {
  msgDays1d5f65,
  msgEligibleReviews,
  msgEvidence6646c9,
  msgHistoricalBucketInProgress,
  msgFirstQuartileDuration,
  msgThirdQuartileDuration,
  msgLegacyDerivedCompatibility,
  msgMeasured,
  msgMedian92ae1a,
  msgMedianChange,
  msgMedianPostReviewFSRSStabilityWithSupportedQ1Q3,
  msgMedianStrength,
  msgMedianStrength51ea20,
  msgMemoryStrengthChart,
  msgMemoryStrengthExactValuesf4f8bf,
  msgMemoryStrengthSeries,
  msgMiddle50,
  msgMiddle500bd1dd,
  msgMixedSchedulingEvidence,
  msgModelProvenance,
  msgNoValidPostReviewFSRSStabilityIsAvailableIn,
  msgNotMeasured,
  msgObservedReviews,
  msgRecordedSchedulingEvidence,
  msgStabilityDays,
  msgTextf950ac,
  msgUnavailable,
  msgUnavailableInsufficientSchedulingEvidence,
  msgUnavailableNeeds4EligibleReviews,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { usePlotArea, useXAxisScale, useYAxisScale } from 'recharts'

import { ChartTable } from '@/components/ui/chart-table'

import type { AnalyticsViews } from '../api/analytics-contracts'
import {
  HistoricalChart,
  type HistoricalChartTimeFrame,
  type PositionedHistoricalRow,
} from './charts/historical-chart'
import {
  formatHistoricalBucket,
  formatHistoricalDate,
  historicalGroupingLabel,
  historicalIntervalContext,
  historicalReportContext,
  trimHistoricalEmptyEdges,
} from './charts/historical-chart-model'
import { HistoricalTable } from './charts/historical-table'
import { LineSegments } from './charts/line-segments'
import { ChartTrendNote, formatCount, formatDays } from './charts/chart-shared'

type MemoryRow = AnalyticsViews['memoryStrength']['rows'][number]

/** Shared supported-edge window; preserve every unavailable interval inside it. */
export function memoryStrengthRows(source: readonly MemoryRow[]) {
  return trimHistoricalEmptyEdges(
    source,
    (row) =>
      isFiniteValue(row.medianStrengthDays) || (row.observedReviews ?? 0) > 0,
  )
}

export function memoryModelProvenanceText(row: MemoryRow) {
  switch (row.modelProvenance) {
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

export function MemoryStrengthView({
  view,
  timeFrame,
}: {
  view: AnalyticsViews['memoryStrength']
  timeFrame?: HistoricalChartTimeFrame | undefined
}) {
  const rows = memoryStrengthRows(view.rows)
  const hasValues = rows.length > 0
  return (
    <div className="cp-historical-view cp-historical-memory grid min-w-0 gap-2">
      <ChartTable
        chart={
          hasValues ? (
            <div className="grid min-w-0 gap-2">
              <MemoryStrengthPlot
                view={view}
                timeFrame={timeFrame}
                rows={rows}
              />
              <MemoryLegend />
              <ChartTrendNote
                pointCount={
                  rows.filter((row) => isFiniteValue(row.medianStrengthDays))
                    .length
                }
              />
            </div>
          ) : (
            <Empty
              message={uiMessage(
                msgNoValidPostReviewFSRSStabilityIsAvailableIn,
              )}
            />
          )
        }
        table={
          <div className="grid min-w-0 gap-2">
            <HistoricalTable
              caption={uiMessage(msgMemoryStrengthExactValuesf4f8bf)}
              cells={(row) => [
                bucketText(row, timeFrame),
                formatDays(row.medianStrengthDays),
                memoryRangeText(row),
                row.eligibleReviews,
                row.observedReviews ?? row.eligibleReviews,
                formatSignedDays(row.medianChangeDays),
                memoryModelProvenanceText(row),
                evidenceText(row.evidence),
                historicalIntervalContext(row, timeFrame),
              ]}
              headers={[
                'Bucket',
                'Median strength',
                'Middle 50%',
                'Eligible reviews',
                'Observed reviews',
                'Median change',
                'Model provenance',
                'Evidence',
                'Period context',
              ]}
              resetKey={rows.map((row) => row.id).join('|')}
              rows={rows}
            />
            <ReportContext timeFrame={timeFrame} />
          </div>
        }
      />
    </div>
  )
}

export function MemoryStrengthPlot({
  view,
  timeFrame,
  compact,
  exactTooltip = false,
  rows = memoryStrengthRows(view.rows),
}: {
  view: AnalyticsViews['memoryStrength']
  timeFrame?: HistoricalChartTimeFrame | undefined
  compact?: { height: number; showGroupingLabel?: boolean } | undefined
  exactTooltip?: boolean | undefined
  rows?: readonly MemoryRow[] | undefined
}) {
  return (
    <HistoricalChart
      config={{
        medianStrengthDays: {
          label: uiMessage(msgMedianStrength),
          color: 'var(--cp-analytics-healthy)',
        },
      }}
      description={uiMessage(
        msgMedianPostReviewFSRSStabilityWithSupportedQ1Q3,
        {
          days: formatDays(view.scale.domain[0]),
          days2: formatDays(view.scale.domain[1]),
          historicalGroupingLabel: historicalGroupingLabel(timeFrame),
          historicalReportContext: historicalReportContext(timeFrame),
        },
      )}
      height={290}
      compact={compact}
      name={uiMessage(msgMemoryStrengthChart)}
      rows={rows}
      timeFrame={timeFrame}
      tooltip={(row) => (
        <MemoryTooltip
          row={row}
          timeFrame={timeFrame}
          exactValues={exactTooltip}
        />
      )}
      yAxes={[
        {
          label: uiMessage(msgStabilityDays),
          scale: view.scale,
          format: formatDays,
          padding: { top: 6, bottom: 10 },
        },
      ]}
    >
      {(rows, selected, visible) => (
        <>
          <MemoryWhiskers rows={rows} />
          <LineSegments
            activeIndex={visible && selected ? rows.indexOf(selected) : null}
            data={rows}
            dataKey="medianStrengthDays"
            markerFill="var(--cp-analytics-healthy)"
            markerShape="circle"
            seriesKey="Median strength"
            showMeasuredDots
            stroke="var(--cp-analytics-healthy)"
            strokeWidth={2}
            testId="memory-strength"
            type="linear"
          />
        </>
      )}
    </HistoricalChart>
  )
}

function MemoryWhiskers({
  rows,
}: {
  rows: readonly PositionedHistoricalRow<MemoryRow>[]
}) {
  const plot = usePlotArea()
  const xScale = useXAxisScale()
  const yScale = useYAxisScale()
  if (!plot || !xScale || !yScale) return null
  return (
    <g
      aria-hidden="true"
      data-testid="memory-strength-whiskers"
      stroke="var(--cp-analytics-predicted)"
      strokeWidth={1.5}
    >
      {rows.map((row) => {
        if (!hasSupportedRange(row)) return null
        const x = xScale(row.x)
        const low = yScale(row.q1!)
        const high = yScale(row.q3!)
        const start = xScale(row.startX)
        const end = xScale(row.endX)
        if (
          x === undefined ||
          low === undefined ||
          high === undefined ||
          start === undefined ||
          end === undefined
        )
          return null
        const cap = Math.min(20, Math.abs(end - start) * 0.55) / 2
        return (
          <g
            data-q1={row.q1}
            data-q3={row.q3}
            data-testid={`memory-strength-whisker-${row.id}`}
            key={row.id}
          >
            <line x1={x} x2={x} y1={low} y2={high} />
            <line x1={x - cap} x2={x + cap} y1={low} y2={low} />
            <line x1={x - cap} x2={x + cap} y1={high} y2={high} />
          </g>
        )
      })}
    </g>
  )
}

export function MemoryLegend() {
  return (
    <div
      aria-label={uiMessage(msgMemoryStrengthSeries)}
      className="flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground"
      role="list"
    >
      <span className="inline-flex items-center gap-1.5" role="listitem">
        {uiMessageParts(msgMedian92ae1a, {
          lineKey: <LineKey color="var(--cp-analytics-healthy)" />,
        })}
      </span>
      <span className="inline-flex items-center gap-1.5" role="listitem">
        {uiMessageParts(msgMiddle50, {
          svg: (
            <svg aria-hidden="true" height={14} width={20}>
              <path
                d="M10 2V12M5 2H15M5 12H15"
                fill="none"
                stroke="var(--cp-analytics-predicted)"
                strokeWidth={1.5}
              />
            </svg>
          ),
        })}
      </span>
    </div>
  )
}

function LineKey({ color }: { color: string }) {
  return (
    <svg aria-hidden="true" height={14} width={24}>
      <line stroke={color} strokeWidth={2} x1={0} x2={24} y1={7} y2={7} />
      <circle cx={12} cy={7} fill={color} r={3} />
    </svg>
  )
}

function ReportContext({
  timeFrame,
}: {
  timeFrame?: HistoricalChartTimeFrame | undefined
}) {
  return timeFrame ? (
    <p className="m-0 text-base text-muted-foreground">
      {uiMessageParts(msgTextf950ac, {
        historicalGroupingLabel: historicalGroupingLabel(timeFrame),
        historicalReportContext: historicalReportContext(timeFrame),
      })}
    </p>
  ) : null
}

function MemoryTooltip({
  row,
  timeFrame,
  exactValues = false,
}: {
  row: MemoryRow
  timeFrame?: HistoricalChartTimeFrame | undefined
  exactValues?: boolean | undefined
}) {
  return (
    <TooltipBox
      row={row}
      timeFrame={timeFrame}
      values={[
        uiMessage(msgMedianStrength51ea20, {
          value:
            exactValues && isFiniteValue(row.medianStrengthDays)
              ? uiMessage(msgDays1d5f65, {
                  medianStrengthDays: row.medianStrengthDays,
                })
              : availableDays(row.medianStrengthDays),
        }),
        uiMessage(msgMiddle500bd1dd, {
          value: hasSupportedRange(row)
            ? `${formatDays(row.q1)}–${formatDays(row.q3)}`
            : row.eligibleReviews < 4
              ? uiMessage(msgUnavailableNeeds4EligibleReviews)
              : uiMessage(msgUnavailable),
        }),
        uiMessage(msgFirstQuartileDuration, {
          duration: hasSupportedRange(row)
            ? formatDays(row.q1)
            : uiMessage(msgUnavailable),
        }),
        uiMessage(msgThirdQuartileDuration, {
          duration: hasSupportedRange(row)
            ? formatDays(row.q3)
            : uiMessage(msgUnavailable),
        }),
        uiMessage(msgEligibleReviews, {
          count: formatCount(row.eligibleReviews),
        }),
        uiMessage(msgObservedReviews, {
          count: formatCount(row.observedReviews ?? row.eligibleReviews),
        }),
        uiMessage(msgMedianChange, {
          signedDays: formatSignedDays(row.medianChangeDays),
        }),
        uiMessage(msgModelProvenance, {
          memoryModelProvenanceText: memoryModelProvenanceText(row),
        }),
        uiMessage(msgEvidence6646c9, {
          evidenceText: evidenceText(row.evidence),
        }),
      ]}
    />
  )
}

function TooltipBox({
  row,
  timeFrame,
  values,
}: {
  row: MemoryRow
  timeFrame?: HistoricalChartTimeFrame | undefined
  values: readonly string[]
}) {
  return (
    <div className="rounded border border-border bg-popover p-2.5 text-xs leading-relaxed shadow-md">
      <p className="m-0 font-semibold">{bucketText(row, timeFrame)}</p>
      {values.map((value) => (
        <p className="m-0" key={value}>
          {value}
        </p>
      ))}
      <p className="m-0 mt-1 text-muted-foreground">
        {historicalIntervalContext(row, timeFrame)}
        {timeFrame ? ` · ${historicalReportContext(timeFrame)}` : ''}
      </p>
    </div>
  )
}

function Empty({ message }: { message: string }) {
  return (
    <p className="m-0 grid min-h-48 place-items-center text-base text-muted-foreground">
      {message}
    </p>
  )
}

function isFiniteValue(value: number | null): value is number {
  return value !== null && Number.isFinite(value)
}

function hasSupportedRange(row: MemoryRow) {
  return (
    row.eligibleReviews >= 4 &&
    isFiniteValue(row.medianStrengthDays) &&
    isFiniteValue(row.q1) &&
    isFiniteValue(row.q3)
  )
}

function memoryRangeText(row: MemoryRow) {
  return hasSupportedRange(row)
    ? `${formatDays(row.q1)}–${formatDays(row.q3)}`
    : uiMessage(msgNotMeasured)
}

function availableDays(value: number | null) {
  return isFiniteValue(value) ? formatDays(value) : uiMessage(msgUnavailable)
}

function bucketText(row: MemoryRow, timeFrame?: HistoricalChartTimeFrame) {
  const range = timeFrame
    ? formatHistoricalBucket(row, timeFrame)
    : row.bucketStart === row.bucketEnd
      ? formatHistoricalDate(row.bucketStart, undefined, true)
      : `${formatHistoricalDate(row.bucketStart, undefined, true)}–${formatHistoricalDate(row.bucketEnd, undefined, true)}`
  return row.isPartial
    ? uiMessage(msgHistoricalBucketInProgress, { bucket: range })
    : range
}

function evidenceText(value: MemoryRow['evidence']) {
  return value === 'measured'
    ? uiMessage(msgMeasured)
    : uiMessage(msgNotMeasured)
}

function formatSignedDays(value: number | null) {
  return value === null
    ? uiMessage(msgNotMeasured)
    : `${value >= 0 ? '+' : '−'}${formatDays(Math.abs(value))}`
}
