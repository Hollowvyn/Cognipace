import { sendMessage } from '@/extension/runtime-client'
import { queryKeys } from '@/platform/query/query-keys'
import type { NoteTarget } from '../domain/notes-records'
import type { NotesRequest } from './notes-contracts'

type NotesSurface = NotesRequest<'notes.openEditor'>['surface']

export const notesQueryKeys = {
  editor: (surface: NotesSurface, problemSlug: string, target: NoteTarget) =>
    [...queryKeys.notes.all, 'editor', surface, problemSlug, target] as const,
  problem: (surface: NotesSurface, problemSlug: string) =>
    [...queryKeys.notes.all, 'problem', surface, problemSlug] as const,
  savedAiSummaries: (surface: NotesSurface, problemSlug: string) =>
    [...queryKeys.notes.all, 'saved-ai', surface, problemSlug] as const,
  submissionAssessments: (problemSlug: string, submissionId: string) =>
    [
      ...queryKeys.notes.all,
      'submission-assessments',
      problemSlug,
      submissionId,
    ] as const,
  assessment: (
    surface: NotesSurface,
    problemSlug: string,
    assessmentId: string,
  ) =>
    [
      ...queryKeys.notes.all,
      'assessment',
      surface,
      problemSlug,
      assessmentId,
    ] as const,
  submissions: (surface: NotesSurface, problemSlug: string, limit: 3 | 50) =>
    [
      ...queryKeys.submissions.all,
      'problem',
      surface,
      problemSlug,
      limit,
    ] as const,
  submission: (
    surface: NotesSurface,
    problemSlug: string,
    submissionId: string,
  ) =>
    [
      ...queryKeys.submissions.all,
      'submission',
      surface,
      problemSlug,
      submissionId,
    ] as const,
}

export function openNotesEditorViaRuntime(
  input: NotesRequest<'notes.openEditor'>,
) {
  return sendMessage('notes.openEditor', input)
}

export function readNotesEditorViaRuntime(
  input: NotesRequest<'notes.readEditor'>,
) {
  return sendMessage('notes.readEditor', input)
}

export function saveNotesDocumentViaRuntime(
  input: NotesRequest<'notes.saveDocument'>,
) {
  return sendMessage('notes.saveDocument', input)
}

export function getProblemNotesViaRuntime(
  input: NotesRequest<'notes.getProblemNotes'>,
) {
  return sendMessage('notes.getProblemNotes', input)
}

export function listSavedAiNoteSummariesViaRuntime(
  input: NotesRequest<'notes.listSavedAiNoteSummaries'>,
) {
  return sendMessage('notes.listSavedAiNoteSummaries', input)
}

export function listNotesSubmissionsViaRuntime(
  input: NotesRequest<'notes.listSubmissions'>,
) {
  return sendMessage('notes.listSubmissions', input)
}

export function listSubmissionIdentityConflictsViaRuntime(
  input: NotesRequest<'notes.listSubmissionIdentityConflicts'>,
) {
  return sendMessage('notes.listSubmissionIdentityConflicts', input)
}

export function resolveSubmissionIdentityViaRuntime(
  input: NotesRequest<'notes.resolveSubmissionIdentity'>,
) {
  return sendMessage('notes.resolveSubmissionIdentity', input)
}

export function getNotesSubmissionViaRuntime(
  input: NotesRequest<'notes.getSubmission'>,
) {
  return sendMessage('notes.getSubmission', input)
}

export function getNotesAssessmentViaRuntime(
  input: NotesRequest<'notes.getAssessment'>,
) {
  return sendMessage('notes.getAssessment', input)
}

export function listSubmissionAssessmentsViaRuntime(
  input: NotesRequest<'notes.listSubmissionAssessments'>,
) {
  return sendMessage('notes.listSubmissionAssessments', input)
}

export function setSavedAiNoteViaRuntime(
  input: NotesRequest<'notes.setSavedAiNote'>,
) {
  return sendMessage('notes.setSavedAiNote', input)
}
