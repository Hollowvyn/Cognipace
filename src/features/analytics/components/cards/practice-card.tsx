import { message as uiMessage, displayPercent } from '@/lib/i18n'
import {
  msgAssociationNotCausationCompletedReviewsUseThePracticeSource,
  msgBucket,
  msgChallengingReviews,
  msgComparison,
  msgCountRatingShares,
  msgCounte85784,
  msgCounts,
  msgDetails,
  msgEquivalentPriorPeriodWithSufficientEvidence,
  msgEvidence,
  msgExactValues,
  msgFullHeightNeutralStripesMeanUnavailableCompositionOrNo,
  msgGoalDoesNotMoveEitherAxis,
  msgGoals,
  msgGoalsAreManagedInSettings,
  msgHardAgain,
  msgHardAgainComparisonRequiresSupportedEquivalentPriorEvidenceAll,
  msgInProgress,
  msgInsufficientComparableEvidence,
  msgIntervals,
  msgMethod,
  msgNoCompletedReviewsOrValidRatingsAreAvailableIn,
  msgNoPreviousPeriodForAllTime,
  msgOutcomes,
  msgOverview,
  msgPopulation,
  msgPp,
  msgPractice,
  msgPracticeAndRatingsHaveIndependentSelectedHistoryReadinessEvery,
  msgPracticeDetailSection,
  msgPracticeDetails,
  msgPracticeExactValues,
  msgPracticeMethodPages,
  msgPracticeOverview,
  msgPracticeRows,
  msgRatingMixAndCompletedReviews,
  msgRatingSharesUseOnlyTheRatingsSourceEasyGood,
  msgRatings,
  msgReviews8c5aa7,
  msgShare44370e,
  msgSourceField,
  msgTargetReviewSuccessa8c238,
  msgTextb721e4,
  msgTextca0511,
  msgTheExactIntervalUnionMatchesIDStartAndEnd,
  msgUnavailable,
  msgCountWithPercent,
  msgCountRatio,
} from '@/lib/i18n/messages'
import { displayEnumLabel } from '@/lib/i18n/enum-labels'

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
import {
  PracticeRatingsLegend,
  PracticeRatingsPlot,
} from '../practice-ratings-view'
import { buildPracticeRatingsRows } from '../practice-ratings-model'
import {
  formatHistoricalBucket,
  historicalIntervalContext,
  historicalReportContext,
} from '../charts/historical-chart-model'
import { formatPercent } from '../charts/chart-shared'
export interface PracticeCardProps {
  view: AnalyticsViews['practiceRhythm']
  ratingsView: AnalyticsViews['ratingsMix']
  timeFrame?: HistoricalChartTimeFrame | undefined
  targets: AnalyticsTargets
  onSaveTarget?:
    | ((patch: Partial<AnalyticsTargets>) => Promise<unknown>)
    | undefined
  practiceReadiness?: AnalyticsReadiness | undefined
  ratingsReadiness?: AnalyticsReadiness | undefined
}
type Section =
  | 'ratings'
  | 'intervals'
  | 'comparison'
  | 'evidence'
  | 'goals'
  | 'method'
type ExactRow = { id: string; label: string; values: Record<string, ReactNode> }
const exactPercent = (value: number | null | undefined) =>
  value === null || value === undefined
    ? uiMessage(msgUnavailable)
    : displayPercent(value)
const pageSize = (geometry: AnalyticsCardGeometry) =>
  Math.min(geometry.tablePageSize, geometry.width >= 480 ? 2 : 1)
const categories = ['easy', 'good', 'hard', 'again'] as const
export function PracticeCard({
  view,
  ratingsView,
  timeFrame,
  targets,
  onSaveTarget,
  practiceReadiness,
  ratingsReadiness,
}: PracticeCardProps) {
  const [mode, setMode] = useState<'overview' | 'details' | 'goals'>('overview')
  const [section, setSection] = useState<Section>('ratings')
  const [showReviews, setShowReviews] = useState(true)
  const [pagination, setPagination] = useState({ key: '', page: 0, method: 0 })
  const [legendHeight, setLegendHeight] = useState(0)
  const headerRef = useRef<HTMLButtonElement>(null)
  const legendRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const legend = legendRef.current
    if (mode !== 'overview' || !legend || typeof ResizeObserver === 'undefined')
      return
    const observer = new ResizeObserver((entries) => {
      const entry = entries.find((candidate) => candidate.target === legend)
      if (entry && entry.contentRect.height > 0)
        setLegendHeight(entry.contentRect.height)
    })
    observer.observe(legend)
    return () => observer.disconnect()
  }, [mode])
  const rows = buildPracticeRatingsRows(view.rows, ratingsView.rows)
  const completed = view.rows.reduce(
    (sum, row) => sum + row.completedReviews,
    0,
  )
  const share = ratingsView.selectedValidRatings
    ? ratingsView.selectedHardAgain / ratingsView.selectedValidRatings
    : null
  const comparison = ratingsView.comparison
  const priorSupported =
    comparison.previousHardAgainShare !== null &&
    comparison.difference !== null &&
    comparison.direction !== null
  const resetKey = `${timeFrame?.asOf}:${timeFrame?.requestedDays}:${timeFrame?.timeZone}:${timeFrame?.grouping?.unit}:${timeFrame?.grouping?.step}:${section}:${rows.map((row) => row.id).join('|')}`
  if (pagination.key !== resetKey)
    setPagination({ key: resetKey, page: 0, method: 0 })
  const page = pagination.key === resetKey ? pagination.page : 0
  const setPage = (page: number) =>
    setPagination((current) => ({ ...current, key: resetKey, page }))
  const methodPage = pagination.key === resetKey ? pagination.method : 0
  const setMethodPage = (method: number) =>
    setPagination((current) => ({ ...current, key: resetKey, method }))
  let exactRows: ExactRow[]
  if (section === 'ratings')
    exactRows = categories.map((key) => {
      const count = ratingsView.rows.reduce((sum, row) => sum + row[key], 0)
      return {
        id: key,
        label: displayEnumLabel(key),
        values: {
          Count: count,
          Share: exactPercent(
            ratingsView.selectedValidRatings
              ? count / ratingsView.selectedValidRatings
              : null,
          ),
          'Valid ratings': ratingsView.selectedValidRatings,
          'Selected Hard + Again': ratingsView.selectedHardAgain,
          'Selected challenging share': exactPercent(share),
        },
      }
    })
  else if (section === 'comparison')
    exactRows = [
      {
        id: 'comparison',
        label: uiMessage(msgHardAgain),
        values: {
          'Selected count': ratingsView.selectedHardAgain,
          'Selected valid ratings': ratingsView.selectedValidRatings,
          'Selected share': exactPercent(share),
          'Prior share': priorSupported
            ? exactPercent(comparison.previousHardAgainShare)
            : uiMessage(msgUnavailable),
          'Prior valid ratings': priorSupported
            ? comparison.previousValidRatings
            : uiMessage(msgUnavailable),
          Direction: priorSupported
            ? displayEnumLabel(comparison.direction)
            : uiMessage(msgUnavailable),
          Difference: priorSupported
            ? uiMessage(msgPp, {
                value: comparison.difference! >= 0 ? '+' : '',
                value2: comparison.difference! * 100,
              })
            : uiMessage(msgUnavailable),
          'Comparison support': priorSupported
            ? uiMessage(msgEquivalentPriorPeriodWithSufficientEvidence)
            : timeFrame?.requestedDays === null
              ? uiMessage(msgNoPreviousPeriodForAllTime)
              : uiMessage(msgInsufficientComparableEvidence),
          'Period context': historicalReportContext(timeFrame),
        },
      },
    ]
  else if (section === 'evidence')
    exactRows = [
      [uiMessage(msgPractice), practiceReadiness] as const,
      [uiMessage(msgRatings), ratingsReadiness] as const,
    ].flatMap(([name, readiness]) =>
      Object.entries(
        readiness ?? {
          status: 'Readiness unavailable',
        },
      ).map(([key, value]) => ({
        id: `${name}:${key}`,
        label: uiMessage(msgTextca0511, { name: name, key: key }),
        values: {
          Value:
            typeof value === 'object' ? JSON.stringify(value) : String(value),
        },
      })),
    )
  else
    exactRows = rows.map((row) => ({
      id: row.id,
      label: uiMessage(msgTextb721e4, {
        historicalBucket: formatHistoricalBucket(row, timeFrame),
        value: row.isPartial ? uiMessage(msgInProgress) : '',
      }),
      values: {
        'Completed reviews': row.completedReviews ?? uiMessage(msgUnavailable),
        ...Object.fromEntries(
          categories.map((key) => [
            displayEnumLabel(key),
            row.ratings
              ? uiMessage(msgCountWithPercent, {
                  count: row.ratings[key],
                  percent: exactPercent(
                    row.ratings.validRatings
                      ? row.ratings[`${key}Share`]
                      : null,
                  ),
                })
              : uiMessage(msgUnavailable),
          ]),
        ),
        'Good + Easy': row.practice
          ? uiMessage(msgCountRatio, {
              numerator: row.practice.goodEasy,
              denominator: row.practice.validRatings,
            })
          : uiMessage(msgUnavailable),
        'Review Success': exactPercent(row.practice?.reviewSuccess),
        'Target Review Success': exactPercent(targets.targetReviewSuccess),
        'Valid ratings': row.ratings?.validRatings ?? uiMessage(msgUnavailable),
        'Challenging reviews':
          row.ratings?.challengingReviews ?? uiMessage(msgUnavailable),
        'Practice evidence':
          row.practice?.evidence ?? uiMessage(msgUnavailable),
        'Ratings evidence': row.ratings?.evidence ?? uiMessage(msgUnavailable),
        'Period context': historicalIntervalContext(row, timeFrame),
        ID: row.id,
        'Practice ID': row.practice?.id ?? uiMessage(msgUnavailable),
        'Ratings ID': row.ratings?.id ?? uiMessage(msgUnavailable),
        Start: row.bucketStart,
        End: row.bucketEnd,
        Partial: String(row.isPartial),
        'Practice partial': row.practice
          ? String(row.practice.isPartial)
          : uiMessage(msgUnavailable),
        'Ratings partial': row.ratings
          ? String(row.ratings.isPartial)
          : uiMessage(msgUnavailable),
        'Practice valid ratings':
          row.practice?.validRatings ?? uiMessage(msgUnavailable),
        'Practice Good + Easy':
          row.practice?.goodEasy ?? uiMessage(msgUnavailable),
        ...Object.fromEntries(
          categories.flatMap((key) => [
            [
              uiMessage(msgCounte85784, { key: key }),
              row.ratings?.[key] ?? uiMessage(msgUnavailable),
            ],
            [
              uiMessage(msgShare44370e, { key: key }),
              row.ratings?.[`${key}Share`] ?? uiMessage(msgUnavailable),
            ],
          ]),
        ),
        'Report as of': timeFrame?.asOf ?? uiMessage(msgUnavailable),
        Timezone: timeFrame?.timeZone ?? uiMessage(msgUnavailable),
      },
    }))
  const fields = Object.keys(exactRows[0]?.values ?? {}).map((label) => ({
    key: label,
    label,
    value: (row: ExactRow) => row.values[label],
  }))
  const methodPages = [
    <div key="association" className="cp-practice-method">
      <p>
        {uiMessage(
          msgAssociationNotCausationCompletedReviewsUseThePracticeSource,
        )}
      </p>
      <p>{uiMessage(msgRatingSharesUseOnlyTheRatingsSourceEasyGood)}</p>
    </div>,
    <div key="missing" className="cp-practice-method">
      <p>{uiMessage(msgTheExactIntervalUnionMatchesIDStartAndEnd)}</p>
      <p>
        {uiMessage(msgFullHeightNeutralStripesMeanUnavailableCompositionOrNo)}
      </p>
    </div>,
    <div key="readiness" className="cp-practice-method">
      <p>
        {uiMessage(
          msgPracticeAndRatingsHaveIndependentSelectedHistoryReadinessEvery,
        )}
      </p>
      <p>
        {uiMessageParts(
          msgHardAgainComparisonRequiresSupportedEquivalentPriorEvidenceAll,
          { historicalReportContext: historicalReportContext(timeFrame) },
        )}
      </p>
    </div>,
  ]
  const isTable = !['method', 'goals'].includes(section)
  const tableLabel = uiMessage(msgPracticeExactValues, {
    value: displayEnumLabel(section),
  })
  return (
    <AnalyticsChartPanel
      compact
      historical
      className="cp-historical-view cp-historical-practice-ratings cp-practice-card"
      id="analytics-practice"
      title={uiMessage(msgPractice)}
      description={uiMessage(msgRatingMixAndCompletedReviews)}
      mode={mode}
      headerAction={
        <Button
          ref={headerRef}
          className="cp-analytics-card-control"
          size="sm"
          variant="ghost"
          aria-label={
            mode === 'overview'
              ? uiMessage(msgPracticeDetails)
              : uiMessage(msgPracticeOverview)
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
        <div className="cp-practice-hero">
          <strong>
            {uiMessageParts(msgReviews8c5aa7, { completed: completed })}
          </strong>
          <span>
            {uiMessageParts(msgChallengingReviews, {
              selectedHardAgain: ratingsView.selectedHardAgain,
              selectedValidRatings: ratingsView.selectedValidRatings,
              percent: formatPercent(share),
            })}
          </span>
        </div>
      }
      footer={(geometry) =>
        mode === 'overview' ? (
          <>
            <span>{uiMessage(msgCountRatingShares)}</span>
            <Button
              className="cp-analytics-card-control"
              size="sm"
              variant="ghost"
              onClick={() => {
                setSection('goals')
                setMode('goals')
              }}
            >
              {uiMessageParts(msgTargetReviewSuccessa8c238, {
                percent: formatPercent(targets.targetReviewSuccess),
              })}
            </Button>
          </>
        ) : section === 'method' ? (
          <AnalyticsCardPager
            label={uiMessage(msgPracticeMethodPages)}
            page={methodPage}
            pageSize={1}
            rowCount={methodPages.length}
            onPageChange={setMethodPage}
          />
        ) : isTable ? (
          <AnalyticsCardPager
            label={uiMessage(msgPracticeRows)}
            page={page}
            pageSize={pageSize(geometry)}
            rowCount={exactRows.length}
            onPageChange={setPage}
          />
        ) : (
          <span>{uiMessage(msgGoalDoesNotMoveEitherAxis)}</span>
        )
      }
    >
      {(geometry) => (
        <div className="cp-practice-content">
          {mode === 'overview' ? (
            <>
              {rows.length ? (
                <PracticeRatingsPlot
                  view={{
                    ...view,
                    targetReviewSuccess: targets.targetReviewSuccess,
                  }}
                  ratingsView={ratingsView}
                  timeFrame={timeFrame}
                  showReviews={showReviews}
                  compact={{
                    height: Math.max(
                      0,
                      geometry.bodyHeight -
                        (legendHeight ||
                          (geometry.width >= 480
                            ? 38
                            : geometry.width >= 360
                              ? 54
                              : 74)) -
                        8,
                    ),
                    showGroupingLabel: false,
                  }}
                />
              ) : (
                <p>
                  {uiMessage(msgNoCompletedReviewsOrValidRatingsAreAvailableIn)}
                </p>
              )}
              <div className="cp-practice-legend" ref={legendRef}>
                <PracticeRatingsLegend
                  compactFriendly
                  showReviews={showReviews}
                  onToggle={() => setShowReviews((current) => !current)}
                />
              </div>
            </>
          ) : (
            <>
              <select
                className="cp-analytics-adapter-select"
                aria-label={uiMessage(msgPracticeDetailSection)}
                value={section}
                onChange={(event) => {
                  const next = event.target.value as Section
                  setSection(next)
                  setMode(next === 'goals' ? 'goals' : 'details')
                  setMethodPage(0)
                }}
              >
                <option value="ratings">{uiMessage(msgRatings)}</option>
                <option value="intervals">{uiMessage(msgIntervals)}</option>
                <option value="comparison">{uiMessage(msgComparison)}</option>
                <option value="evidence">{uiMessage(msgEvidence)}</option>
                <option value="goals">{uiMessage(msgGoals)}</option>
                <option value="method">{uiMessage(msgMethod)}</option>
              </select>
              {isTable ? (
                <AnalyticsExactTable
                  label={tableLabel}
                  rows={exactRows}
                  rowKey={(row) => row.id}
                  rowLabel={(row) => row.label}
                  rowLabelHeading={
                    section === 'intervals'
                      ? uiMessage(msgBucket)
                      : section === 'evidence'
                        ? uiMessage(msgSourceField)
                        : uiMessage(msgPopulation)
                  }
                  fields={fields}
                  groups={
                    section === 'intervals'
                      ? [
                          {
                            key: 'ratings',
                            label: uiMessage(msgRatings),
                            fieldKeys: [
                              'Easy',
                              'Good',
                              'Hard',
                              'Again',
                              'Valid ratings',
                              'Challenging reviews',
                            ],
                          },
                          {
                            key: 'counts',
                            label: uiMessage(msgCounts),
                            fieldKeys: [
                              'Completed reviews',
                              'Practice valid ratings',
                              'Practice Good + Easy',
                            ],
                          },
                          {
                            key: 'outcomes',
                            label: uiMessage(msgOutcomes),
                            fieldKeys: [
                              'Good + Easy',
                              'Review Success',
                              'Target Review Success',
                            ],
                          },
                          {
                            key: 'evidence',
                            label: uiMessage(msgEvidence),
                            fieldKeys: [
                              'Practice evidence',
                              'Ratings evidence',
                              'Period context',
                              'ID',
                              'Practice ID',
                              'Ratings ID',
                              'Start',
                              'End',
                              'Partial',
                              'Practice partial',
                              'Ratings partial',
                              'Report as of',
                              'Timezone',
                            ],
                          },
                        ]
                      : [
                          {
                            key: 'values',
                            label: uiMessage(msgExactValues),
                            fieldKeys: fields.map((field) => field.key),
                          },
                        ]
                  }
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
          <div className="cp-practice-goals" hidden={mode !== 'goals'}>
            {onSaveTarget ? (
              <AnalyticsTargetEditor
                targets={targets}
                metric="reviewSuccess"
                onSave={onSaveTarget}
                surface="goals"
                open={mode === 'goals'}
                returnFocusRef={headerRef}
                onOpenChange={(open) => {
                  if (!open && mode === 'goals') {
                    setSection('ratings')
                    setMode('details')
                  }
                }}
              />
            ) : (
              <p>{uiMessage(msgGoalsAreManagedInSettings)}</p>
            )}
          </div>
        </div>
      )}
    </AnalyticsChartPanel>
  )
}
