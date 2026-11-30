import { message as uiMessage, displayPercent } from '@/lib/i18n'
import {
  msg00Pairs,
  msgAgainIsAValidFailureInTheDenominatorHard,
  msgBucket,
  msgCumulativeRecallPoolsRecalledPairedCountsTheFSRSEstimate,
  msgDetails,
  msgFSRSAverage,
  msgFSRSEstimate,
  msgFSRSEstimatesAreReconstructedNotHistoricalPolicySnapshotsVisibility,
  msgGoals,
  msgGoalsAreManagedInSettings,
  msgInProgress,
  msgIntervals,
  msgMethod,
  msgNoEligiblePairedReviews,
  msgNoNewPairedReviews,
  msgNoPairedHistory,
  msgNoRepeatReviewsHaveAValidRatingAndReconstructed,
  msgNone,
  msgObservedFSRS,
  msgObservedRecall,
  msgObservedRecallAndFSRSEstimate,
  msgOverview,
  msgPaired,
  msgPopulation,
  msgPp,
  msgRecall,
  msgRecallDetailSection,
  msgRecallDetails,
  msgRecallExactValues,
  msgRecallMethodPages,
  msgRecallOverview,
  msgRecallRows,
  msgRecalledPairedReviews,
  msgReconstructed,
  msgRepeatReviewsWithAValidRatingAndReconstructedPre,
  msgSavedGoalsPreserveReviewEvidence,
  msgSelectedHistory,
  msgSelectedPairedReviews,
  msgSummary,
  msgTargetRecall74e8c8,
  msgTargetReviewSuccessa8c238,
  msgTextb721e4,
  msgTheSuppliedEligiblePairWindowDeterminesDatesSelectedHistory,
  msgUnavailable,
  msgUpdatedDuring,
  msgUpdatedIntervalsAddPairsHeldIntervalsAddNoSample,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import type {
  AnalyticsReadiness,
  AnalyticsViews,
} from '../../api/analytics-contracts'
import type { AnalyticsTargets } from '@/features/settings/domain'
import type { HistoricalChartTimeFrame } from '../charts/historical-chart'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  AnalyticsChartPanel,
  type AnalyticsCardGeometry,
} from '../analytics-chart-panel'
import { AnalyticsCardPager } from '../analytics-card-controls'
import { AnalyticsExactTable } from '../analytics-exact-table'
import { AnalyticsTargetEditor } from '../analytics-target-editor'
import { CumulativeRecallPlot, SeriesSwitch } from '../recall-ratings-views'
import { buildCumulativeRecallPresentation } from '../../domain/cumulative-recall-presentation'
import {
  formatHistoricalBucket,
  historicalGroupingLabel,
  historicalIntervalContext,
  historicalReportContext,
} from '../charts/historical-chart-model'
import { formatPercent } from '../charts/chart-shared'
import { getAnalyticsDateKey } from '../../domain/analytics-time'
export interface RecallCardProps {
  view: AnalyticsViews['observedRecallVsFsrs']
  timeFrame?:
    | (HistoricalChartTimeFrame &
        Partial<
          Pick<
            AnalyticsViews['observedRecallVsFsrs']['timeFrame'],
            'history' | 'periodStart'
          >
        >)
    | undefined
  targets: AnalyticsTargets
  onSaveTarget?:
    | ((patch: Partial<AnalyticsTargets>) => Promise<unknown>)
    | undefined
  readiness?: AnalyticsReadiness | undefined
}
type Section = 'summary' | 'intervals' | 'goals' | 'method'
type ExactRow = { id: string; label: string; values: Record<string, ReactNode> }
const exactPercent = (value: number | null) =>
  value === null ? uiMessage(msgUnavailable) : displayPercent(value)
const exactDifference = (value: number | null) =>
  value === null
    ? uiMessage(msgUnavailable)
    : uiMessage(msgPp, { value: value >= 0 ? '+' : '', value2: value * 100 })
const pageSize = (geometry: AnalyticsCardGeometry) =>
  Math.min(geometry.tablePageSize, geometry.width >= 480 ? 2 : 1)
export function RecallCard({
  view,
  timeFrame = view.timeFrame,
  targets,
  onSaveTarget,
  readiness,
}: RecallCardProps) {
  const [mode, setMode] = useState<'overview' | 'details' | 'goals'>('overview')
  const [section, setSection] = useState<Section>('summary')
  const [series, setSeries] = useState({ observed: true, estimate: true })
  const [metric, setMetric] = useState<'recall' | 'reviewSuccess'>('recall')
  const [pagination, setPagination] = useState({ key: '', page: 0, method: 0 })
  const [metadataHeight, setMetadataHeight] = useState(0)
  const headerRef = useRef<HTMLButtonElement>(null)
  const metadataRef = useRef<HTMLDivElement>(null)
  const presentation = buildCumulativeRecallPresentation(view.rows)
  const totals = presentation.totals
  const lastUpdate = presentation.rows.at(-1)?.lastUpdatedInterval
  const lastDate = getAnalyticsDateKey(
    new Date(timeFrame.asOf),
    timeFrame.timeZone,
  )
  const firstDate =
    timeFrame.history?.displayStartKey ??
    (timeFrame.periodStart
      ? getAnalyticsDateKey(new Date(timeFrame.periodStart), timeFrame.timeZone)
      : (view.rows[0]?.bucketStart ?? lastDate))
  const pairedFrame =
    totals.pairedReviews > 0
      ? uiMessage(msgPaired, {
          historicalBucket: formatHistoricalBucket(
            { bucketStart: firstDate, bucketEnd: lastDate },
            timeFrame,
          ),
          historicalGroupingLabel: historicalGroupingLabel(timeFrame),
        })
      : uiMessage(msgNoPairedHistory, {
          historicalGroupingLabel: historicalGroupingLabel(timeFrame),
        })
  useEffect(() => {
    const metadata = metadataRef.current
    if (
      mode !== 'overview' ||
      !metadata ||
      typeof ResizeObserver === 'undefined'
    )
      return
    const observer = new ResizeObserver((entries) => {
      const entry = entries.find((candidate) => candidate.target === metadata)
      if (entry && entry.contentRect.height > 0)
        setMetadataHeight(entry.contentRect.height)
    })
    observer.observe(metadata)
    return () => observer.disconnect()
  }, [mode])
  const resetKey = `${timeFrame.asOf}:${timeFrame.requestedDays}:${timeFrame.timeZone}:${timeFrame.grouping?.unit}:${timeFrame.grouping?.step}:${section}:${view.rows.map((row) => row.id).join('|')}`
  if (pagination.key !== resetKey)
    setPagination({ key: resetKey, page: 0, method: 0 })
  const page = pagination.key === resetKey ? pagination.page : 0
  const setPage = (page: number) =>
    setPagination((current) => ({ ...current, key: resetKey, page }))
  const methodPage = pagination.key === resetKey ? pagination.method : 0
  const setMethodPage = (method: number) =>
    setPagination((current) => ({ ...current, key: resetKey, method }))
  const openGoal = (next: typeof metric) => {
    setMetric(next)
    setSection('goals')
    setMode('goals')
  }
  const summaryValues: Record<string, ReactNode> = {
    Recalled: totals.recalledCount,
    'Paired reviews': totals.pairedReviews,
    'Observed recall': exactPercent(totals.observedRecall),
    'FSRS estimate': exactPercent(totals.fsrsEstimate),
    Difference: exactDifference(totals.difference),
    'Estimate sum': totals.estimateSum,
    Provenance: uiMessage(msgReconstructed),
    'Target Recall': exactPercent(targets.targetRecall),
    'Target Review Success': exactPercent(targets.targetReviewSuccess),
    'Period context': historicalReportContext(timeFrame),
    'Report as of': timeFrame.asOf,
    Timezone: timeFrame.timeZone,
    ...Object.fromEntries(
      Object.entries(readiness ?? {}).map(([key, value]) => [
        uiMessage(msgSelectedHistory, { key: key }),
        typeof value === 'object' ? JSON.stringify(value) : String(value),
      ]),
    ),
  }
  const exactRows: ExactRow[] =
    section === 'summary'
      ? [
          {
            id: 'selected',
            label: uiMessage(msgSelectedPairedReviews),
            values: summaryValues,
          },
        ]
      : presentation.rows.map((row) => ({
          id: row.id,
          label: uiMessage(msgTextb721e4, {
            historicalBucket: formatHistoricalBucket(row, timeFrame),
            value: row.isPartial ? uiMessage(msgInProgress) : '',
          }),
          values: {
            Recalled: row.recalledCount,
            'Paired reviews': row.pairedReviews,
            'Observed recall': exactPercent(row.observedRecall),
            'FSRS estimate': exactPercent(row.fsrsEstimate),
            Difference: exactDifference(row.difference),
            Provenance: uiMessage(msgReconstructed),
            Evidence: row.evidence,
            'Period context': historicalIntervalContext(row, timeFrame),
            'Interval estimate sum':
              row.pairedReviews * (row.fsrsEstimate ?? 0),
            'Cumulative pairs': row.cumulativePairedReviews,
            'Cumulative recalled': row.cumulativeRecalledCount,
            'Cumulative estimate sum': row.cumulativeEstimateSum,
            'Cumulative observed recall': exactPercent(
              row.cumulativeObservedRecall,
            ),
            'Cumulative FSRS estimate': exactPercent(
              row.cumulativeFsrsEstimate,
            ),
            'Cumulative difference': exactDifference(row.cumulativeDifference),
            State: row.state,
            'Last update': row.lastUpdatedInterval
              ? `${row.lastUpdatedInterval.id}: ${row.lastUpdatedInterval.bucketStart}–${row.lastUpdatedInterval.bucketEnd}`
              : uiMessage(msgNone),
            ID: row.id,
            Start: row.bucketStart,
            End: row.bucketEnd,
            Partial: String(row.isPartial),
            'Report as of': timeFrame.asOf,
            Timezone: timeFrame.timeZone,
            'Target Recall': exactPercent(targets.targetRecall),
          },
        }))
  const fields = Object.keys(exactRows[0]?.values ?? summaryValues).map(
    (label) => ({
      key: label,
      label,
      value: (row: ExactRow) => row.values[label],
    }),
  )
  const methodPages = [
    <div key="pairs" className="cp-recall-method">
      <p>{uiMessage(msgRepeatReviewsWithAValidRatingAndReconstructedPre)}</p>
      <p>{uiMessage(msgAgainIsAValidFailureInTheDenominatorHard)}</p>
    </div>,
    <div key="pooling" className="cp-recall-method">
      <p>
        {uiMessage(msgCumulativeRecallPoolsRecalledPairedCountsTheFSRSEstimate)}
      </p>
      <p>{uiMessage(msgUpdatedIntervalsAddPairsHeldIntervalsAddNoSample)}</p>
    </div>,
    <div key="context" className="cp-recall-method">
      <p>
        {uiMessage(
          msgTheSuppliedEligiblePairWindowDeterminesDatesSelectedHistory,
        )}
      </p>
      <p>
        {uiMessageParts(
          msgFSRSEstimatesAreReconstructedNotHistoricalPolicySnapshotsVisibility,
          { historicalReportContext: historicalReportContext(timeFrame) },
        )}
      </p>
    </div>,
  ]
  const isTable = section === 'summary' || section === 'intervals'
  return (
    <AnalyticsChartPanel
      compact
      historical
      className="cp-historical-view cp-historical-recall cp-recall-card"
      id="analytics-recall"
      title={uiMessage(msgRecall)}
      description={uiMessage(msgObservedRecallAndFSRSEstimate)}
      mode={mode}
      headerAction={
        <Button
          ref={headerRef}
          className="cp-analytics-card-control"
          size="sm"
          variant="ghost"
          aria-label={
            mode === 'overview'
              ? uiMessage(msgRecallDetails)
              : uiMessage(msgRecallOverview)
          }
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
          {mode === 'overview' ? uiMessage(msgDetails) : uiMessage(msgOverview)}
        </Button>
      }
      hero={
        <div className="cp-recall-hero">
          {totals.observedRecall === null ? (
            <>
              <strong data-testid="recall-observed-value">
                {uiMessage(msgUnavailable)}
              </strong>
              <span>
                {uiMessageParts(msgObservedFSRS, {
                  span: (
                    <span data-testid="recall-pair-count">
                      {uiMessage(msg00Pairs)}
                    </span>
                  ),
                })}
              </span>
            </>
          ) : (
            <div className="cp-recall-summary">
              <div className="cp-recall-primary">
                <strong data-testid="recall-observed-value">
                  {displayPercent(totals.observedRecall, {
                    maximumFractionDigits: 0,
                  })}
                </strong>
                <span>{uiMessage(msgObservedRecall)}</span>
              </div>
              <div className="cp-recall-context">
                <span data-testid="recall-estimate-value">
                  {uiMessageParts(msgFSRSAverage, {
                    b: (
                      <b>
                        {totals.fsrsEstimate === null
                          ? uiMessage(msgUnavailable)
                          : displayPercent(totals.fsrsEstimate, {
                              maximumFractionDigits: 0,
                            })}
                      </b>
                    ),
                  })}
                </span>
                <span data-testid="recall-pair-count">
                  {uiMessageParts(msgRecalledPairedReviews, {
                    recalledCount: totals.recalledCount,
                    pairedReviews: totals.pairedReviews,
                  })}
                </span>
              </div>
            </div>
          )}
        </div>
      }
      footer={(geometry) =>
        mode === 'overview' ? (
          <>
            <span data-testid="recall-last-update">
              {lastUpdate
                ? uiMessage(msgUpdatedDuring, {
                    historicalBucket: formatHistoricalBucket(
                      lastUpdate,
                      timeFrame,
                    ),
                  })
                : uiMessage(msgNoEligiblePairedReviews)}
            </span>
            <Button
              className="cp-analytics-card-control"
              size="sm"
              variant="ghost"
              onClick={() => openGoal('recall')}
            >
              {uiMessageParts(msgTargetRecall74e8c8, {
                percent: formatPercent(targets.targetRecall),
              })}
            </Button>
          </>
        ) : section === 'method' ? (
          <AnalyticsCardPager
            label={uiMessage(msgRecallMethodPages)}
            page={methodPage}
            pageSize={1}
            rowCount={methodPages.length}
            onPageChange={setMethodPage}
          />
        ) : isTable ? (
          <AnalyticsCardPager
            label={uiMessage(msgRecallRows)}
            page={page}
            pageSize={pageSize(geometry)}
            rowCount={exactRows.length}
            onPageChange={setPage}
          />
        ) : (
          <span>{uiMessage(msgSavedGoalsPreserveReviewEvidence)}</span>
        )
      }
    >
      {(geometry) => (
        <div className="cp-recall-content">
          {mode === 'overview' ? (
            <>
              <div className="cp-recall-metadata" ref={metadataRef}>
                <p data-testid="recall-frame">{pairedFrame}</p>
                <div className="cp-recall-series">
                  <SeriesSwitch
                    label={uiMessage(msgObservedRecall)}
                    shape="circle"
                    pressed={series.observed}
                    onClick={() =>
                      setSeries((current) => ({
                        ...current,
                        observed: !current.observed,
                      }))
                    }
                  />
                  <SeriesSwitch
                    label={uiMessage(msgFSRSEstimate)}
                    shape="diamond"
                    pressed={series.estimate}
                    onClick={() =>
                      setSeries((current) => ({
                        ...current,
                        estimate: !current.estimate,
                      }))
                    }
                  />
                  <span className="cp-recall-hold-key">
                    {uiMessageParts(msgNoNewPairedReviews, {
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
                </div>
              </div>
              {totals.pairedReviews ? (
                <CumulativeRecallPlot
                  rows={presentation.rows}
                  view={{ ...view, targetRecall: targets.targetRecall }}
                  timeFrame={timeFrame}
                  series={series}
                  height={Math.max(
                    0,
                    geometry.bodyHeight -
                      (metadataHeight || (geometry.width >= 440 ? 52 : 74)) -
                      8,
                  )}
                />
              ) : (
                <p>
                  {uiMessage(
                    msgNoRepeatReviewsHaveAValidRatingAndReconstructed,
                  )}
                </p>
              )}
            </>
          ) : (
            <>
              <select
                className="cp-analytics-adapter-select"
                aria-label={uiMessage(msgRecallDetailSection)}
                value={section}
                onChange={(event) => {
                  const next = event.target.value as Section
                  setSection(next)
                  setMode(next === 'goals' ? 'goals' : 'details')
                  setMethodPage(0)
                }}
              >
                <option value="summary">{uiMessage(msgSummary)}</option>
                <option value="intervals">{uiMessage(msgIntervals)}</option>
                <option value="goals">{uiMessage(msgGoals)}</option>
                <option value="method">{uiMessage(msgMethod)}</option>
              </select>
              {isTable ? (
                <AnalyticsExactTable
                  label={uiMessage(msgRecallExactValues, {
                    value:
                      section === 'summary'
                        ? uiMessage(msgSummary)
                        : uiMessage(msgIntervals),
                  })}
                  rows={exactRows}
                  rowKey={(row) => row.id}
                  rowLabel={(row) => row.label}
                  rowLabelHeading={
                    section === 'summary'
                      ? uiMessage(msgPopulation)
                      : uiMessage(msgBucket)
                  }
                  fields={fields}
                  width={geometry.width}
                  page={page}
                  pageSize={pageSize(geometry)}
                  onPageChange={setPage}
                  resetKey={resetKey}
                />
              ) : null}
              {section === 'method' ? methodPages[methodPage] : null}
            </>
          )}
          <div className="cp-recall-goals" hidden={mode !== 'goals'}>
            <div className="cp-recall-goal-buttons">
              {(['recall', 'reviewSuccess'] as const).map((key) => (
                <Button
                  key={key}
                  className="cp-analytics-card-control"
                  size="sm"
                  variant="ghost"
                  aria-pressed={metric === key}
                  onClick={() => setMetric(key)}
                >
                  {key === 'recall'
                    ? uiMessage(msgTargetRecall74e8c8, {
                        percent: formatPercent(targets.targetRecall),
                      })
                    : uiMessage(msgTargetReviewSuccessa8c238, {
                        percent: formatPercent(targets.targetReviewSuccess),
                      })}
                </Button>
              ))}
            </div>
            {onSaveTarget ? (
              (['recall', 'reviewSuccess'] as const).map((key) => (
                <AnalyticsTargetEditor
                  key={key}
                  targets={targets}
                  metric={key}
                  onSave={onSaveTarget}
                  surface="goals"
                  open={mode === 'goals' && metric === key}
                  returnFocusRef={headerRef}
                  onOpenChange={(open) => {
                    if (!open && mode === 'goals' && metric === key) {
                      setSection('summary')
                      setMode('details')
                    }
                  }}
                />
              ))
            ) : (
              <p>{uiMessage(msgGoalsAreManagedInSettings)}</p>
            )}
          </div>
        </div>
      )}
    </AnalyticsChartPanel>
  )
}
