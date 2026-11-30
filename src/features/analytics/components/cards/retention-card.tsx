import { message as uiMessage } from '@/lib/i18n'
import {
  msgActiveNonSuspendedReviewedProblemsWithCurrentFSRSData,
  msgAll,
  msgAllEligibleReviewedProblems,
  msgAllTime,
  msgArrowsHomeAndEndRevealQuestionsEnterOrSpace,
  msgArrowsHomeEndRevealEnterSpacePinsEscapeCancels,
  msgBelowTarget,
  msgChoose04119a,
  msgChoose78b7c9,
  msgClose,
  msgCloseMemoryDetails,
  msgCloseNearbyMemories,
  msgCurrentFSRSMemoryLandscape,
  msgCurrentStateAsOf,
  msgDays25b74d,
  msgDetails,
  msgDifficultyIsNumericFSRSDifficultyIndependentOfProblemClassification,
  msgDoubleClickResetsTheFullViewAndKeepsThe,
  msgDragABoxToMagnifyShiftDragOrThe,
  msgDragABoxToMagnifyShiftDragOrThefb262c,
  msgEligible,
  msgEstimatedRecallNowIsAnFSRSModelEstimateNot,
  msgEstimatedRecallTotalDurability,
  msgEveryEligibleQuestionUsesExactLogDurationAndLinear,
  msgFSRSDifficulty,
  msgFSRSSchedulingTarget,
  msgFSRSTarget7dDurabilityReference,
  msgFallback,
  msgGrouping,
  msgInViewMatchingEligibleDragBoxShiftDragPan,
  msgMatchingInViewStatusTotalsAndFittedDomainsAlways,
  msgMemoryDetails,
  msgMemoryDurabilityIsTheFromTheLatestReviewUntil,
  msgMethod,
  msgModelEstimatedRecallNowAndTotalModeledDurabilityFrom,
  msgModelEstimatedRecallTotalDurability,
  msgNearbyMemories,
  msgNearbyMemories2bd676,
  msgNoActiveReviewedProblemsHaveEnoughCurrentFSRSData,
  msgNoEligibleCurrentFSRSProblems,
  msgNoReviewedProblemsAreBelowTheFSRSSchedulingTarget,
  msgOnTargetNowMeansEstimatedRecallAtOrAbove,
  msgOpenPinnedMemory,
  msgOverview,
  msgPinnedMemoryFields,
  msgProblem,
  msgProblems8e6b86,
  msgRank,
  msgRankeb060c,
  msgRecall,
  msgRegion,
  msgReportContextCurrentRetentionIsIndependentOfHistoricalRange,
  msgRetentionCandidates,
  msgRetentionMap,
  msgRetentionMapDetailSection,
  msgRetentionMapDetails,
  msgRetentionMapFilter,
  msgRetentionMapOverview,
  msgRetentionMapScopeAndControls,
  msgRetentionMapStatusCounts,
  msgRetentionMethodPages,
  msgRetentionProblems,
  msgRetentionProblemse023b6,
  msgRetentionSummaryPages,
  msgRetentionSummaryStatusCounts,
  msgReturnToMap,
  msgSchedule,
  msgScopeAllEligibleCurrentActiveNonSuspendedReviewedQuestions,
  msgSelectedReportRange,
  msgState,
  msgSummary,
  msgText9fdb19,
  msgTheVerticalReferenceIs7TotalModeledDaysFull,
  msgTheWatchBandSpans10PercentagePointsBelowTarget,
  msgThrough0bc3cd,
  msgTimezone,
  msgTotalModeledInterval,
  msgUnavailable,
  msgUseTheZoomButtonsForTheMapWheelAnd,
} from '@/lib/i18n/messages'

import { displayGrouping } from '@/lib/i18n/enum-labels'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { RetentionMapControls } from '../retention-map-controls'
import { useEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { createLeetCodeProblemUrl } from '@/lib/leetcode'

import type {
  AnalyticsTimeFrame,
  AnalyticsViews,
} from '../../api/analytics-contracts'
import {
  AnalyticsCardControls,
  AnalyticsCardPager,
  clampAnalyticsPage,
} from '../analytics-card-controls'
import {
  AnalyticsChartPanel,
  type AnalyticsCardGeometry,
} from '../analytics-chart-panel'
import { AnalyticsExactTable } from '../analytics-exact-table'
import { formatCount, formatPercent } from '../charts/chart-shared'
import { retentionProblemFields } from '../current-state-views'
import {
  RetentionMapCanvas,
  useRetentionMapController,
} from '../retention-map-chart'
import {
  formatDuration,
  statusColor,
  statusLabel,
  type RetentionRow,
} from '../retention-map-model'

export interface RetentionCardProps {
  view: AnalyticsViews['retentionMap']
  timeFrame: AnalyticsTimeFrame
}

type DetailSection = 'summary' | 'problems' | 'method'
type FieldGroup = 'recall' | 'schedule' | 'state'
const fieldGroups = [
  {
    key: 'recall',
    label: uiMessage(msgRecall),
    fieldKeys: ['status', 'recall', 'target', 'gap'],
  },
  {
    key: 'schedule',
    label: uiMessage(msgSchedule),
    fieldKeys: ['durability', 'review', 'due'],
  },
  {
    key: 'state',
    label: uiMessage(msgState),
    fieldKeys: ['difficulty', 'lapses', 'rank', 'region'],
  },
] as const

function problemPageSize(
  geometry: AnalyticsCardGeometry,
  rows: RetentionRow[],
  extra = 0,
) {
  // Full titles remain evidence. Reserve lines instead of clipping or scrolling.
  const charactersPerLine = Math.max(14, Math.floor((geometry.width - 24) / 7))
  const longestLines = Math.max(
    1,
    ...rows.map((row) => Math.ceil(row.title.length / charactersPerLine)),
  )
  return Math.max(
    1,
    Math.min(
      geometry.problemPageSize,
      Math.floor(
        (geometry.bodyHeight - (extra ? 48 : 100)) /
          (22 * longestLines + extra + 20),
      ),
    ),
  )
}

function RetentionPaginationGeometry({
  width,
  problemSize,
  candidateSize,
  onProblemChange,
  onCandidateChange,
}: {
  width: number
  problemSize: number
  candidateSize: number
  onProblemChange: () => void
  onCandidateChange: () => void
}) {
  const previous = useRef({ width, problemSize, candidateSize })
  useEffect(() => {
    if (
      previous.current.width !== width ||
      previous.current.problemSize !== problemSize
    )
      onProblemChange()
    if (
      previous.current.width !== width ||
      previous.current.candidateSize !== candidateSize
    )
      onCandidateChange()
    previous.current = { width, problemSize, candidateSize }
  }, [width, problemSize, candidateSize, onProblemChange, onCandidateChange])
  return null
}

function ProblemLink({ row }: { row: RetentionRow }) {
  return (
    <a
      className="cp-retention-problem-link"
      href={createLeetCodeProblemUrl(row.slug)}
      rel="noopener noreferrer"
      target="_blank"
    >
      <bdi>{row.title}</bdi>
    </a>
  )
}

export function RetentionCard({ view, timeFrame }: RetentionCardProps) {
  const headerActionRef = useRef<HTMLButtonElement>(null)
  const referencesRef = useRef<HTMLParagraphElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const [overviewCopy, setOverviewCopy] = useState({
    references: 18,
    preview: 56,
  })
  const [mode, setMode] = useState<'overview' | 'details'>('overview')
  const [belowTarget, setBelowTarget] = useState(false)
  const [section, setSection] = useState<DetailSection>('summary')
  const [fieldGroup, setFieldGroup] = useState<FieldGroup>('recall')
  const rows = belowTarget
    ? view.rows.filter((row) => row.retrievability < view.targetRetention)
    : view.rows
  const reportKey = JSON.stringify([
    timeFrame.asOf,
    timeFrame.timeZone,
    timeFrame.timeZoneFallback,
    timeFrame.requestedDays,
    timeFrame.periodStart,
    timeFrame.periodEnd,
    timeFrame.grouping,
    timeFrame.history,
    belowTarget,
    rows.map((row) => row.slug),
  ])
  const [problemPagination, setProblemPagination] = useState({
    key: reportKey,
    page: 0,
    method: 0,
    summary: 0,
  })
  const [candidatePagination, setCandidatePagination] = useState({
    key: '',
    page: 0,
  })
  if (problemPagination.key !== reportKey)
    setProblemPagination({ key: reportKey, page: 0, method: 0, summary: 0 })
  const problemPage =
    problemPagination.key === reportKey ? problemPagination.page : 0
  const setProblemPage = (page: number) =>
    setProblemPagination((current) => ({ ...current, key: reportKey, page }))
  const methodPage =
    problemPagination.key === reportKey ? problemPagination.method : 0
  const summaryPage =
    problemPagination.key === reportKey ? problemPagination.summary : 0
  const setMethodPage = (method: number) =>
    setProblemPagination((current) => ({ ...current, key: reportKey, method }))
  const setSummaryPage = (summary: number) =>
    setProblemPagination((current) => ({ ...current, key: reportKey, summary }))
  const controller = useRetentionMapController({
    rows,
    view,
    deferPointerSelection: true,
    contextKey: reportKey,
    fallbackFocusRef: headerActionRef,
  })
  const {
    selection,
    selectionOpen,
    candidates,
    visibleCount,
    regionRef,
    preview,
    pinned,
    detailsId,
    closeRef,
    summaryId,
  } = controller
  const cardMode = selection && selectionOpen ? 'selection' : mode
  useEffect(() => {
    if (cardMode !== 'overview') return
    const measure = () => {
      const references =
        referencesRef.current?.getBoundingClientRect().height ?? 0
      const preview = previewRef.current?.getBoundingClientRect().height ?? 0
      if (references <= 0 || preview <= 0) return
      setOverviewCopy((current) =>
        current.references === references && current.preview === preview
          ? current
          : { references, preview },
      )
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    if (referencesRef.current) observer.observe(referencesRef.current)
    if (previewRef.current) observer.observe(previewRef.current)
    return () => observer.disconnect()
  }, [cardMode])
  const candidateKey = `${reportKey}:${candidates.map((row) => row.slug).join('|')}`
  if (candidatePagination.key !== candidateKey)
    setCandidatePagination({ key: candidateKey, page: 0 })
  const candidatePage =
    candidatePagination.key === candidateKey ? candidatePagination.page : 0
  const setCandidatePage = (page: number) =>
    setCandidatePagination({ key: candidateKey, page })
  const fields = [
    ...retentionProblemFields(timeFrame.timeZone),
    {
      key: 'region',
      label: uiMessage(msgRegion),
      value: (row: RetentionRow) => row.region,
    },
  ]
  const pinnedFields = fieldGroups
    .find((group) => group.key === fieldGroup)!
    .fieldKeys.filter((key) => key !== 'rank' && key !== 'region')
    .map((key) => fields.find((field) => field.key === key)!)
  const counts = [
    ['on-target', view.statusCounts.onTarget, '●'],
    ['watch', view.statusCounts.watch, '◆'],
    ['needs-attention', view.statusCounts.needsAttention, '▲'],
  ] as const
  const changeMode = () => {
    controller.returnToMap()
    setMode(
      mode === 'overview' && cardMode !== 'selection' ? 'details' : 'overview',
    )
  }
  const close = () => {
    setMode('overview')
    controller.dismiss()
  }
  const changeFilter = (value: 'all' | 'below') => {
    controller.returnToMap()
    setBelowTarget(value === 'below')
  }
  const filter = (
    <AnalyticsCardControls
      label={uiMessage(msgRetentionMapFilter)}
      value={belowTarget ? 'below' : 'all'}
      options={[
        { value: 'all', label: uiMessage(msgAll) },
        { value: 'below', label: uiMessage(msgBelowTarget) },
      ]}
      onChange={changeFilter}
    />
  )
  const summaryPages = [
    <div key="scope" className="cp-retention-copy">
      <p>
        {uiMessageParts(
          msgActiveNonSuspendedReviewedProblemsWithCurrentFSRSData,
          {
            count: view.totalEligible,
            strong: (
              <strong>
                {uiMessageParts(msgEligible, {
                  count: formatCount(view.totalEligible),
                })}
              </strong>
            ),
          },
        )}
      </p>
      <p>
        {uiMessageParts(msgMatchingInViewStatusTotalsAndFittedDomainsAlways, {
          count: formatCount(rows.length),
          count2: formatCount(visibleCount),
        })}
      </p>
      <ul aria-label={uiMessage(msgRetentionSummaryStatusCounts)}>
        {counts.map(([status, count, shape]) => (
          <li key={status}>
            <span aria-hidden="true" style={{ color: statusColor(status) }}>
              {shape}
            </span>{' '}
            {formatCount(count)} <bdi>{statusLabel(status)}</bdi>
          </li>
        ))}
      </ul>
    </div>,
    <div key="context" className="cp-retention-copy">
      <p>
        <strong>{uiMessage(msgCurrentStateAsOf)}</strong> {timeFrame.asOf}
      </p>
      <p>
        <strong>{uiMessage(msgTimezone)}</strong> {timeFrame.timeZone}
        {timeFrame.timeZoneFallback ? uiMessage(msgFallback) : ''}
      </p>
      <p>
        {uiMessageParts(msgThrough0bc3cd, {
          strong: <strong>{uiMessage(msgSelectedReportRange)}</strong>,
          value:
            timeFrame.requestedDays === null
              ? uiMessage(msgAllTime)
              : uiMessage(msgDays25b74d, {
                  requestedDays: timeFrame.requestedDays,
                }),
          periodStart: timeFrame.periodStart,
          periodEnd: timeFrame.periodEnd,
        })}
      </p>
      <p>
        {uiMessageParts(
          msgReportContextCurrentRetentionIsIndependentOfHistoricalRange,
          {
            strong: <strong>{uiMessage(msgGrouping)}</strong>,
            value: timeFrame.grouping
              ? displayGrouping(
                  timeFrame.grouping.step,
                  timeFrame.grouping.unit,
                )
              : uiMessage(msgUnavailable),
          },
        )}
      </p>
    </div>,
  ]
  const methodPages = [
    <div key="meaning" className="cp-retention-copy">
      <p>
        {uiMessageParts(msgEstimatedRecallNowIsAnFSRSModelEstimateNot, {
          percent: formatPercent(view.targetRetention),
        })}
      </p>
      <p>
        {uiMessageParts(msgMemoryDurabilityIsTheFromTheLatestReviewUntil, {
          strong: <strong>{uiMessage(msgTotalModeledInterval)}</strong>,
        })}
      </p>
    </div>,
    <div key="references" className="cp-retention-copy">
      <p>{uiMessage(msgOnTargetNowMeansEstimatedRecallAtOrAbove)}</p>
      <p>{uiMessage(msgTheVerticalReferenceIs7TotalModeledDaysFull)}</p>
      <p>
        {uiMessage(
          msgDifficultyIsNumericFSRSDifficultyIndependentOfProblemClassification,
        )}
      </p>
    </div>,
    <div key="inputs" className="cp-retention-copy">
      <p>{uiMessage(msgEveryEligibleQuestionUsesExactLogDurationAndLinear)}</p>
      <p>{uiMessage(msgDragABoxToMagnifyShiftDragOrThe)}</p>
      <p>{uiMessage(msgArrowsHomeEndRevealEnterSpacePinsEscapeCancels)}</p>
    </div>,
  ]
  return (
    <div ref={regionRef} className="cp-retention-card-scope">
      <AnalyticsChartPanel
        compact
        className="cp-retention-map cp-retention-card"
        id="analytics-retention-map"
        title={uiMessage(msgRetentionMap)}
        description={uiMessage(msgCurrentFSRSMemoryLandscape)}
        mode={cardMode}
        headerAction={
          <Button
            ref={headerActionRef}
            aria-label={
              cardMode === 'overview'
                ? uiMessage(msgRetentionMapDetails)
                : uiMessage(msgRetentionMapOverview)
            }
            className="cp-analytics-card-control"
            onClick={changeMode}
            size="sm"
            variant="ghost"
          >
            {cardMode === 'overview'
              ? uiMessage(msgDetails)
              : uiMessage(msgOverview)}
          </Button>
        }
        hero={
          <div className="cp-retention-hero">
            <strong>
              {uiMessageParts(msgAllEligibleReviewedProblems, {
                count: view.totalEligible,
              })}
            </strong>
            <ul
              aria-label={uiMessage(msgRetentionMapStatusCounts)}
              className="cp-retention-status-counts"
              role="list"
            >
              {counts.map(([status, count, shape]) => (
                <li key={status}>
                  <span
                    aria-hidden="true"
                    style={{ color: statusColor(status) }}
                  >
                    {shape}
                  </span>
                  <span>
                    {formatCount(count)} <bdi>{statusLabel(status)}</bdi>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        }
        footer={(geometry) =>
          cardMode === 'overview' ? (
            <div className="cp-retention-overview-actions">
              {filter}
              <RetentionMapControls
                compact
                full={controller.full}
                viewport={controller.viewport}
                onViewport={controller.updateViewport}
              />
            </div>
          ) : cardMode === 'selection' ? (
            candidates.length > 1 ? (
              <AnalyticsCardPager
                label={uiMessage(msgRetentionCandidates)}
                page={candidatePage}
                pageSize={problemPageSize(geometry, candidates, 38)}
                rowCount={candidates.length}
                onPageChange={setCandidatePage}
              />
            ) : (
              <Button
                className="cp-analytics-card-control"
                onClick={() => {
                  controller.returnToMap()
                  setMode('overview')
                }}
                size="sm"
                variant="ghost"
              >
                {uiMessage(msgReturnToMap)}
              </Button>
            )
          ) : section === 'problems' ? (
            <AnalyticsCardPager
              label={uiMessage(msgRetentionProblems)}
              page={problemPage}
              pageSize={problemPageSize(geometry, rows)}
              rowCount={rows.length}
              onPageChange={setProblemPage}
            />
          ) : (
            <AnalyticsCardPager
              label={
                section === 'method'
                  ? uiMessage(msgRetentionMethodPages)
                  : uiMessage(msgRetentionSummaryPages)
              }
              page={section === 'method' ? methodPage : summaryPage}
              pageSize={1}
              rowCount={
                section === 'method' ? methodPages.length : summaryPages.length
              }
              onPageChange={
                section === 'method' ? setMethodPage : setSummaryPage
              }
            />
          )
        }
      >
        {(geometry) => {
          const candidateSize = problemPageSize(geometry, candidates, 38)
          const candidateStart =
            clampAnalyticsPage(
              candidatePage,
              candidates.length,
              candidateSize,
            ) * candidateSize
          return (
            <div className="cp-retention-card-content">
              <RetentionPaginationGeometry
                width={geometry.width}
                problemSize={problemPageSize(geometry, rows)}
                candidateSize={candidateSize}
                onProblemChange={() => setProblemPage(0)}
                onCandidateChange={() => setCandidatePage(0)}
              />
              {cardMode === 'overview' ? (
                <>
                  <p
                    className="cp-retention-card-references"
                    ref={referencesRef}
                  >
                    {uiMessageParts(msgFSRSTarget7dDurabilityReference, {
                      percent: formatPercent(view.targetRetention),
                    })}
                  </p>
                  <p className="sr-only" id={summaryId}>
                    {uiMessage(
                      msgModelEstimatedRecallNowAndTotalModeledDurabilityFrom,
                    )}
                  </p>
                  <ul
                    className="sr-only"
                    aria-label={uiMessage(msgRetentionMapScopeAndControls)}
                  >
                    <li>
                      {uiMessage(
                        msgScopeAllEligibleCurrentActiveNonSuspendedReviewedQuestions,
                      )}
                    </li>
                    <li>
                      {uiMessage(
                        msgTheWatchBandSpans10PercentagePointsBelowTarget,
                      )}
                    </li>
                    <li>
                      {uiMessage(
                        msgArrowsHomeAndEndRevealQuestionsEnterOrSpace,
                      )}
                    </li>
                    <li>
                      {uiMessage(msgDragABoxToMagnifyShiftDragOrThefb262c)}
                    </li>
                    <li>{uiMessage(msgUseTheZoomButtonsForTheMapWheelAnd)}</li>
                    <li>
                      {uiMessage(msgDoubleClickResetsTheFullViewAndKeepsThe)}
                    </li>
                  </ul>
                  {view.rows.length ? (
                    <RetentionMapCanvas
                      controller={controller}
                      rows={rows}
                      view={view}
                      height={Math.max(
                        60,
                        geometry.bodyHeight -
                          overviewCopy.references -
                          overviewCopy.preview -
                          58,
                      )}
                    />
                  ) : (
                    <p>
                      {uiMessage(
                        msgNoActiveReviewedProblemsHaveEnoughCurrentFSRSData,
                      )}
                    </p>
                  )}
                  <div
                    className="cp-retention-card-preview"
                    ref={previewRef}
                    aria-live="polite"
                    role="status"
                  >
                    {preview ? (
                      <span>
                        {uiMessageParts(msgEstimatedRecallTotalDurability, {
                          span: (
                            <span className="sr-only">
                              {uiMessageParts(msgText9fdb19, {
                                title: preview.title,
                              })}
                            </span>
                          ),
                          strong: (
                            <strong>
                              {uiMessageParts(msgRank, { rank: preview.rank })}
                            </strong>
                          ),
                          statusLabel: statusLabel(preview.status),
                          percent: formatPercent(preview.retrievability),
                          duration: formatDuration(preview.targetDurationDays),
                        })}
                      </span>
                    ) : selection ? (
                      <Button
                        className="cp-analytics-card-control"
                        onClick={() => controller.setSelectionOpen(true)}
                        size="sm"
                        variant="ghost"
                      >
                        {uiMessage(msgOpenPinnedMemory)}
                      </Button>
                    ) : rows.length === 0 && view.rows.length > 0 ? (
                      <span>
                        {uiMessage(
                          msgNoReviewedProblemsAreBelowTheFSRSSchedulingTarget,
                        )}
                      </span>
                    ) : (
                      <span>
                        {uiMessageParts(
                          msgInViewMatchingEligibleDragBoxShiftDragPan,
                          {
                            count: formatCount(visibleCount),
                            count2: formatCount(rows.length),
                            count3: formatCount(view.totalEligible),
                          },
                        )}
                      </span>
                    )}
                  </div>
                </>
              ) : cardMode === 'selection' ? (
                <div
                  aria-label={
                    candidates.length > 1
                      ? uiMessage(msgNearbyMemories)
                      : uiMessage(msgMemoryDetails, { title: pinned?.title })
                  }
                  className="cp-retention-selection"
                  id={detailsId}
                  role="dialog"
                >
                  <div className="cp-retention-selection-heading">
                    <span>
                      {candidates.length > 1
                        ? uiMessage(msgNearbyMemories2bd676, {
                            length: candidates.length,
                          })
                        : uiMessage(msgRank, { rank: pinned?.rank })}
                    </span>
                    {candidates.length > 1 ? (
                      <Button
                        className="cp-analytics-card-control"
                        onClick={() => {
                          controller.returnToMap()
                          setMode('overview')
                        }}
                        size="sm"
                        variant="ghost"
                      >
                        {uiMessage(msgReturnToMap)}
                      </Button>
                    ) : null}
                    <Button
                      aria-label={
                        candidates.length > 1
                          ? uiMessage(msgCloseNearbyMemories)
                          : uiMessage(msgCloseMemoryDetails, {
                              title: pinned?.title,
                            })
                      }
                      className="cp-analytics-card-control"
                      onClick={close}
                      ref={closeRef}
                      size="sm"
                      variant="ghost"
                    >
                      {uiMessage(msgClose)}
                    </Button>
                  </div>
                  {candidates.length > 1 ? (
                    <ol className="cp-retention-candidate-page">
                      {candidates
                        .slice(candidateStart, candidateStart + candidateSize)
                        .map((row) => (
                          <li key={row.slug}>
                            <div>
                              {uiMessageParts(msgRankeb060c, {
                                rank: row.rank,
                                problemLink: <ProblemLink row={row} />,
                              })}
                            </div>
                            <span>
                              {uiMessageParts(
                                msgModelEstimatedRecallTotalDurability,
                                {
                                  statusLabel: statusLabel(row.status),
                                  percent: formatPercent(row.retrievability),
                                  duration: formatDuration(
                                    row.targetDurationDays,
                                  ),
                                },
                              )}
                            </span>
                            <Button
                              aria-label={uiMessage(msgChoose04119a, {
                                title: row.title,
                              })}
                              className="cp-analytics-card-control"
                              onClick={() => {
                                controller.choose(row.slug)
                                setFieldGroup('recall')
                              }}
                              size="sm"
                              variant="outline"
                            >
                              {uiMessage(msgChoose78b7c9)}
                            </Button>
                          </li>
                        ))}
                    </ol>
                  ) : pinned ? (
                    <>
                      <ProblemLink row={pinned} />
                      <AnalyticsCardControls
                        label={uiMessage(msgPinnedMemoryFields)}
                        value={fieldGroup}
                        options={fieldGroups.map((group) => ({
                          value: group.key,
                          label: group.label,
                        }))}
                        onChange={setFieldGroup}
                      />
                      <dl className="cp-retention-pinned-values">
                        {pinnedFields.map((field) => (
                          <div key={field.key}>
                            <dt>
                              {field.key === 'difficulty'
                                ? uiMessage(msgFSRSDifficulty)
                                : field.key === 'target'
                                  ? uiMessage(msgFSRSSchedulingTarget)
                                  : field.label}
                            </dt>
                            <dd>{field.value(pinned)}</dd>
                          </div>
                        ))}
                      </dl>
                    </>
                  ) : null}
                </div>
              ) : (
                <>
                  <select
                    aria-label={uiMessage(msgRetentionMapDetailSection)}
                    className="cp-analytics-adapter-select"
                    value={section}
                    onChange={(event) => {
                      setSection(event.target.value as DetailSection)
                      setMethodPage(0)
                      setSummaryPage(0)
                    }}
                  >
                    <option value="summary">{uiMessage(msgSummary)}</option>
                    <option value="problems">
                      {uiMessage(msgProblems8e6b86)}
                    </option>
                    <option value="method">{uiMessage(msgMethod)}</option>
                  </select>
                  {section === 'problems' ? (
                    <AnalyticsExactTable
                      label={uiMessage(msgRetentionProblemse023b6)}
                      rows={rows}
                      rowKey={(row) => row.slug}
                      rowLabel={(row) => (
                        <span>
                          {uiMessageParts(msgRankeb060c, {
                            rank: row.rank,
                            problemLink: <ProblemLink row={row} />,
                          })}
                        </span>
                      )}
                      rowLabelHeading={uiMessage(msgProblem)}
                      fields={fields}
                      groups={fieldGroups}
                      width={geometry.width}
                      page={problemPage}
                      pageSize={problemPageSize(geometry, rows)}
                      onPageChange={setProblemPage}
                      resetKey={reportKey}
                      emptyMessage={
                        view.rows.length
                          ? uiMessage(
                              msgNoReviewedProblemsAreBelowTheFSRSSchedulingTarget,
                            )
                          : uiMessage(msgNoEligibleCurrentFSRSProblems)
                      }
                    />
                  ) : section === 'method' ? (
                    methodPages[methodPage]
                  ) : (
                    summaryPages[summaryPage]
                  )}
                </>
              )}
            </div>
          )
        }}
      </AnalyticsChartPanel>
    </div>
  )
}
