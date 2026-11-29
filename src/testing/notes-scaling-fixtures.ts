import { z } from 'zod'
import { makeCompleteCapture } from '@/features/leetcode-capture/testing/code-analysis-capture-fixtures'
import { emptyNotesArchive } from '@/features/notes/domain/archive-validation'
import type {
  NotesArchive,
  SubmissionRecord,
} from '@/features/notes/domain/notes-records'
import {
  makeNoteDocument,
  makeNotesFeedback,
  makeNotesImplementation,
  makeNotesPayload,
} from '@/features/notes/testing/notes-fixtures'
import { leetcodeWrongAnswerSubmissionApiFixture } from '@/lib/leetcode/testing/submission-result-fixtures'

export const notesScalingProblemSlug = 'two-sum'
export const notesScalingCases = {
  standard: { count: 1_000 },
  stress: { count: 10_000, payloadBytesPerEntry: 20_480 },
} as const

type FixtureOptions = { count: number; payloadBytesPerEntry?: number }
const timingOrigin = Date.UTC(2026, 9, 31, 12)
const fractions = ['Z', '.000001Z', '.0010Z', '.001Z', '.010001Z', '.010Z']
const terminalExamples = [
  { status: 'accepted', statusText: 'Accepted' },
  { status: 'wrong-answer', statusText: 'Wrong Answer' },
  { status: 'runtime-error', statusText: 'Runtime Error' },
  { status: 'compile-error', statusText: 'Compile Error' },
] as const
const emptyDiagnostics: SubmissionRecord['diagnostics'] = {
  errorMessage: null,
  compileError: null,
  runtimeError: null,
  failingTestcase: null,
  lastTestcase: null,
  codeOutput: null,
  expectedOutput: null,
  stdOutput: null,
}

function fixtureDate(index: number) {
  const second = new Date(
    timingOrigin + Math.floor(index / fractions.length) * 1000,
  )
    .toISOString()
    .slice(0, -5)
  return second + fractions[index % fractions.length]!
}

function fixtureCode(
  source: string,
  comment: string,
  id: string,
  size?: number,
) {
  const base = comment + ' Public fixture π ' + id + '\r\n' + source
  if (size === undefined) return base
  const measured = new TextEncoder().encode(base).byteLength
  if (measured > size)
    throw new Error('Fixture byte budget is smaller than its public source.')
  if (measured === size) return base
  // ASCII padding makes the target exact while the marker above exercises
  // multibyte transfers. Use comment lines so all padded examples remain inert.
  const padding =
    '\n' + comment + ' Notes archive synthetic benchmark line. ' + id + ' '
  return (
    base +
    padding
      .repeat(Math.ceil((size - measured) / padding.length))
      .slice(0, size - measured)
  )
}

/** Creates self-contained public v7 projections without writing benchmark blobs. */
export async function createNotesScalingFixture({
  count,
  payloadBytesPerEntry,
}: FixtureOptions): Promise<NotesArchive> {
  if (!Number.isSafeInteger(count) || count < 1)
    throw new Error('Fixture count must be a positive integer.')
  if (
    payloadBytesPerEntry !== undefined &&
    (!Number.isSafeInteger(payloadBytesPerEntry) || payloadBytesPerEntry < 1)
  )
    throw new Error('Fixture byte budget must be a positive integer.')
  const javascript = z
    .string()
    .parse(makeCompleteCapture().submissionResult.resultCodeSnapshot.code)
  const python = z
    .object({
      data: z.object({ submissionDetails: z.object({ code: z.string() }) }),
    })
    .parse(leetcodeWrongAnswerSubmissionApiFixture.graphQlPayload).data
    .submissionDetails.code
  const archive = emptyNotesArchive()
  for (let index = 0; index < count; index += 1) {
    const serial = String(index).padStart(6, '0')
    const id = 'synthetic-submission-' + serial
    const usePython = index % 2 !== 0
    const language = usePython ? 'Python3' : 'JavaScript'
    const body = fixtureCode(
      usePython ? python : javascript,
      usePython ? '#' : '//',
      serial,
      payloadBytesPerEntry,
    )
    const codePayload = await makeNotesPayload(
      'submitted-code',
      body,
      'synthetic-code-' + serial,
    )
    archive.payloads.push(codePayload)
    const submittedAt = fixtureDate(index)
    const terminal = terminalExamples[index % terminalExamples.length]!
    const diagnostics =
      terminal.status === 'accepted'
        ? emptyDiagnostics
        : {
            ...emptyDiagnostics,
            errorMessage: terminal.statusText + ' on synthetic input.',
            lastTestcase: 'nums = [3,2,4], target = 6',
            expectedOutput: '[1,2]',
          }
    archive.submissions.push({
      id,
      problemSlug: notesScalingProblemSlug,
      observedAttemptIds: ['synthetic-attempt-' + serial],
      externalSubmissionId: '88' + serial,
      host: 'leetcode.com',
      submittedAt,
      ...terminal,
      language,
      completeness: 'complete',
      codePayloadId: codePayload.id,
      diagnostics,
      omittedDiagnostics: [],
      reflection:
        index % 5 === 0
          ? makeNoteDocument({
              revision: 1,
              markdown:
                '## Reflection\n\nInspect the checked-in public example ' +
                serial +
                '.\n',
              updatedAt: submittedAt,
            })
          : makeNoteDocument(),
    })
    if (index % 7 !== 0) continue
    const assessmentId = 'synthetic-assessment-' + serial
    const feedback = {
      ...makeNotesFeedback(),
      summary:
        'Public example ' +
        serial +
        '. Identify the complement before comparing pairs.',
    }
    const feedbackPayload = await makeNotesPayload(
      'feedback-v1',
      feedback,
      'synthetic-feedback-' + serial,
    )
    archive.payloads.push(feedbackPayload)
    let implementationPayloadId = null
    if (index % 21 === 0) {
      const implementation = makeNotesImplementation()
      if (implementation.status !== 'ready')
        throw new Error('Missing synthetic implementation.')
      implementation.implementation.language = language
      if (usePython)
        implementation.implementation.code =
          '# Suggested code, untested.\n' + python
      const payload = await makeNotesPayload(
        'implementation-v1',
        implementation,
        'synthetic-implementation-' + serial,
      )
      archive.payloads.push(payload)
      implementationPayloadId = payload.id
    }
    archive.assessments.push({
      id: assessmentId,
      problemSlug: notesScalingProblemSlug,
      submissionId: id,
      requestId: 'synthetic-request-' + serial,
      generatedAt: submittedAt,
      feedbackSchemaVersion: 1,
      feedbackPayloadId: feedbackPayload.id,
      providerMetadata: {
        provider: 'openai',
        model: 'synthetic-fixture',
        durationMs: 25 + (index % 10),
      },
      implementationPayloadId,
    })
    if (index % 14 === 0)
      archive.savedAiNotes.push({
        problemSlug: notesScalingProblemSlug,
        assessmentId,
        savedAt: submittedAt,
      })
  }
  archive.notes.push({
    problemSlug: notesScalingProblemSlug,
    document: makeNoteDocument({
      revision: 1,
      markdown: '## Two Sum\n\nPublic Notes archive benchmark.\n',
      updatedAt: fixtureDate(0),
    }),
    savedAiCollectionRevision: archive.savedAiNotes.length,
  })
  return archive
}
