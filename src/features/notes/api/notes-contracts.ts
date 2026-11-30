import { message as uiMessage } from '@/lib/i18n'
import { msgTheProblemArchiveChanged } from '@/lib/i18n/messages'
import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import { notesArchiveUsageSchema } from '../domain/notes-usage'
import {
  notesPreviewRequestSchema,
  notesPreviewResultSchema,
} from './notes-preview-contracts'
import {
  savedAiNoteSummarySchema,
  submissionAssessmentSummarySchema,
} from '../domain/saved-ai-note-summary'
import {
  listSubmissionIdentityConflictsResultSchema,
  resolveSubmissionIdentityCommandSchema,
  resolveSubmissionIdentityResultSchema,
} from '../domain/submission-identity-resolution'
export { notesArchiveUsageSchema } from '../domain/notes-usage'
import { z } from 'zod'
import { problemSlugSchema } from '@/features/problems/api/problems-contracts'
import { codeFeedbackSchema } from '@/features/leetcode-review-assistant/domain/code-feedback-schema'
import { codeImplementationSchema } from '@/features/leetcode-review-assistant/domain/code-implementation-schema'
import {
  assessmentArchivePublicationSchema,
  retryAssessmentPublicationRequestSchema,
} from '@/features/leetcode-review-assistant/api/assessment-archive-contracts'
import {
  archiveCaptureResultSchema,
  archiveDomSubmissionRequestSchema,
  beginSubmissionCaptureRequestSchema,
  beginSubmissionCaptureResultSchema,
} from './submission-capture-contracts'
import {
  notesScopeSchema,
  noteTargetSchema,
  noteDocumentSchema,
  saveNoteCommandSchema,
  saveNoteResultSchema,
  savedAiCommandSchema,
  savedAiResultSchema,
  submissionRecordSchema,
  assessmentRecordSchema,
  savedAiNoteRecordSchema,
  type NotesScope,
} from '../domain/notes-records'

const id = z.string().min(1).max(160).regex(/\S/)
const base = {
  surface: z.enum(['dashboard', 'content-script']),
  problemSlug: problemSlugSchema,
}
const archiveReadScope = { expectedScope: notesScopeSchema.optional() }
export const staleNotesReadMessage = uiMessage(msgTheProblemArchiveChanged)

export function isStaleNotesRead(error: unknown) {
  return error instanceof Error && error.message === staleNotesReadMessage
}

export function matchesNotesReadScope(
  actual: NotesScope | null,
  expected: NotesScope,
) {
  return (
    actual?.datasetToken === expected.datasetToken &&
    actual.problemToken === expected.problemToken
  )
}

export const notesCursorSchema = z.strictObject({
  problemSlug: problemSlugSchema,
  scope: notesScopeSchema,
  submittedAt: utcIsoDatetimeSchema,
  id,
})
export const submissionMetadataSchema = submissionRecordSchema.omit({
  reflection: true,
  diagnostics: true,
  observedAttemptIds: true,
  codePayloadId: true,
})
export const notesRuntimeSchemas = {
  'notes.parsePreview': {
    request: notesPreviewRequestSchema,
    result: notesPreviewResultSchema,
  },
  'notes.getSubmissionCaptureScope': {
    request: z.strictObject({
      surface: z.literal('content-script'),
      problemSlug: problemSlugSchema,
    }),
    result: z.strictObject({ scope: notesScopeSchema }),
  },
  'notes.beginSubmissionCapture': {
    request: beginSubmissionCaptureRequestSchema,
    result: beginSubmissionCaptureResultSchema,
  },
  'notes.archiveSubmission': {
    request: archiveDomSubmissionRequestSchema,
    result: archiveCaptureResultSchema,
  },
  'notes.retryAssessmentPublication': {
    request: retryAssessmentPublicationRequestSchema,
    result: assessmentArchivePublicationSchema,
  },
  'notes.getArchiveUsage': {
    request: z.strictObject({ surface: z.literal('dashboard') }),
    result: notesArchiveUsageSchema,
  },
  'notes.openEditor': {
    request: z.strictObject({ ...base, target: noteTargetSchema }),
    result: z.strictObject({
      scope: notesScopeSchema,
      editLeaseId: id,
      document: noteDocumentSchema,
    }),
  },
  'notes.readEditor': {
    request: z.strictObject({ ...base, target: noteTargetSchema }),
    result: z.strictObject({
      scope: notesScopeSchema.nullable(),
      document: noteDocumentSchema.nullable(),
    }),
  },
  'notes.saveDocument': {
    request: z.strictObject({
      surface: base.surface,
      editLeaseId: id,
      command: saveNoteCommandSchema,
    }),
    result: saveNoteResultSchema,
  },
  'notes.getProblemNotes': {
    request: z.strictObject(base),
    result: z.strictObject({
      document: noteDocumentSchema,
      scope: notesScopeSchema,
      collectionRevision: z.number().int().nonnegative(),
      savedAiNotes: z.array(savedAiNoteRecordSchema),
    }),
  },
  'notes.listSavedAiNoteSummaries': {
    request: z.strictObject({ ...base, ...archiveReadScope }),
    result: z.strictObject({
      collectionRevision: z.number().int().nonnegative(),
      items: savedAiNoteSummarySchema.array(),
    }),
  },
  'notes.listSubmissions': {
    request: z.strictObject({
      ...base,
      ...archiveReadScope,
      limit: z.union([z.literal(3), z.literal(50)]).default(3),
      cursor: notesCursorSchema.optional(),
    }),
    result: z.strictObject({
      items: z.array(submissionMetadataSchema),
      nextCursor: notesCursorSchema.nullable(),
    }),
  },
  'notes.listSubmissionIdentityConflicts': {
    request: z.strictObject({
      surface: z.literal('dashboard'),
      problemSlug: problemSlugSchema,
    }),
    result: listSubmissionIdentityConflictsResultSchema,
  },
  'notes.resolveSubmissionIdentity': {
    request: z.strictObject({
      surface: z.literal('dashboard'),
      command: resolveSubmissionIdentityCommandSchema,
    }),
    result: resolveSubmissionIdentityResultSchema,
  },
  'notes.getSubmission': {
    request: z.strictObject({ ...base, ...archiveReadScope, submissionId: id }),
    result: z
      .strictObject({
        submission: submissionRecordSchema,
        code: z.string().nullable(),
      })
      .nullable(),
  },
  'notes.getAssessment': {
    request: z.strictObject({ ...base, ...archiveReadScope, assessmentId: id }),
    result: z
      .strictObject({
        assessment: assessmentRecordSchema,
        feedback: codeFeedbackSchema,
        implementation: codeImplementationSchema.nullable(),
      })
      .nullable(),
  },
  'notes.setSavedAiNote': {
    request: z.strictObject({
      surface: base.surface,
      editLeaseId: id,
      command: savedAiCommandSchema,
    }),
    result: savedAiResultSchema,
  },
  'notes.listSubmissionAssessments': {
    request: z.strictObject({
      surface: z.literal('dashboard'),
      problemSlug: problemSlugSchema,
      ...archiveReadScope,
      submissionId: id,
    }),
    result: z.strictObject({
      items: submissionAssessmentSummarySchema.array(),
    }),
  },
} as const
export type NotesMethod = keyof typeof notesRuntimeSchemas
export type NotesRequest<M extends NotesMethod> = z.input<
  (typeof notesRuntimeSchemas)[M]['request']
>
export type NotesResult<M extends NotesMethod> = z.infer<
  (typeof notesRuntimeSchemas)[M]['result']
>
