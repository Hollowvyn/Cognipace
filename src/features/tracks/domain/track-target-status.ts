import { displayDate, message as uiMessage } from '@/lib/i18n'
import {
  msgDaysLate,
  msgDaysLeft,
  msgTrackTargetComplete,
  msgTrackTargetDueToday,
  msgTrackTargetOverdue,
  msgTrackTargetUpcoming,
} from '@/lib/i18n/quantity-messages'
import { msgComplete1f5a1a, msgDueToday, msgOverdue } from '@/lib/i18n/messages'
export type TrackTargetStatusKind =
  | 'none'
  | 'upcoming'
  | 'due-today'
  | 'overdue'
  | 'complete'

export type TrackTargetStatusTone = 'neutral' | 'success' | 'warning' | 'danger'

export interface TrackTargetProgress {
  completedCount: number
  totalCount: number
  percent: number
}

export interface TrackTargetStatusInput {
  dueAt: Date | string | null | undefined
  generatedAt?: Date | string | undefined
  progress: TrackTargetProgress
}

export interface TrackTargetStatus {
  hasTarget: boolean
  kind: TrackTargetStatusKind
  dateLabel: string | null
  compactDateLabel: string | null
  statusLabel: string | null
  detailLabel: string | null
  catalogLabel: string | null
  popupLabel: string | null
  daysDelta: number | null
  tone: TrackTargetStatusTone
}

const dayMs = 24 * 60 * 60 * 1000

export function getTrackTargetStatus({
  dueAt,
  generatedAt,
  progress,
}: TrackTargetStatusInput): TrackTargetStatus {
  const dueDateKey = toDateInputValue(dueAt)

  if (!dueDateKey) {
    return {
      catalogLabel: null,
      compactDateLabel: null,
      dateLabel: null,
      daysDelta: null,
      detailLabel: null,
      hasTarget: false,
      kind: 'none',
      popupLabel: null,
      statusLabel: null,
      tone: 'neutral',
    }
  }

  const todayDateKey = getTodayDateInputValue(generatedAt)
  const daysDelta = diffDateKeysInDays(dueDateKey, todayDateKey)
  const dateLabel = formatDateLabel(dueDateKey)
  const compactDateLabel = formatCompactDateLabel(dueDateKey)

  if (isComplete(progress)) {
    return {
      catalogLabel: uiMessage(msgTrackTargetComplete, {
        date: compactDateLabel,
      }),
      compactDateLabel,
      dateLabel,
      daysDelta,
      detailLabel: null,
      hasTarget: true,
      kind: 'complete',
      popupLabel: uiMessage(msgComplete1f5a1a),
      statusLabel: uiMessage(msgComplete1f5a1a),
      tone: 'success',
    }
  }

  if (daysDelta === 0) {
    return {
      catalogLabel: uiMessage(msgTrackTargetDueToday, {
        date: compactDateLabel,
      }),
      compactDateLabel,
      dateLabel,
      daysDelta,
      detailLabel: null,
      hasTarget: true,
      kind: 'due-today',
      popupLabel: uiMessage(msgDueToday),
      statusLabel: uiMessage(msgDueToday),
      tone: 'warning',
    }
  }

  if (daysDelta < 0) {
    const daysLate = Math.abs(daysDelta)
    const detailLabel = uiMessage(msgDaysLate, { count: daysLate })

    return {
      catalogLabel: uiMessage(msgTrackTargetOverdue, {
        date: compactDateLabel,
        count: daysLate,
      }),
      compactDateLabel,
      dateLabel,
      daysDelta,
      detailLabel,
      hasTarget: true,
      kind: 'overdue',
      popupLabel: uiMessage(msgOverdue),
      statusLabel: uiMessage(msgOverdue),
      tone: 'danger',
    }
  }

  const label = uiMessage(msgDaysLeft, { count: daysDelta })

  return {
    catalogLabel: uiMessage(msgTrackTargetUpcoming, {
      date: compactDateLabel,
      count: daysDelta,
    }),
    compactDateLabel,
    dateLabel,
    daysDelta,
    detailLabel: null,
    hasTarget: true,
    kind: 'upcoming',
    popupLabel: label,
    statusLabel: label,
    tone: 'success',
  }
}

export function getTodayDateInputValue(
  now: Date | string = new Date(),
): string {
  if (now instanceof Date) {
    return toLocalDateInputValue(now) || toLocalDateInputValue(new Date())
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(now)) {
    return now
  }

  return (
    toLocalDateInputValue(new Date(now)) ||
    toDateInputValue(now) ||
    toLocalDateInputValue(new Date())
  )
}

export function isPastDateInputValue(
  value: Date | string | null | undefined,
  now: Date | string = new Date(),
): boolean {
  const dateKey = toDateInputValue(value)

  if (!dateKey) {
    return false
  }

  return diffDateKeysInDays(dateKey, getTodayDateInputValue(now)) < 0
}

export function getDateInputMin(
  currentValue: Date | string | null | undefined,
  initialValue: Date | string | null | undefined,
  now: Date | string = new Date(),
): string | undefined {
  const currentDateKey = toDateInputValue(currentValue)
  const initialDateKey = toDateInputValue(initialValue)

  if (
    currentDateKey &&
    initialDateKey &&
    currentDateKey === initialDateKey &&
    isPastDateInputValue(initialDateKey, now)
  ) {
    return undefined
  }

  return getTodayDateInputValue(now)
}

export function toDateInputValue(
  value: Date | string | null | undefined,
): string {
  if (!value) {
    return ''
  }

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      return ''
    }

    return value.toISOString().slice(0, 10)
  }

  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)

  if (!match) {
    return ''
  }

  return `${match[1]}-${match[2]}-${match[3]}`
}

function isComplete(progress: TrackTargetProgress): boolean {
  return (
    progress.totalCount > 0 &&
    (progress.percent === 100 ||
      progress.completedCount === progress.totalCount)
  )
}

function diffDateKeysInDays(leftDateKey: string, rightDateKey: string): number {
  return Math.round(
    (dateKeyToUtcTime(leftDateKey) - dateKeyToUtcTime(rightDateKey)) / dayMs,
  )
}

function dateKeyToUtcTime(dateKey: string): number {
  const [year, month, day] = dateKey.split('-').map(Number)

  return Date.UTC(year ?? 0, (month ?? 1) - 1, day ?? 1)
}

function toLocalDateInputValue(value: Date): string {
  if (Number.isNaN(value.getTime())) {
    return ''
  }

  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatDateLabel(dateKey: string): string {
  return displayDate(`${dateKey}T12:00:00.000Z`, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

function formatCompactDateLabel(dateKey: string): string {
  return displayDate(`${dateKey}T12:00:00.000Z`, {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}
