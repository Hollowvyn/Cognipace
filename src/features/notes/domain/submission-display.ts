import { getDateFormatter, message as uiMessage } from '@/lib/i18n'
import {
  msgAccepted,
  msgCompileError,
  msgMemoryLimitExceeded,
  msgOutputLimitExceeded,
  msgRuntimeError,
  msgTimeLimitExceeded,
  msgUnknownResult,
  msgWrongAnswer,
} from '@/lib/i18n/messages'
import type { SubmissionRecord } from './notes-records'

const statusLabels: Record<SubmissionRecord['status'], string> = {
  accepted: uiMessage(msgAccepted),
  'wrong-answer': uiMessage(msgWrongAnswer),
  'compile-error': uiMessage(msgCompileError),
  'runtime-error': uiMessage(msgRuntimeError),
  'time-limit-exceeded': uiMessage(msgTimeLimitExceeded),
  'memory-limit-exceeded': uiMessage(msgMemoryLimitExceeded),
  'output-limit-exceeded': uiMessage(msgOutputLimitExceeded),
  unknown: uiMessage(msgUnknownResult),
}

const dateFormat = getDateFormatter({ dateStyle: 'medium' })

export function formatSubmissionDate(value: string) {
  return dateFormat.format(new Date(value))
}

export function formatSubmissionStatus(status: SubmissionRecord['status']) {
  return statusLabels[status]
}
