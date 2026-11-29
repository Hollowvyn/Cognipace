import { z } from 'zod'
import { aiGenerationMetricsSchema } from '@/lib/ai/metrics'
import { aiProviderIds } from '@/lib/ai/types'
import { codeFeedbackSchema } from '../domain/code-feedback-schema'
import { codeImplementationSchema } from '../domain/code-implementation-schema'

const archiveId = z.string().min(1).max(160).regex(/\S/)

export const assessmentArchiveSourceSchema = z.strictObject({
  captureLeaseId: z.uuid(),
  archiveSubmissionId: archiveId,
})
export type AssessmentArchiveSource = z.infer<
  typeof assessmentArchiveSourceSchema
>

const retryIdentitySchema = z.strictObject({
  operationId: archiveId,
  receiptToken: z.uuid(),
})

export const assessmentArchivePublicationSchema = z.discriminatedUnion(
  'status',
  [
    z.strictObject({ status: z.literal('saved'), assessmentId: archiveId }),
    z.strictObject({
      status: z.literal('unsaved'),
      assessmentId: archiveId.optional(),
      retry: retryIdentitySchema.optional(),
    }),
    z.strictObject({
      status: z.literal('stale-scope'),
      assessmentId: archiveId,
    }),
  ],
)
export type ArchivePublication = z.infer<
  typeof assessmentArchivePublicationSchema
>

export const assessmentArchiveProviderMetadataSchema = z.strictObject({
  provider: z.enum(aiProviderIds),
  model: z.string().max(120),
  resolvedModel: archiveId.max(120).optional(),
  durationMs: z.number().nonnegative(),
  metrics: aiGenerationMetricsSchema.optional(),
})

export const assessmentArchiveArtifactSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('assessment'),
    report: codeFeedbackSchema,
    providerMetadata: assessmentArchiveProviderMetadataSchema,
  }),
  z.strictObject({
    kind: z.literal('implementation'),
    report: codeImplementationSchema,
    providerMetadata: assessmentArchiveProviderMetadataSchema,
  }),
])
export type AssessmentArchiveArtifact = z.infer<
  typeof assessmentArchiveArtifactSchema
>

export const retryAssessmentPublicationRequestSchema =
  retryIdentitySchema.extend({
    surface: z.literal('content-script'),
    problemSlug: z.string().trim().min(1),
    artifact: assessmentArchiveArtifactSchema,
  })
export type RetryAssessmentPublicationRequest = z.infer<
  typeof retryAssessmentPublicationRequestSchema
>
