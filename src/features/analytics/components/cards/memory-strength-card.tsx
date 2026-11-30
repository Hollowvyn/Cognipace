import { getNumberFormatter, message as uiMessage } from '@/lib/i18n'
import {
  msgBucket,
  msgDashedContinuityCrossesInternalEvidenceGapsWithoutAddingReviews,
  msgDaysee919a,
  msgDetails,
  msgDiscreteIntervalMedians,
  msgEvidence,
  msgFiniteMedianQ1AndQ3Required,
  msgFiniteZeroAndSubdayMediansAreMeasuredASingle,
  msgInProgress,
  msgIntervals,
  msgMemoryStrength,
  msgMemoryStrengthDetailSection,
  msgMemoryStrengthDetails,
  msgMemoryStrengthExactValues,
  msgMemoryStrengthIsTheReconstructedPostReviewFSRSStability,
  msgMemoryStrengthMethodPages,
  msgMemoryStrengthOverview,
  msgMemoryStrengthRows,
  msgMethod,
  msgNeeds4EligibleReviews,
  msgNoEligibleStabilityEvidence,
  msgNoValidPostReviewFSRSStabilityIsAvailableIn,
  msgNoValidPostReviewFSRSStabilityMeansUnavailableThe,
  msgNoValidPostReviewStability,
  msgOneIntervalNoTrendYet,
  msgOverview,
  msgPostReviewFSRSStability,
  msgReadinessField,
  msgReviewsLatestMedian,
  msgSupported,
  msgTextb721e4,
  msgTheLatestSupportedMedianAndItsEligibleCountDescribe,
  msgUnavailable,
} from '@/lib/i18n/messages'
import { msgFormattedDayCount } from '@/lib/i18n/quantity-messages'

import type {
  AnalyticsReadiness,
  AnalyticsViews,
} from '../../api/analytics-contracts'
import type { HistoricalChartTimeFrame } from '../charts/historical-chart'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import {
  AnalyticsChartPanel,
  type AnalyticsCardGeometry,
} from '../analytics-chart-panel'
import { AnalyticsCardPager } from '../analytics-card-controls'
import { AnalyticsExactTable } from '../analytics-exact-table'
import {
  MemoryLegend,
  MemoryStrengthPlot,
  memoryStrengthRows,
  memoryModelProvenanceText,
} from '../memory-practice-views'
import {
  formatHistoricalBucket,
  historicalIntervalContext,
  historicalReportContext,
} from '../charts/historical-chart-model'
export interface MemoryStrengthCardProps {
  view: AnalyticsViews['memoryStrength']
  timeFrame?: HistoricalChartTimeFrame | undefined
  readiness?: AnalyticsReadiness | undefined
}
type Section = 'intervals' | 'evidence' | 'method'
type ExactRow = { id: string; label: string; values: Record<string, ReactNode> }
const finite = (value: number | null): value is number =>
  value !== null && Number.isFinite(value)
const days = (value: number | null) =>
  finite(value)
    ? uiMessage(msgDaysee919a, { value: value })
    : uiMessage(msgUnavailable)
function headlineDays(value: number | null) {
  if (!finite(value)) return uiMessage(msgUnavailable)
  const scientific =
    Math.abs(value) >= 100_000 || (value !== 0 && Math.abs(value) < 0.01)
  return uiMessage(msgFormattedDayCount, {
    count: value,
    formatted: getNumberFormatter({
      maximumSignificantDigits: 3,
      notation: scientific ? 'scientific' : 'standard',
    }).format(value),
  })
}
const pageSize = (geometry: AnalyticsCardGeometry) =>
  Math.min(geometry.tablePageSize, geometry.width >= 480 ? 2 : 1)
export function MemoryStrengthCard({
  view,
  timeFrame,
  readiness,
}: MemoryStrengthCardProps) {
  const [mode, setMode] = useState<'overview' | 'details'>('overview')
  const [section, setSection] = useState<Section>('intervals')
  const [pagination, setPagination] = useState({ key: '', page: 0, method: 0 })
  const rows = memoryStrengthRows(view.rows)
  const supported = rows.filter((row) => finite(row.medianStrengthDays))
  const latest = supported.at(-1)
  const resetKey = `${timeFrame?.asOf}:${timeFrame?.requestedDays}:${timeFrame?.timeZone}:${timeFrame?.grouping?.unit}:${timeFrame?.grouping?.step}:${section}:${rows.map((row) => row.id).join('|')}`
  if (pagination.key !== resetKey)
    setPagination({ key: resetKey, page: 0, method: 0 })
  const page = pagination.key === resetKey ? pagination.page : 0
  const setPage = (page: number) =>
    setPagination((current) => ({ ...current, key: resetKey, page }))
  const methodPage = pagination.key === resetKey ? pagination.method : 0
  const setMethodPage = (method: number) =>
    setPagination((current) => ({ ...current, key: resetKey, method }))
  const exactRows: ExactRow[] =
    section === 'evidence'
      ? Object.entries(readiness ?? { status: 'Readiness unavailable' }).map(
          ([key, value]) => ({
            id: key,
            label: key,
            values: {
              Value:
                typeof value === 'object'
                  ? JSON.stringify(value)
                  : String(value),
            },
          }),
        )
      : rows.map((row) => {
          const hasRange =
            row.eligibleReviews >= 4 &&
            finite(row.medianStrengthDays) &&
            finite(row.q1) &&
            finite(row.q3)
          return {
            id: row.id,
            label: uiMessage(msgTextb721e4, {
              historicalBucket: formatHistoricalBucket(row, timeFrame),
              value: row.isPartial ? uiMessage(msgInProgress) : '',
            }),
            values: {
              'Median strength': days(row.medianStrengthDays),
              'Middle 50%': hasRange
                ? `${days(row.q1)}–${days(row.q3)}`
                : uiMessage(msgUnavailable),
              'Eligible reviews': row.eligibleReviews,
              'Observed reviews': row.observedReviews ?? row.eligibleReviews,
              'Median change': finite(row.medianChangeDays)
                ? `${row.medianChangeDays >= 0 ? '+' : ''}${days(row.medianChangeDays)}`
                : uiMessage(msgUnavailable),
              'Model provenance': memoryModelProvenanceText(row),
              Evidence: row.evidence,
              'Period context': historicalIntervalContext(row, timeFrame),
              'Raw Q1': days(row.q1),
              'Raw Q3': days(row.q3),
              'Range support': hasRange
                ? uiMessage(msgSupported)
                : row.eligibleReviews < 4
                  ? uiMessage(msgNeeds4EligibleReviews)
                  : uiMessage(msgFiniteMedianQ1AndQ3Required),
              'Median days': row.medianStrengthDays,
              'Q1 days': row.q1,
              'Q3 days': row.q3,
              'Signed median change days': row.medianChangeDays,
              ID: row.id,
              Start: row.bucketStart,
              End: row.bucketEnd,
              Partial: String(row.isPartial),
              'Report as of': timeFrame?.asOf ?? uiMessage(msgUnavailable),
              Timezone: timeFrame?.timeZone ?? uiMessage(msgUnavailable),
            },
          }
        })
  const fields = Object.keys(exactRows[0]?.values ?? {}).map((label) => ({
    key: label,
    label,
    value: (row: ExactRow) => row.values[label],
  }))
  const methodPages = [
    <div key="meaning" className="cp-memory-method">
      <p>
        {uiMessage(msgMemoryStrengthIsTheReconstructedPostReviewFSRSStability)}
      </p>
      <p>{uiMessage(msgTheLatestSupportedMedianAndItsEligibleCountDescribe)}</p>
    </div>,
    <div key="support" className="cp-memory-method">
      <p>{uiMessage(msgFiniteZeroAndSubdayMediansAreMeasuredASingle)}</p>
      <p>
        {uiMessage(
          msgDashedContinuityCrossesInternalEvidenceGapsWithoutAddingReviews,
        )}
      </p>
    </div>,
    <div key="context" className="cp-memory-method">
      <p>{uiMessage(msgNoValidPostReviewFSRSStabilityMeansUnavailableThe)}</p>
      <p>{historicalReportContext(timeFrame)}</p>
    </div>,
  ]
  return (
    <AnalyticsChartPanel
      compact
      historical
      className="cp-historical-view cp-historical-memory cp-memory-strength-card"
      id="analytics-memory-strength"
      title={uiMessage(msgMemoryStrength)}
      description={uiMessage(msgPostReviewFSRSStability)}
      mode={mode}
      headerAction={
        <Button
          className="cp-analytics-card-control"
          size="sm"
          variant="ghost"
          aria-label={
            mode === 'overview'
              ? uiMessage(msgMemoryStrengthDetails)
              : uiMessage(msgMemoryStrengthOverview)
          }
          onClick={() => setMode(mode === 'overview' ? 'details' : 'overview')}
        >
          {mode === 'overview' ? uiMessage(msgDetails) : uiMessage(msgOverview)}
        </Button>
      }
      hero={
        <div className="cp-memory-hero">
          <strong data-testid="memory-latest-value">
            {headlineDays(latest?.medianStrengthDays ?? null)}
          </strong>
          <span>
            {latest
              ? uiMessage(msgReviewsLatestMedian, {
                  eligibleReviews: latest.eligibleReviews,
                })
              : uiMessage(msgNoEligibleStabilityEvidence)}
          </span>
        </div>
      }
      footer={(geometry) =>
        mode === 'overview' ? (
          <span>
            {supported.length === 1
              ? uiMessage(msgOneIntervalNoTrendYet)
              : supported.length
                ? uiMessage(msgDiscreteIntervalMedians)
                : uiMessage(msgNoValidPostReviewStability)}
          </span>
        ) : section === 'method' ? (
          <AnalyticsCardPager
            label={uiMessage(msgMemoryStrengthMethodPages)}
            page={methodPage}
            pageSize={1}
            rowCount={methodPages.length}
            onPageChange={setMethodPage}
          />
        ) : (
          <AnalyticsCardPager
            label={uiMessage(msgMemoryStrengthRows)}
            page={page}
            pageSize={pageSize(geometry)}
            rowCount={exactRows.length}
            onPageChange={setPage}
          />
        )
      }
    >
      {(geometry) => (
        <div className="cp-memory-content">
          {mode === 'overview' ? (
            <>
              {supported.length ? (
                <MemoryStrengthPlot
                  rows={rows}
                  exactTooltip
                  view={view}
                  timeFrame={timeFrame}
                  compact={{
                    height: Math.max(0, geometry.bodyHeight - 30),
                    showGroupingLabel: false,
                  }}
                />
              ) : (
                <p>
                  {uiMessage(msgNoValidPostReviewFSRSStabilityIsAvailableIn)}
                </p>
              )}
              <MemoryLegend />
            </>
          ) : (
            <>
              <select
                className="cp-analytics-adapter-select"
                aria-label={uiMessage(msgMemoryStrengthDetailSection)}
                value={section}
                onChange={(event) => {
                  setSection(event.target.value as Section)
                  setMethodPage(0)
                }}
              >
                <option value="intervals">{uiMessage(msgIntervals)}</option>
                <option value="evidence">{uiMessage(msgEvidence)}</option>
                <option value="method">{uiMessage(msgMethod)}</option>
              </select>
              {section === 'method' ? (
                methodPages[methodPage]
              ) : (
                <AnalyticsExactTable
                  label={uiMessage(msgMemoryStrengthExactValues, {
                    value:
                      section === 'intervals'
                        ? uiMessage(msgIntervals)
                        : uiMessage(msgEvidence),
                  })}
                  rows={exactRows}
                  rowKey={(row) => row.id}
                  rowLabel={(row) => row.label}
                  rowLabelHeading={
                    section === 'intervals'
                      ? uiMessage(msgBucket)
                      : uiMessage(msgReadinessField)
                  }
                  fields={fields}
                  width={geometry.width}
                  page={page}
                  pageSize={pageSize(geometry)}
                  onPageChange={setPage}
                  resetKey={resetKey}
                />
              )}
            </>
          )}
        </div>
      )}
    </AnalyticsChartPanel>
  )
}
