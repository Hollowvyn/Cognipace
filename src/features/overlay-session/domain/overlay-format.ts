import { displayDate, displayNumber, message as uiMessage } from '@/lib/i18n'
import { msgNone, msgUnknown } from '@/lib/i18n/messages'
export function formatOverlayDuration(totalSeconds: number): string {
  const safeSeconds = Number.isFinite(totalSeconds)
    ? Math.max(0, Math.floor(totalSeconds))
    : 0
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const seconds = safeSeconds % 60

  if (hours > 0) {
    return `${displayNumber(hours, { useGrouping: false })}:${clockPart(minutes)}:${clockPart(seconds)}`
  }

  return `${clockPart(minutes)}:${clockPart(seconds)}`
}

function clockPart(value: number): string {
  return displayNumber(value, { minimumIntegerDigits: 2, useGrouping: false })
}

export function formatOverlayDateTime(
  value: string | null | undefined,
): string {
  if (!value) {
    return uiMessage(msgNone)
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return uiMessage(msgUnknown)
  }

  return displayDate(date, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}
