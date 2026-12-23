import { message as uiMessage } from '@/lib/i18n'
import {
  msgDueToday,
  msgExtraPractice,
  msgNew,
  msgOverdue,
} from '@/lib/i18n/messages'
import type { AppShellQueueItem } from '../api/app-shell-contracts'

export function getQueueItemStatusPresentation(
  reason: AppShellQueueItem['reason'],
) {
  switch (reason) {
    case 'overdue':
      return { label: uiMessage(msgOverdue), tone: 'danger' as const }
    case 'due-today':
      return { label: uiMessage(msgDueToday), tone: 'warning' as const }
    case 'new-problem':
      return { label: uiMessage(msgNew), tone: 'info' as const }
    case 'reinforcement':
      return { label: uiMessage(msgExtraPractice), tone: 'success' as const }
  }
}
