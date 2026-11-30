import { msgBelowFiveWatchStatus } from '@/lib/i18n/messages'
import { message as uiMessage, displayNumber, displayList } from '@/lib/i18n'
import {
  msgAtOrAbove55,
  msgAtOrAbove5Days,
  msgBacklogDetailSection,
  msgBacklogDetails,
  msgBacklogExactValues,
  msgBacklogMethodPages,
  msgBacklogOverview,
  msgBacklogRows,
  msgBelow5Days,
  msgCurrentBacklog,
  msgCurrentOverdueKnownDays,
  msgDailyOverdueLast30Days,
  msgDailySummariesOverTheIndependentLast30LocalDays,
  msgDate,
  msgDaysf6bb0f,
  msgDetails,
  msgGreenLt5Amber5UnknownBreaks,
  msgGreenMeansFewerThan5OverdueProblemsAmberMeans,
  msgHistoricalOverdueBacklogCouldNotBeReconstructedForThis,
  msgKnownDays,
  msgKnownPeak,
  msgKnownPeakKnownAndUnknownDaysDescribeThisIndependent,
  msgLast30LocalDatesThrough,
  msgMethod,
  msgNotMeasured,
  msgOverdueBacklog,
  msgOverview,
  msgReconstructedAtLocalDayEnd,
  msgReconstructedThroughAsOfInProgress,
  msgReportAsOf,
  msgSelectedDays,
  msgSelectedPeriod,
  msgSummary,
  msgSummaryField,
  msgTheCurrentValueIsTheSuppliedLastDayCount,
  msgThrough,
  msgTimezone,
  msgTimezoneFallback,
  msgTo,
  msgUnavailable,
  msgUnknown,
  msgUnknownDays,
  msgUnknownDaysAreNotMeasuredAndBreakStraightConnections,
  msgYDomain,
  msgYTicks,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import type { AnalyticsViews } from '../../api/analytics-contracts'
import { AnalyticsCardPager } from '../analytics-card-controls'
import { AnalyticsChartPanel } from '../analytics-chart-panel'
import { AnalyticsExactTable } from '../analytics-exact-table'
import { historicalReportContext } from '../charts/historical-chart-model'
import { backlogProvenanceText, OverdueBacklogChart } from '../workload-views'
export interface BacklogCardProps {
  view: AnalyticsViews['overdueBacklog']
}
type Section = 'days' | 'summary' | 'method'
type ExactRow = {
  id: string
  label: string
  values: Record<string, string | number>
}
export function BacklogCard({ view }: BacklogCardProps) {
  const [mode, setMode] = useState<'overview' | 'details'>('overview')
  const [section, setSection] = useState<Section>('days')
  const messageRef = useRef<HTMLParagraphElement>(null)
  const [messageHeight, setMessageHeight] = useState(0)
  useEffect(() => {
    const element = messageRef.current
    if (!element || mode !== 'overview') return
    const measure = () => {
      const height = element.getBoundingClientRect().height
      if (height > 0) setMessageHeight(height)
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [mode, view.knownDays])
  const key = JSON.stringify([view.timeFrame, view.rows.map((row) => row.date)])
  const [pagination, setPagination] = useState({ key, page: 0 })
  if (pagination.key !== key) setPagination({ key, page: 0 })
  const page = pagination.key === key ? pagination.page : 0
  const setPage = (page: number) => setPagination({ key, page })
  const context = uiMessage(msgLast30LocalDatesThrough, {
    historicalReportContext: historicalReportContext(view.timeFrame),
    value: view.rows[0]?.date ?? uiMessage(msgUnavailable),
    value2: view.rows.at(-1)?.date ?? uiMessage(msgUnavailable),
  })
  const methodPages = [
    <div key="reconstruction" className="cp-workload-copy">
      <p>{uiMessage(msgDailySummariesOverTheIndependentLast30LocalDays)}</p>
      <p>
        {uiMessage(msgUnknownDaysAreNotMeasuredAndBreakStraightConnections)}
      </p>
    </div>,
    <div key="threshold" className="cp-workload-copy">
      <p>{uiMessage(msgGreenMeansFewerThan5OverdueProblemsAmberMeans)}</p>
      <p>{uiMessage(msgTheCurrentValueIsTheSuppliedLastDayCount)}</p>
    </div>,
    <div key="context" className="cp-workload-copy">
      <p>{context}</p>
      <p>{uiMessage(msgKnownPeakKnownAndUnknownDaysDescribeThisIndependent)}</p>
    </div>,
  ]
  const rows: ExactRow[] =
    section === 'summary'
      ? [
          [
            uiMessage(msgCurrentBacklog),
            view.currentBacklog ?? uiMessage(msgNotMeasured),
          ],
          [uiMessage(msgKnownPeak), view.peak ?? uiMessage(msgNotMeasured)],
          [uiMessage(msgKnownDays), view.knownDays],
          [uiMessage(msgUnknownDays), view.selectedDays - view.knownDays],
          [uiMessage(msgBelow5Days), view.withinWatchDays],
          [uiMessage(msgAtOrAbove5Days), view.aboveWatchDays],
          [uiMessage(msgSelectedDays), view.selectedDays],
          [uiMessage(msgReportAsOf), view.timeFrame.asOf],
          [uiMessage(msgTimezone), view.timeFrame.timeZone],
          [
            uiMessage(msgTimezoneFallback),
            String(view.timeFrame.timeZoneFallback),
          ],
          [
            uiMessage(msgSelectedPeriod),
            uiMessage(msgThrough, {
              value: view.rows[0]?.date ?? uiMessage(msgUnavailable),
              value2: view.rows.at(-1)?.date ?? uiMessage(msgUnavailable),
            }),
          ],
          [
            uiMessage(msgYDomain),
            uiMessage(msgTo, {
              minimum: view.scale.domain[0],
              maximum: view.scale.domain[1],
            }),
          ],
          [
            uiMessage(msgYTicks),
            displayList(view.scale.ticks.map((value) => displayNumber(value))),
          ],
        ].map(([label, value]) => ({
          id: String(label),
          label:
            typeof label === 'number' ? displayNumber(label) : String(label),
          values: { Value: value! },
        }))
      : view.rows.map((row) => ({
          id: row.date,
          label: row.date,
          values: {
            'Overdue problems': row.overdueCount ?? uiMessage(msgNotMeasured),
            'In progress': String(row.inProgress),
            'Watch status':
              row.overdueCount === null
                ? uiMessage(msgUnknown)
                : row.overdueCount < 5
                  ? uiMessage(msgBelowFiveWatchStatus)
                  : uiMessage(msgAtOrAbove55),
            'Observation context': row.inProgress
              ? uiMessage(msgReconstructedThroughAsOfInProgress)
              : uiMessage(msgReconstructedAtLocalDayEnd),
            'Scheduling provenance': backlogProvenanceText(row),
            'Report as of': view.timeFrame.asOf,
            Timezone: view.timeFrame.timeZone,
            'Timezone fallback': String(view.timeFrame.timeZoneFallback),
            'Selected period': uiMessage(msgThrough, {
              value: view.rows[0]?.date ?? uiMessage(msgUnavailable),
              value2: view.rows.at(-1)?.date ?? uiMessage(msgUnavailable),
            }),
            'Period start': view.timeFrame.periodStart,
            'Period end (exclusive)': view.timeFrame.periodEnd,
          },
        }))
  const label = uiMessage(msgBacklogExactValues, {
    value:
      section === 'days' ? uiMessage(msgDaysf6bb0f) : uiMessage(msgSummary),
  })
  const fields = Object.keys(rows[0]?.values ?? {}).map((key) => ({
    key,
    label: key,
    value: (row: ExactRow) => row.values[key],
  }))
  return (
    <AnalyticsChartPanel
      compact
      className="cp-backlog-card"
      id="analytics-backlog"
      title={uiMessage(msgOverdueBacklog)}
      description={uiMessage(msgDailyOverdueLast30Days)}
      mode={mode}
      headerAction={
        <Button
          className="cp-analytics-card-control"
          size="sm"
          variant="ghost"
          aria-label={
            mode === 'overview'
              ? uiMessage(msgBacklogDetails)
              : uiMessage(msgBacklogOverview)
          }
          onClick={() => setMode(mode === 'overview' ? 'details' : 'overview')}
        >
          {mode === 'overview' ? uiMessage(msgDetails) : uiMessage(msgOverview)}
        </Button>
      }
      hero={
        <div className="cp-workload-hero">
          <strong data-testid="backlog-current">
            {view.currentBacklog === null
              ? uiMessage(msgUnavailable)
              : displayNumber(view.currentBacklog)}
          </strong>
          <span>
            {uiMessageParts(msgCurrentOverdueKnownDays, {
              knownDays: view.knownDays,
              selectedDays: view.selectedDays,
            })}
          </span>
        </div>
      }
      footer={
        mode === 'overview' ? (
          <span>{uiMessage(msgGreenLt5Amber5UnknownBreaks)}</span>
        ) : (
          <AnalyticsCardPager
            label={
              section === 'method'
                ? uiMessage(msgBacklogMethodPages)
                : uiMessage(msgBacklogRows)
            }
            page={page}
            pageSize={1}
            rowCount={section === 'method' ? methodPages.length : rows.length}
            onPageChange={setPage}
          />
        )
      }
    >
      {(geometry) => (
        <div className="cp-workload-content">
          {mode === 'overview' ? (
            <>
              {view.knownDays === 0 ? (
                <p ref={messageRef}>
                  {uiMessage(
                    msgHistoricalOverdueBacklogCouldNotBeReconstructedForThis,
                  )}
                </p>
              ) : null}
              <OverdueBacklogChart
                key={key}
                view={view}
                timeFrame={view.timeFrame}
                compact={{
                  width: geometry.width,
                  height: Math.max(
                    0,
                    geometry.bodyHeight -
                      (view.knownDays === 0
                        ? (messageHeight || (geometry.width < 360 ? 54 : 36)) +
                          8
                        : 0),
                  ),
                }}
              />
            </>
          ) : (
            <>
              <select
                className="cp-analytics-adapter-select"
                aria-label={uiMessage(msgBacklogDetailSection)}
                value={section}
                onChange={(event) => {
                  setSection(event.target.value as Section)
                  setPage(0)
                }}
              >
                <option value="days">{uiMessage(msgDaysf6bb0f)}</option>
                <option value="summary">{uiMessage(msgSummary)}</option>
                <option value="method">{uiMessage(msgMethod)}</option>
              </select>
              {section === 'method' ? (
                methodPages[Math.min(page, methodPages.length - 1)]
              ) : (
                <AnalyticsExactTable
                  key={section}
                  label={label}
                  rows={rows}
                  rowKey={(row) => row.id}
                  rowLabel={(row) => row.label}
                  rowLabelHeading={
                    section === 'days'
                      ? uiMessage(msgDate)
                      : uiMessage(msgSummaryField)
                  }
                  fields={fields}
                  width={geometry.width}
                  page={page}
                  pageSize={1}
                  onPageChange={setPage}
                  resetKey={key}
                />
              )}
            </>
          )}
        </div>
      )}
    </AnalyticsChartPanel>
  )
}
