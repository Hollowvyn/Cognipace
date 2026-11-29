import { z } from 'zod'
import { codeFeedbackSchema } from '@/features/leetcode-review-assistant/domain/code-feedback-schema'
import { codeImplementationSchema } from '@/features/leetcode-review-assistant/domain/code-implementation-schema'
import { assessmentRecordSchema, notesScopeSchema } from './notes-records'

const assessment = assessmentRecordSchema.shape
const identity = {
  problemSlug: assessment.problemSlug,
  scope: notesScopeSchema,
  submissionId: assessment.submissionId,
  assessmentId: assessment.id,
  operationId: assessment.requestId,
}
const generated = {
  ...identity,
  generatedAt: assessment.generatedAt,
  providerMetadata: assessment.providerMetadata,
}

export const assessmentAttachmentSchema = z.strictObject({
  ...generated,
  report: codeFeedbackSchema,
})
export const implementationAttachmentSchema = z.strictObject({
  ...generated,
  feedbackPayloadId: assessment.feedbackPayloadId,
  report: codeImplementationSchema,
})
export const assessmentPublicationIdentitySchema = z.strictObject({
  ...identity,
  kind: z.enum(['assessment', 'implementation']),
})
export type AssessmentAttachment = z.infer<typeof assessmentAttachmentSchema>
export type ImplementationAttachment = z.infer<
  typeof implementationAttachmentSchema
>
export type AssessmentPublicationIdentity = z.infer<
  typeof assessmentPublicationIdentitySchema
>

type AssessmentPublicationConflict =
  | { status: 'stale-scope' }
  | { status: 'identity-conflict' }
export type AssessmentAttachmentResult =
  | AssessmentPublicationConflict
  | { status: 'saved'; assessmentId: string; changed: boolean }
  | { status: 'unavailable' }
export type ReadyImplementation = Extract<
  ImplementationAttachment['report'],
  { status: 'ready' }
>
type Publication =
  | { kind: 'assessment'; report: AssessmentAttachment['report'] }
  | { kind: 'implementation'; report: ReadyImplementation }
export type AssessmentPublicationResult =
  | null
  | AssessmentPublicationConflict
  | (Publication & {
      status: 'saved'
      assessmentId: string
      generatedAt: string
      providerMetadata: AssessmentAttachment['providerMetadata']
    })
