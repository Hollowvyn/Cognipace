import { message as uiMessage, displayList, displayNumber } from '@/lib/i18n'
import {
  msg14DayTotal,
  msgAsOf,
  msgDate,
  msgDaysf6bb0f,
  msgDetails,
  msgDue,
  msgDueEarlierTodayRemainsDueTodayOnlyCardsDue,
  msgDueOverdue,
  msgDueSolidGreen,
  msgEveryDateIncludingZeroIsAvailableToPointerTap,
  msgFallback,
  msgFixedActiveNonSuspendedFSRSScheduleSnapshotTodayPlus,
  msgForwardPeriod,
  msgForwardScheduleContextIsIndependentOfHistoricalPageSelection,
  msgLocalDates,
  msgMethod,
  msgNext14LocalDates,
  msgNoReviewsAreCurrentlyScheduledInTheNext14,
  msgOverdue,
  msgOverdueHatchedPink,
  msgOverview,
  msgReportAsOf,
  msgReviewsb18563,
  msgScheduledReviewsNext14Days,
  msgSummary,
  msgSummaryField,
  msgThisSnapshotDoesNotSimulateFutureReviewsOrRescheduling,
  msgThrough,
  msgTimezone,
  msgTimezone354aba,
  msgTimezoneFallback,
  msgTo,
  msgToday,
  msgTodayDue,
  msgTodayOverdue,
  msgTodayTotal,
  msgUnavailable,
  msgUpcomingDetailSection,
  msgUpcomingDetails,
  msgUpcomingExactValues,
  msgUpcomingMethodPages,
  msgUpcomingOverview,
  msgUpcomingReviewLoadLegend,
  msgUpcomingReviews,
  msgUpcomingRows,
  msgYDomain,
  msgYTicks,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import type {
  AnalyticsTimeFrame,
  AnalyticsViews,
} from '../../api/analytics-contracts'
import { AnalyticsCardPager } from '../analytics-card-controls'
import { AnalyticsChartPanel } from '../analytics-chart-panel'
import { AnalyticsExactTable } from '../analytics-exact-table'
import { UpcomingLoadChart } from '../workload-views'
export interface UpcomingCardProps {
  view: AnalyticsViews['upcomingReviewLoad']
  reportContext: Pick<
    AnalyticsTimeFrame,
    'asOf' | 'timeZone' | 'timeZoneFallback'
  >
}
type Section = 'days' | 'summary' | 'method'
type ExactRow = {
  id: string
  label: string
  values: Record<string, string | number>
}
export function UpcomingCard({ view, reportContext }: UpcomingCardProps) {
  const [mode, setMode] = useState<'overview' | 'details'>('overview')
  const [section, setSection] = useState<Section>('days')
  const legendRef = useRef<HTMLUListElement>(null)
  const messageRef = useRef<HTMLParagraphElement>(null)
  const [copyHeights, setCopyHeights] = useState({ legend: 0, message: 0 })
  const key = JSON.stringify([
    reportContext.asOf,
    reportContext.timeZone,
    reportContext.timeZoneFallback,
    view.rows.map((row) => row.date),
  ])
  const [pagination, setPagination] = useState({ key, page: 0 })
  if (pagination.key !== key) setPagination({ key, page: 0 })
  const page = pagination.key === key ? pagination.page : 0
  const setPage = (page: number) => setPagination({ key, page })
  const first = view.rows[0],
    last = view.rows.at(-1)
  const due = view.rows.reduce((sum, row) => sum + row.dueCount, 0),
    overdue = view.rows.reduce((sum, row) => sum + row.overdueCount, 0)
  useEffect(() => {
    if (mode !== 'overview') return
    const measure = () => {
      const legend = legendRef.current?.getBoundingClientRect().height ?? 0
      const message = messageRef.current?.getBoundingClientRect().height ?? 0
      setCopyHeights((current) =>
        current.legend === legend && current.message === message
          ? current
          : { legend, message },
      )
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    if (legendRef.current) observer.observe(legendRef.current)
    if (messageRef.current) observer.observe(messageRef.current)
    return () => observer.disconnect()
  }, [mode, due, overdue])
  const horizon = uiMessage(msgThrough, {
    value: first?.date ?? uiMessage(msgUnavailable),
    value2: last?.date ?? uiMessage(msgUnavailable),
  })
  const methodPages = [
    <div key="snapshot" className="cp-workload-copy">
      <p>
        {uiMessage(msgFixedActiveNonSuspendedFSRSScheduleSnapshotTodayPlus)}
      </p>
      <p>{uiMessage(msgDueEarlierTodayRemainsDueTodayOnlyCardsDue)}</p>
    </div>,
    <div key="model" className="cp-workload-copy">
      <p>
        {uiMessage(msgThisSnapshotDoesNotSimulateFutureReviewsOrRescheduling)}
      </p>
      <p>{uiMessage(msgEveryDateIncludingZeroIsAvailableToPointerTap)}</p>
    </div>,
    <div key="context" className="cp-workload-copy">
      <p>{uiMessageParts(msgNext14LocalDates, { horizon: horizon })}</p>
      <p>{uiMessageParts(msgAsOf, { asOf: reportContext.asOf })}</p>
      <p>
        {uiMessageParts(msgTimezone354aba, {
          timeZone: reportContext.timeZone,
          value: reportContext.timeZoneFallback ? uiMessage(msgFallback) : '',
        })}
      </p>
      <p>
        {uiMessage(
          msgForwardScheduleContextIsIndependentOfHistoricalPageSelection,
        )}
      </p>
    </div>,
  ]
  const rows: ExactRow[] =
    section === 'summary'
      ? [
          [uiMessage(msg14DayTotal), due + overdue],
          [uiMessage(msgDue), due],
          [uiMessage(msgOverdue), overdue],
          [
            uiMessage(msgTodayTotal),
            first ? first.dueCount + first.overdueCount : 0,
          ],
          [uiMessage(msgTodayDue), first?.dueCount ?? 0],
          [uiMessage(msgTodayOverdue), first?.overdueCount ?? 0],
          [uiMessage(msgLocalDates), view.rows.length],
          [uiMessage(msgForwardPeriod), horizon],
          [uiMessage(msgReportAsOf), reportContext.asOf],
          [uiMessage(msgTimezone), reportContext.timeZone],
          [
            uiMessage(msgTimezoneFallback),
            String(reportContext.timeZoneFallback),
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
          label: row.today ? uiMessage(msgToday, { date: row.date }) : row.date,
          values: {
            Due: row.dueCount,
            Overdue: row.overdueCount,
            Total: row.dueCount + row.overdueCount,
            Today: String(row.today),
            'Report as of': reportContext.asOf,
            Timezone: reportContext.timeZone,
            'Timezone fallback': String(reportContext.timeZoneFallback),
            'Forward period': horizon,
          },
        }))
  const label = uiMessage(msgUpcomingExactValues, {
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
      className="cp-upcoming-card"
      id="analytics-upcoming"
      title={uiMessage(msgUpcomingReviews)}
      description={uiMessage(msgScheduledReviewsNext14Days)}
      mode={mode}
      headerAction={
        <Button
          className="cp-analytics-card-control"
          size="sm"
          variant="ghost"
          aria-label={
            mode === 'overview'
              ? uiMessage(msgUpcomingDetails)
              : uiMessage(msgUpcomingOverview)
          }
          onClick={() => setMode(mode === 'overview' ? 'details' : 'overview')}
        >
          {mode === 'overview' ? uiMessage(msgDetails) : uiMessage(msgOverview)}
        </Button>
      }
      hero={
        <div className="cp-workload-hero">
          <strong>
            {uiMessageParts(msgReviewsb18563, { value: due + overdue })}
          </strong>
          <span>
            {uiMessageParts(msgDueOverdue, { due: due, overdue: overdue })}
          </span>
        </div>
      }
      footer={
        mode === 'overview' ? (
          <span>{horizon}</span>
        ) : (
          <AnalyticsCardPager
            label={
              section === 'method'
                ? uiMessage(msgUpcomingMethodPages)
                : uiMessage(msgUpcomingRows)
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
              {due + overdue === 0 ? (
                <p>{uiMessage(msgNoReviewsAreCurrentlyScheduledInTheNext14)}</p>
              ) : null}
              <UpcomingLoadChart
                key={key}
                view={view}
                reportContext={reportContext}
                compact={{
                  width: geometry.width,
                  height: Math.max(
                    0,
                    geometry.bodyHeight -
                      (copyHeights.legend || (geometry.width < 360 ? 36 : 18)) -
                      8 -
                      (due + overdue === 0
                        ? (copyHeights.message ||
                            (geometry.width < 360 ? 36 : 18)) + 8
                        : 0),
                  ),
                }}
              />
              <ul
                ref={legendRef}
                className="cp-workload-legend"
                aria-label={uiMessage(msgUpcomingReviewLoadLegend)}
              >
                <li>{uiMessage(msgDueSolidGreen)}</li>
                <li>{uiMessage(msgOverdueHatchedPink)}</li>
              </ul>
            </>
          ) : (
            <>
              <select
                className="cp-analytics-adapter-select"
                aria-label={uiMessage(msgUpcomingDetailSection)}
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
