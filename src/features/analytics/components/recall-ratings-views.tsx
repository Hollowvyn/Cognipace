import { displayPercent, message as uiMessage } from '@/lib/i18n'
import {
  msgBothDataSeriesAreHidden,
  msgBothDataSeriesAreHidden3a7cfb,
  msgChartSeries,
  msgCumulativePairedRepeatReviewsLongDashesHoldExistingEvidence,
  msgCumulativeRecalledPairedReviews,
  msgDifference,
  msgEvidence,
  msgFSRSEstimate,
  msgFSRSEstimate064c04,
  msgFSRSEstimateIsShownWithShortDashesAndDiamonds,
  msgFSRSEstimateShortDashesAndDiamonds,
  msgFieldProvenancedd35,
  msgHistoricalModelEstimateFromRecordedInputs,
  msgHistoricalBucketInProgress,
  msgLastUpdateReconstructed,
  msgLegacyCompatibilityEstimate,
  msgLongDashBridgesSpanMissingBucketsWithoutAddingObservations,
  msgLongDashesMissingBuckets6897d6,
  msgMeasured,
  msgMixedRecordedAndInsufficientModelEvidence,
  msgModeledReviews,
  msgNoNewPairedEvidencePriorValueHeld,
  msgNoPairedEvidenceYet,
  msgNoRepeatReviewsInThisPeriodFirstRecordedReviews,
  msgNoUsablePairedEvidenceInThisBucket,
  msgNone,
  msgNotMeasured,
  msgObservedEstimate,
  msgObservedRecall,
  msgObservedRecall6fbc0c,
  msgObservedRecallIsShownAsASolidLineWith,
  msgObservedRecallSolidCircles,
  msgPairedRepeatReviewOutcomesAndReconstructedFSRSEstimatesInitial,
  msgPp0b16bd,
  msgRecallCumulativeChart,
  msgRecallVsFSRSEstimateChart,
  msgRecallVsFSRSEstimateExactValues,
  msgRecalld23431,
  msgTargetRecall,
  msgTargetRecall74e8c8,
  msgTargetRecallInterval,
  msgText2b0429,
  msgText43d610,
  msgUnavailableInsufficientSchedulingEvidence,
  msgUpdatedFromPairedEvidence,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { Fragment, useState } from 'react'
import type { ReactNode } from 'react'

import { ChartTable } from '@/components/ui/chart-table'

import type { AnalyticsViews } from '../api/analytics-contracts'
import { ChartTrendNote, formatCount } from './charts/chart-shared'
import { HistoricalChart } from './charts/historical-chart'
import type { HistoricalChartTimeFrame } from './charts/historical-chart'
import {
  formatHistoricalBucket,
  historicalGroupingLabel,
  historicalIntervalContext,
  historicalReportContext,
  trimHistoricalEmptyEdges,
} from './charts/historical-chart-model'
import { HistoricalTable } from './charts/historical-table'
import { HistoricalTargetLine } from './charts/historical-target-line'
import { LineSegments } from './charts/line-segments'
import { CumulativeTrend } from './charts/cumulative-trend'
import type { CumulativeRecallPresentationRow } from '../domain/cumulative-recall-presentation'

type RecallRow = AnalyticsViews['observedRecallVsFsrs']['rows'][number]

export function ObservedRecallVsFsrsView({
  view,
  timeFrame = view.timeFrame,
  targetControl,
}: {
  view: AnalyticsViews['observedRecallVsFsrs']
  timeFrame?: HistoricalChartTimeFrame | undefined
  targetControl?: ReactNode
}) {
  const [series, setSeries] = useState({ observed: true, estimate: true })
  const rows = view.timeFrame.history
    ? view.rows
    : trimHistoricalEmptyEdges(
        view.rows,
        (row) => row.observedRecall !== null || row.fsrsEstimate !== null,
      )
  const hasValues = rows.length > 0
  const visibleDescription =
    [
      series.observed
        ? uiMessage(msgObservedRecallIsShownAsASolidLineWith)
        : null,
      series.estimate
        ? uiMessage(msgFSRSEstimateIsShownWithShortDashesAndDiamonds)
        : null,
    ]
      .filter(Boolean)
      .join('; ') || uiMessage(msgBothDataSeriesAreHidden)
  const description = uiMessage(
    msgPairedRepeatReviewOutcomesAndReconstructedFSRSEstimatesInitial,
    {
      visibleDescription: visibleDescription,
      value:
        series.observed || series.estimate
          ? uiMessage(
              msgLongDashBridgesSpanMissingBucketsWithoutAddingObservations,
            )
          : '',
      percent: percent(view.scale.domain[0]),
      percent2: percent(view.scale.domain[1]),
      percent3: percent(view.targetRecall),
      historicalGroupingLabel: historicalGroupingLabel(timeFrame),
      historicalReportContext: historicalReportContext(timeFrame),
    },
  )

  return (
    <div className="cp-historical-view cp-historical-recall grid min-w-0 gap-2">
      {targetControl ?? (
        <p className="m-0 text-end text-base text-muted-foreground">
          {uiMessageParts(msgTargetRecall74e8c8, {
            percent: percent(view.targetRecall),
          })}
        </p>
      )}
      <ChartTable
        chart={
          hasValues ? (
            <div className="grid gap-2">
              <HistoricalChart
                config={{
                  observedRecall: {
                    label: uiMessage(msgObservedRecall),
                    color: 'var(--cp-analytics-observed)',
                  },
                  fsrsEstimate: {
                    label: uiMessage(msgFSRSEstimate),
                    color: 'var(--cp-analytics-predicted)',
                  },
                }}
                description={description}
                height={310}
                initialIndex={Math.max(0, Math.floor(rows.length / 2) - 1)}
                inspectionResetKey={`${series.observed}:${series.estimate}`}
                name={uiMessage(msgRecallVsFSRSEstimateChart)}
                rows={rows}
                startAtFirstPoint
                timeFrame={timeFrame}
                tooltip={(row) => (
                  <RecallTooltip
                    row={row}
                    series={series}
                    target={view.targetRecall}
                    timeFrame={timeFrame}
                  />
                )}
                yAxes={[
                  {
                    label: uiMessage(msgRecalld23431),
                    scale: view.scale,
                    format: percent,
                    padding: { top: 8, bottom: 8 },
                  },
                ]}
              >
                {(rows, selected) => (
                  <>
                    <HistoricalTargetLine
                      testId="recall-target"
                      value={view.targetRecall}
                    />
                    {series.estimate ? (
                      <LineSegments
                        activeIndex={rows.findIndex(
                          (row) => row.id === selected?.id,
                        )}
                        bridgeDasharray="9 7"
                        bridgeStrokeWidth={1.5}
                        data={rows}
                        dataKey="fsrsEstimate"
                        markerFill="var(--color-card)"
                        markerShape="diamond"
                        seriesKey="FSRS estimate"
                        showMeasuredDots
                        stroke="var(--cp-analytics-predicted)"
                        strokeDasharray="4 4"
                        strokeWidth={1.8}
                        testId="fsrs-estimate"
                        type="linear"
                      />
                    ) : null}
                    {series.observed ? (
                      <LineSegments
                        activeIndex={rows.findIndex(
                          (row) => row.id === selected?.id,
                        )}
                        bridgeDasharray="9 7"
                        bridgeStrokeWidth={1.5}
                        data={rows}
                        dataKey="observedRecall"
                        markerFill="var(--color-card)"
                        markerShape="circle"
                        seriesKey="Observed recall"
                        showMeasuredDots
                        stroke="var(--cp-analytics-observed)"
                        strokeWidth={2.5}
                        testId="observed-recall"
                        type="linear"
                      />
                    ) : null}
                  </>
                )}
              </HistoricalChart>
              <div
                aria-label={uiMessage(msgChartSeries)}
                className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted-foreground"
                role="list"
              >
                <span role="listitem">
                  <SeriesSwitch
                    label={uiMessage(msgObservedRecall)}
                    onClick={() =>
                      setSeries((current) => ({
                        ...current,
                        observed: !current.observed,
                      }))
                    }
                    pressed={series.observed}
                    shape="circle"
                  />
                </span>
                <span role="listitem">
                  <SeriesSwitch
                    label={uiMessage(msgFSRSEstimate)}
                    onClick={() =>
                      setSeries((current) => ({
                        ...current,
                        estimate: !current.estimate,
                      }))
                    }
                    pressed={series.estimate}
                    shape="diamond"
                  />
                </span>
                {series.observed || series.estimate ? (
                  <span
                    className="inline-flex items-center gap-1.5"
                    role="listitem"
                  >
                    {uiMessageParts(msgLongDashesMissingBuckets6897d6, {
                      svg: (
                        <svg aria-hidden="true" height="12" width="22">
                          <line
                            stroke="currentColor"
                            strokeDasharray="9 7"
                            x1="0"
                            x2="22"
                            y1="6"
                            y2="6"
                          />
                        </svg>
                      ),
                    })}
                  </span>
                ) : null}
              </div>
              <ChartTrendNote
                pointCount={
                  rows.filter(
                    (row) =>
                      (series.observed && row.observedRecall !== null) ||
                      (series.estimate && row.fsrsEstimate !== null),
                  ).length
                }
              />
            </div>
          ) : (
            <Empty
              message={uiMessage(
                msgNoRepeatReviewsInThisPeriodFirstRecordedReviews,
              )}
            />
          )
        }
        table={
          <HistoricalTable
            caption={uiMessage(msgRecallVsFSRSEstimateExactValues)}
            cells={(row) => [
              bucketText(row, timeFrame),
              formatCount(row.recalledCount),
              formatCount(row.pairedReviews),
              percent(row.observedRecall),
              percent(row.fsrsEstimate),
              difference(row.difference),
              row.modelSampleSize === undefined
                ? '—'
                : formatCount(row.modelSampleSize),
              modelProvenanceText(row.modelProvenance),
              evidenceText(row.evidence),
              periodContext(row, timeFrame),
            ]}
            headers={[
              'Bucket',
              'Recalled',
              'Paired reviews',
              'Observed recall',
              'FSRS estimate',
              'Difference',
              'Modeled reviews',
              'Provenance',
              'Evidence',
              'Period context',
            ]}
            resetKey={rows.map((row) => row.id).join('|')}
            rows={rows}
          />
        }
      />
    </div>
  )
}

export function SeriesSwitch({
  label,
  pressed,
  onClick,
  shape,
}: {
  label: string
  pressed: boolean
  onClick: () => void
  shape: 'circle' | 'diamond'
}) {
  const color =
    shape === 'circle'
      ? 'var(--cp-analytics-observed)'
      : 'var(--cp-analytics-predicted)'
  return (
    <button
      aria-pressed={pressed}
      className="inline-flex items-center gap-1.5 rounded-sm border-0 bg-transparent py-1 text-xs text-muted-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-ring aria-[pressed=false]:opacity-45 [@media(pointer:coarse)]:min-h-11"
      onClick={onClick}
      type="button"
    >
      <svg aria-hidden="true" height="12" width="22">
        <line
          stroke={color}
          strokeDasharray={shape === 'diamond' ? '4 4' : undefined}
          strokeWidth={2}
          x1="0"
          x2="22"
          y1="6"
          y2="6"
        />
        {shape === 'circle' ? (
          <circle
            cx="11"
            cy="6"
            fill="var(--color-card)"
            r="4"
            stroke={color}
            strokeWidth="2"
          />
        ) : (
          <path
            d="M11,2.5L14.5,6L11,9.5L7.5,6Z"
            fill="var(--color-card)"
            stroke={color}
            strokeWidth="1.5"
          />
        )}
      </svg>
      {label}
    </button>
  )
}

/** Compact cumulative adapter; the legacy raw interval view remains compatible. */
export function CumulativeRecallPlot({
  rows,
  view,
  timeFrame = view.timeFrame,
  series,
  height,
}: {
  rows: readonly CumulativeRecallPresentationRow[]
  view: AnalyticsViews['observedRecallVsFsrs']
  timeFrame?: HistoricalChartTimeFrame | undefined
  series: { observed: boolean; estimate: boolean }
  height: number
}) {
  const values = rows
    .flatMap((row) => [
      row.cumulativeObservedRecall,
      row.cumulativeFsrsEstimate,
    ])
    .filter(
      (value): value is number => value !== null && Number.isFinite(value),
    )
  const domain: [number, number] = [
    Math.min(view.scale.domain[0], view.targetRecall, ...values),
    Math.max(view.scale.domain[1], view.targetRecall, ...values),
  ]
  return (
    <HistoricalChart
      compact={{ height, showGroupingLabel: false }}
      cumulativeAsOf
      startAtFirstPoint
      config={{}}
      name={uiMessage(msgRecallCumulativeChart)}
      description={uiMessage(
        msgCumulativePairedRepeatReviewsLongDashesHoldExistingEvidence,
        {
          value: series.observed
            ? uiMessage(msgObservedRecallSolidCircles)
            : '',
          value2: series.estimate
            ? uiMessage(msgFSRSEstimateShortDashesAndDiamonds)
            : '',
          value3:
            !series.observed && !series.estimate
              ? uiMessage(msgBothDataSeriesAreHidden3a7cfb)
              : '',
          percent: percent(view.targetRecall),
          historicalReportContext: historicalReportContext(timeFrame),
        },
      )}
      rows={rows}
      timeFrame={timeFrame}
      inspectionResetKey={`${series.observed}:${series.estimate}`}
      yAxes={[
        {
          label: uiMessage(msgRecalld23431),
          scale: { ...view.scale, domain },
          format: percent,
        },
      ]}
      tooltip={(row) => (
        <div className="rounded border border-border bg-popover p-2 text-xs shadow-md">
          <p className="m-0">
            {uiMessageParts(msgText43d610, {
              historicalBucket: formatHistoricalBucket(row, timeFrame),
              state: row.state,
            })}
          </p>
          <p className="m-0">
            {uiMessageParts(msgCumulativeRecalledPairedReviews, {
              cumulativeRecalledCount: row.cumulativeRecalledCount,
              cumulativePairedReviews: row.cumulativePairedReviews,
            })}
          </p>
          {series.observed ? (
            <p className="m-0">
              {uiMessageParts(msgObservedRecall6fbc0c, {
                percent: percent(row.cumulativeObservedRecall),
              })}
            </p>
          ) : null}
          {series.estimate ? (
            <p className="m-0">
              {uiMessageParts(msgFSRSEstimate064c04, {
                percent: percent(row.cumulativeFsrsEstimate),
              })}
            </p>
          ) : null}
          {series.observed && series.estimate ? (
            <p className="m-0">
              {uiMessageParts(msgDifference, {
                difference: difference(row.cumulativeDifference),
              })}
            </p>
          ) : null}
          <p className="m-0">
            {uiMessageParts(msgTargetRecallInterval, {
              percent: percent(view.targetRecall),
              recalledCount: row.recalledCount,
              pairedReviews: row.pairedReviews,
              value:
                row.state === 'held'
                  ? uiMessage(msgNoNewPairedEvidencePriorValueHeld)
                  : row.state === 'unavailable'
                    ? uiMessage(msgNoPairedEvidenceYet)
                    : uiMessage(msgUpdatedFromPairedEvidence),
            })}
          </p>
          <p className="m-0">
            {uiMessageParts(msgLastUpdateReconstructed, {
              value: row.lastUpdatedInterval
                ? formatHistoricalBucket(row.lastUpdatedInterval, timeFrame)
                : uiMessage(msgNone),
              historicalIntervalContext: historicalIntervalContext(
                row,
                timeFrame,
              ),
              historicalReportContext: historicalReportContext(timeFrame),
            })}
          </p>
        </div>
      )}
    >
      {(positioned, selected, visible) => (
        <>
          <HistoricalTargetLine
            testId="recall-target"
            value={view.targetRecall}
          />
          {series.observed ? (
            <CumulativeTrend
              rows={positioned}
              value={(row) => row.cumulativeObservedRecall}
              state={(row) => row.state}
              visibleEnd={positioned.at(-1)?.endX ?? 0}
              color="var(--cp-analytics-observed)"
              markerShape="circle"
              selectedRow={visible ? selected : null}
              testId="recall-observed"
            />
          ) : null}
          {series.estimate ? (
            <CumulativeTrend
              rows={positioned}
              value={(row) => row.cumulativeFsrsEstimate}
              state={(row) => row.state}
              visibleEnd={positioned.at(-1)?.endX ?? 0}
              color="var(--cp-analytics-predicted)"
              markerShape="diamond"
              strokeDasharray="4 4"
              selectedRow={visible ? selected : null}
              testId="recall-estimate"
            />
          ) : null}
        </>
      )}
    </HistoricalChart>
  )
}

function RecallTooltip({
  row,
  series,
  target,
  timeFrame,
}: {
  row: RecallRow
  series: { observed: boolean; estimate: boolean }
  target: number
  timeFrame?: HistoricalChartTimeFrame | undefined
}) {
  return (
    <HistoricalTooltip
      context={periodContext(row, timeFrame)}
      sample={`${formatCount(row.recalledCount)} recalled / ${formatCount(row.pairedReviews)} paired reviews`}
      title={uiMessage(msgText2b0429, {
        historicalBucket: formatHistoricalBucket(row, timeFrame),
        historicalGroupingLabel: historicalGroupingLabel(timeFrame),
      })}
      values={[
        ...(series.observed
          ? [
              [
                uiMessage(msgObservedRecall),
                percent(row.observedRecall),
              ] as const,
            ]
          : []),
        ...(series.estimate
          ? [[uiMessage(msgFSRSEstimate), percent(row.fsrsEstimate)] as const]
          : []),
        ...(series.observed && series.estimate
          ? [
              [
                uiMessage(msgObservedEstimate),
                difference(row.difference),
              ] as const,
            ]
          : []),
        [uiMessage(msgTargetRecall), percent(target)],
        [
          uiMessage(msgModeledReviews),
          row.modelSampleSize === undefined
            ? '—'
            : formatCount(row.modelSampleSize),
        ],
        [
          uiMessage(msgFieldProvenancedd35),
          modelProvenanceText(row.modelProvenance),
        ],
        [uiMessage(msgEvidence), evidenceText(row.evidence)],
      ]}
    >
      {row.observedRecall === null && row.fsrsEstimate === null ? (
        <p className="m-0 mt-1 text-muted-foreground">
          {uiMessage(msgNoUsablePairedEvidenceInThisBucket)}
        </p>
      ) : null}
    </HistoricalTooltip>
  )
}

function modelProvenanceText(provenance: RecallRow['modelProvenance']): string {
  switch (provenance) {
    case 'captured':
      return uiMessage(msgHistoricalModelEstimateFromRecordedInputs)
    case 'legacy-derived':
      return uiMessage(msgLegacyCompatibilityEstimate)
    case 'mixed':
      return uiMessage(msgMixedRecordedAndInsufficientModelEvidence)
    default:
      return uiMessage(msgUnavailableInsufficientSchedulingEvidence)
  }
}

function HistoricalTooltip({
  title,
  sample,
  values,
  context,
  children,
}: {
  title: string
  sample: string
  values: readonly (readonly [string, string])[]
  context: string
  children?: ReactNode
}) {
  return (
    <div className="rounded border border-border bg-card px-3 py-2 text-xs text-card-foreground shadow-sm">
      <p className="m-0 font-medium">
        <bdi>{title}</bdi>
      </p>
      <p className="m-0 mt-1 text-base font-medium tabular-nums">{sample}</p>
      <dl className="m-0 mt-2 grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1">
        {values.map(([label, value]) => (
          <Fragment key={label}>
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="m-0 text-end tabular-nums">{value}</dd>
          </Fragment>
        ))}
      </dl>
      {children}
      <p className="m-0 mt-2 text-muted-foreground">{context}</p>
    </div>
  )
}

function bucketText(row: RecallRow, timeFrame?: HistoricalChartTimeFrame) {
  const bucket = formatHistoricalBucket(row, timeFrame)
  return row.isPartial
    ? uiMessage(msgHistoricalBucketInProgress, { bucket })
    : bucket
}
function periodContext(
  row: { bucketStart: string; bucketEnd: string; isPartial: boolean },
  timeFrame?: HistoricalChartTimeFrame,
) {
  return [
    historicalIntervalContext(row, timeFrame),
    historicalReportContext(timeFrame),
  ]
    .filter(Boolean)
    .join(' · ')
}
function percent(value: number | null) {
  return value === null
    ? uiMessage(msgNotMeasured)
    : displayPercent(value, { maximumFractionDigits: 1 })
}
function difference(value: number | null) {
  return value === null
    ? uiMessage(msgNotMeasured)
    : uiMessage(msgPp0b16bd, {
        value: value < 0 ? '−' : '+',
        number: Number((Math.abs(value) * 100).toFixed(1)),
      })
}
function evidenceText(value: 'measured' | 'not-measured') {
  return value === 'measured'
    ? uiMessage(msgMeasured)
    : uiMessage(msgNotMeasured)
}
function Empty({ message }: { message: string }) {
  return (
    <p className="m-0 grid min-h-48 place-items-center text-base text-muted-foreground">
      {message}
    </p>
  )
}
