import { getDateFormatter, message as uiMessage } from '@/lib/i18n'
import {
  msg100CurrentDifficultyTarget,
  msgAllTimedAssessments,
  msgAssessmentPopulation,
  msgAssessmentShare,
  msgCalculationDetails,
  msgCompare,
  msgCompareShowsAllThreeDifficultiesPreviousPeriodSparseComparison,
  msgDifficultyMix,
  msgDifficultyMixExactValues,
  msgDifficultyMixLegend,
  msgDifficultyMixMeasure,
  msgDividesByAllValidRatingsIncludingAgainCurrentCatalog,
  msgFollowUpPractice,
  msgGoodEasy,
  msgHardGoodEasy,
  msgLaterRawAssessmentsCanDifferFromFSRSPairedRecall,
  msgMedianWith13TimedObservationsMiddle50Requires,
  msgMin265925,
  msgMinutes,
  msgNewProblems,
  msgNewProblemsSelectsTheFirstRecordedAssessmentInRetained,
  msgNoPreviousPeriodForAllTime,
  msgOfCurrentTarget,
  msgOutcomeMeasure,
  msgRecordedAssessmentTimeExcludesPausedTimeCanIncludeRunning8d3c1a,
  msgRecordedAssessmentTimeMin,
  msgRecordedAssessmentTimeOfCurrentTarget,
  msgRecordedTimeByDifficulty,
  msgRecordedTimeByDifficultyExactValues,
  msgRecordedTimeShare,
  msgSelectedPeriod,
  msgSelectedPopulationAssessmentDaysAssessmentsDistinctProblemsGoodEasy,
  msgSharedByBothTrendPlots,
  msgSuccessByDifficulty,
  msgSuccessByDifficultyExactValues,
  msgSuccessfulRatingsOnly,
  msgThePairedPlotsIncludeEasyMediumAndHardOnly,
  msgTimeUnits,
  msgTimingPopulation,
  msgTrend,
  msgTrendDifficulties,
  msgView,
  msgCompactCountRatio,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { useState } from 'react'
import type { ReactNode } from 'react'

import { ChartTable } from '@/components/ui/chart-table'
import type { AnalyticsTargets } from '@/features/settings/domain'

import { AnalyticsTargetEditor } from './analytics-target-editor'
import { formatCount } from './charts/chart-shared'
import type { HistoricalChartTimeFrame } from './charts/historical-chart'
import {
  formatHistoricalBucket,
  historicalIntervalContext,
  historicalReportContext,
  trimHistoricalEmptyEdges,
} from './charts/historical-chart-model'
import { HistoricalTable } from './charts/historical-table'
import {
  ComparisonChart,
  DifficultyMixChart,
  ProblemTrendChart,
} from './problem-solving-charts'
import {
  comparisonText,
  difficulties,
  mixDifficulties,
  mixShares,
  outcomeLabel,
  outcomeNumerator,
  outcomeText,
  problemGoal,
  timeText,
  timeValue,
} from './problem-solving-model'
import type {
  DifficultyStats,
  OutcomeMeasure,
  ProblemCohort,
  ProblemRow,
  ProblemView,
  TimeUnits,
  TimingPopulation,
} from './problem-solving-model'

interface ProblemTableRow {
  id: string
  difficulty: (typeof difficulties)[number]
  stats: DifficultyStats
  interval: ProblemRow | null
  previous: DifficultyStats | null
}

export function NewProblemSuccessView({
  view,
  timeFrame,
  onSaveTarget,
}: {
  view: ProblemView
  timeFrame?: HistoricalChartTimeFrame | undefined
  onSaveTarget?:
    | ((patch: Partial<AnalyticsTargets>) => Promise<unknown>)
    | undefined
}) {
  const [cohort, setCohort] = useState<ProblemCohort>('newProblems')
  const [mode, setMode] = useState<'trend' | 'compare'>('trend')
  const [measure, setMeasure] = useState<OutcomeMeasure>('successRate')
  const [visible, setVisible] = useState({
    easy: true,
    medium: true,
    hard: true,
  })
  const [units, setUnits] = useState<TimeUnits>('targetPercent')
  const [timing, setTiming] = useState<TimingPopulation>('all')
  const [mixMeasure, setMixMeasure] = useState<'assessments' | 'time'>(
    'assessments',
  )
  const selected = view.cohorts[cohort]
  const shown = difficulties.filter(({ key }) => visible[key])
  const rows = trimHistoricalEmptyEdges(selected.rows, (row) =>
    difficulties.some(
      ({ key }) => row.difficulties[key].recordedAssessments > 0,
    ),
  )
  const mixRows = trimHistoricalEmptyEdges(selected.rows, (row) =>
    mixDifficulties.some(
      ({ key }) => row.difficulties[key].recordedAssessments > 0,
    ),
  )
  const goal = problemGoal(view, cohort, measure)
  const resetKey = `${cohort}:${mode}:${measure}:${units}:${timing}:${shown.map(({ key }) => key).join(':')}`
  const chartOptions = {
    view,
    cohort,
    measure,
    units,
    timing,
    goal: goal.value,
    timeFrame,
    resetKey,
  }
  const totals = selected.totals
  const trendRows = rows.flatMap((row) =>
    shown.map((difficulty) => ({
      id: `${row.id}:${difficulty.key}`,
      difficulty,
      stats: row.difficulties[difficulty.key],
      interval: row,
      previous: null,
    })),
  )
  const compareRows = difficulties.map((difficulty) => ({
    id: difficulty.key,
    difficulty,
    stats: totals.difficulties[difficulty.key],
    interval: null,
    previous: selected.previous.difficulties[difficulty.key],
  }))
  const tableRows: ProblemTableRow[] =
    mode === 'trend' ? trendRows : compareRows
  const period = formatPriorPeriod(view, timeFrame)
  const timeAxis =
    units === 'minutes'
      ? uiMessage(msgRecordedAssessmentTimeMin)
      : uiMessage(msgRecordedAssessmentTimeOfCurrentTarget)
  return (
    <div className="cp-historical-view cp-historical-problem-solving grid min-w-0 gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <Choice
          label={uiMessage(msgAssessmentPopulation)}
          value={cohort}
          onChange={setCohort}
          options={[
            ['newProblems', uiMessage(msgNewProblems)],
            ['followupPractice', uiMessage(msgFollowUpPractice)],
          ]}
        />
        <Choice
          label={uiMessage(msgView)}
          value={mode}
          onChange={setMode}
          options={[
            ['trend', uiMessage(msgTrend)],
            ['compare', uiMessage(msgCompare)],
          ]}
        />
      </div>
      <p className="m-0 text-base leading-relaxed text-muted-foreground">
        {uiMessageParts(
          msgSelectedPopulationAssessmentDaysAssessmentsDistinctProblemsGoodEasy,
          {
            count: totals.assessmentDays,
            count2: totals.recordedAssessments,
            count3: totals.distinctProblems,
            count4: formatCount(totals.goodEasy),
            count5: formatCount(totals.validRatings),
            outcomeText: outcomeText(totals.goodEasyRate),
            count6: totals.excludedInvalidRatings,
          },
        )}
      </p>
      {cohort === 'followupPractice' ? (
        <p className="m-0 text-base text-muted-foreground">
          {uiMessage(msgLaterRawAssessmentsCanDifferFromFSRSPairedRecall)}
        </p>
      ) : null}
      {mode === 'trend' ? (
        <div
          aria-label={uiMessage(msgTrendDifficulties)}
          className="flex flex-wrap gap-2"
          role="group"
        >
          {difficulties.map(({ key, label, color, symbol }) => (
            <button
              aria-pressed={visible[key]}
              className={`rounded border px-3 py-1.5 text-xs font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${visible[key] ? 'border-primary/40 bg-primary/5' : 'border-border bg-muted/30 opacity-45'}`}
              key={key}
              onClick={() =>
                setVisible((current) => ({ ...current, [key]: !current[key] }))
              }
              type="button"
            >
              <span aria-hidden="true" style={{ color }}>
                {symbol}
              </span>{' '}
              {label}
            </button>
          ))}
          <span className="self-center text-xs text-muted-foreground">
            {uiMessage(msgSharedByBothTrendPlots)}
          </span>
        </div>
      ) : (
        <p className="m-0 text-base text-muted-foreground">
          {uiMessageParts(
            msgCompareShowsAllThreeDifficultiesPreviousPeriodSparseComparison,
            { priorPeriod: formatPriorPeriod(view, timeFrame) },
          )}
        </p>
      )}
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Plot
          title={uiMessage(msgSuccessByDifficulty)}
          paired
          controls={
            <div className="grid min-w-0 justify-items-end gap-2">
              {onSaveTarget ? (
                <AnalyticsTargetEditor
                  key={goal.metric}
                  metric={goal.metric}
                  onSave={onSaveTarget}
                  targets={view.targets}
                />
              ) : (
                <span className="text-xs text-muted-foreground">
                  {goal.label} {outcomeText(goal.value)}
                </span>
              )}
              <Choice
                label={uiMessage(msgOutcomeMeasure)}
                value={measure}
                onChange={setMeasure}
                options={[
                  ['successRate', uiMessage(msgHardGoodEasy)],
                  ['goodEasyRate', uiMessage(msgGoodEasy)],
                ]}
              />
            </div>
          }
        >
          <ChartTable
            chart={
              mode === 'trend' ? (
                <ProblemTrendChart
                  kind="outcome"
                  rows={rows}
                  shown={shown}
                  {...chartOptions}
                />
              ) : (
                <ComparisonChart kind="outcome" {...chartOptions} />
              )
            }
            table={
              <HistoricalTable
                caption={uiMessage(msgSuccessByDifficultyExactValues)}
                headers={
                  mode === 'trend'
                    ? [
                        'Interval · difficulty',
                        'Recorded',
                        'Valid',
                        'Invalid excluded',
                        outcomeLabel(measure),
                        'Numerator / valid',
                        goal.label,
                        'Context',
                      ]
                    : [
                        'Difficulty',
                        'Recorded',
                        'Valid',
                        'Invalid excluded',
                        outcomeLabel(measure),
                        'Numerator / valid',
                        goal.label,
                        'Prior rate',
                        'Prior valid',
                        'Change',
                        'Prior period',
                      ]
                }
                rows={tableRows}
                resetKey={resetKey}
                cells={(row) => [
                  row.interval
                    ? `${formatHistoricalBucket(row.interval, timeFrame)} · ${row.difficulty.label}`
                    : row.difficulty.label,
                  row.stats.recordedAssessments,
                  row.stats.validRatings,
                  row.stats.excludedInvalidRatings,
                  outcomeText(row.stats[measure]),
                  uiMessage(msgCompactCountRatio, {
                    numerator: outcomeNumerator(row.stats, measure),
                    denominator: row.stats.validRatings,
                  }),
                  outcomeText(goal.value),
                  ...(row.previous
                    ? [
                        outcomeText(row.previous[measure]),
                        row.previous.validRatings,
                        comparisonText(row.stats, row.previous, measure),
                        period,
                      ]
                    : [
                        row.interval
                          ? historicalIntervalContext(row.interval, timeFrame)
                          : 'Selected period',
                      ]),
                ]}
              />
            }
          />
        </Plot>
        <Plot
          title={uiMessage(msgRecordedTimeByDifficulty)}
          paired
          controls={
            <div className="grid min-w-0 justify-items-end gap-2">
              <Choice
                label={uiMessage(msgTimeUnits)}
                value={units}
                onChange={setUnits}
                options={[
                  ['targetPercent', uiMessage(msgOfCurrentTarget)],
                  ['minutes', uiMessage(msgMinutes)],
                ]}
              />
              <Choice
                label={uiMessage(msgTimingPopulation)}
                value={timing}
                onChange={setTiming}
                options={[
                  ['all', uiMessage(msgAllTimedAssessments)],
                  ['successful', uiMessage(msgSuccessfulRatingsOnly)],
                ]}
                select
              />
              <span className="text-xs text-muted-foreground">
                <bdi>
                  {units === 'targetPercent'
                    ? uiMessage(msg100CurrentDifficultyTarget)
                    : difficulties
                        .map(({ key, label }) =>
                          uiMessage(msgMin265925, {
                            label: label,
                            value: view.timeTargetsMinutes[key],
                          }),
                        )
                        .join(' · ')}
                </bdi>
              </span>
            </div>
          }
        >
          <ChartTable
            chart={
              mode === 'trend' ? (
                <ProblemTrendChart
                  kind="time"
                  rows={rows}
                  shown={shown}
                  {...chartOptions}
                />
              ) : (
                <ComparisonChart kind="time" {...chartOptions} />
              )
            }
            table={
              <HistoricalTable
                caption={uiMessage(msgRecordedTimeByDifficultyExactValues)}
                headers={[
                  'Interval · difficulty',
                  'Raw recorded',
                  'Valid',
                  'Invalid',
                  'Timed / eligible',
                  'Median',
                  'Q1',
                  'Q3',
                  'Current target',
                  'Recorded seconds',
                  'Context',
                ]}
                rows={tableRows}
                resetKey={resetKey}
                cells={(row) => {
                  const key = row.difficulty.key
                  const stats = row.stats.time[timing]
                  const value = (seconds: number | null) =>
                    timeText(
                      timeValue(seconds, key, units, view.timeTargetsMinutes),
                      units,
                    )
                  return [
                    row.interval
                      ? `${formatHistoricalBucket(row.interval, timeFrame)} · ${row.difficulty.label}`
                      : row.difficulty.label,
                    row.stats.recordedAssessments,
                    row.stats.validRatings,
                    row.stats.excludedInvalidRatings,
                    uiMessage(msgCompactCountRatio, {
                      numerator: stats.timedAssessments,
                      denominator: stats.eligibleAssessments,
                    }),
                    value(stats.medianSeconds),
                    value(stats.q1Seconds),
                    value(stats.q3Seconds),
                    timeText(
                      units === 'minutes' ? view.timeTargetsMinutes[key] : 100,
                      units,
                    ),
                    stats.totalSeconds,
                    row.interval
                      ? historicalIntervalContext(row.interval, timeFrame)
                      : uiMessage(msgSelectedPeriod),
                  ]
                }}
              />
            }
          />
          <p className="m-0 text-base text-muted-foreground">
            {uiMessageParts(msgMedianWith13TimedObservationsMiddle50Requires, {
              timeAxis: timeAxis,
            })}
          </p>
        </Plot>
      </div>
      <Plot
        title={uiMessage(msgDifficultyMix)}
        controls={
          <Choice
            label={uiMessage(msgDifficultyMixMeasure)}
            value={mixMeasure}
            onChange={setMixMeasure}
            options={[
              ['assessments', uiMessage(msgAssessmentShare)],
              ['time', uiMessage(msgRecordedTimeShare)],
            ]}
          />
        }
      >
        <div
          aria-label={uiMessage(msgDifficultyMixLegend)}
          className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground"
        >
          {mixDifficulties.map(({ key, color, label, symbol }) => (
            <span key={key}>
              <span aria-hidden="true" style={{ color }}>
                {symbol}
              </span>{' '}
              {label}
            </span>
          ))}
        </div>
        <ChartTable
          chart={
            <DifficultyMixChart
              rows={mixRows}
              measure={mixMeasure}
              timeFrame={timeFrame}
              resetKey={`${cohort}:${mixMeasure}`}
            />
          }
          table={
            <HistoricalTable
              caption={uiMessage(msgDifficultyMixExactValues)}
              headers={[
                'Interval · difficulty',
                'Assessments',
                'Recorded seconds',
                'Share',
                'Context',
              ]}
              resetKey={`${cohort}:${mixMeasure}`}
              rows={mixRows.flatMap((row) =>
                mixDifficulties.map((difficulty, index) => ({
                  ...row,
                  id: `${row.id}:${difficulty.key}`,
                  difficulty,
                  share: mixShares(row, mixMeasure)[index] ?? null,
                })),
              )}
              cells={(row) => [
                `${formatHistoricalBucket(row, timeFrame)} · ${row.difficulty.label}`,
                row.difficulties[row.difficulty.key].recordedAssessments,
                row.difficulties[row.difficulty.key].time.all.totalSeconds,
                outcomeText(row.share),
                historicalIntervalContext(row, timeFrame),
              ]}
            />
          }
        />
      </Plot>
      <p className="m-0 text-base text-muted-foreground">
        {uiMessageParts(msgThePairedPlotsIncludeEasyMediumAndHardOnly, {
          historicalReportContext: historicalReportContext(timeFrame),
        })}
      </p>
      <details className="text-xs leading-relaxed text-muted-foreground">
        <summary>{uiMessage(msgCalculationDetails)}</summary>
        <p>
          {uiMessage(msgNewProblemsSelectsTheFirstRecordedAssessmentInRetained)}
        </p>
        <p>
          {uiMessageParts(
            msgDividesByAllValidRatingsIncludingAgainCurrentCatalog,
            { outcomeLabel: outcomeLabel(measure) },
          )}
        </p>
        <p>
          {uiMessage(
            msgRecordedAssessmentTimeExcludesPausedTimeCanIncludeRunning8d3c1a,
          )}
        </p>
      </details>
    </div>
  )
}

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
  select = false,
}: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (value: T) => void
  select?: boolean
}) {
  return select ? (
    <label className="grid min-w-0 gap-1 text-xs text-muted-foreground">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        className="h-9 max-w-full rounded border border-border bg-card px-2 text-xs font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        onChange={(event) => onChange(event.target.value as T)}
        value={value}
      >
        {options.map(([key, title]) => (
          <option dir="auto" key={key} value={key}>
            {title}
          </option>
        ))}
      </select>
    </label>
  ) : (
    <div
      aria-label={label}
      role="group"
      className="inline-flex max-w-full flex-wrap rounded border border-border bg-muted/30 p-0.5"
    >
      {options.map(([key, title]) => (
        <button
          type="button"
          key={key}
          aria-pressed={value === key}
          onClick={() => onChange(key)}
          className={`rounded px-2.5 py-1.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${value === key ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'}`}
        >
          <bdi>{title}</bdi>
        </button>
      ))}
    </div>
  )
}
function Plot({
  title,
  controls,
  children,
  paired = false,
}: {
  title: string
  controls: ReactNode
  children: ReactNode
  paired?: boolean
}) {
  return (
    <section
      aria-label={title}
      className="relative grid min-w-0 content-start gap-3 rounded border border-border p-3"
    >
      <div
        className={
          paired
            ? 'grid min-w-0 content-start gap-2 lg:min-h-32'
            : 'flex min-w-0 flex-wrap items-start justify-between gap-2'
        }
      >
        <h3 className="m-0 text-base font-semibold">
          <bdi>{title}</bdi>
        </h3>
        {controls}
      </div>
      {children}
    </section>
  )
}
function formatPriorPeriod(
  view: ProblemView,
  timeFrame?: HistoricalChartTimeFrame,
) {
  if (view.previousPeriod === null)
    return uiMessage(msgNoPreviousPeriodForAllTime)
  const formatter = getDateFormatter({
    dateStyle: 'medium',
    timeZone: timeFrame?.timeZone ?? 'UTC',
  })
  return `${formatter.format(new Date(view.previousPeriod.start))}–${formatter.format(new Date(view.previousPeriod.asOf))}`
}
