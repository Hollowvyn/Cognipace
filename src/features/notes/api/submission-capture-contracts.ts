import { message as uiMessage } from '@/lib/i18n'
import { msgOversizedSnapshotsContainNoCode } from '@/lib/i18n/messages'
import { z } from 'zod'
import {
  leetcodeCodeSnapshotSchema,
  leetcodeSubmissionResultSchema,
} from '@/features/leetcode-capture/api/leetcode-capture-contracts'
import type { LeetCodeSubmittedCodeSnapshot } from '@/lib/leetcode'
import { archiveCodeByteLimit } from '../domain/submission-enrichment'
import {
  externalSubmissionIdSchema,
  observedAttemptIdSchema,
  submissionHostSchema,
} from '../domain/submission-identity'
import {
  notesScopeSchema,
  submissionRecordSchema,
} from '../domain/notes-records'

export const captureLeaseIdSchema = z.uuid()
export const captureTimestampSchema = z.number().int().nonnegative()
export const submissionCaptureLocationSchema = z.strictObject({
  slug: submissionRecordSchema.shape.problemSlug,
  url: z.url().max(2000),
  host: submissionHostSchema,
})
const captureSnapshotSchema = leetcodeCodeSnapshotSchema
  .strict()
  .extend({
    capturedAt: captureTimestampSchema,
    code: z.string().max(archiveCodeByteLimit).nullable(),
    language: z.string().max(120).nullable(),
    codeUnavailableReason: z.literal('oversized').optional(),
  })
  .refine(
    (snapshot) =>
      snapshot.codeUnavailableReason === undefined ||
      (snapshot.code === null && snapshot.completeness === 'missing'),
    uiMessage(msgOversizedSnapshotsContainNoCode),
  )

export type SubmissionCaptureSnapshot = LeetCodeSubmittedCodeSnapshot & {
  codeUnavailableReason?: 'oversized' | undefined
}

export const submissionCaptureAttemptSchema = z.strictObject({
  attemptId: observedAttemptIdSchema,
  location: submissionCaptureLocationSchema,
  clickedAt: captureTimestampSchema,
  submitButtonText: z.string().min(1).max(160),
  submittedCodeSnapshot: captureSnapshotSchema,
})
export type SubmissionCaptureAttempt = z.infer<
  typeof submissionCaptureAttemptSchema
>

export const beginSubmissionCaptureInputSchema = z.strictObject({
  expectedScope: notesScopeSchema,
  attempt: submissionCaptureAttemptSchema,
})
export const beginSubmissionCaptureRequestSchema =
  beginSubmissionCaptureInputSchema.extend({
    surface: z.literal('content-script'),
  })
export const beginSubmissionCaptureResultSchema = z.discriminatedUnion(
  'status',
  [
    z.strictObject({
      status: z.literal('ready'),
      captureLeaseId: captureLeaseIdSchema,
    }),
    z.strictObject({ status: z.literal('stale-scope') }),
    z.strictObject({ status: z.literal('expired') }),
  ],
)
export type BeginSubmissionCaptureInput = z.infer<
  typeof beginSubmissionCaptureInputSchema
>
export type BeginSubmissionCaptureResult = z.infer<
  typeof beginSubmissionCaptureResultSchema
>

export const domSubmissionCaptureResultSchema = leetcodeSubmissionResultSchema
  .strict()
  .extend({
    location: submissionCaptureLocationSchema,
    source: z.literal('dom'),
    submissionId: externalSubmissionIdSchema.nullable(),
    checkedAt: captureTimestampSchema,
    resultCodeSnapshot: captureSnapshotSchema,
  })
export const archiveDomSubmissionRequestSchema = z.strictObject({
  surface: z.literal('content-script'),
  captureLeaseId: captureLeaseIdSchema,
  attempt: submissionCaptureAttemptSchema,
  result: domSubmissionCaptureResultSchema,
})
export const archiveCaptureResultSchema = z.discriminatedUnion('status', [
  z.strictObject({
    status: z.literal('saved'),
    submissionId: submissionRecordSchema.shape.id,
  }),
  z.strictObject({ status: z.literal('unsaved') }),
  z.strictObject({ status: z.literal('stale-scope') }),
  z.strictObject({ status: z.literal('expired') }),
  z.strictObject({ status: z.literal('identity-conflict') }),
])
export type ArchiveCaptureResult = z.infer<typeof archiveCaptureResultSchema>

export type SubmissionCaptureIssue = {
  attemptId: string
  clickedAt: number
} & (
  | { status: 'unsaved'; canRetry: boolean }
  | { status: 'expired' | 'identity-conflict' }
)

export type SubmissionCaptureView = {
  saving: boolean
  issues: readonly SubmissionCaptureIssue[]
}

export function normalizeSubmissionCaptureSnapshot(
  snapshot: SubmissionCaptureSnapshot,
): SubmissionCaptureSnapshot {
  const { code } = snapshot
  if (code === null || snapshot.completeness === 'missing')
    return { ...snapshot, code: null, completeness: 'missing' }
  if (
    code.length > archiveCodeByteLimit ||
    new TextEncoder().encode(code).byteLength > archiveCodeByteLimit
  )
    return {
      ...snapshot,
      code: null,
      completeness: 'missing',
      codeUnavailableReason: 'oversized',
    }
  return snapshot
}
