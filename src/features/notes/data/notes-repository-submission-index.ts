import { utcIsoSortKey } from '@/lib/utc-iso-sort-key'
import { archiveGenerationProgressSchema } from '@/platform/db/local-root-validation'
import { z } from 'zod'
import {
  submissionRecordSchema,
  type SubmissionRecord,
} from '../domain/notes-records'

export const submissionAliasesVersion = 1
export const submissionAliasProgressSchema =
  archiveGenerationProgressSchema.safeExtend({
    submissionAliasesVersion: z.literal(submissionAliasesVersion).optional(),
  })

export const attemptAliasRowSchema = z.object({
  archiveGeneration: z.string().min(1),
  attemptAlias: submissionRecordSchema.shape.id,
  submissionId: submissionRecordSchema.shape.id,
  problemSlug: submissionRecordSchema.shape.problemSlug.optional(),
})

export function putSubmissionAttemptAlias(
  store: IDBObjectStore,
  archiveGeneration: string,
  row: SubmissionRecord,
  attemptAlias: string,
) {
  // A different submission ID creates a distinct primary key so the unique
  // attempt-alias index rejects an accidental collision instead of replacing it.
  store.put(
    {
      archiveGeneration,
      attemptAlias,
      submissionId: row.id,
      problemSlug: row.problemSlug,
    },
    [archiveGeneration, 'attempt', attemptAlias, row.id],
  )
}

export function putArchivedSubmission(
  store: IDBObjectStore,
  archiveGeneration: string,
  row: SubmissionRecord,
) {
  store.put(
    {
      ...row,
      archiveGeneration,
      submittedAtSortKey: utcIsoSortKey(row.submittedAt),
    },
    [archiveGeneration, row.id],
  )
}
