import type { SubmissionRecord } from './notes-records'

const statusLabels: Record<SubmissionRecord['status'], string> = {
  accepted: 'Accepted',
  'wrong-answer': 'Wrong answer',
  'compile-error': 'Compile error',
  'runtime-error': 'Runtime error',
  'time-limit-exceeded': 'Time limit exceeded',
  'memory-limit-exceeded': 'Memory limit exceeded',
  'output-limit-exceeded': 'Output limit exceeded',
  unknown: 'Unknown result',
}

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

export function formatSubmissionDate(value: string) {
  return dateFormat.format(new Date(value))
}

export function formatSubmissionStatus(status: SubmissionRecord['status']) {
  return statusLabels[status]
}
