import {
  displayNumber,
  displayPercent,
  getDateFormatter,
  message as uiMessage,
} from '@/lib/i18n'
import {
  msgDueToday,
  msgNew,
  msgNone,
  msgOverdue,
  msgScheduled,
  msgSuspended,
} from '@/lib/i18n/messages'
import type { Tone } from '@/components/ui/types'

import type { ProblemLibraryStatus } from '../../api/problems-contracts'

export function formatProblemLibraryStatus(status: ProblemLibraryStatus) {
  switch (status) {
    case 'not-started':
      return uiMessage(msgNew)
    case 'overdue':
      return uiMessage(msgOverdue)
    case 'due':
      return uiMessage(msgDueToday)
    case 'scheduled':
      return uiMessage(msgScheduled)
    case 'suspended':
      return uiMessage(msgSuspended)
  }
}

export function getProblemLibraryStatusTone(
  status: ProblemLibraryStatus,
): Tone {
  switch (status) {
    case 'overdue':
      return 'danger'
    case 'due':
      return 'warning'
    case 'scheduled':
      return 'info'
    case 'suspended':
      return 'danger'
    case 'not-started':
      return 'neutral'
  }
}

const dateFormatter = getDateFormatter({
  month: 'short',
  day: 'numeric',
  year: 'numeric',
})

export function formatDateCell(value: string | null, emptyLabel = '—') {
  if (!value) {
    return emptyLabel
  }

  return dateFormatter.format(new Date(value))
}

export function formatMetric(value: number | null, suffix = '') {
  return value === null
    ? uiMessage(msgNone)
    : suffix === 'd'
      ? displayNumber(value, {
          style: 'unit',
          unit: 'day',
          unitDisplay: 'narrow',
          maximumFractionDigits: 2,
        })
      : `${displayNumber(value, { maximumFractionDigits: 2 })}${suffix}`
}

export function formatPercentMetric(value: number | null) {
  if (value === null) {
    return uiMessage(msgNone)
  }

  const percent = value <= 1 ? value * 100 : value

  return displayPercent(percent / 100, { maximumFractionDigits: 0 })
}
