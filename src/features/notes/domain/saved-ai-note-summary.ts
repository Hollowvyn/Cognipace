import { z } from 'zod'
import {
  assessmentRecordSchema,
  savedAiNoteRecordSchema,
  submissionRecordSchema,
} from './notes-records'

export const savedAiNoteSummarySchema = savedAiNoteRecordSchema.extend({
  source: z.strictObject({
    submissionId: submissionRecordSchema.shape.id,
    submittedAt: submissionRecordSchema.shape.submittedAt,
    status: submissionRecordSchema.shape.status,
    language: submissionRecordSchema.shape.language,
  }),
})

export type SavedAiNoteSummary = z.infer<typeof savedAiNoteSummarySchema>

export const submissionAssessmentSummarySchema = z.strictObject({
  assessmentId: assessmentRecordSchema.shape.id,
  generatedAt: assessmentRecordSchema.shape.generatedAt,
  providerMetadata: assessmentRecordSchema.shape.providerMetadata,
  implementationAvailable: z.boolean(),
})

export type SubmissionAssessmentSummary = z.infer<
  typeof submissionAssessmentSummarySchema
>
