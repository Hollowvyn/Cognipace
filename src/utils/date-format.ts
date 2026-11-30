import { displayDate, message as uiMessage } from '@/lib/i18n'
import { msgUnknownDate } from '@/lib/i18n/messages'
export function formatDateTime(
  value: string,
  fallback = uiMessage(msgUnknownDate),
) {
  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return fallback
  }

  return displayDate(date, { dateStyle: 'medium', timeStyle: 'short' })
}
