import { displayPercent, message as uiMessage } from '@/lib/i18n'
import {
  msgAgain,
  msgAssociationNotCausationTheSeparateReviewCountScaleCompares,
  msgChallengingReviewsa99699,
  msgCompletedReviews,
  msgCompletedReviewsUseASeparateRightCountAxisKnown,
  msgEasy,
  msgEasyGoodHardAndAgainExactSuppliedRatingShares,
  msgEffortful,
  msgGood,
  msgGoodEasy,
  msgHard,
  msgHardAgainIsPpFromTheEquivalentPriorPeriod,
  msgMeasured,
  msgNeedsPractice,
  msgNoCompletedReviewsOrValidRatingsAreAvailableIn,
  msgNoValidRatingsCompositionUnavailable,
  msgNoValidRatingsCompositionUnavailable391a68,
  msgNotMeasured,
  msgOff06bdf,
  msgPracticeEvidence,
  msgPracticeRhythmChart,
  msgPracticeRhythmExactValues,
  msgPracticeRhythmSeries,
  msgRatingCompositionUnavailable,
  msgRatingShare,
  msgRatingsEvidence,
  msgReviewSuccess,
  msgReviewVolumeIsHidden,
  msgReviews,
  msgReviewsbe0025,
  msgSolid,
  msgStrong,
  msgTargetReviewSuccess,
  msgTargetReviewSuccessa8c238,
  msgText2b0429,
  msgText444dbe,
  msgTextf1d519,
  msgTextf950ac,
  msgThisPeriodAposSRatingMixIsBasedOn,
  msgUnavailable,
  msgUnavailableRatings,
  msgValidRatingsc88943,
  msgNumericRange,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { Fragment, useId, useState } from 'react'
import type { ReactNode } from 'react'
import { usePlotArea, useXAxisScale, useYAxisScale } from 'recharts'

import { ChartTable } from '@/components/ui/chart-table'
import type { AnalyticsViews } from '../api/analytics-contracts'
import { classifyLineContinuity } from '../domain/chart-buckets'
import {
  HistoricalChart,
  type HistoricalChartTimeFrame,
  type PositionedHistoricalRow,
} from './charts/historical-chart'
import {
  formatHistoricalBucket,
  historicalGroupingLabel,
  historicalIntervalContext,
  historicalReportContext,
} from './charts/historical-chart-model'
import { HistoricalTable } from './charts/historical-table'
import { HistoricalTargetLine } from './charts/historical-target-line'
import {
  ChartTrendNote,
  formatCount,
  formatPercent,
} from './charts/chart-shared'
import {
  buildPracticeRatingsRows,
  type PracticeRatingsRow,
} from './practice-ratings-model'

const categories = [
  {
    key: 'easy',
    share: 'easyShare',
    label: uiMessage(msgEasy),
    color: 'var(--cp-analytics-easy)',
  },
  {
    key: 'good',
    share: 'goodShare',
    label: uiMessage(msgGood),
    color: 'var(--cp-analytics-good)',
  },
  {
    key: 'hard',
    share: 'hardShare',
    label: uiMessage(msgHard),
    color: 'var(--cp-analytics-hard)',
  },
  {
    key: 'again',
    share: 'againShare',
    label: uiMessage(msgAgain),
    color: 'var(--cp-analytics-again)',
  },
] as const
type PositionedRow = PositionedHistoricalRow<PracticeRatingsRow>
type PixelPoint = { x: number; y: number; index: number }
type PixelConnection = {
  from: PixelPoint
  to: PixelPoint
  kind: 'solid' | 'bridge'
}
const percentScale = {
  domain: [0, 1] as [number, number],
  ticks: [0, 0.25, 0.5, 0.75, 1],
}

export function PracticeRatingsView({
  view,
  ratingsView,
  timeFrame,
  targetControl,
}: {
  view: AnalyticsViews['practiceRhythm']
  ratingsView: AnalyticsViews['ratingsMix']
  timeFrame?: HistoricalChartTimeFrame | undefined
  targetControl?: ReactNode
}) {
  const [showReviews, setShowReviews] = useState(true)
  const rows = buildPracticeRatingsRows(view.rows, ratingsView.rows)
  const rowKey = rows.map((row) => row.id).join('|')
  const challengingShare =
    ratingsView.selectedValidRatings > 0
      ? ratingsView.selectedHardAgain / ratingsView.selectedValidRatings
      : null
  return (
    <div className="cp-historical-view cp-historical-practice-ratings grid min-w-0 gap-2">
      {targetControl ?? (
        <p className="m-0 text-end text-base text-muted-foreground">
          {uiMessageParts(msgTargetReviewSuccessa8c238, {
            percent: formatPercent(view.targetReviewSuccess),
          })}
        </p>
      )}
      <ChartTable
        chart={
          rows.length > 0 ? (
            <div className="grid min-w-0 gap-2">
              <PracticeRatingsPlot
                view={view}
                ratingsView={ratingsView}
                timeFrame={timeFrame}
                showReviews={showReviews}
              />
              <PracticeRatingsLegend
                onToggle={() => setShowReviews((current) => !current)}
                showReviews={showReviews}
              />
              <ChartTrendNote
                pointCount={
                  rows.filter(
                    (row) =>
                      (row.ratings?.validRatings ?? 0) > 0 ||
                      (showReviews && row.completedReviews !== null),
                  ).length
                }
              />
            </div>
          ) : (
            <p className="m-0 grid min-h-48 place-items-center text-base text-muted-foreground">
              {uiMessage(msgNoCompletedReviewsOrValidRatingsAreAvailableIn)}
            </p>
          )
        }
        table={
          <div className="grid min-w-0 gap-2 [&_td]:whitespace-nowrap [&_th]:whitespace-nowrap">
            <HistoricalTable
              caption={uiMessage(msgPracticeRhythmExactValues)}
              cells={(row) => [
                `${formatHistoricalBucket(row, timeFrame)}${row.isPartial ? ' (in progress)' : ''}`,
                countText(row.completedReviews),
                ...categories.map((rating) => ratingText(row, rating)),
                row.practice
                  ? `${formatCount(row.practice.goodEasy)} of ${formatCount(row.practice.validRatings)}`
                  : 'Unavailable',
                precisePercent(row.practice?.reviewSuccess ?? null),
                precisePercent(view.targetReviewSuccess),
                countText(row.ratings?.validRatings ?? null),
                countText(row.ratings?.challengingReviews ?? null),
                evidenceText(row.practice?.evidence),
                evidenceText(row.ratings?.evidence),
                periodContext(row, timeFrame),
              ]}
              headers={[
                'Bucket',
                'Completed reviews',
                ...categories.map((rating) => rating.label),
                'Good + Easy',
                'Review Success',
                'Target Review Success',
                'Valid ratings',
                'Challenging reviews',
                'Practice evidence',
                'Ratings evidence',
                'Period context',
              ]}
              resetKey={rowKey}
              rows={rows}
            />
            {timeFrame ? (
              <p className="m-0 text-base text-muted-foreground">
                {uiMessageParts(msgTextf950ac, {
                  historicalGroupingLabel: historicalGroupingLabel(timeFrame),
                  historicalReportContext: historicalReportContext(timeFrame),
                })}
              </p>
            ) : null}
          </div>
        }
      />
      <p className="m-0 text-base text-muted-foreground">
        {uiMessageParts(msgThisPeriodAposSRatingMixIsBasedOn, {
          count: ratingsView.selectedValidRatings,
          count2: formatCount(ratingsView.selectedHardAgain),
          count3: formatCount(ratingsView.selectedValidRatings),
          percent: formatPercent(challengingShare),
        })}
      </p>
      {ratingsView.comparison.direction !== null &&
      ratingsView.comparison.difference !== null &&
      ratingsView.comparison.previousHardAgainShare !== null ? (
        <p className="m-0 text-base text-muted-foreground">
          {uiMessageParts(msgHardAgainIsPpFromTheEquivalentPriorPeriod, {
            direction: displayEnumLabel(ratingsView.comparison.direction),
            number: Number(
              (Math.abs(ratingsView.comparison.difference) * 100).toFixed(1),
            ),
            percent: formatPercent(
              ratingsView.comparison.previousHardAgainShare,
            ),
            count: ratingsView.comparison.previousValidRatings,
          })}
        </p>
      ) : null}
      <p className="m-0 text-base text-muted-foreground">
        {uiMessage(
          msgAssociationNotCausationTheSeparateReviewCountScaleCompares,
        )}
      </p>
    </div>
  )
}

export function PracticeRatingsPlot({
  view,
  ratingsView,
  timeFrame,
  showReviews,
  compact,
}: {
  view: AnalyticsViews['practiceRhythm']
  ratingsView: AnalyticsViews['ratingsMix']
  timeFrame?: HistoricalChartTimeFrame | undefined
  showReviews: boolean
  compact?: { height: number; showGroupingLabel?: boolean } | undefined
}) {
  const rows = buildPracticeRatingsRows(view.rows, ratingsView.rows)
  return (
    <HistoricalChart
      chartRoleDescription={
        showReviews
          ? 'Stacked rating shares with completed-review line'
          : 'Stacked rating shares'
      }
      config={{
        ...Object.fromEntries(
          categories.map((rating) => [
            rating.share,
            { label: rating.label, color: rating.color },
          ]),
        ),
        completedReviews: {
          label: uiMessage(msgReviews),
          color: 'var(--cp-analytics-review-line)',
        },
      }}
      description={uiMessage(msgEasyGoodHardAndAgainExactSuppliedRatingShares, {
        value: showReviews
          ? uiMessage(msgCompletedReviewsUseASeparateRightCountAxisKnown, {
              join: uiMessage(msgNumericRange, {
                minimum: view.countScale.domain[0],
                maximum: view.countScale.domain[1],
              }),
            })
          : uiMessage(msgReviewVolumeIsHidden),
        percent: formatPercent(view.targetReviewSuccess),
        historicalGroupingLabel: historicalGroupingLabel(timeFrame),
        historicalReportContext: historicalReportContext(timeFrame),
      })}
      height={310}
      compact={compact}
      name={uiMessage(msgPracticeRhythmChart)}
      rows={rows}
      timeFrame={timeFrame}
      tooltip={(row) => (
        <PracticeRatingsTooltip
          row={row}
          showReviews={showReviews}
          target={view.targetReviewSuccess}
          timeFrame={timeFrame}
        />
      )}
      yAxes={[
        {
          id: 'ratings',
          label: uiMessage(msgRatingShare),
          scale: percentScale,
          format: formatPercent,
          padding: { top: 6, bottom: 8 },
        },
        ...(showReviews
          ? [
              {
                id: 'count',
                label: uiMessage(msgReviews),
                scale: view.countScale,
                format: formatCount,
                orientation: 'right' as const,
                width: 50,
                padding: { top: 6, bottom: 8 },
              },
            ]
          : []),
      ]}
    >
      {(positioned, selected, visible) => (
        <>
          <PracticeRatingsStacks
            rows={positioned}
            showReviews={showReviews}
            target={view.targetReviewSuccess}
            timeFrame={timeFrame}
          />
          <HistoricalTargetLine
            testId="practice-success-target"
            value={view.targetReviewSuccess}
            yAxisId="ratings"
          />
          {showReviews ? (
            <CompletedReviewLine
              activeIndex={
                visible && selected ? positioned.indexOf(selected) : null
              }
              rows={positioned}
            />
          ) : null}
        </>
      )}
    </HistoricalChart>
  )
}

function countPixels(
  rows: readonly PositionedRow[],
  xScale: (value: number) => number | undefined,
  yScale: ((value: number) => number | undefined) | undefined,
) {
  const points = rows.map((row, index): PixelPoint | null => {
    const x = xScale(row.x)
    const y =
      row.completedReviews === null ? undefined : yScale?.(row.completedReviews)
    return x === undefined || y === undefined ? null : { x, y, index }
  })
  const connections: PixelConnection[] = classifyLineContinuity(
    rows.map((row) => row.completedReviews),
  ).flatMap((segment) => {
    const from = points[segment.fromIndex]
    const to = points[segment.toIndex]
    return from && to ? [{ from, to, kind: segment.kind }] : []
  })
  return { points, connections }
}

function CompletedReviewLine({
  rows,
  activeIndex,
}: {
  rows: readonly PositionedRow[]
  activeIndex: number | null
}) {
  const plot = usePlotArea()
  const xScale = useXAxisScale()
  const yScale = useYAxisScale('count')
  if (!plot || !xScale || !yScale) return null
  const { points, connections } = countPixels(rows, xScale, yScale)
  return (
    <g aria-hidden="true" data-testid="practice-reviews-line">
      {connections.map(({ from, to, kind }) => (
        <g key={`${from.index}-${to.index}`}>
          <path
            d={`M${from.x},${from.y}L${to.x},${to.y}`}
            fill="none"
            stroke="var(--color-card)"
            strokeOpacity={0.85}
            strokeWidth={3.5}
          />
          <path
            data-testid={`practice-reviews-${kind}-${from.index}-${to.index}`}
            d={`M${from.x},${from.y}L${to.x},${to.y}`}
            fill="none"
            stroke="var(--cp-analytics-review-line)"
            strokeDasharray={kind === 'bridge' ? '7 5' : undefined}
            strokeWidth={1.5}
          />
        </g>
      ))}
      {points.map((point) =>
        point ? (
          <circle
            cx={point.x}
            cy={point.y}
            data-active-marker={point.index === activeIndex}
            data-completed-reviews={rows[point.index]?.completedReviews}
            data-testid={`practice-reviews-marker-${point.index}`}
            fill="var(--cp-analytics-review-line)"
            key={point.index}
            r={point.index === activeIndex ? 4 : 3}
            stroke="var(--color-card)"
            strokeWidth={1}
          />
        ) : null,
      )}
    </g>
  )
}

function PracticeRatingsStacks({
  rows,
  showReviews,
  target,
  timeFrame,
}: {
  rows: readonly PositionedRow[]
  showReviews: boolean
  target: number
  timeFrame?: HistoricalChartTimeFrame | undefined
}) {
  const patternId = `practice-ratings-empty-${useId().replace(/:/g, '')}`
  const plot = usePlotArea()
  const xScale = useXAxisScale()
  const yScale = useYAxisScale('ratings')
  const countScale = useYAxisScale('count')
  if (!plot || !xScale || !yScale) return null
  const top = yScale(1)
  const bottom = yScale(0)
  const targetY = yScale(target)
  if (top === undefined || bottom === undefined) return null
  const count = showReviews
    ? countPixels(rows, xScale, countScale)
    : { points: [], connections: [] }
  return (
    <g data-testid="practice-ratings-stacks">
      <defs>
        <pattern
          height={7}
          id={patternId}
          patternTransform="rotate(45)"
          patternUnits="userSpaceOnUse"
          width={7}
        >
          <rect fill="var(--cp-analytics-empty)" height={7} width={7} />
          <line
            stroke="var(--cp-analytics-hatch)"
            strokeWidth={1.5}
            x1={0}
            x2={0}
            y1={0}
            y2={7}
          />
        </pattern>
      </defs>
      {rows.map((row, index) => {
        const center = xScale(row.x)
        const start = xScale(row.startX)
        const end = xScale(row.endX)
        if (center === undefined || start === undefined || end === undefined)
          return null
        const slot = Math.abs(end - start)
        const gap = Math.min(slot * 0.2, Math.max(6, Math.min(14, slot * 0.12)))
        const width = Math.max(0, slot - gap)
        const x = center - width / 2
        if (!row.ratings || row.ratings.validRatings === 0)
          return (
            <rect
              aria-label={uiMessage(msgTextf1d519, {
                historicalBucket: formatHistoricalBucket(row, timeFrame),
                value: row.ratings
                  ? uiMessage(msgNoValidRatingsCompositionUnavailable)
                  : uiMessage(msgRatingCompositionUnavailable),
              })}
              data-testid={`practice-ratings-empty-${index}`}
              fill={`url(#${patternId})`}
              height={bottom - top}
              key={row.id}
              width={width}
              x={x}
              y={top}
            />
          )
        let total = 0
        return (
          <g key={row.id}>
            {categories.map((rating) => {
              const share = row.ratings![rating.share]
              if (share === null) return null
              const lower = yScale(total)
              total += share
              const upper = yScale(total)
              if (lower === undefined || upper === undefined) return null
              const height = Math.max(0, lower - upper)
              return (
                <g key={rating.key}>
                  <rect
                    aria-hidden="true"
                    data-rating={rating.label}
                    data-share={share}
                    data-testid={`practice-ratings-${rating.key}-${index}`}
                    fill={rating.color}
                    height={height}
                    width={width}
                    x={x}
                    y={upper}
                  />
                  {share > 0 ? (
                    <RatingLabel
                      connections={count.connections}
                      height={height}
                      label={uiMessage(msgText444dbe, {
                        round: displayPercent(share, {
                          maximumFractionDigits: 0,
                        }),
                      })}
                      points={count.points}
                      targetY={targetY}
                      testId={`practice-ratings-${rating.key}-label-${index}`}
                      width={width}
                      x={center}
                      y={(upper + lower) / 2}
                    />
                  ) : null}
                </g>
              )
            })}
          </g>
        )
      })}
    </g>
  )
}

/** Test line crossings over the measured text box, including bridges across missing counts. */
function lineCrossesLabel(
  connection: PixelConnection,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const left = Math.max(
    x - width / 2 - 3,
    Math.min(connection.from.x, connection.to.x),
  )
  const right = Math.min(
    x + width / 2 + 3,
    Math.max(connection.from.x, connection.to.x),
  )
  if (left > right) return false
  const delta = connection.to.x - connection.from.x
  const at = (px: number) =>
    delta === 0
      ? connection.from.y
      : connection.from.y +
        ((px - connection.from.x) / delta) *
          (connection.to.y - connection.from.y)
  return (
    Math.min(at(left), at(right)) <= y + height / 2 + 3 &&
    Math.max(at(left), at(right)) >= y - height / 2 - 3
  )
}

function RatingLabel({
  connections,
  points,
  targetY,
  height,
  label,
  testId,
  width,
  x,
  y,
}: {
  connections: readonly PixelConnection[]
  points: readonly (PixelPoint | null)[]
  targetY: number | undefined
  height: number
  label: string
  testId: string
  width: number
  x: number
  y: number
}) {
  return (
    <text
      aria-hidden="true"
      data-testid={testId}
      dominantBaseline="middle"
      fill="var(--cp-analytics-rating-label)"
      fontSize="0.75rem"
      fontWeight={500}
      ref={(node) => {
        if (!node) return
        node.style.display = ''
        const bounds =
          typeof node.getBBox === 'function'
            ? node.getBBox()
            : { width: label.length * 7, height: 12 }
        const fits = bounds.width + 4 <= width && bounds.height + 4 <= height
        const overlap =
          (targetY !== undefined &&
            Math.abs(targetY - y) <= bounds.height / 2 + 3) ||
          connections.some((connection) =>
            lineCrossesLabel(connection, x, y, bounds.width, bounds.height),
          ) ||
          points.some(
            (point) =>
              point &&
              Math.abs(point.x - x) <= bounds.width / 2 + 5 &&
              Math.abs(point.y - y) <= bounds.height / 2 + 5,
          )
        node.style.display = fits && !overlap ? '' : 'none'
      }}
      textAnchor="middle"
      x={x}
      y={y}
    >
      {label}
    </text>
  )
}

export function PracticeRatingsLegend({
  showReviews,
  onToggle,
  compactFriendly = false,
}: {
  showReviews: boolean
  onToggle: () => void
  compactFriendly?: boolean
}) {
  const friendlyLabels = {
    easy: uiMessage(msgStrong),
    good: uiMessage(msgSolid),
    hard: uiMessage(msgEffortful),
    again: uiMessage(msgNeedsPractice),
  }
  return (
    <ul
      aria-label={uiMessage(msgPracticeRhythmSeries)}
      className="m-0 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 p-0 text-xs text-muted-foreground"
      role="list"
    >
      {categories.map((rating) => (
        <li className="inline-flex items-center gap-1.5" key={rating.key}>
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full"
            style={{ background: rating.color }}
          />
          {compactFriendly ? friendlyLabels[rating.key] : rating.label}
        </li>
      ))}
      <li>
        <button
          aria-pressed={showReviews}
          className="inline-flex items-center gap-1.5 rounded-sm border-0 bg-transparent py-1 text-xs text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring aria-[pressed=false]:opacity-45 [@media(pointer:coarse)]:min-h-11"
          onClick={onToggle}
          type="button"
        >
          {uiMessageParts(msgReviewsbe0025, {
            svg: (
              <svg aria-hidden="true" height={12} width={22}>
                <line
                  stroke="var(--cp-analytics-review-line)"
                  strokeWidth={1.5}
                  x1={0}
                  x2={22}
                  y1={6}
                  y2={6}
                />
                <circle
                  cx={11}
                  cy={6}
                  fill="var(--cp-analytics-review-line)"
                  r={3}
                />
              </svg>
            ),
          })}
        </button>
      </li>
      <li className="inline-flex items-center gap-1.5">
        {uiMessageParts(msgUnavailableRatings, {
          span: (
            <span
              aria-hidden="true"
              className="cp-analytics-unavailable-ratings-key h-3 w-3"
            />
          ),
        })}
      </li>
    </ul>
  )
}

function PracticeRatingsTooltip({
  row,
  showReviews,
  target,
  timeFrame,
}: {
  row: PracticeRatingsRow
  showReviews: boolean
  target: number
  timeFrame?: HistoricalChartTimeFrame | undefined
}) {
  const values: Array<readonly [string, string]> = [
    ...(showReviews
      ? [
          [
            uiMessage(msgCompletedReviews),
            countText(row.completedReviews),
          ] as const,
        ]
      : []),
    ...categories.map(
      (rating) => [rating.label, ratingText(row, rating)] as const,
    ),
    [
      uiMessage(msgGoodEasy),
      row.practice
        ? uiMessage(msgOff06bdf, {
            count: formatCount(row.practice.goodEasy),
            count2: formatCount(row.practice.validRatings),
          })
        : uiMessage(msgUnavailable),
    ],
    [
      uiMessage(msgReviewSuccess),
      precisePercent(row.practice?.reviewSuccess ?? null),
    ],
    [uiMessage(msgTargetReviewSuccess), precisePercent(target)],
    [
      uiMessage(msgValidRatingsc88943),
      countText(row.ratings?.validRatings ?? null),
    ],
    [
      uiMessage(msgChallengingReviewsa99699),
      countText(row.ratings?.challengingReviews ?? null),
    ],
    [uiMessage(msgPracticeEvidence), evidenceText(row.practice?.evidence)],
    [uiMessage(msgRatingsEvidence), evidenceText(row.ratings?.evidence)],
  ]
  return (
    <div className="rounded border border-border bg-card px-3 py-2 text-xs text-card-foreground shadow-sm">
      <p className="m-0 font-medium">
        {uiMessageParts(msgText2b0429, {
          historicalBucket: formatHistoricalBucket(row, timeFrame),
          historicalGroupingLabel: historicalGroupingLabel(timeFrame),
        })}
      </p>
      <dl className="m-0 mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1">
        {values.map(([label, value]) => (
          <Fragment key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="m-0 text-end tabular-nums">{value}</dd>
          </Fragment>
        ))}
      </dl>
      {!row.ratings || row.ratings.validRatings === 0 ? (
        <p className="m-0 mt-1 text-muted-foreground">
          {row.ratings
            ? uiMessage(msgNoValidRatingsCompositionUnavailable391a68)
            : uiMessage(msgRatingCompositionUnavailable)}
        </p>
      ) : null}
      <p className="m-0 mt-2 text-muted-foreground">
        {periodContext(row, timeFrame)}
      </p>
    </div>
  )
}
function countText(value: number | null) {
  return value === null ? uiMessage(msgUnavailable) : formatCount(value)
}
function ratingText(
  row: PracticeRatingsRow,
  rating: (typeof categories)[number],
) {
  if (!row.ratings) return uiMessage(msgUnavailable)
  const share =
    row.ratings.validRatings === 0 ? null : row.ratings[rating.share]
  return `${formatCount(row.ratings[rating.key])} (${precisePercent(share)})`
}
function precisePercent(value: number | null) {
  return value === null
    ? uiMessage(msgUnavailable)
    : displayPercent(value, { maximumFractionDigits: 1 })
}
function evidenceText(value: 'measured' | 'not-measured' | undefined) {
  return value === undefined
    ? uiMessage(msgUnavailable)
    : value === 'measured'
      ? uiMessage(msgMeasured)
      : uiMessage(msgNotMeasured)
}
function periodContext(
  row: PracticeRatingsRow,
  timeFrame?: HistoricalChartTimeFrame,
) {
  return [
    `${row.bucketStart}–${row.bucketEnd}`,
    historicalIntervalContext(row, timeFrame),
    historicalReportContext(timeFrame),
  ]
    .filter(Boolean)
    .join(' · ')
}
import { displayEnumLabel } from '@/lib/i18n/enum-labels'
