import { message as uiMessage } from '@/lib/i18n'
import {
  msgArchivePayloadIntegrityDoesNotMatch,
  msgArchivePayloadIsAbsentOrHasTheWrongKind,
  msgArchiveReferencesAnAbsentProblem,
  msgAssessmentSubmissionOwnershipDoesNotMatch,
  msgDuplicateArchive,
  msgDuplicateArchiveExternalSubmissionAlias,
  msgDuplicateArchiveObservedAttemptAlias,
  msgProblemNote,
  msgSavedAIAssessmentOwnershipDoesNotMatch,
  msgSavedAICollectionRevisionIsAbsent,
  msgSavedAIInclusion,
} from '@/lib/i18n/messages'
import {
  notesArchiveSchema,
  type NotesArchive,
  type NotesPayload,
} from './notes-records'

export function emptyNotesArchive(): NotesArchive {
  return {
    formatVersion: 1,
    notes: [],
    submissions: [],
    assessments: [],
    savedAiNotes: [],
    payloads: [],
  }
}

/** Code uses verbatim UTF-8; reports use UTF-8 JSON.stringify(body). */
export async function assertArchiveReferences(
  archive: NotesArchive,
  problemSlugs: Iterable<string>,
): Promise<void> {
  // Parse even typed inputs: restores and prepared snapshots remain trust boundaries.
  await assertParsedArchiveReferences(
    notesArchiveSchema.parse(archive),
    problemSlugs,
  )
}

/** Verify a fresh archive snapshot returned by notesArchiveSchema.parse. */
export async function assertParsedArchiveReferences(
  archive: NotesArchive,
  problemSlugs: Iterable<string>,
): Promise<void> {
  const references = collectArchivePayloadReferences(archive, problemSlugs)
  const payloads = uniqueMap(archive.payloads, (row) => row.id, 'payload')
  for (const [id, kind] of references)
    if (payloads.get(id)?.kind !== kind)
      throw new Error(uiMessage(msgArchivePayloadIsAbsentOrHasTheWrongKind))
  for (const payload of archive.payloads)
    await assertArchivePayloadIntegrity(payload)
}

/** Validate parsed metadata independently of hydrating any referenced bodies. */
export function collectArchivePayloadReferences(
  archive: Omit<NotesArchive, 'payloads'>,
  problemSlugs: Iterable<string>,
): Map<string, NotesPayload['kind']> {
  const problems = new Set(problemSlugs)
  const submissions = uniqueMap(
    archive.submissions,
    (row) => row.id,
    'submission',
  )
  const assessments = uniqueMap(
    archive.assessments,
    (row) => row.id,
    'assessment',
  )
  const notes = uniqueMap(
    archive.notes,
    (row) => row.problemSlug,
    uiMessage(msgProblemNote),
  )
  uniqueMap(
    archive.savedAiNotes,
    (row) => JSON.stringify([row.problemSlug, row.assessmentId]),
    uiMessage(msgSavedAIInclusion),
  )

  const externalAliases = new Set<string>()
  const attemptAliases = new Set<string>()
  for (const submission of archive.submissions) {
    if (submission.externalSubmissionId !== null) {
      const alias = JSON.stringify([
        submission.host,
        submission.externalSubmissionId,
      ])
      if (externalAliases.has(alias))
        throw new Error(uiMessage(msgDuplicateArchiveExternalSubmissionAlias))
      externalAliases.add(alias)
    }
    for (const alias of submission.observedAttemptIds) {
      if (attemptAliases.has(alias))
        throw new Error(uiMessage(msgDuplicateArchiveObservedAttemptAlias))
      attemptAliases.add(alias)
    }
  }

  const requireProblem = (problemSlug: string) => {
    if (!problems.has(problemSlug))
      throw new Error(uiMessage(msgArchiveReferencesAnAbsentProblem))
  }
  const references = new Map<string, NotesPayload['kind']>()
  const requirePayload = (payloadId: string, kind: NotesPayload['kind']) => {
    const previous = references.get(payloadId)
    if (previous && previous !== kind)
      throw new Error(uiMessage(msgArchivePayloadIsAbsentOrHasTheWrongKind))
    references.set(payloadId, kind)
  }
  for (const note of archive.notes) requireProblem(note.problemSlug)
  for (const submission of archive.submissions) {
    requireProblem(submission.problemSlug)
    if (submission.codePayloadId !== null)
      requirePayload(submission.codePayloadId, 'submitted-code')
  }
  for (const assessment of archive.assessments) {
    requireProblem(assessment.problemSlug)
    if (
      submissions.get(assessment.submissionId)?.problemSlug !==
      assessment.problemSlug
    )
      throw new Error(uiMessage(msgAssessmentSubmissionOwnershipDoesNotMatch))
    requirePayload(assessment.feedbackPayloadId, 'feedback-v1')
    if (assessment.implementationPayloadId !== null)
      requirePayload(assessment.implementationPayloadId, 'implementation-v1')
  }
  for (const inclusion of archive.savedAiNotes) {
    requireProblem(inclusion.problemSlug)
    if (!notes.has(inclusion.problemSlug))
      throw new Error(uiMessage(msgSavedAICollectionRevisionIsAbsent))
    if (
      assessments.get(inclusion.assessmentId)?.problemSlug !==
      inclusion.problemSlug
    )
      throw new Error(uiMessage(msgSavedAIAssessmentOwnershipDoesNotMatch))
  }
  return references
}

export async function assertArchivePayloadIntegrity(payload: NotesPayload) {
  // Hash the original serialized body so validation cannot hide changes through
  // report-schema normalization (for example, trimming a report string).
  const bytes = new TextEncoder().encode(
    payload.kind === 'submitted-code'
      ? payload.body
      : JSON.stringify(payload.body),
  )
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const sha256 = Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')
  if (bytes.byteLength !== payload.byteLength || sha256 !== payload.sha256)
    throw new Error(uiMessage(msgArchivePayloadIntegrityDoesNotMatch))
}

function uniqueMap<T>(
  rows: T[],
  key: (row: T) => string,
  label: string,
): Map<string, T> {
  const result = new Map<string, T>()
  for (const row of rows) {
    const identity = key(row)
    if (result.has(identity))
      throw new Error(uiMessage(msgDuplicateArchive, { label: label }))
    result.set(identity, row)
  }
  return result
}
