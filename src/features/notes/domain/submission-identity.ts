import { z } from 'zod'
import { submissionRecordSchema } from './notes-records'

export const submissionHostSchema = z.enum(['leetcode.com', 'www.leetcode.com'])
export const externalSubmissionIdSchema = z
  .string()
  .min(1)
  .max(160)
  .regex(/^\d+$/)
export const observedAttemptIdSchema = submissionRecordSchema.shape.id

export function externalSubmissionKey(
  host: string,
  id: string,
): ['leetcode.com', string] {
  submissionHostSchema.parse(host)
  return ['leetcode.com', externalSubmissionIdSchema.parse(id)]
}

export function observedAttemptKey(attemptId: string) {
  // The v7 archive contract already requires these opaque IDs to be unique.
  return observedAttemptIdSchema.parse(attemptId)
}
