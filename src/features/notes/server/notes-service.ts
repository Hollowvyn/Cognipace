import { message as uiMessage } from '@/lib/i18n'
import { msgProblemDoesNotExist } from '@/lib/i18n/messages'
import { problemSlugSchema } from '@/features/problems/api/problems-contracts'
import {
  saveNoteCommandSchema,
  type SaveNoteCommand,
  type NoteTarget,
  type SavedAiCommand,
} from '../domain/notes-records'
import type { NotesRepository } from '../data/notes-repository'
import {
  submissionUpsertSchema,
  type SubmissionUpsert,
} from '../domain/submission-enrichment'
import type {
  AssessmentAttachment,
  AssessmentPublicationIdentity,
  ImplementationAttachment,
} from '../domain/assessment-publication'
import type { ResolveSubmissionIdentityCommand } from '../domain/submission-identity-resolution'

// The app/runtime composes the owning problems reader; notes never reads SQL.
export function createNotesService(
  repository: NotesRepository,
  problemExists: (problemSlug: string) => Promise<boolean>,
) {
  async function requireProblem(problemSlug: string) {
    problemSlugSchema.parse(problemSlug)
    if (!(await problemExists(problemSlug)))
      throw new Error(uiMessage(msgProblemDoesNotExist))
  }
  return {
    listPendingInvalidations: () => repository.listPendingInvalidations(),
    acknowledgeInvalidation: (key: IDBValidKey) =>
      repository.acknowledgeInvalidation(key),
    async getProblemNotes(
      problemSlug: string,
      options: { readOnly?: boolean } = {},
    ) {
      await requireProblem(problemSlug)
      return repository.getProblemNotes(problemSlug, options)
    },
    async readAssessment(problemSlug: string, assessmentId: string) {
      await requireProblem(problemSlug)
      return repository.readAssessment(problemSlug, assessmentId)
    },
    async attachAssessment(input: AssessmentAttachment) {
      await requireProblem(input.problemSlug)
      return repository.attachAssessment(input)
    },
    async attachImplementation(input: ImplementationAttachment) {
      await requireProblem(input.problemSlug)
      return repository.attachImplementation(input)
    },
    async readAssessmentPublication(input: AssessmentPublicationIdentity) {
      await requireProblem(input.problemSlug)
      return repository.readAssessmentPublication(input)
    },
    async readSubmissionEntry(problemSlug: string, submissionId: string) {
      await requireProblem(problemSlug)
      return repository.readSubmissionEntry(problemSlug, submissionId)
    },
    async listSubmissionIdentityConflicts(problemSlug: string) {
      await requireProblem(problemSlug)
      return repository.listSubmissionIdentityConflicts(problemSlug)
    },
    async resolveSubmissionIdentity(command: ResolveSubmissionIdentityCommand) {
      await requireProblem(command.problemSlug)
      return repository.resolveSubmissionIdentity(command)
    },
    async setSavedAiNote(command: SavedAiCommand) {
      await requireProblem(command.problemSlug)
      return repository.setSavedAiNote(command)
    },
    async readScope(problemSlug: string) {
      await requireProblem(problemSlug)
      return repository.readScope(problemSlug)
    },
    async acquireScope(problemSlug: string) {
      await requireProblem(problemSlug)
      return repository.acquireScope(problemSlug)
    },
    async readDocument(problemSlug: string, target: NoteTarget) {
      await requireProblem(problemSlug)
      return repository.readDocument(problemSlug, target)
    },
    async saveDocument(input: SaveNoteCommand) {
      const command = saveNoteCommandSchema.parse(input)
      await requireProblem(command.problemSlug)
      return repository.saveDocument(command)
    },
    async readCommandReceipt(command: SaveNoteCommand) {
      await requireProblem(command.problemSlug)
      return repository.readCommandReceipt(command)
    },
    async listSubmissionMetadata(
      problemSlug: string,
      ...args: Parameters<NotesRepository['listSubmissionMetadata']> extends [
        string,
        ...infer Rest,
      ]
        ? Rest
        : never
    ) {
      await requireProblem(problemSlug)
      return repository.listSubmissionMetadata(problemSlug, ...args)
    },
    async readSubmission(problemSlug: string, submissionId: string) {
      await requireProblem(problemSlug)
      return repository.readSubmission(problemSlug, submissionId)
    },
    async upsertSubmission(input: SubmissionUpsert) {
      const command = submissionUpsertSchema.parse(input)
      await requireProblem(command.problemSlug)
      return repository.upsertSubmission(command)
    },
  }
}
