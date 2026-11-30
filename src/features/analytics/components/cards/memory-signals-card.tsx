import {
  msgMemorySignalsScopePages,
  msgMemorySignalsMethodPages,
} from '@/lib/i18n/messages'
import { message as uiMessage } from '@/lib/i18n'
import {
  msgAsOf,
  msgBelowRecallMeansEstimatedRecallBelowTheFSRSScheduling,
  msgCurrentActiveNonSuspendedReviewedProblemsWithFSRSData,
  msgDetails,
  msgEachProblemShowsAllOfItsCurrentFlagsIn,
  msgFallback,
  msgLowDurabilityMeansTheModeledTotalLatestReviewTo,
  msgMemorySignals,
  msgMemorySignalsDetailSection,
  msgMemorySignalsDetails,
  msgMemorySignalsExactProblems,
  msgMemorySignalsOverview,
  msgMemorySignalsProblems,
  msgMethod,
  msgNoCurrentMemorySignals,
  msgOverview,
  msgProblems8e6b86,
  msgProblemsThatNeedAttention,
  msgQualifying,
  msgQualifyingFirstBySeverity,
  msgQualifyingReturnedBySeverity,
  msgQualifyingReturnedBySeverityTheListShowsUpTo,
  msgScope,
  msgSeverityOrderPrioritizesBelowRecallByLargestShortfallThen,
  msgText7577ff,
  msgText8ff03b,
  msgTimezone354aba,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { createLeetCodeProblemUrl } from '@/lib/leetcode'
import type {
  AnalyticsTimeFrame,
  AnalyticsViews,
} from '../../api/analytics-contracts'
import {
  AnalyticsCardPager,
  clampAnalyticsPage,
} from '../analytics-card-controls'
import {
  AnalyticsChartPanel,
  type AnalyticsCardGeometry,
} from '../analytics-chart-panel'
export interface MemorySignalsCardProps {
  view: AnalyticsViews['memorySignals']
  reportContext: Pick<
    AnalyticsTimeFrame,
    'asOf' | 'timeZone' | 'timeZoneFallback'
  >
}
type Section = 'problems' | 'scope' | 'method'
type Row = AnalyticsViews['memorySignals']['rows'][number]
function pageSize(
  geometry: AnalyticsCardGeometry,
  rows: Row[],
  details: boolean,
) {
  const chars = Math.max(12, Math.floor((geometry.width - 32) / 7))
  const height = Math.max(
    70,
    ...rows.map(
      (row) =>
        Math.ceil(row.title.length / chars) * 18 +
        row.reasons.reduce(
          (sum, reason) =>
            sum +
            Math.ceil(
              (reason.label.length + (details ? reason.kind.length + 3 : 0)) /
                chars,
            ) *
              18,
          0,
        ) +
        30,
    ),
  )
  return Math.max(
    1,
    Math.min(
      geometry.problemPageSize,
      Math.floor((geometry.bodyHeight - (details ? 40 : 0)) / height),
    ),
  )
}
export function MemorySignalsCard({
  view,
  reportContext,
}: MemorySignalsCardProps) {
  const [mode, setMode] = useState<'overview' | 'details'>('overview')
  const [section, setSection] = useState<Section>('problems')
  const key = JSON.stringify([
    reportContext.asOf,
    reportContext.timeZone,
    reportContext.timeZoneFallback,
    view.rows.map((row) => [row.rank, row.slug]),
  ])
  const [pagination, setPagination] = useState({ key, page: 0, copyPage: 0 })
  if (pagination.key !== key) setPagination({ key, page: 0, copyPage: 0 })
  const page = pagination.key === key ? pagination.page : 0
  const copyPage = pagination.key === key ? pagination.copyPage : 0
  const setPage = (page: number) =>
    setPagination((current) => ({ ...current, key, page }))
  const setCopyPage = (copyPage: number) =>
    setPagination((current) => ({ ...current, key, copyPage }))
  const scopePages = [
    <div key="counts" className="cp-signals-copy">
      <p>
        {uiMessageParts(msgQualifyingReturnedBySeverityTheListShowsUpTo, {
          totalQualifying: view.totalQualifying,
          length: view.rows.length,
        })}
      </p>
      <p>
        {uiMessage(msgCurrentActiveNonSuspendedReviewedProblemsWithFSRSData)}
      </p>
    </div>,
    <div key="context" className="cp-signals-copy">
      <p>{uiMessageParts(msgAsOf, { asOf: reportContext.asOf })}</p>
      <p>
        {uiMessageParts(msgTimezone354aba, {
          timeZone: reportContext.timeZone,
          value: reportContext.timeZoneFallback ? uiMessage(msgFallback) : '',
        })}
      </p>
    </div>,
  ]
  const methodPages = [
    <div key="reasons" className="cp-signals-copy">
      <p>
        {uiMessage(msgBelowRecallMeansEstimatedRecallBelowTheFSRSScheduling)}
      </p>
      <p>{uiMessage(msgLowDurabilityMeansTheModeledTotalLatestReviewTo)}</p>
    </div>,
    <div key="rank" className="cp-signals-copy">
      <p>
        {uiMessage(
          msgSeverityOrderPrioritizesBelowRecallByLargestShortfallThen,
        )}
      </p>
      <p>{uiMessage(msgEachProblemShowsAllOfItsCurrentFlagsIn)}</p>
    </div>,
  ]
  scopePages.reverse()
  const countCopy =
    view.totalQualifying > view.rows.length
      ? uiMessage(msgQualifyingFirstBySeverity, {
          totalQualifying: view.totalQualifying,
          length: view.rows.length,
        })
      : uiMessage(msgQualifyingReturnedBySeverity, {
          totalQualifying: view.totalQualifying,
          length: view.rows.length,
        })
  const isProblems = mode === 'overview' || section === 'problems'
  const copies = section === 'scope' ? scopePages : methodPages
  return (
    <AnalyticsChartPanel
      compact
      className="cp-memory-signals-card"
      id="analytics-memory-signals"
      title={uiMessage(msgMemorySignals)}
      description={uiMessage(msgProblemsThatNeedAttention)}
      mode={mode}
      headerAction={
        <Button
          className="cp-analytics-card-control"
          size="sm"
          variant="ghost"
          aria-label={
            mode === 'overview'
              ? uiMessage(msgMemorySignalsDetails)
              : uiMessage(msgMemorySignalsOverview)
          }
          onClick={() => setMode(mode === 'overview' ? 'details' : 'overview')}
        >
          {mode === 'overview' ? uiMessage(msgDetails) : uiMessage(msgOverview)}
        </Button>
      }
      hero={
        <div className="cp-signals-hero">
          <strong>
            {uiMessageParts(msgQualifying, {
              totalQualifying: view.totalQualifying,
            })}
          </strong>
          <span>{countCopy}</span>
        </div>
      }
      footer={(geometry) =>
        isProblems ? (
          <AnalyticsCardPager
            label={uiMessage(msgMemorySignalsProblems)}
            page={page}
            pageSize={pageSize(geometry, view.rows, mode === 'details')}
            rowCount={view.rows.length}
            onPageChange={setPage}
          />
        ) : (
          <AnalyticsCardPager
            label={
              section === 'scope'
                ? uiMessage(msgMemorySignalsScopePages)
                : uiMessage(msgMemorySignalsMethodPages)
            }
            page={copyPage}
            pageSize={1}
            rowCount={copies.length}
            onPageChange={setCopyPage}
          />
        )
      }
    >
      {(geometry) => {
        const size = pageSize(geometry, view.rows, mode === 'details'),
          start = clampAnalyticsPage(page, view.rows.length, size) * size
        return (
          <div className="cp-signals-content">
            {mode === 'details' ? (
              <select
                className="cp-analytics-adapter-select"
                aria-label={uiMessage(msgMemorySignalsDetailSection)}
                value={section}
                onChange={(event) => {
                  setSection(event.target.value as Section)
                  setCopyPage(0)
                }}
              >
                <option value="problems">{uiMessage(msgProblems8e6b86)}</option>
                <option value="scope">{uiMessage(msgScope)}</option>
                <option value="method">{uiMessage(msgMethod)}</option>
              </select>
            ) : null}
            {isProblems ? (
              view.rows.length ? (
                <ol
                  className="cp-signals-problems"
                  aria-label={
                    mode === 'overview'
                      ? uiMessage(msgMemorySignalsProblems)
                      : uiMessage(msgMemorySignalsExactProblems)
                  }
                  start={view.rows[start]?.rank ?? 1}
                >
                  {view.rows.slice(start, start + size).map((row) => (
                    <li key={row.slug} value={row.rank}>
                      <div className="cp-signals-title">
                        <span>
                          {uiMessageParts(msgText8ff03b, { rank: row.rank })}
                        </span>
                        <a
                          href={createLeetCodeProblemUrl(row.slug)}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <bdi>{row.title}</bdi>
                        </a>
                      </div>
                      <ul className="cp-signals-reasons">
                        {row.reasons.map((reason, index) => (
                          <li
                            key={`${reason.kind}-${index}`}
                            data-signal-kind={reason.kind}
                          >
                            {mode === 'details' ? (
                              <span className="cp-signal-kind">
                                {uiMessageParts(msgText7577ff, {
                                  kind: reason.kind,
                                })}
                              </span>
                            ) : null}
                            {reason.label}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ol>
              ) : (
                <p>{uiMessage(msgNoCurrentMemorySignals)}</p>
              )
            ) : (
              copies[Math.min(copyPage, copies.length - 1)]
            )}
          </div>
        )
      }}
    </AnalyticsChartPanel>
  )
}
