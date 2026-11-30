import { getDateFormatter, message as uiMessage } from '@/lib/i18n'
import {
  msg3DaySummaries,
  msgAsOf959720,
  msgCompleteInterval,
  msgDailySummaries,
  msgDayShortenedInterval,
  msgInProgressb6bd42,
  msgMonthlySummaries,
  msgNoHistoricalIntervals,
  msgQuarterlySummaries,
  msgWeeklySummaries,
  msgYearSummaries,
  msgYearlySummaries,
} from '@/lib/i18n/messages'
import {
  addAnalyticsCalendarDays,
  getAnalyticsDateKey,
  getAnalyticsLocalDayStart,
} from '../../domain/analytics-time'
import type { AnalyticsHistoryGrouping } from '../../domain/analytics-history-window'

export interface HistoricalChartTimeFrame {
  asOf: string
  timeZone: string
  requestedDays: number | null
  grouping?: AnalyticsHistoryGrouping | null | undefined
}

export interface HistoricalChartRow {
  id: string
  bucketStart: string
  bucketEnd: string
}

export type PositionedHistoricalRow<Row extends HistoricalChartRow> = Row & {
  x: number
  startX: number
  endX: number
}

const calendarDayMs = 86_400_000

/** UTC ordinals represent local date keys, not elapsed instants in the report zone. */
export function historicalDayOrdinal(dateKey: string): number {
  return Date.parse(`${dateKey}T00:00:00.000Z`) / calendarDayMs
}

export function formatHistoricalDate(
  dateKey: string,
  timeFrame?: HistoricalChartTimeFrame,
  includeYear = false,
): string {
  const year = dateKey.slice(0, 4)
  const reportYear = timeFrame
    ? getAnalyticsDateKey(new Date(timeFrame.asOf), timeFrame.timeZone).slice(
        0,
        4,
      )
    : year
  // A date key is already a study-calendar day. UTC prevents a display locale
  // from shifting that day across a time-zone boundary.
  return getDateFormatter({
    timeZone: 'UTC',
    month: '2-digit',
    day: '2-digit',
    ...(includeYear || year !== reportYear ? { year: '2-digit' as const } : {}),
  }).format(new Date(`${dateKey}T12:00:00.000Z`))
}

export function formatHistoricalBucket(
  row: Pick<HistoricalChartRow, 'bucketStart' | 'bucketEnd'>,
  timeFrame?: HistoricalChartTimeFrame,
): string {
  const crossYear = row.bucketStart.slice(0, 4) !== row.bucketEnd.slice(0, 4)
  const start = formatHistoricalDate(row.bucketStart, timeFrame, crossYear)
  return row.bucketStart === row.bucketEnd
    ? start
    : `${start}–${formatHistoricalDate(row.bucketEnd, timeFrame, crossYear)}`
}

export function historicalGroupingLabel(timeFrame?: HistoricalChartTimeFrame) {
  if (timeFrame?.grouping !== undefined) {
    const grouping = timeFrame.grouping
    if (grouping === null) return uiMessage(msgNoHistoricalIntervals)
    if (grouping.unit === 'day')
      return grouping.step === 1
        ? uiMessage(msgDailySummaries)
        : uiMessage(msg3DaySummaries)
    if (grouping.unit === 'week') return uiMessage(msgWeeklySummaries)
    if (grouping.unit === 'month')
      return grouping.step === 1
        ? uiMessage(msgMonthlySummaries)
        : uiMessage(msgQuarterlySummaries)
    return grouping.step === 1
      ? uiMessage(msgYearlySummaries)
      : uiMessage(msgYearSummaries, { step: grouping.step })
  }
  return timeFrame?.requestedDays === 14
    ? uiMessage(msgDailySummaries)
    : timeFrame?.requestedDays === 90
      ? uiMessage(msgWeeklySummaries)
      : uiMessage(msg3DaySummaries)
}

export function historicalIntervalContext(
  row: Pick<HistoricalChartRow, 'bucketStart' | 'bucketEnd'> & {
    isPartial: boolean
  },
  timeFrame?: HistoricalChartTimeFrame,
): string {
  const intervalDays =
    historicalDayOrdinal(row.bucketEnd) -
    historicalDayOrdinal(row.bucketStart) +
    1
  const grouping = timeFrame?.grouping
  const expectedDays =
    grouping !== undefined
      ? grouping?.unit === 'day'
        ? grouping.step
        : grouping?.unit === 'week'
          ? 7
          : null
      : timeFrame?.requestedDays === 14
        ? 1
        : timeFrame?.requestedDays === 90
          ? 7
          : 3
  return [
    historicalGroupingLabel(timeFrame),
    !row.isPartial && expectedDays !== null && intervalDays < expectedDays
      ? uiMessage(msgDayShortenedInterval, { intervalDays: intervalDays })
      : null,
    row.isPartial
      ? uiMessage(msgInProgressb6bd42)
      : uiMessage(msgCompleteInterval),
  ]
    .filter(Boolean)
    .join(' · ')
}

export function historicalReportContext(timeFrame?: HistoricalChartTimeFrame) {
  if (!timeFrame) return ''
  return uiMessage(msgAsOf959720, {
    undefined: getDateFormatter({
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timeFrame.timeZone,
    }).format(new Date(timeFrame.asOf)),
    timeZone: timeFrame.timeZone,
  })
}

function dateKeyFromOrdinal(ordinal: number): string {
  return new Date(Math.floor(ordinal) * calendarDayMs)
    .toISOString()
    .slice(0, 10)
}

/** Keep the activity window intact, including every empty interval inside it. */
export function trimHistoricalEmptyEdges<Row>(
  rows: readonly Row[],
  hasData: (row: Row) => boolean,
): Row[] {
  const first = rows.findIndex(hasData)
  if (first === -1) return []
  let last = rows.length - 1
  while (last > first && !hasData(rows[last]!)) last -= 1
  return rows.slice(first, last + 1)
}

/** Position report time in its local calendar day, including DST and milliseconds. */
export function historicalAsOfCoordinate(
  timeFrame: HistoricalChartTimeFrame,
): number {
  const asOf = new Date(timeFrame.asOf)
  const today = getAnalyticsDateKey(asOf, timeFrame.timeZone)
  const midnight = Date.parse(
    getAnalyticsLocalDayStart(today, timeFrame.timeZone),
  )
  const nextMidnight = Date.parse(
    getAnalyticsLocalDayStart(
      addAnalyticsCalendarDays(today, 1),
      timeFrame.timeZone,
    ),
  )
  return (
    historicalDayOrdinal(today) +
    (asOf.getTime() - midnight) / (nextMidnight - midnight)
  )
}

export function buildHistoricalChartModel<Row extends HistoricalChartRow>(
  rows: readonly Row[],
  timeFrame?: HistoricalChartTimeFrame,
  width = 640,
  startAtFirstPoint = false,
  cumulativeAsOf = false,
) {
  const cutoff =
    cumulativeAsOf && timeFrame ? historicalAsOfCoordinate(timeFrame) : null
  const positionedRows: PositionedHistoricalRow<Row>[] = rows.map(
    (row, index) => {
      const startX = historicalDayOrdinal(row.bucketStart)
      const intervalEnd = historicalDayOrdinal(row.bucketEnd) + 1
      const endX =
        cutoff !== null && index === rows.length - 1
          ? Math.max(startX, Math.min(intervalEnd, cutoff))
          : intervalEnd
      return { ...row, startX, endX, x: (startX + endX) / 2 }
    },
  )
  const domain: [number, number] = positionedRows.length
    ? [
        startAtFirstPoint && positionedRows.length > 1
          ? positionedRows[0]!.x
          : positionedRows[0]!.startX,
        positionedRows.at(-1)!.endX,
      ]
    : [0, 1]
  // A midnight singleton has no elapsed interval. Expand only the display scale
  // into the past; the source interval and its marker stay at the exact cutoff.
  if (cutoff !== null && domain[0] === domain[1]) domain[0] -= 0.5
  const firstDay = Math.floor(domain[0])
  const lastDay = cutoff === null ? domain[1] - 1 : Math.floor(domain[1])
  const span = lastDay - firstDay
  const longestLabel = Math.max(
    formatHistoricalDate(dateKeyFromOrdinal(firstDay), timeFrame).length,
    formatHistoricalDate(dateKeyFromOrdinal(lastDay), timeFrame).length,
  )
  // Leave room for the label itself and a readable gap. Dates are independent
  // of row midpoints: omitting a tick never omits an observation.
  const minimumSpacing = longestLabel * 7 + 28
  const capacity = Math.max(
    2,
    Math.min(6, Math.floor(width / minimumSpacing) + 1),
  )
  const minimumStep = span / (capacity - 1)
  const step =
    [1, 2, 3, 7, 14, 21, 28, 35, 42, 56, 84].find(
      (candidate) => candidate >= minimumStep,
    ) ?? Math.ceil(minimumStep / 7) * 7
  const days = [firstDay]
  if (span > 0) {
    for (let day = firstDay + step; day < lastDay; day += step) {
      // Reserve the final calendar date. Avoid crowding it with an interior
      // weekly tick when the surviving range ends shortly after that tick.
      if (lastDay - day >= minimumStep) days.push(day)
    }
    days.push(lastDay)
  }
  const ticks = positionedRows.length
    ? cutoff === null
      ? days.map((day) => day + 0.5)
      : [...new Set(days.map((day) => Math.min(day + 0.5, domain[1])))].filter(
          (tick) => tick >= domain[0] && tick <= domain[1],
        )
    : []
  return {
    rows: positionedRows,
    domain,
    visibleEnd: domain[1],
    ticks,
    formatTick: (value: number) =>
      formatHistoricalDate(dateKeyFromOrdinal(value), timeFrame),
  }
}

export function nearestHistoricalRowIndex(
  rows: readonly { x: number }[],
  position: number,
): number {
  let selected = 0
  let distance = Infinity
  rows.forEach((row, index) => {
    const nextDistance = Math.abs(row.x - position)
    if (nextDistance < distance) {
      selected = index
      distance = nextDistance
    }
  })
  return selected
}

export function sparseHistoricalYTicks(
  ticks: readonly number[],
  maximum = 6,
): number[] {
  if (ticks.length <= maximum) return [...ticks]
  return Array.from(
    { length: maximum },
    (_, index) =>
      ticks[Math.round((index * (ticks.length - 1)) / (maximum - 1))]!,
  )
}
