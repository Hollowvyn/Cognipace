import { message as uiMessage } from '@/lib/i18n'
import {
  msgAutoSyncRetryAttemptMustBeANonNegative,
  msgAutoSyncRetryDelayIsNotConfigured,
} from '@/lib/i18n/messages'
const retryDelaysMinutes = [1, 5, 15, 30] as const

export function readAutoSyncRetryDelayMinutes(attempt: number) {
  if (!Number.isInteger(attempt) || attempt < 0) {
    throw new Error(uiMessage(msgAutoSyncRetryAttemptMustBeANonNegative))
  }

  const delay =
    retryDelaysMinutes[Math.min(attempt, retryDelaysMinutes.length - 1)]

  if (delay === undefined) {
    throw new Error(uiMessage(msgAutoSyncRetryDelayIsNotConfigured))
  }

  return delay
}
