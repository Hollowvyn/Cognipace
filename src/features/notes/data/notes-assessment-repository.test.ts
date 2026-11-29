import { IDBObjectStore } from 'fake-indexeddb'
import { describe, expect, it, vi } from 'vitest'
import { assertArchiveReferences } from '../domain/archive-validation'
import type { NotesPayload } from '../domain/notes-records'
import {
  makeNotesArchive,
  makeNotesFeedback,
  makeNotesImplementation,
  makeNotesPayload,
} from '../testing/notes-fixtures'
import { createNotesTestContext } from '../testing/notes-test-context'
import { createNotesAssessmentRepository } from './notes-assessment-repository'
import { createArchiveGenerationRepository } from './archive-generation-repository'

async function setup() {
  const c = await createNotesTestContext()
  const problemSlug = 'two-sum'
  const scope = await c.repository.acquireScope(problemSlug)
  const generatedAt = '2026-10-31T12:00:45Z'
  const submission = await c.repository.upsertSubmission({
    scope,
    problemSlug,
    host: 'leetcode.com',
    attemptId: 'attempt',
    externalSubmissionId: '123',
    submittedAt: '2026-10-31T12:00:00Z',
    status: 'accepted',
    statusText: 'Accepted',
    language: 'JavaScript',
    code: { completeness: 'complete', body: 'function twoSum() {}' },
  })
  if (submission.status !== 'saved') throw new Error('Expected test submission')
  const attachment = {
    problemSlug,
    scope,
    submissionId: submission.submissionId,
    assessmentId: 'assessment-1',
    operationId: 'analysis-1',
    generatedAt,
    report: makeNotesFeedback(),
    providerMetadata: {
      provider: 'openai' as const,
      model: 'model-a',
      durationMs: 45,
    },
  }
  return {
    ...c,
    attachment,
    repository: createNotesAssessmentRepository(c.localStore),
    notes: c.repository,
  }
}

describe('Notes assessment persistence', () => {
  it('verifies legacy raw report JSON before normalizing strings for a selected read', async () => {
    const c = await createNotesTestContext()
    try {
      const archive = await makeNotesArchive()
      const feedbackIndex = archive.payloads.findIndex(
        ({ kind }) => kind === 'feedback-v1',
      )
      const report = makeNotesFeedback()
      const reordered = Object.fromEntries(
        Object.entries(report).reverse(),
      ) as typeof report
      reordered.summary = '  Original summary bytes. '
      archive.payloads[feedbackIndex] = await makeNotesPayload(
        'feedback-v1',
        reordered,
        'feedback-1',
      )
      const generations = createArchiveGenerationRepository(c.localStore)
      await generations.stageImportedArchive({
        nextGeneration: 'legacy-serialization',
        archive,
      })
      const head = (await c.localStore.readHead())!
      await c.localStore.writeTechnicalRecord('active', {
        ...head,
        archiveGeneration: 'legacy-serialization',
      })
      const selected = await c.repository.readAssessment(
        'two-sum',
        'assessment-1',
      )
      expect(selected?.feedback.summary).toBe('Original summary bytes.')
      const saved = await generations.readArchiveGeneration(
        'legacy-serialization',
      )
      expect(
        JSON.stringify(
          saved.payloads.find(({ id }) => id === 'feedback-1')?.body,
        ),
      ).toBe(JSON.stringify(reordered))
    } finally {
      await c.close()
    }
  })

  it('rejects a selected submission if its stored payload ID, bytes, or digest disagree', async () => {
    const c = await setup()
    try {
      const { problemSlug, submissionId } = c.attachment
      const entry = await c.notes.readSubmissionEntry(problemSlug, submissionId)
      const id = entry?.submission.codePayloadId
      if (!id) throw new Error('Expected a submitted code payload')
      const payload = await readPayload(c.localStore, id)
      for (const patch of [
        { id: 'other-payload' },
        { body: 'function corrupt() {}' },
        { byteLength: payload.byteLength + 1 },
        { sha256: '0'.repeat(64) },
      ]) {
        await c.localStore.transact(['payloads'], 'readwrite', (s, done) => {
          s.payloads.put({ ...payload, ...patch }, id)
          done(undefined)
        })
        await expect(
          c.notes.readSubmissionEntry(problemSlug, submissionId),
        ).rejects.toThrow('Invalid archive payload')
      }
    } finally {
      await c.close()
    }
  })

  it('rejects modified feedback for the selected assessment and its successful implementation replay', async () => {
    const c = await setup()
    try {
      const { attachment } = c
      await c.repository.attachAssessment(attachment)
      const entry = await c.notes.readAssessment(
        attachment.problemSlug,
        attachment.assessmentId,
      )
      if (!entry) throw new Error('Expected a retained assessment')
      const id = entry.assessment.feedbackPayloadId
      const implementation = {
        ...attachment,
        operationId: 'implementation-feedback-integrity',
        feedbackPayloadId: id,
        report: makeNotesImplementation(),
      }
      expect(
        await c.repository.attachImplementation(implementation),
      ).toMatchObject({ status: 'saved' })
      const identity = {
        kind: 'implementation' as const,
        operationId: implementation.operationId,
        assessmentId: attachment.assessmentId,
        problemSlug: attachment.problemSlug,
        submissionId: attachment.submissionId,
        scope: attachment.scope,
      }
      expect(
        await c.repository.readAssessmentPublication(identity),
      ).toMatchObject({ status: 'saved' })
      const payload = await readPayload(c.localStore, id)
      if (payload.kind !== 'feedback-v1')
        throw new Error('Expected saved feedback')
      await c.localStore.transact(['payloads'], 'readwrite', (s, done) => {
        s.payloads.put(
          {
            ...payload,
            body: { ...payload.body, summary: 'Tampered feedback' },
          },
          id,
        )
        done(undefined)
      })
      await expect(
        c.notes.readAssessment(attachment.problemSlug, attachment.assessmentId),
      ).rejects.toThrow('Invalid archive payload')
      expect(await c.repository.readAssessmentPublication(identity)).toEqual({
        status: 'identity-conflict',
      })
      expect(await c.repository.attachImplementation(implementation)).toEqual({
        status: 'identity-conflict',
      })
    } finally {
      await c.close()
    }
  })

  it('stores exact feedback once and restores its success acknowledgment through a fresh repository', async () => {
    const c = await setup()
    try {
      const initialHead = (await c.localStore.readHead())!
      const { attachment } = c
      expect(await c.repository.attachAssessment(attachment)).toEqual({
        status: 'saved',
        assessmentId: attachment.assessmentId,
        changed: true,
      })
      const head = (await c.localStore.readHead())!
      expect(head.revision).toBe(initialHead.revision + 1)
      expect(head.coreSnapshotId).toBe(initialHead.coreSnapshotId)
      const reopened = createNotesAssessmentRepository(c.localStore)
      expect(await reopened.attachAssessment(attachment)).toEqual({
        status: 'saved',
        assessmentId: attachment.assessmentId,
        changed: false,
      })
      const { report, providerMetadata, generatedAt, ...identity } = attachment
      expect(
        await reopened.readAssessmentPublication({
          ...identity,
          kind: 'assessment',
        }),
      ).toEqual({
        status: 'saved',
        kind: 'assessment',
        assessmentId: identity.assessmentId,
        report,
        providerMetadata,
        generatedAt,
      })
      expect(
        await reopened.attachAssessment({
          ...attachment,
          report: { ...report, summary: 'Changed report' },
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(
        await reopened.attachAssessment({
          ...attachment,
          assessmentId: 'different-assessment',
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(
        await reopened.attachAssessment({
          ...attachment,
          providerMetadata: { ...providerMetadata, durationMs: 46 },
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(await c.localStore.readHead()).toEqual(head)
      expect(
        await c.notes.readAssessment(
          attachment.problemSlug,
          attachment.assessmentId,
        ),
      ).toMatchObject({
        assessment: {
          submissionId: attachment.submissionId,
          requestId: attachment.operationId,
          generatedAt,
          providerMetadata,
        },
        feedback: report,
        implementation: null,
      })
      const pending = await c.notes.listPendingInvalidations()
      expect(
        pending.find(
          ({ key }) =>
            Array.isArray(key) && key[3] === 'assessment-publication',
        ),
      ).toMatchObject({
        problemSlug: attachment.problemSlug,
        tags: ['notes', 'submissions', 'sync'],
      })
    } finally {
      await c.close()
    }
  })

  it('rejects wrong sources and invalidates durable replays on reset', async () => {
    const c = await setup()
    try {
      const { attachment } = c
      const before = await c.localStore.readHead()
      expect(
        await c.repository.attachAssessment({
          ...attachment,
          submissionId: 'another-submission',
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(await c.localStore.readHead()).toEqual(before)
      await c.repository.attachAssessment(attachment)
      const head = (await c.localStore.readHead())!
      await c.localStore.writeTechnicalRecord('active', {
        ...head,
        datasetToken: 'replacement',
      })
      expect(
        await c.repository.readAssessmentPublication({
          kind: 'assessment',
          problemSlug: attachment.problemSlug,
          operationId: attachment.operationId,
          assessmentId: attachment.assessmentId,
          scope: attachment.scope,
          submissionId: attachment.submissionId,
        }),
      ).toEqual({ status: 'stale-scope' })
      expect(await c.repository.attachAssessment(attachment)).toEqual({
        status: 'stale-scope',
      })
    } finally {
      await c.close()
    }
  })

  it('retains feedback and attaches a single literal implementation to an existing saved inclusion', async () => {
    const c = await setup()
    try {
      const { attachment } = c
      await c.repository.attachAssessment(attachment)
      const entry = await c.notes.readAssessment(
        attachment.problemSlug,
        attachment.assessmentId,
      )
      if (!entry) throw new Error('Expected saved feedback')
      expect(
        await c.notes.setSavedAiNote({
          commandId: 'include',
          problemSlug: attachment.problemSlug,
          scope: attachment.scope,
          assessmentId: attachment.assessmentId,
          expectedCollectionRevision: 0,
          saved: true,
        }),
      ).toMatchObject({ status: 'saved' })
      const report = makeNotesImplementation()
      if (report.status !== 'ready')
        throw new Error('Expected example implementation')
      report.implementation.code = '\n  function twoSum() {} \r\n'
      const implementation = {
        ...attachment,
        feedbackPayloadId: entry.assessment.feedbackPayloadId,
        operationId: 'implementation-1',
        providerMetadata: { ...attachment.providerMetadata, model: 'model-b' },
        report,
      }
      const before = (await c.localStore.readHead())!
      expect(
        await c.repository.attachImplementation({
          ...implementation,
          report: {
            version: 'leetcode-code-implementation-v1',
            status: 'unavailable',
            reason: 'No useful implementation.',
          },
        }),
      ).toEqual({ status: 'unavailable' })
      expect(
        await c.repository.attachImplementation({
          ...implementation,
          feedbackPayloadId: 'different-feedback',
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(await c.localStore.readHead()).toEqual(before)
      expect(await c.repository.attachImplementation(implementation)).toEqual({
        status: 'saved',
        assessmentId: attachment.assessmentId,
        changed: true,
      })
      const after = (await c.localStore.readHead())!
      expect(after.revision).toBe(before.revision + 1)
      expect(
        await c.repository.attachImplementation({
          ...implementation,
          operationId: 'implementation-2',
        }),
      ).toEqual({
        status: 'identity-conflict',
      })
      expect(await c.repository.attachImplementation(implementation)).toEqual({
        status: 'saved',
        assessmentId: attachment.assessmentId,
        changed: false,
      })
      expect(await c.localStore.readHead()).toEqual(after)
      const reopened = createNotesAssessmentRepository(c.localStore)
      expect(
        await reopened.readAssessmentPublication({
          kind: 'implementation',
          operationId: implementation.operationId,
          problemSlug: implementation.problemSlug,
          scope: implementation.scope,
          assessmentId: implementation.assessmentId,
          submissionId: implementation.submissionId,
        }),
      ).toMatchObject({
        status: 'saved',
        kind: 'implementation',
        providerMetadata: implementation.providerMetadata,
        report,
      })
      expect(
        await c.notes.readAssessment(
          attachment.problemSlug,
          attachment.assessmentId,
        ),
      ).toMatchObject({
        assessment: {
          feedbackPayloadId: entry.assessment.feedbackPayloadId,
          providerMetadata: attachment.providerMetadata,
        },
        feedback: attachment.report,
        implementation: report,
      })
      expect(
        (await c.notes.getProblemNotes(attachment.problemSlug)).savedAiNotes,
      ).toEqual([
        expect.objectContaining({ assessmentId: attachment.assessmentId }),
      ])
      const generations = createArchiveGenerationRepository(c.localStore)
      const archive = await generations.readArchiveGeneration(
        after.archiveGeneration,
      )
      await expect(
        assertArchiveReferences(archive, ['two-sum']),
      ).resolves.toBeUndefined()
      await generations.stageImportedArchive({
        nextGeneration: 'restored-artifacts',
        archive,
      })
      expect(
        await generations.readArchiveGeneration('restored-artifacts'),
      ).toEqual(archive)
    } finally {
      await c.close()
    }
  })

  it('rolls artifact and acknowledgment back together when the write fails', async () => {
    const c = await setup()
    try {
      const before = await c.localStore.readHead()
      const add = Reflect.get(IDBObjectStore.prototype, 'add')
      const failure = vi
        .spyOn(IDBObjectStore.prototype, 'add')
        .mockImplementation(function (this: IDBObjectStore, value, key) {
          if (Array.isArray(key) && key[0] === 'notes-assessment-command')
            throw new Error('Could not write archive acknowledgment')
          return add.call(this, value, key)
        })
      try {
        await expect(
          c.repository.attachAssessment(c.attachment),
        ).rejects.toThrow('Could not write archive acknowledgment')
      } finally {
        failure.mockRestore()
      }
      expect(await c.localStore.readHead()).toEqual(before)
      expect(
        await c.notes.readAssessment(
          c.attachment.problemSlug,
          c.attachment.assessmentId,
        ),
      ).toBeNull()
      expect(await c.repository.attachAssessment(c.attachment)).toMatchObject({
        status: 'saved',
        changed: true,
      })
    } finally {
      await c.close()
    }
  })
})

function readPayload(
  local: Awaited<ReturnType<typeof createNotesTestContext>>['localStore'],
  id: string,
) {
  return local.transact<NotesPayload, 'payloads'>(
    ['payloads'],
    'readonly',
    (s, done) => {
      const request = s.payloads.get(id)
      request.onsuccess = () => done(request.result as NotesPayload)
    },
  )
}
