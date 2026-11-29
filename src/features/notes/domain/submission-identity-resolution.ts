import { z } from 'zod'
import {
  noteDocumentSchema,
  notesScopeSchema,
  submissionRecordSchema,
} from './notes-records'
import { externalSubmissionIdSchema } from './submission-identity'

const fields = submissionRecordSchema.shape
const identity = {
  provisionalSubmissionId: fields.id,
  canonicalSubmissionId: fields.id,
}
const revision = noteDocumentSchema.shape.revision

export const resolveSubmissionIdentityCommandSchema = z.strictObject({
  ...identity,
  commandId: fields.id,
  problemSlug: fields.problemSlug,
  scope: notesScopeSchema,
  expectedProvisionalReflectionRevision: revision,
  expectedCanonicalReflectionRevision: revision,
  markdown: noteDocumentSchema.shape.markdown,
})
export const resolveSubmissionIdentityResultSchema = z.discriminatedUnion(
  'status',
  [
    z.strictObject({
      status: z.literal('resolved'),
      canonicalSubmissionId: fields.id,
      document: noteDocumentSchema,
    }),
    z.strictObject({ status: z.literal('stale-scope') }),
    z.strictObject({ status: z.literal('identity-conflict') }),
    z.strictObject({
      status: z.literal('reflection-conflict'),
      provisionalReflectionRevision: revision,
      canonicalReflectionRevision: revision,
    }),
  ],
)
const sourceMetadataSchema = z.strictObject({
  submittedAt: fields.submittedAt,
  status: fields.status,
  statusText: fields.statusText,
  language: fields.language,
  completeness: fields.completeness,
  reflectionRevision: revision,
})
export const listSubmissionIdentityConflictsResultSchema = z.strictObject({
  scope: notesScopeSchema.nullable(),
  conflicts: z.array(
    z.strictObject({
      ...identity,
      externalSubmissionId: externalSubmissionIdSchema,
      provisional: sourceMetadataSchema,
      canonical: sourceMetadataSchema,
    }),
  ),
})
export type ResolveSubmissionIdentityCommand = z.infer<
  typeof resolveSubmissionIdentityCommandSchema
>
export type ResolveSubmissionIdentityResult = z.infer<
  typeof resolveSubmissionIdentityResultSchema
>
export type ListSubmissionIdentityConflictsResult = z.infer<
  typeof listSubmissionIdentityConflictsResultSchema
>
