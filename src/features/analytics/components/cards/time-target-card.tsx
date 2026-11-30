import { displayPercent, displayNumber, message as uiMessage } from '@/lib/i18n'
import {
  msgAllTimedAssessments,
  msgBackupMetadata,
  msgCompare,
  msgCompareAllClassifications,
  msgContext,
  msgCurrentSettingsAllowancesAndCurrentCatalogDifficultyAreReferences,
  msgCurrentTarget,
  msgDetails,
  msgDifferenceMinutes,
  msgDifferencePercent,
  msgDifficulty,
  msgEligibleb8ccc3,
  msgFirstAttemptscf0d16,
  msgFollowUpAssessments,
  msgFollowUpPractice,
  msgHardGoodEasyTiming,
  msgIntervalDifficulty,
  msgIntervals,
  msgIntervalsAllClassifications,
  msgInvalid,
  msgMedian,
  msgMedianSeconds,
  msgMedianTimeByDifficulty,
  msgMethod,
  msgMin,
  msgMin06c5af,
  msgMinAgainstMinOfTargetMinDifference,
  msgMinNoTarget,
  msgMinutes,
  msgNewProblems,
  msgNewProblemsUsesTheEarliestRetainedRawAssessmentPer788299,
  msgNoPreviousPeriodForAllTime,
  msgNoTarget,
  msgOfCurrentTarget,
  msgOnTarget,
  msgOptions6bf5da,
  msgOverTarget,
  msgOverview,
  msgPercentOfTarget,
  msgPopulation4953b8,
  msgPriorInvalid,
  msgPriorMedianSeconds,
  msgPriorPeriod,
  msgPriorQ1Seconds,
  msgPriorQ3Seconds,
  msgPriorRawRecorded,
  msgPriorRecordedSeconds,
  msgPriorTimedEligible,
  msgPriorValid,
  msgRawRecorded,
  msgRecordedAssessmentTimeExcludesPausedTimeCanIncludeRunning,
  msgRecordedSeconds1d052a,
  msgReportAsOf,
  msgSelectedPeriod,
  msgSelectedPeriodCoverage,
  msgSettings,
  msgSuccessfulRatingsOnly,
  msgSuccessfulTimingMeansValidHardGoodOrEasyRatings,
  msgText0b8263,
  msgTextb5f18a,
  msgTimeDetailSection,
  msgTimeDetails,
  msgTimeExactPopulation,
  msgTimeIntervalsExactValues,
  msgTimeMethodPages,
  msgTimeOverview,
  msgTimePopulation,
  msgTimeRows,
  msgTimeTrendDifficulties,
  msgTimeUnits,
  msgTimeUnits442e8c,
  msgTimeVsTarget,
  msgTimed,
  msgTimedEligible,
  msgTimedUnclassified,
  msgTimezone,
  msgTimingCoverageAcrossAllClassifications,
  msgTimingPopulation,
  msgTimingPopulationb86d97,
  msgTrend,
  msgTrendRetainsTheKnownDifficultyRawActivityWindowAnd,
  msgUnavailable,
  msgUnclassified,
  msgUnclassifiedContributesTimingCoverageAndRecordedSecondsButHas,
  msgUnclassifiedTimedNoTarget,
  msgUnderTarget,
  msgValid,
  msgVisibilityChangesTrendOnlyCompareRetainsAllThreeGroups,
  msgCompactCountRatio,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { buildTimeTargetPresentation } from '../../domain/time-target-presentation'
import {
  AnalyticsChartPanel,
  type AnalyticsCardGeometry,
} from '../analytics-chart-panel'
import { AnalyticsCardPager } from '../analytics-card-controls'
import { AnalyticsExactTable } from '../analytics-exact-table'
import type { HistoricalChartTimeFrame } from '../charts/historical-chart'
import {
  formatHistoricalBucket,
  historicalIntervalContext,
  historicalReportContext,
  trimHistoricalEmptyEdges,
} from '../charts/historical-chart-model'
import { ComparisonChart, ProblemTrendChart } from '../problem-solving-charts'
import {
  difficulties,
  mixDifficulties,
  timeText,
  timeValue,
} from '../problem-solving-model'
import type {
  ProblemCohort,
  ProblemView,
  TimeUnits,
  TimingPopulation,
} from '../problem-solving-model'

type Section = 'trend' | 'compare' | 'intervals' | 'settings' | 'method'
type ExactRow = { id: string; label: string; values: Record<string, ReactNode> }
const pageSizeFor = (geometry: AnalyticsCardGeometry) =>
  Math.min(geometry.tablePageSize, geometry.width >= 480 ? 2 : 1)
const numberText = (value: number) =>
  displayNumber(value, { maximumFractionDigits: 2 })
const signed = (value: number) => `${value > 0 ? '+' : ''}${numberText(value)}`

export interface TimeTargetCardProps {
  view: ProblemView
  timeFrame?: HistoricalChartTimeFrame | undefined
}
export function TimeTargetCard({ view, timeFrame }: TimeTargetCardProps) {
  const [mode, setMode] = useState<'overview' | 'details'>('overview')
  const [cohort, setCohort] = useState<ProblemCohort>('newProblems')
  const [timing, setTiming] = useState<TimingPopulation>('all')
  const [units, setUnits] = useState<TimeUnits>('targetPercent')
  const [visible, setVisible] = useState({
    easy: true,
    medium: true,
    hard: true,
  })
  const [section, setSection] = useState<Section>('trend')
  const [exactDisplay, setExactDisplay] = useState<
    'intervals' | 'compare' | 'period'
  >('intervals')
  const [pagination, setPagination] = useState({ key: '', page: 0, method: 0 })
  const selected = view.cohorts[cohort]
  const presentation = buildTimeTargetPresentation(
    selected,
    view.timeTargetsMinutes,
    timing,
  )
  const shown = difficulties.filter(({ key }) => visible[key])
  const activityRows = trimHistoricalEmptyEdges(selected.rows, (row) =>
    difficulties.some(
      ({ key }) => row.difficulties[key].recordedAssessments > 0,
    ),
  )
  const resetKey = `${timeFrame?.asOf}:${timeFrame?.requestedDays}:${timeFrame?.timeZone}:${timeFrame?.grouping?.unit}:${timeFrame?.grouping?.step}:${cohort}:${timing}:${units}:${section}:${exactDisplay}:${shown.map(({ key }) => key).join(':')}`
  // The report can refresh while Overview has unmounted its exact table.
  if (pagination.key !== resetKey)
    setPagination({ key: resetKey, page: 0, method: 0 })
  const page = pagination.key === resetKey ? pagination.page : 0
  const setPage = (page: number) =>
    setPagination((current) => ({ ...current, key: resetKey, page }))
  const methodPage = pagination.key === resetKey ? pagination.method : 0
  const setMethodPage = (method: number) =>
    setPagination((current) => ({ ...current, key: resetKey, method }))
  const context = historicalReportContext(timeFrame)
  const plotOptions = {
    view,
    cohort,
    timing,
    units,
    measure: 'successRate' as const,
    goal: 0,
    timeFrame,
    resetKey,
  }
  const priorPeriod = view.previousPeriod
    ? `${view.previousPeriod.start}–${view.previousPeriod.asOf}`
    : uiMessage(msgNoPreviousPeriodForAllTime)
  const labels = [
    uiMessage(msgRawRecorded),
    uiMessage(msgValid),
    uiMessage(msgInvalid),
    uiMessage(msgTimedEligible),
    uiMessage(msgMedian),
    'Q1',
    'Q3',
    uiMessage(msgCurrentTarget),
    uiMessage(msgRecordedSeconds1d052a),
    uiMessage(msgContext),
    uiMessage(msgReportAsOf),
    uiMessage(msgTimezone),
    uiMessage(msgPriorPeriod),
    uiMessage(msgMedianSeconds),
    'Q1 seconds',
    'Q3 seconds',
    uiMessage(msgPercentOfTarget),
    uiMessage(msgDifferenceMinutes),
    uiMessage(msgDifferencePercent),
    uiMessage(msgPriorTimedEligible),
    uiMessage(msgPriorMedianSeconds),
    uiMessage(msgPriorQ1Seconds),
    uiMessage(msgPriorQ3Seconds),
    uiMessage(msgPriorRecordedSeconds),
    uiMessage(msgPriorRawRecorded),
    uiMessage(msgPriorValid),
    uiMessage(msgPriorInvalid),
  ]
  const sourceRows =
    exactDisplay === 'intervals'
      ? selected.rows.flatMap((interval) =>
          mixDifficulties.map((difficulty) => ({
            id: `${interval.id}:${difficulty.key}`,
            difficulty,
            stats: interval.difficulties[difficulty.key],
            interval,
          })),
        )
      : mixDifficulties.map((difficulty) => ({
          id: difficulty.key,
          difficulty,
          stats: selected.totals.difficulties[difficulty.key],
          interval: null,
        }))
  const exactRows: ExactRow[] = sourceRows.map(
    ({ id, difficulty, stats, interval }) => {
      const key = difficulty.key,
        recorded = stats.time[timing],
        priorStats = selected.previous.difficulties[key],
        prior = priorStats.time[timing]
      const target = key === 'unknown' ? null : view.timeTargetsMinutes[key]
      const value = (seconds: number | null) =>
        key === 'unknown'
          ? seconds === null
            ? uiMessage(msgUnavailable)
            : uiMessage(msgMinNoTarget, { value: seconds / 60 })
          : timeText(
              timeValue(seconds, key, units, view.timeTargetsMinutes),
              units,
            )
      const ratio =
        target === null || recorded.medianSeconds === null
          ? null
          : (recorded.medianSeconds / (target * 60)) * 100
      return {
        id,
        label: uiMessage(msgTextb5f18a, {
          value: interval
            ? formatHistoricalBucket(interval, timeFrame) + ' · '
            : '',
          value2:
            key === 'unknown' ? uiMessage(msgUnclassified) : difficulty.label,
        }),
        values: {
          'Raw recorded': stats.recordedAssessments,
          Valid: stats.validRatings,
          Invalid: stats.excludedInvalidRatings,
          'Timed / eligible': uiMessage(msgCompactCountRatio, {
            numerator: recorded.timedAssessments,
            denominator: recorded.eligibleAssessments,
          }),
          Median: value(recorded.medianSeconds),
          Q1: value(recorded.q1Seconds),
          Q3: value(recorded.q3Seconds),
          'Current target':
            target === null
              ? uiMessage(msgNoTarget)
              : timeText(units === 'minutes' ? target : 100, units),
          'Recorded seconds': recorded.totalSeconds,
          Context: interval
            ? historicalIntervalContext(interval, timeFrame)
            : uiMessage(msgSelectedPeriod),
          'Report as of': timeFrame?.asOf ?? uiMessage(msgUnavailable),
          Timezone: timeFrame?.timeZone ?? uiMessage(msgUnavailable),
          'Prior period': priorPeriod,
          'Median seconds': recorded.medianSeconds ?? uiMessage(msgUnavailable),
          'Q1 seconds': recorded.q1Seconds ?? uiMessage(msgUnavailable),
          'Q3 seconds': recorded.q3Seconds ?? uiMessage(msgUnavailable),
          'Percent of target':
            ratio === null
              ? uiMessage(msgUnavailable)
              : displayPercent(ratio / 100),
          'Difference minutes':
            target === null || recorded.medianSeconds === null
              ? uiMessage(msgUnavailable)
              : recorded.medianSeconds / 60 - target,
          'Difference percent':
            ratio === null ? uiMessage(msgUnavailable) : ratio - 100,
          'Prior timed / eligible': view.previousPeriod
            ? uiMessage(msgCompactCountRatio, {
                numerator: prior.timedAssessments,
                denominator: prior.eligibleAssessments,
              })
            : uiMessage(msgUnavailable),
          'Prior median seconds': view.previousPeriod
            ? (prior.medianSeconds ?? uiMessage(msgUnavailable))
            : uiMessage(msgUnavailable),
          'Prior Q1 seconds': view.previousPeriod
            ? (prior.q1Seconds ?? uiMessage(msgUnavailable))
            : uiMessage(msgUnavailable),
          'Prior Q3 seconds': view.previousPeriod
            ? (prior.q3Seconds ?? uiMessage(msgUnavailable))
            : uiMessage(msgUnavailable),
          'Prior recorded seconds': view.previousPeriod
            ? prior.totalSeconds
            : uiMessage(msgUnavailable),
          'Prior raw recorded': view.previousPeriod
            ? priorStats.recordedAssessments
            : null,
          'Prior valid': view.previousPeriod ? priorStats.validRatings : null,
          'Prior invalid': view.previousPeriod
            ? priorStats.excludedInvalidRatings
            : null,
        },
      }
    },
  )
  const methodPages = [
    <div className="cp-time-target-method" key="recorded">
      <p>
        {uiMessage(
          msgRecordedAssessmentTimeExcludesPausedTimeCanIncludeRunning,
        )}
      </p>
      <p>{uiMessage(msgSuccessfulTimingMeansValidHardGoodOrEasyRatings)}</p>
    </div>,
    <div className="cp-time-target-method" key="policy">
      <p>
        {uiMessage(
          msgCurrentSettingsAllowancesAndCurrentCatalogDifficultyAreReferences,
        )}
      </p>
      <p>
        {uiMessage(
          msgUnclassifiedContributesTimingCoverageAndRecordedSecondsButHas,
        )}
      </p>
    </div>,
    <div className="cp-time-target-method" key="cohort">
      <p>
        {uiMessage(msgNewProblemsUsesTheEarliestRetainedRawAssessmentPer788299)}
      </p>
      <p>
        {uiMessageParts(msgTrendRetainsTheKnownDifficultyRawActivityWindowAnd, {
          context: context,
        })}
      </p>
    </div>,
  ]
  return (
    <AnalyticsChartPanel
      compact
      className="cp-historical-view cp-historical-problem-solving"
      historical
      id="analytics-time-target"
      title={uiMessage(msgTimeVsTarget)}
      description={uiMessage(msgMedianTimeByDifficulty)}
      mode={mode}
      headerAction={
        <Button
          className="cp-analytics-card-control"
          aria-label={
            mode === 'overview'
              ? uiMessage(msgTimeDetails)
              : uiMessage(msgTimeOverview)
          }
          size="sm"
          variant="ghost"
          onClick={() => setMode(mode === 'overview' ? 'details' : 'overview')}
        >
          {mode === 'overview' ? uiMessage(msgDetails) : uiMessage(msgOverview)}
        </Button>
      }
      hero={
        <div
          className="cp-time-target-hero"
          data-testid="time-coverage"
          role="group"
          aria-label={uiMessage(msgTimingCoverageAcrossAllClassifications)}
        >
          <strong>
            {uiMessageParts(msgTimed, {
              timedAssessments: presentation.coverage.timedAssessments,
            })}
          </strong>
          <span>
            {uiMessageParts(msgEligibleb8ccc3, {
              eligibleAssessments: presentation.coverage.eligibleAssessments,
              value:
                cohort === 'newProblems'
                  ? uiMessage(msgFirstAttemptscf0d16)
                  : uiMessage(msgFollowUpAssessments),
            })}
          </span>
        </div>
      }
      footer={(geometry) =>
        mode === 'overview' ? (
          <>
            <span>
              {timing === 'all'
                ? uiMessage(msgAllTimedAssessments)
                : uiMessage(msgHardGoodEasyTiming)}
            </span>
            <Button
              className="cp-analytics-card-control"
              size="sm"
              variant="ghost"
              onClick={() => {
                setSection('settings')
                setMode('details')
              }}
            >
              {uiMessage(msgOptions6bf5da)}
            </Button>
          </>
        ) : section === 'method' ? (
          <AnalyticsCardPager
            label={uiMessage(msgTimeMethodPages)}
            page={methodPage}
            pageSize={1}
            rowCount={methodPages.length}
            onPageChange={setMethodPage}
          />
        ) : section === 'intervals' ? (
          <AnalyticsCardPager
            label={uiMessage(msgTimeRows)}
            page={page}
            pageSize={pageSizeFor(geometry)}
            rowCount={exactRows.length}
            onPageChange={setPage}
          />
        ) : (
          <span>
            {uiMessageParts(msgTimedUnclassified, {
              timedAssessments: presentation.coverage.timedAssessments,
              eligibleAssessments: presentation.coverage.eligibleAssessments,
              timedAssessments2: presentation.unclassified.timedAssessments,
              eligibleAssessments2:
                presentation.unclassified.eligibleAssessments,
            })}
          </span>
        )
      }
    >
      {(geometry) => (
        <div className="cp-time-target-content">
          {mode === 'overview' ? (
            <>
              <select
                className="cp-analytics-adapter-select"
                aria-label={uiMessage(msgTimePopulation)}
                value={cohort}
                onChange={(event) =>
                  setCohort(event.target.value as ProblemCohort)
                }
              >
                <option value="newProblems">{uiMessage(msgNewProblems)}</option>
                <option value="followupPractice">
                  {uiMessage(msgFollowUpPractice)}
                </option>
              </select>
              <div className="cp-time-target-bars">
                {presentation.rows.map((row) => {
                  const difficulty = difficulties.find(
                    ({ key }) => key === row.difficulty,
                  )!
                  const ratio = row.percentOfTarget
                  const maximum = presentation.percentDomain[1]
                  // Three rows share the shell's remaining Overview height.
                  const barHeight = geometry.bodyHeight < 240 ? 13 : 14
                  const status =
                    ratio === null
                      ? uiMessage(msgUnavailable)
                      : ratio < 100
                        ? uiMessage(msgUnderTarget)
                        : ratio > 100
                          ? uiMessage(msgOverTarget)
                          : uiMessage(msgOnTarget)
                  return (
                    <div
                      key={row.difficulty}
                      className="cp-time-target-bar-row"
                      data-testid={`time-target-${row.difficulty}`}
                    >
                      <p>
                        {uiMessageParts(msgText0b8263, {
                          strong: <strong>{difficulty.label}</strong>,
                          value:
                            row.medianSeconds === null
                              ? uiMessage(msgUnavailable)
                              : uiMessage(msgMin, {
                                  numberText: numberText(
                                    row.medianSeconds / 60,
                                  ),
                                  numberText2: numberText(row.targetMinutes),
                                }),
                        })}
                      </p>
                      <svg
                        aria-label={uiMessage(msgBackupMetadata, {
                          label: difficulty.label,
                          value:
                            row.medianSeconds === null
                              ? uiMessage(msgUnavailable)
                              : uiMessage(
                                  msgMinAgainstMinOfTargetMinDifference,
                                  {
                                    value: row.medianSeconds / 60,
                                    targetMinutes: row.targetMinutes,
                                    ratio:
                                      ratio === null
                                        ? uiMessage(msgUnavailable)
                                        : displayPercent(ratio / 100, {
                                            maximumFractionDigits: 2,
                                          }),
                                    differenceMinutes: row.differenceMinutes,
                                    status: status,
                                  },
                                ),
                        })}
                        role="img"
                        viewBox={`0 0 100 ${barHeight}`}
                        preserveAspectRatio="none"
                        width="100%"
                        height={barHeight}
                      >
                        <line
                          x1={(100 / maximum) * 100}
                          x2={(100 / maximum) * 100}
                          y1={0}
                          y2={barHeight}
                          stroke="var(--color-muted-foreground)"
                          strokeDasharray="2 2"
                        />
                        {ratio === null ? null : (
                          <>
                            <rect
                              data-testid={`time-target-${row.difficulty}-base`}
                              x={0}
                              y={1}
                              width={(Math.min(ratio, 100) / maximum) * 100}
                              height={barHeight - 2}
                              fill="var(--cp-analytics-first-success)"
                            />
                            {ratio > 100 ? (
                              <rect
                                data-testid={`time-target-${row.difficulty}-excess`}
                                x={(100 / maximum) * 100}
                                y={1}
                                width={((ratio - 100) / maximum) * 100}
                                height={barHeight - 2}
                                fill="var(--cp-analytics-attention)"
                              />
                            ) : null}
                          </>
                        )}
                      </svg>
                      <p>
                        {ratio === null
                          ? uiMessage(msgUnavailable)
                          : uiMessage(msgMin06c5af, {
                              numberText: displayPercent(ratio / 100, {
                                maximumFractionDigits: 2,
                              }),
                              signed: signed(row.differenceMinutes!),
                              status: status,
                            })}
                      </p>
                    </div>
                  )
                })}
              </div>
              <p className="cp-time-target-unclassified">
                {uiMessageParts(msgUnclassifiedTimedNoTarget, {
                  timedAssessments: presentation.unclassified.timedAssessments,
                  eligibleAssessments:
                    presentation.unclassified.eligibleAssessments,
                })}
              </p>
            </>
          ) : (
            <>
              <select
                className="cp-analytics-adapter-select"
                aria-label={uiMessage(msgTimeDetailSection)}
                value={section}
                onChange={(event) => {
                  setSection(event.target.value as Section)
                  setPage(0)
                  setMethodPage(0)
                }}
              >
                <option value="trend">{uiMessage(msgTrend)}</option>
                <option value="compare">{uiMessage(msgCompare)}</option>
                <option value="intervals">{uiMessage(msgIntervals)}</option>
                <option value="settings">{uiMessage(msgSettings)}</option>
                <option value="method">{uiMessage(msgMethod)}</option>
              </select>
              {section === 'trend' ? (
                <ProblemTrendChart
                  kind="time"
                  rows={activityRows}
                  shown={shown}
                  {...plotOptions}
                  compact={{
                    height: Math.max(0, geometry.bodyHeight - 40),
                    showGroupingLabel: false,
                  }}
                />
              ) : null}
              {section === 'compare' ? (
                <ComparisonChart
                  kind="time"
                  {...plotOptions}
                  compact={{
                    height: Math.max(0, geometry.bodyHeight - 40),
                    showGroupingLabel: false,
                  }}
                />
              ) : null}
              {section === 'intervals' ? (
                <>
                  <select
                    className="cp-analytics-adapter-select"
                    aria-label={uiMessage(msgTimeExactPopulation)}
                    value={exactDisplay}
                    onChange={(event) => {
                      setExactDisplay(event.target.value as typeof exactDisplay)
                      setPage(0)
                    }}
                  >
                    <option value="intervals">
                      {uiMessage(msgIntervalsAllClassifications)}
                    </option>
                    <option value="compare">
                      {uiMessage(msgCompareAllClassifications)}
                    </option>
                    <option value="period">
                      {uiMessage(msgSelectedPeriodCoverage)}
                    </option>
                  </select>
                  <AnalyticsExactTable
                    label={uiMessage(msgTimeIntervalsExactValues)}
                    rows={exactRows}
                    rowKey={(row) => row.id}
                    rowLabel={(row) => row.label}
                    rowLabelHeading={
                      exactDisplay === 'intervals'
                        ? uiMessage(msgIntervalDifficulty)
                        : uiMessage(msgDifficulty)
                    }
                    fields={labels.map((label) => ({
                      key: label,
                      label,
                      value: (row: ExactRow) => row.values[label],
                    }))}
                    width={geometry.width}
                    page={page}
                    pageSize={pageSizeFor(geometry)}
                    onPageChange={setPage}
                    resetKey={resetKey}
                  />
                </>
              ) : null}
              {section === 'settings' ? (
                <div className="cp-time-target-settings">
                  <label>
                    {uiMessageParts(msgPopulation4953b8, {
                      select: (
                        <select
                          className="cp-analytics-adapter-select"
                          aria-label={uiMessage(msgTimePopulation)}
                          value={cohort}
                          onChange={(event) =>
                            setCohort(event.target.value as ProblemCohort)
                          }
                        >
                          <option value="newProblems">
                            {uiMessage(msgNewProblems)}
                          </option>
                          <option value="followupPractice">
                            {uiMessage(msgFollowUpPractice)}
                          </option>
                        </select>
                      ),
                    })}
                  </label>
                  <label>
                    {uiMessageParts(msgTimingPopulationb86d97, {
                      select: (
                        <select
                          className="cp-analytics-adapter-select"
                          aria-label={uiMessage(msgTimingPopulation)}
                          value={timing}
                          onChange={(event) =>
                            setTiming(event.target.value as TimingPopulation)
                          }
                        >
                          <option value="all">
                            {uiMessage(msgAllTimedAssessments)}
                          </option>
                          <option value="successful">
                            {uiMessage(msgSuccessfulRatingsOnly)}
                          </option>
                        </select>
                      ),
                    })}
                  </label>
                  <label>
                    {uiMessageParts(msgTimeUnits442e8c, {
                      select: (
                        <select
                          className="cp-analytics-adapter-select"
                          aria-label={uiMessage(msgTimeUnits)}
                          value={units}
                          onChange={(event) =>
                            setUnits(event.target.value as TimeUnits)
                          }
                        >
                          <option value="targetPercent">
                            {uiMessage(msgOfCurrentTarget)}
                          </option>
                          <option value="minutes">
                            {uiMessage(msgMinutes)}
                          </option>
                        </select>
                      ),
                    })}
                  </label>
                  <div
                    className="cp-time-target-difficulties"
                    role="group"
                    aria-label={uiMessage(msgTimeTrendDifficulties)}
                  >
                    {difficulties.map(({ key, label }) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={visible[key]}
                        onClick={() =>
                          setVisible((current) => ({
                            ...current,
                            [key]: !current[key],
                          }))
                        }
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p>
                    {uiMessage(
                      msgVisibilityChangesTrendOnlyCompareRetainsAllThreeGroups,
                    )}
                  </p>
                </div>
              ) : null}
              {section === 'method' ? methodPages[methodPage] : null}
            </>
          )}
        </div>
      )}
    </AnalyticsChartPanel>
  )
}
