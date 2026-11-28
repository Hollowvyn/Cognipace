import { describe, expect, it } from 'vitest'
import { assertArchiveReferences } from '../domain/archive-validation'
import type { SubmissionUpsert } from '../domain/submission-enrichment'
import { makeNotesFeedback } from '../testing/notes-fixtures'
import { createNotesTestContext } from '../testing/notes-test-context'
import { createArchiveGenerationRepository } from './archive-generation-repository'

const problemSlug = 'two-sum'
const code = '  const sum = (a, b) => a + b;\r\n'
const canonicalDate = '2026-10-31T12:03:00Z'
const provisionalDate = '2026-10-31T12:03:01Z'

async function setup(
  canonicalCode: SubmissionUpsert['code'] = { completeness: 'missing' },
) {
  const c = await createNotesTestContext()
  const scope = await c.repository.acquireScope(problemSlug)
  const verified: SubmissionUpsert = {
    problemSlug,
    scope,
    host: 'leetcode.com',
    attemptId: 'verified-observation',
    externalSubmissionId: '123',
    submittedAt: canonicalDate,
    status: 'accepted',
    statusText: 'Accepted',
    language: 'JavaScript',
    code: canonicalCode,
  }
  const provisional: SubmissionUpsert = {
    ...verified,
    attemptId: 'provisional-observation',
    externalSubmissionId: null,
    submittedAt: provisionalDate,
    status: 'wrong-answer',
    statusText: 'Wrong Answer',
    code: { completeness: 'complete', body: code },
  }
  const storedCanonical = await c.repository.upsertSubmission(verified)
  const storedProvisional = await c.repository.upsertSubmission(provisional)
  if (
    storedCanonical.status !== 'saved' ||
    storedProvisional.status !== 'saved'
  )
    throw new Error('Could not seed distinct submissions')
  const canonicalSubmissionId = storedCanonical.submissionId
  const provisionalSubmissionId = storedProvisional.submissionId
  const resolution = {
    commandId: 'verified-resolution',
    problemSlug,
    scope,
    provisionalSubmissionId,
    canonicalSubmissionId,
    expectedProvisionalReflectionRevision: 1,
    expectedCanonicalReflectionRevision: 1,
    markdown: 'Reviewed both.',
  }
  const reflect = (submissionId: string, markdown: string) => ({
    commandId: 'reflection-' + submissionId,
    problemSlug,
    scope,
    target: { kind: 'reflection' as const, submissionId },
    expectedRevision: 0,
    markdown,
  })
  return {
    ...c,
    scope,
    canonicalSubmissionId,
    provisionalSubmissionId,
    delivery: { ...verified, attemptId: provisional.attemptId },
    resolution,
    reflect,
    generations: createArchiveGenerationRepository(c.localStore),
  }
}

describe('verified submission identity resolution', () => {
  it('recovers the sole complete code when a legacy v7 row claimed completeness without a payload', async () => {
    const c = await setup()
    try {
      const head = (await c.localStore.readHead())!
      const archive = await c.generations.readArchiveGeneration(
        head.archiveGeneration,
      )
      const canonical = archive.submissions.find(
        ({ id }) => id === c.canonicalSubmissionId,
      )!
      canonical.completeness = 'complete'
      delete canonical.codeUnavailableReason
      expect(canonical.codePayloadId).toBeNull()
      await c.generations.stageImportedArchive({
        nextGeneration: 'legacy-null-code',
        archive,
      })
      await c.localStore.writeTechnicalRecord('active', {
        ...head,
        archiveGeneration: 'legacy-null-code',
      })
      const scope = await c.repository.acquireScope(problemSlug)
      expect(
        await c.repository.upsertSubmission({ ...c.delivery, scope }),
      ).toEqual({
        status: 'saved',
        submissionId: c.canonicalSubmissionId,
        changed: true,
      })
      expect(
        await c.repository.readSubmissionEntry(
          problemSlug,
          c.canonicalSubmissionId,
        ),
      ).toMatchObject({
        code,
        submission: { completeness: 'complete' },
      })
    } finally {
      await c.close()
    }
  })

  it('queues a new reconciliation proof without marking data changed and skips a duplicate proof notification', async () => {
    const c = await setup({ completeness: 'complete', body: code })
    try {
      await c.repository.saveDocument(
        c.reflect(c.provisionalSubmissionId, 'First reflection'),
      )
      await c.repository.saveDocument(
        c.reflect(c.canonicalSubmissionId, 'Second reflection'),
      )
      for (const event of await c.repository.listPendingInvalidations())
        await c.repository.acknowledgeInvalidation(event.key)
      const before = await c.localStore.readHead()
      expect(await c.repository.upsertSubmission(c.delivery)).toEqual({
        status: 'identity-conflict',
      })
      expect(await c.localStore.readHead()).toEqual(before)
      const pending = await c.repository.listPendingInvalidations()
      expect(pending).toHaveLength(1)
      expect(pending[0]).toMatchObject({
        problemSlug,
        tags: ['notes', 'submissions'],
      })
      await c.repository.acknowledgeInvalidation(pending[0]!.key)
      expect(await c.repository.upsertSubmission(c.delivery)).toEqual({
        status: 'identity-conflict',
      })
      expect(await c.repository.listPendingInvalidations()).toEqual([])
      expect(await c.localStore.readHead()).toEqual(before)
    } finally {
      await c.close()
    }
  })

  it('rejects an existing complete code pointer whose payload is missing', async () => {
    const c = await setup({ completeness: 'complete', body: code })
    try {
      const canonical = await c.repository.readSubmission(
        problemSlug,
        c.canonicalSubmissionId,
      )
      if (!canonical?.codePayloadId) throw new Error('Expected a complete body')
      const id = canonical.codePayloadId
      await c.localStore.transact(['payloads'], 'readwrite', (s, done) => {
        s.payloads.delete(id)
        done(undefined)
      })
      const before = await c.localStore.readHead()
      expect(await c.repository.upsertSubmission(c.delivery)).toEqual({
        status: 'identity-conflict',
      })
      expect(
        (await c.repository.listSubmissionMetadata(problemSlug)).items,
      ).toHaveLength(2)
      expect(
        (await c.repository.listSubmissionIdentityConflicts(problemSlug))
          .conflicts,
      ).toEqual([])
      expect(await c.localStore.readHead()).toEqual(before)
    } finally {
      await c.close()
    }
  })

  it('moves aliases, exact code, one reflection, and existing assessment links in one revision', async () => {
    const c = await setup()
    try {
      const reflection = c.reflect(
        c.provisionalSubmissionId,
        'My original note.',
      )
      const priorAck = await c.repository.saveDocument(reflection)
      const metadata = {
        operationId: 'feedback-1',
        assessmentId: 'feedback-assessment-1',
        problemSlug,
        scope: c.scope,
        submissionId: c.provisionalSubmissionId,
        report: makeNotesFeedback(),
        providerMetadata: {
          provider: 'openai' as const,
          model: 'test',
          durationMs: 10,
        },
        generatedAt: '2026-10-31T12:03:20Z',
      }
      expect(await c.repository.attachAssessment(metadata)).toMatchObject({
        status: 'saved',
      })
      expect(
        await c.repository.setSavedAiNote({
          commandId: 'saved-1',
          problemSlug,
          scope: c.scope,
          assessmentId: metadata.assessmentId,
          expectedCollectionRevision: 0,
          saved: true,
        }),
      ).toMatchObject({ status: 'saved' })
      const before = (await c.localStore.readHead())!
      expect(await c.repository.upsertSubmission(c.delivery)).toEqual({
        status: 'saved',
        submissionId: c.canonicalSubmissionId,
        changed: true,
      })
      const after = (await c.localStore.readHead())!
      expect(after.revision).toBe(before.revision + 1)
      expect(after.coreSnapshotId).toBe(before.coreSnapshotId)
      expect(await c.repository.upsertSubmission(c.delivery)).toEqual({
        status: 'saved',
        submissionId: c.canonicalSubmissionId,
        changed: false,
      })
      expect(
        await c.repository.readSubmissionEntry(
          problemSlug,
          c.provisionalSubmissionId,
        ),
      ).toMatchObject({
        code,
        submission: {
          id: c.canonicalSubmissionId,
          observedAttemptIds: [
            'verified-observation',
            'provisional-observation',
          ],
          externalSubmissionId: '123',
          submittedAt: canonicalDate,
          status: 'accepted',
          reflection: { markdown: 'My original note.', revision: 2 },
        },
      })
      expect(
        await c.repository.readDocument(problemSlug, reflection.target),
      ).toMatchObject({ markdown: 'My original note.', revision: 2 })
      expect(await c.repository.saveDocument(reflection)).toEqual(priorAck)
      expect(await c.repository.readCommandReceipt(reflection)).toMatchObject({
        target: { kind: 'reflection', submissionId: c.canonicalSubmissionId },
      })
      expect(
        await c.repository.saveDocument({
          ...reflection,
          commandId: 'stale-reflection-writer',
          expectedRevision: 1,
          markdown: 'Must not overwrite.',
        }),
      ).toMatchObject({
        status: 'conflict',
        document: { revision: 2, markdown: 'My original note.' },
      })
      expect(
        await c.repository.readAssessment(problemSlug, metadata.assessmentId),
      ).toMatchObject({
        assessment: { submissionId: c.canonicalSubmissionId },
        feedback: metadata.report,
      })
      const { report, providerMetadata, generatedAt, ...identity } = metadata
      expect(
        await c.repository.readAssessmentPublication({
          ...identity,
          kind: 'assessment',
        }),
      ).toMatchObject({
        status: 'saved',
        report,
        providerMetadata,
        generatedAt,
      })
      expect(
        (await c.repository.getProblemNotes(problemSlug)).savedAiNotes.map(
          (row) => row.assessmentId,
        ),
      ).toEqual([metadata.assessmentId])

      const archive = await c.generations.readArchiveGeneration(
        after.archiveGeneration,
      )
      expect(archive.submissions.map((row) => row.id)).toEqual([
        c.canonicalSubmissionId,
      ])
      expect(archive.assessments.map((row) => row.submissionId)).toEqual([
        c.canonicalSubmissionId,
      ])
      await expect(
        assertArchiveReferences(archive, [problemSlug]),
      ).resolves.toBeUndefined()
      await c.generations.stageImportedArchive({
        nextGeneration: 'merged-round-trip',
        archive,
      })
      expect(
        await c.generations.readArchiveGeneration('merged-round-trip'),
      ).toEqual(archive)
    } finally {
      await c.close()
    }
  })

  it('requires verified proof and both current reflection revisions before keeping reviewed Markdown', async () => {
    const c = await setup({ completeness: 'complete', body: code })
    try {
      await c.repository.saveDocument(
        c.reflect(c.provisionalSubmissionId, 'First reflection'),
      )
      await c.repository.saveDocument(
        c.reflect(c.canonicalSubmissionId, 'Second reflection'),
      )
      expect(
        await c.repository.resolveSubmissionIdentity(c.resolution),
      ).toEqual({ status: 'identity-conflict' })
      const before = (await c.localStore.readHead())!
      expect(await c.repository.upsertSubmission(c.delivery)).toEqual({
        status: 'identity-conflict',
      })
      expect(await c.localStore.readHead()).toEqual(before)
      expect(
        await c.repository.listSubmissionIdentityConflicts(problemSlug),
      ).toMatchObject({
        scope: c.scope,
        conflicts: [
          {
            provisionalSubmissionId: c.provisionalSubmissionId,
            canonicalSubmissionId: c.canonicalSubmissionId,
            externalSubmissionId: '123',
            provisional: {
              submittedAt: provisionalDate,
              status: 'wrong-answer',
              reflectionRevision: 1,
            },
            canonical: {
              submittedAt: canonicalDate,
              status: 'accepted',
              reflectionRevision: 1,
            },
          },
        ],
      })
      const unresolved = await c.generations.readArchiveGeneration(
        before.archiveGeneration,
      )
      expect(
        unresolved.submissions.map((row) => row.reflection.markdown).sort(),
      ).toEqual(['First reflection', 'Second reflection'])
      await c.generations.stageImportedArchive({
        nextGeneration: 'unresolved-round-trip',
        archive: unresolved,
      })
      const restored = await c.generations.readArchiveGeneration(
        'unresolved-round-trip',
      )
      expect(restored).toEqual(unresolved)

      await c.repository.saveDocument({
        ...c.reflect(c.provisionalSubmissionId, 'More thinking'),
        commandId: 'draft-new-revision',
        expectedRevision: 1,
      })
      expect(
        await c.repository.resolveSubmissionIdentity(c.resolution),
      ).toEqual({
        status: 'reflection-conflict',
        provisionalReflectionRevision: 2,
        canonicalReflectionRevision: 1,
      })
      const reviewed = {
        ...c.resolution,
        expectedProvisionalReflectionRevision: 2,
      }
      const beforeResolution = (await c.localStore.readHead())!
      const result = await c.repository.resolveSubmissionIdentity(reviewed)
      expect(result).toMatchObject({
        status: 'resolved',
        canonicalSubmissionId: c.canonicalSubmissionId,
        document: { markdown: reviewed.markdown, revision: 3 },
      })
      const after = (await c.localStore.readHead())!
      expect(after.revision).toBe(beforeResolution.revision + 1)
      expect(await c.repository.resolveSubmissionIdentity(reviewed)).toEqual(
        result,
      )
      expect(
        await c.repository.resolveSubmissionIdentity({
          ...reviewed,
          markdown: 'Different replay',
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(await c.localStore.readHead()).toEqual(after)
      expect(
        await c.repository.listSubmissionIdentityConflicts(problemSlug),
      ).toEqual({ scope: c.scope, conflicts: [] })

      await c.localStore.writeTechnicalRecord('active', {
        ...after,
        datasetToken: 'restored-dataset',
        archiveGeneration: 'unresolved-round-trip',
      })
      expect(await c.repository.resolveSubmissionIdentity(reviewed)).toEqual({
        status: 'stale-scope',
      })
      expect(
        await c.repository.listSubmissionIdentityConflicts(problemSlug),
      ).toEqual({ scope: null, conflicts: [] })
      const restoredScope = await c.repository.acquireScope(problemSlug)
      expect(
        await c.repository.resolveSubmissionIdentity({
          ...c.resolution,
          scope: restoredScope,
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(
        await c.repository.upsertSubmission({
          ...c.delivery,
          scope: restoredScope,
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(
        (await c.repository.listSubmissionIdentityConflicts(problemSlug))
          .conflicts,
      ).toHaveLength(1)
    } finally {
      await c.close()
    }
  })

  it('rejects disagreeing complete sources without creating proof or destroying either history entry', async () => {
    const c = await setup({
      completeness: 'complete',
      body: 'different pinned code',
    })
    try {
      const head = (await c.localStore.readHead())!
      expect(await c.repository.upsertSubmission(c.delivery)).toEqual({
        status: 'identity-conflict',
      })
      expect(
        await c.repository.resolveSubmissionIdentity(c.resolution),
      ).toEqual({ status: 'identity-conflict' })
      expect(
        await c.repository.listSubmissionIdentityConflicts(problemSlug),
      ).toEqual({ scope: c.scope, conflicts: [] })
      expect(
        (await c.repository.listSubmissionMetadata(problemSlug)).items,
      ).toHaveLength(2)
      expect(await c.localStore.readHead()).toEqual(head)
    } finally {
      await c.close()
    }
  })
})
