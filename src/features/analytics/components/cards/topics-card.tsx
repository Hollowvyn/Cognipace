import { displayPercent, displayNumber, message as uiMessage } from '@/lib/i18n'
import {
  msg0,
  msg100,
  msg100Points,
  msg50,
  msgATopicIsNotAnAdditiveContributionToThe,
  msgAdditionalLowEvidenceTopicsQualificationRequires10ValidRatings,
  msgAllAssessmentsUseTheSharedWeightedRubricAgain0,
  msgAllTime,
  msgAsOf,
  msgAtOrAboveTarget,
  msgBelowQualifyingEvidenceGate,
  msgBelowTarget,
  msgCurrentDirectCatalogTopicAssignmentsApplyToRetainedSelected,
  msgDays25b74d,
  msgDetails,
  msgDifficulty2e3033,
  msgEditReviewSuccessGoal,
  msgEveryQualifyingTopicRemainsInSourceOrderUnroundedWeighted,
  msgEvidence,
  msgEvidenceIncludesTheAlphabeticalFirstFiveLowEvidenceTopics,
  msgFallback,
  msgGoalAppliesToRawReviewSuccess,
  msgGoalStatus,
  msgGoodEasyValidRatingsDistinctProblemsEvidence,
  msgInspectTopic,
  msgMethod,
  msgNoQualifyingTopics,
  msgNoReturnedLowEvidenceTopics,
  msgNoTopicsMeetThe10Rating3ProblemEvidence,
  msgOverview,
  msgQualifyingTopics,
  msgRatings,
  msgReviewSuccessGoal,
  msgReviewSuccessGoalsAreManagedInSettings,
  msgReviewSuccessTargetReviewSuccess,
  msgScores,
  msgSelectedPeriodAsOfTimezone,
  msgText3d63ca,
  msgTheReviewSuccessGoalAppliesOnlyToTheRaw,
  msgThrough,
  msgTimezonec8f220,
  msgTopic,
  msgTopicPerformance,
  msgTopicRatings,
  msgTopicSelectedPeriod,
  msgTopicsDetailSection,
  msgTopicsDetails,
  msgTopicsExactValues,
  msgTopicsInspectionPages,
  msgTopicsMethodPages,
  msgTopicsOverview,
  msgTopicsOverview66e395,
  msgTopicsRows,
  msgUnavailable,
  msgWeakestToStrongestFullDirectMemberships,
  msgWeightedPointsWeightedUnits,
  msgWeightedScore100,
  msgWeightedScoreOutOf100WeightedPointsWeightedUnits,
  msgWeightedScoreWeightedPointsWeightedUnitsOnAFixed,
  msgWeightedScoresAcrossAllAssessments,
  msgWeightedTopicsFixed0To100Points,
  msgTopicScoreOutOfMaximum,
} from '@/lib/i18n/messages'

import { displayEnumLabel, displayGrouping } from '@/lib/i18n/enum-labels'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { AnalyticsTargets } from '@/features/settings'
import type {
  AnalyticsTimeFrame,
  AnalyticsViews,
} from '../../api/analytics-contracts'
import { aggregatePerformance } from '../../domain/performance-presentation'
import { getAnalyticsDateKey } from '../../domain/analytics-time'
import {
  AnalyticsCardPager,
  clampAnalyticsPage,
} from '../analytics-card-controls'
import {
  AnalyticsChartPanel,
  type AnalyticsCardGeometry,
} from '../analytics-chart-panel'
import { AnalyticsExactTable } from '../analytics-exact-table'
import { AnalyticsTargetEditor } from '../analytics-target-editor'
import { historicalReportContext } from '../charts/historical-chart-model'
export interface TopicsCardProps {
  view: AnalyticsViews['topicPerformance']
  timeFrame: AnalyticsTimeFrame
  targets: AnalyticsTargets
  onSaveTarget?:
    | ((patch: Partial<AnalyticsTargets>) => Promise<unknown>)
    | undefined
}
type Section = 'scores' | 'ratings' | 'evidence' | 'method'
type Topic = AnalyticsViews['topicPerformance']['rows'][number]
type ExactRow = {
  id: string
  label: string
  values: Record<string, string | number>
}
const difficulties = ['easy', 'medium', 'hard', 'unknown'] as const
const ratings = ['again', 'hard', 'good', 'easy'] as const
const percent = (value: number) => displayPercent(value)
function overviewSize(geometry: AnalyticsCardGeometry, rows: Topic[]) {
  const chars = Math.max(14, Math.floor((geometry.width - 54) / 7))
  const lines = Math.max(
    1,
    ...rows.map((row) => Math.ceil(row.topic.length / chars)),
  )
  return Math.max(
    1,
    Math.min(
      geometry.problemPageSize,
      Math.floor((geometry.bodyHeight - 26) / (lines * 18 + 38)),
    ),
  )
}
export function TopicsCard({
  view,
  timeFrame,
  targets,
  onSaveTarget,
}: TopicsCardProps) {
  const [mode, setMode] = useState<'overview' | 'details' | 'goals'>('overview')
  const [section, setSection] = useState<Section>('scores')
  const key = JSON.stringify([
    timeFrame.asOf,
    timeFrame.timeZone,
    timeFrame.timeZoneFallback,
    timeFrame.requestedDays,
    timeFrame.periodStart,
    timeFrame.periodEnd,
    timeFrame.grouping,
    timeFrame.history,
    view.rows.map((row) => row.id),
    view.lowEvidenceTopics.map((row) => row.topic),
  ])
  const [pagination, setPagination] = useState({
    key,
    rows: 0,
    overview: 0,
    method: 0,
  })
  if (pagination.key !== key)
    setPagination({ key, rows: 0, overview: 0, method: 0 })
  const pages =
    pagination.key === key
      ? pagination
      : { key, rows: 0, overview: 0, method: 0 }
  const setPage = (field: 'rows' | 'overview' | 'method', page: number) =>
    setPagination((current) => ({ ...current, key, [field]: page }))
  const [inspection, setInspection] = useState({
    key,
    index: 0,
    visible: false,
    pinned: false,
    announce: false,
  })
  if (inspection.key !== key)
    setInspection({
      key,
      index: 0,
      visible: false,
      pinned: false,
      announce: false,
    })
  const refs = useRef(new Map<string, HTMLButtonElement>())
  const headerRef = useRef<HTMLButtonElement>(null)
  const goalRef = useRef<HTMLButtonElement>(null)
  const [goalOpen, setGoalOpen] = useState(false)
  const [inspectionPage, setInspectionPage] = useState(0)
  const tooltipId = useId()
  const selected = view.rows[Math.min(inspection.index, view.rows.length - 1)]
  const period = uiMessage(msgThrough, {
    value:
      timeFrame.buckets[0]?.startKey ??
      getAnalyticsDateKey(new Date(timeFrame.periodStart), timeFrame.timeZone),
    value2:
      timeFrame.buckets.at(-1)?.endKey ??
      getAnalyticsDateKey(new Date(timeFrame.asOf), timeFrame.timeZone),
  })
  const context = uiMessage(msgSelectedPeriodAsOfTimezone, {
    historicalReportContext: historicalReportContext(timeFrame),
    period: period,
    asOf: timeFrame.asOf,
    timeZone: timeFrame.timeZone,
    value: timeFrame.timeZoneFallback ? uiMessage(msgFallback) : '',
  })
  useEffect(() => {
    if (!inspection.visible) return
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === 'Escape')
        setInspection((current) => ({
          ...current,
          visible: false,
          pinned: false,
        }))
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [inspection.visible])
  const select = (
    index: number,
    size: number,
    keyboard = false,
    pinned = false,
  ) => {
    const next = Math.max(0, Math.min(index, view.rows.length - 1))
    setPage('overview', Math.floor(next / size))
    if (next !== inspection.index || !inspection.visible) setInspectionPage(0)
    setInspection({
      key,
      index: next,
      visible: true,
      pinned: pinned || keyboard,
      announce: keyboard,
    })
    if (keyboard)
      requestAnimationFrame(() =>
        refs.current.get(view.rows[next]!.id)?.focus(),
      )
  }
  const closeInspection = () =>
    setInspection((current) => ({
      ...current,
      visible: false,
      pinned: false,
      announce: false,
    }))
  const goalStatus = (row: Topic) =>
    row.reviewSuccess < targets.targetReviewSuccess
      ? uiMessage(msgBelowTarget)
      : uiMessage(msgAtOrAboveTarget)
  const methodPages = [
    <div key="rubric" className="cp-topics-copy">
      <p>{uiMessage(msgAllAssessmentsUseTheSharedWeightedRubricAgain0)}</p>
      <p>{uiMessage(msgWeightedScoreWeightedPointsWeightedUnitsOnAFixed)}</p>
    </div>,
    <div key="membership" className="cp-topics-copy">
      <p>
        {uiMessage(
          msgCurrentDirectCatalogTopicAssignmentsApplyToRetainedSelected,
        )}
      </p>
      <p>{uiMessage(msgATopicIsNotAnAdditiveContributionToThe)}</p>
    </div>,
    <div key="ranking" className="cp-topics-copy">
      <p>
        {uiMessage(
          msgEveryQualifyingTopicRemainsInSourceOrderUnroundedWeighted,
        )}
      </p>
      <p>{uiMessage(msgTheReviewSuccessGoalAppliesOnlyToTheRaw)}</p>
    </div>,
    <div key="context" className="cp-topics-copy">
      <p>{context}</p>
      <p>
        {uiMessage(
          msgEvidenceIncludesTheAlphabeticalFirstFiveLowEvidenceTopics,
        )}
      </p>
    </div>,
  ]
  const rows: ExactRow[] =
    section === 'evidence'
      ? view.lowEvidenceTopics.map((row, index) => ({
          id: `low-${index}`,
          label: row.topic,
          values: {
            'Valid ratings': row.validRatings,
            'Distinct problems': row.distinctProblems,
            Evidence: uiMessage(msgBelowQualifyingEvidenceGate),
            'Required valid ratings': 10,
            'Required distinct problems': 3,
            'Additional low-evidence topics': view.additionalLowEvidenceTopics,
            'Qualifying topics': view.rows.length,
            'Stronger qualifying topics': view.strongerQualifyingTopics,
            'Selected period': period,
            'Report as of': timeFrame.asOf,
            Timezone: timeFrame.timeZone,
            'Timezone fallback': String(timeFrame.timeZoneFallback),
            'Period start': timeFrame.periodStart,
            'Period end (exclusive)': timeFrame.periodEnd,
            'Requested range':
              timeFrame.requestedDays === null
                ? uiMessage(msgAllTime)
                : uiMessage(msgDays25b74d, {
                    requestedDays: timeFrame.requestedDays,
                  }),
            Grouping: timeFrame.grouping
              ? displayGrouping(
                  timeFrame.grouping.step,
                  timeFrame.grouping.unit,
                )
              : uiMessage(msgUnavailable),
          },
        }))
      : view.rows.map((row) => {
          const stats = aggregatePerformance(row.ratingCountsByDifficulty)
          return {
            id: row.id,
            label: row.topic,
            values:
              section === 'ratings'
                ? {
                    'Review Success': percent(row.reviewSuccess),
                    'Goal status': goalStatus(row),
                    'Good + Easy': row.goodEasy,
                    'Valid ratings': row.validRatings,
                    'Distinct problems': row.distinctProblems,
                    Evidence: row.evidence,
                    'Target Review Success': percent(
                      targets.targetReviewSuccess,
                    ),
                    'Selected period': period,
                    'Report as of': timeFrame.asOf,
                    Timezone: timeFrame.timeZone,
                    'Timezone fallback': String(timeFrame.timeZoneFallback),
                    'Period start': timeFrame.periodStart,
                    'Period end (exclusive)': timeFrame.periodEnd,
                    'Requested range':
                      timeFrame.requestedDays === null
                        ? uiMessage(msgAllTime)
                        : uiMessage(msgDays25b74d, {
                            requestedDays: timeFrame.requestedDays,
                          }),
                    Grouping: timeFrame.grouping
                      ? displayGrouping(
                          timeFrame.grouping.step,
                          timeFrame.grouping.unit,
                        )
                      : uiMessage(msgUnavailable),
                    ...Object.fromEntries(
                      difficulties.flatMap((d) =>
                        ratings.map((r) => [
                          uiMessage(msgDifficulty2e3033, {
                            capitalize: displayEnumLabel(d),
                            capitalize2: displayEnumLabel(r),
                          }),
                          row.ratingCountsByDifficulty[d][r],
                        ]),
                      ),
                    ),
                    'Raw Review Success': row.reviewSuccess,
                    'Raw target Review Success': targets.targetReviewSuccess,
                  }
                : {
                    'Weighted score':
                      stats.score === null
                        ? uiMessage(msgUnavailable)
                        : uiMessage(msgTopicScoreOutOfMaximum, {
                            score: stats.score,
                            maximum: 100,
                          }),
                    'Weighted points': stats.weightedPoints,
                    'Weighted units': stats.weightedUnits,
                    'Valid ratings': row.validRatings,
                    'Distinct problems': row.distinctProblems,
                    'Unclassified ratings': stats.unclassifiedRatings,
                    Evidence: row.evidence,
                    'Selected period': period,
                    'Report as of': timeFrame.asOf,
                    Timezone: timeFrame.timeZone,
                    'Timezone fallback': String(timeFrame.timeZoneFallback),
                    'Period start': timeFrame.periodStart,
                    'Period end (exclusive)': timeFrame.periodEnd,
                    'Requested range':
                      timeFrame.requestedDays === null
                        ? uiMessage(msgAllTime)
                        : uiMessage(msgDays25b74d, {
                            requestedDays: timeFrame.requestedDays,
                          }),
                    Grouping: timeFrame.grouping
                      ? displayGrouping(
                          timeFrame.grouping.step,
                          timeFrame.grouping.unit,
                        )
                      : uiMessage(msgUnavailable),
                  },
          }
        })
  const label = uiMessage(msgTopicsExactValues, {
    capitalize: displayEnumLabel(section),
  })
  const fields = Object.keys(rows[0]?.values ?? {}).map((key) => ({
    key,
    label: key,
    value: (row: ExactRow) => row.values[key],
  }))
  const changeMode = () => {
    closeInspection()
    setMode(mode === 'overview' ? 'details' : 'overview')
  }
  return (
    <div
      className="cp-topics-card-scope"
      style={{ minWidth: 0 }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          closeInspection()
      }}
    >
      <AnalyticsChartPanel
        compact
        historical
        className="cp-topics-card"
        id="analytics-topics"
        title={uiMessage(msgTopicPerformance)}
        description={uiMessage(msgWeightedScoresAcrossAllAssessments)}
        mode={mode}
        headerAction={
          <Button
            ref={headerRef}
            className="cp-analytics-card-control"
            size="sm"
            variant="ghost"
            aria-label={
              mode === 'overview'
                ? uiMessage(msgTopicsDetails)
                : uiMessage(msgTopicsOverview)
            }
            onClick={changeMode}
          >
            {mode === 'overview'
              ? uiMessage(msgDetails)
              : uiMessage(msgOverview)}
          </Button>
        }
        hero={
          <div className="cp-topics-hero">
            <strong>
              {uiMessageParts(msgQualifyingTopics, {
                length: view.rows.length,
              })}
            </strong>
            <span>{uiMessage(msgWeakestToStrongestFullDirectMemberships)}</span>
          </div>
        }
        footer={(geometry) =>
          mode === 'overview' && inspection.visible ? (
            <AnalyticsCardPager
              key="inspection"
              label={uiMessage(msgTopicsInspectionPages)}
              page={inspectionPage}
              pageSize={1}
              rowCount={3}
              onPageChange={setInspectionPage}
            />
          ) : mode === 'overview' ? (
            <AnalyticsCardPager
              key="overview"
              label={uiMessage(msgTopicsOverview66e395)}
              page={pages.overview}
              pageSize={overviewSize(geometry, view.rows)}
              rowCount={view.rows.length}
              onPageChange={(page) => {
                setPage('overview', page)
                closeInspection()
              }}
            />
          ) : mode === 'goals' ? (
            <span>{uiMessage(msgGoalAppliesToRawReviewSuccess)}</span>
          ) : (
            <AnalyticsCardPager
              label={
                section === 'method'
                  ? uiMessage(msgTopicsMethodPages)
                  : uiMessage(msgTopicsRows)
              }
              page={section === 'method' ? pages.method : pages.rows}
              pageSize={1}
              rowCount={section === 'method' ? methodPages.length : rows.length}
              onPageChange={(page) =>
                setPage(section === 'method' ? 'method' : 'rows', page)
              }
            />
          )
        }
      >
        {(geometry) => {
          const size = overviewSize(geometry, view.rows),
            start =
              clampAnalyticsPage(pages.overview, view.rows.length, size) * size
          return (
            <div className="cp-topics-content">
              {mode === 'overview' ? (
                <>
                  {view.rows.length ? (
                    <div
                      className="cp-topics-plot"
                      aria-label={uiMessage(msgWeightedTopicsFixed0To100Points)}
                    >
                      <div className="cp-topics-axis">
                        <span>{uiMessage(msg0)}</span>
                        <span>{uiMessage(msg50)}</span>
                        <span>{uiMessage(msg100Points)}</span>
                      </div>
                      {view.rows
                        .slice(start, start + size)
                        .map((row, offset) => {
                          const index = start + offset,
                            stats = aggregatePerformance(
                              row.ratingCountsByDifficulty,
                            )
                          return (
                            <button
                              key={row.id}
                              ref={(element) => {
                                if (element) refs.current.set(row.id, element)
                                else refs.current.delete(row.id)
                              }}
                              type="button"
                              className="cp-topic-mark"
                              aria-label={uiMessage(msgInspectTopic, {
                                topic: row.topic,
                              })}
                              aria-describedby={
                                inspection.visible && inspection.index === index
                                  ? tooltipId
                                  : undefined
                              }
                              tabIndex={
                                inspection.index >= start &&
                                inspection.index < start + size
                                  ? index === inspection.index
                                    ? 0
                                    : -1
                                  : offset === 0
                                    ? 0
                                    : -1
                              }
                              onFocus={() => select(index, size, true)}
                              onBlur={(event) => {
                                if (
                                  !event.relatedTarget ||
                                  !(
                                    event.relatedTarget instanceof HTMLElement
                                  ) ||
                                  !event.currentTarget
                                    .closest('.cp-topics-card')
                                    ?.contains(event.relatedTarget)
                                )
                                  closeInspection()
                              }}
                              onPointerMove={() => {
                                if (!inspection.pinned) select(index, size)
                              }}
                              onPointerDown={(event) => {
                                event.currentTarget.focus()
                                select(index, size, false, true)
                              }}
                              onPointerLeave={() => {
                                if (!inspection.pinned) closeInspection()
                              }}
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
                                if (event.key === 'Escape') {
                                  closeInspection()
                                  return
                                }
                                select(
                                  event.key === 'Home'
                                    ? 0
                                    : event.key === 'End'
                                      ? view.rows.length - 1
                                      : index +
                                        (event.key === 'ArrowLeft'
                                          ? -1
                                          : event.key === 'ArrowRight'
                                            ? 1
                                            : 0),
                                  size,
                                  true,
                                )
                              }}
                            >
                              <span className="cp-topic-name">
                                <bdi>{row.topic}</bdi>
                              </span>
                              <span className="cp-topic-bar-row">
                                <span className="cp-topic-track">
                                  <span
                                    className="cp-topic-bar"
                                    data-weighted-score={stats.score}
                                    style={{ width: `${stats.score ?? 0}%` }}
                                  />
                                </span>
                                <span>
                                  {uiMessageParts(msg100, {
                                    value:
                                      stats.score === null ||
                                      stats.score === undefined
                                        ? '—'
                                        : displayNumber(stats.score, {
                                            minimumFractionDigits: 1,
                                            maximumFractionDigits: 1,
                                          }),
                                  })}
                                </span>
                              </span>
                            </button>
                          )
                        })}
                    </div>
                  ) : (
                    <p>
                      {uiMessage(msgNoTopicsMeetThe10Rating3ProblemEvidence)}
                    </p>
                  )}
                  {inspection.visible && selected ? (
                    <div
                      id={tooltipId}
                      role="tooltip"
                      className="cp-topic-tooltip"
                    >
                      {inspectionPage === 0 ? (
                        <>
                          <strong>
                            <bdi>{selected.topic}</bdi>
                          </strong>
                          <p>
                            {uiMessageParts(msgWeightedScore100, {
                              score: aggregatePerformance(
                                selected.ratingCountsByDifficulty,
                              ).score,
                            })}
                          </p>
                          <p>
                            {uiMessageParts(msgWeightedPointsWeightedUnits, {
                              weightedPoints: aggregatePerformance(
                                selected.ratingCountsByDifficulty,
                              ).weightedPoints,
                              weightedUnits: aggregatePerformance(
                                selected.ratingCountsByDifficulty,
                              ).weightedUnits,
                            })}
                          </p>
                        </>
                      ) : inspectionPage === 1 ? (
                        <>
                          <strong>
                            {uiMessageParts(msgTopicRatings, {
                              value: inspection.index + 1,
                            })}
                          </strong>
                          <p>
                            {uiMessageParts(
                              msgReviewSuccessTargetReviewSuccess,
                              {
                                number: displayPercent(selected.reviewSuccess, {
                                  maximumFractionDigits: 1,
                                }),
                                percent: percent(targets.targetReviewSuccess),
                              },
                            )}
                          </p>
                          <p>
                            {uiMessageParts(msgGoalStatus, {
                              goalStatus: goalStatus(selected),
                            })}
                          </p>
                          <p>
                            {uiMessageParts(
                              msgGoodEasyValidRatingsDistinctProblemsEvidence,
                              {
                                goodEasy: selected.goodEasy,
                                validRatings: selected.validRatings,
                                distinctProblems: selected.distinctProblems,
                                evidence: selected.evidence,
                              },
                            )}
                          </p>
                        </>
                      ) : (
                        <>
                          <strong>
                            {uiMessageParts(msgTopicSelectedPeriod, {
                              value: inspection.index + 1,
                            })}
                          </strong>
                          <p>
                            {uiMessageParts(msgText3d63ca, {
                              period: period,
                              value:
                                timeFrame.requestedDays === null
                                  ? uiMessage(msgAllTime)
                                  : uiMessage(msgDays25b74d, {
                                      requestedDays: timeFrame.requestedDays,
                                    }),
                            })}
                          </p>
                          <p>
                            {uiMessageParts(msgAsOf, { asOf: timeFrame.asOf })}
                          </p>
                          <p>
                            {uiMessageParts(msgTimezonec8f220, {
                              timeZone: timeFrame.timeZone,
                              value: timeFrame.timeZoneFallback
                                ? uiMessage(msgFallback)
                                : '',
                            })}
                          </p>
                        </>
                      )}
                    </div>
                  ) : null}
                  <span aria-live="polite" className="sr-only" role="status">
                    <bdi>
                      {inspection.announce && inspection.visible && selected
                        ? uiMessage(
                            msgWeightedScoreOutOf100WeightedPointsWeightedUnits,
                            {
                              topic: selected.topic,
                              score: aggregatePerformance(
                                selected.ratingCountsByDifficulty,
                              ).score,
                              weightedPoints: aggregatePerformance(
                                selected.ratingCountsByDifficulty,
                              ).weightedPoints,
                              weightedUnits: aggregatePerformance(
                                selected.ratingCountsByDifficulty,
                              ).weightedUnits,
                              percent: percent(selected.reviewSuccess),
                              percent2: percent(targets.targetReviewSuccess),
                              goalStatus: goalStatus(selected),
                              goodEasy: selected.goodEasy,
                              validRatings: selected.validRatings,
                              distinctProblems: selected.distinctProblems,
                              evidence: selected.evidence,
                              period: period,
                              asOf: timeFrame.asOf,
                              timeZone: timeFrame.timeZone,
                            },
                          )
                        : ''}
                    </bdi>
                  </span>
                </>
              ) : mode !== 'goals' ? (
                <>
                  <select
                    className="cp-analytics-adapter-select"
                    aria-label={uiMessage(msgTopicsDetailSection)}
                    value={section}
                    onChange={(event) => {
                      if (event.target.value === section) return
                      setSection(event.target.value as Section)
                      setPage('rows', 0)
                      setPage('method', 0)
                    }}
                  >
                    <option value="scores">{uiMessage(msgScores)}</option>
                    <option value="ratings">{uiMessage(msgRatings)}</option>
                    <option value="evidence">{uiMessage(msgEvidence)}</option>
                    <option value="method">{uiMessage(msgMethod)}</option>
                  </select>
                  {section === 'ratings' ? (
                    <Button
                      ref={goalRef}
                      className="cp-analytics-card-control cp-topics-goal-trigger"
                      size="sm"
                      variant="ghost"
                      aria-label={uiMessage(msgEditReviewSuccessGoal)}
                      onClick={() => {
                        setGoalOpen(true)
                        setMode('goals')
                      }}
                    >
                      {uiMessageParts(msgReviewSuccessGoal, {
                        percent: percent(targets.targetReviewSuccess),
                      })}
                    </Button>
                  ) : null}
                  {section === 'evidence' ? (
                    <p>
                      {uiMessageParts(
                        msgAdditionalLowEvidenceTopicsQualificationRequires10ValidRatings,
                        {
                          additionalLowEvidenceTopics:
                            view.additionalLowEvidenceTopics,
                        },
                      )}
                    </p>
                  ) : null}
                  {section === 'method' ? (
                    methodPages[Math.min(pages.method, methodPages.length - 1)]
                  ) : (
                    <AnalyticsExactTable
                      key={section}
                      label={label}
                      rows={rows}
                      rowKey={(row) => row.id}
                      rowLabel={(row) => row.label}
                      rowLabelHeading={uiMessage(msgTopic)}
                      fields={fields}
                      width={geometry.width}
                      page={pages.rows}
                      pageSize={1}
                      onPageChange={(page) => setPage('rows', page)}
                      resetKey={`${key}:${section}`}
                      emptyMessage={
                        section === 'evidence'
                          ? uiMessage(msgNoReturnedLowEvidenceTopics)
                          : uiMessage(msgNoQualifyingTopics)
                      }
                    />
                  )}
                </>
              ) : null}
              <div className="cp-topics-goals" hidden={mode !== 'goals'}>
                {onSaveTarget ? (
                  <AnalyticsTargetEditor
                    targets={targets}
                    metric="reviewSuccess"
                    onSave={onSaveTarget}
                    surface="goals"
                    open={goalOpen && mode === 'goals'}
                    returnFocusRef={goalRef.current ? goalRef : headerRef}
                    onOpenChange={(open) => {
                      setGoalOpen(open)
                      if (!open && mode === 'goals') setMode('details')
                    }}
                  />
                ) : (
                  <p>{uiMessage(msgReviewSuccessGoalsAreManagedInSettings)}</p>
                )}
              </div>
            </div>
          )
        }}
      </AnalyticsChartPanel>
    </div>
  )
}
