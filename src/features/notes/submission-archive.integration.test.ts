import { describe, expect, it } from 'vitest'
import { prepareFullBackupRestore } from '@/features/backup/domain/backup-preflight'
import { createFrozenV6BackupFixture } from '@/features/backup/testing/backup-v6-fixture'
import { createArchiveGenerationRepository } from './data/archive-generation-repository'
import { createNotesRepository } from './data/notes-repository'
import {
  archiveCodeByteLimit,
  prepareSubmissionCode,
  type SubmissionUpsert,
} from './domain/submission-enrichment'
import { makeNotesArchive } from './testing/notes-fixtures'
import { createNotesTestContext } from './testing/notes-test-context'

const body = '\n  const café = "🧩";\r\n'

async function setup() {
  const c = await createNotesTestContext()
  const scope = await c.repository.acquireScope('two-sum')
  const input: SubmissionUpsert = {
    problemSlug: 'two-sum',
    scope,
    host: 'www.leetcode.com',
    attemptId: 'attempt-1',
    externalSubmissionId: null,
    submittedAt: '2026-10-31T12:00:00Z',
    status: 'wrong-answer',
    statusText: 'Wrong Answer',
    language: null,
    code: { completeness: 'partial' },
  }
  return {
    ...c,
    input,
    generations: createArchiveGenerationRepository(c.localStore),
  }
}

describe('durable submission upsert', () => {
  it('round trips distinct unavailable code reasons in v7 and clears the reason on complete enrichment', async () => {
    const c = await setup()
    try {
      const missing = await c.repository.upsertSubmission({
        ...c.input,
        attemptId: 'missing',
        code: { completeness: 'missing' },
      })
      const partial = await c.repository.upsertSubmission(c.input)
      const oversizedInput = { ...c.input, attemptId: 'oversized' }
      const oversized = await c.repository.upsertSubmission({
        ...oversizedInput,
        code: {
          completeness: 'complete',
          body: 'é'.repeat(archiveCodeByteLimit),
        },
      })
      if (
        missing.status !== 'saved' ||
        partial.status !== 'saved' ||
        oversized.status !== 'saved'
      )
        throw new Error('expected saved submissions')
      const head = (await c.localStore.readHead())!
      expect(
        await c.repository.upsertSubmission({
          ...oversizedInput,
          code: { completeness: 'missing' },
        }),
      ).toEqual({
        status: 'saved',
        submissionId: oversized.submissionId,
        changed: false,
      })
      expect(await c.localStore.readHead()).toEqual(head)
      expect(
        (await c.repository.listSubmissionMetadata('two-sum')).items,
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: missing.submissionId,
            codeUnavailableReason: 'missing',
          }),
          expect.objectContaining({
            id: partial.submissionId,
            codeUnavailableReason: 'partial',
          }),
          expect.objectContaining({
            id: oversized.submissionId,
            codeUnavailableReason: 'oversized',
          }),
        ]),
      )

      const notesArchive = await c.generations.readArchiveGeneration(
        head.archiveGeneration,
      )
      const serialized = JSON.stringify({
        ...createFrozenV6BackupFixture(),
        schemaVersion: 7,
        notesArchive,
      })
      const restored = await prepareFullBackupRestore(JSON.parse(serialized))
      await c.generations.stageImportedArchive({
        nextGeneration: 'restored-reasons',
        archive: restored.notesArchive,
      })
      expect(
        await c.generations.readArchiveGeneration('restored-reasons'),
      ).toEqual(notesArchive)
      expect(notesArchive.payloads).toEqual([])

      const enriched = await c.repository.upsertSubmission({
        ...oversizedInput,
        code: { completeness: 'complete', body },
      })
      expect(enriched).toEqual({
        status: 'saved',
        submissionId: oversized.submissionId,
        changed: true,
      })
      const entry = await c.repository.readSubmissionEntry(
        'two-sum',
        oversized.submissionId,
      )
      expect(entry).toMatchObject({
        code: body,
        submission: { completeness: 'complete' },
      })
      expect(entry?.submission).not.toHaveProperty('codeUnavailableReason')
    } finally {
      await c.close()
    }
  })

  it('replays idempotently and enriches the stable entry without losing its reflection', async () => {
    const c = await setup()
    try {
      const saved = await c.repository.upsertSubmission(c.input)
      expect(saved).toMatchObject({ status: 'saved', changed: true })
      if (saved.status !== 'saved') throw new Error('expected saved submission')
      const { submissionId } = saved
      const afterFirst = await c.localStore.readHead()
      expect(await c.repository.upsertSubmission(c.input)).toEqual({
        status: 'saved',
        submissionId,
        changed: false,
      })
      expect(await c.localStore.readHead()).toEqual(afterFirst)
      await c.repository.saveDocument({
        commandId: 'reflect',
        problemSlug: c.input.problemSlug,
        scope: c.input.scope,
        target: { kind: 'reflection', submissionId },
        expectedRevision: 0,
        markdown: 'Preserve this.',
      })
      const reopened = createNotesRepository(c.localStore)
      expect(
        await reopened.upsertSubmission({
          ...c.input,
          host: 'leetcode.com',
          externalSubmissionId: '42',
          submittedAt: '2026-10-31T12:00:05Z',
          language: 'JavaScript',
          code: { completeness: 'complete', body },
          diagnostics: { expectedOutput: '7' },
        }),
      ).toEqual({ status: 'saved', submissionId, changed: true })
      expect(
        await reopened.upsertSubmission({
          ...c.input,
          externalSubmissionId: '42',
          code: { completeness: 'complete', body: 'different' },
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(await reopened.upsertSubmission(c.input)).toEqual({
        status: 'saved',
        submissionId,
        changed: false,
      })
      expect(
        await reopened.readSubmissionEntry('two-sum', submissionId),
      ).toMatchObject({
        code: body,
        submission: {
          id: submissionId,
          host: 'leetcode.com',
          externalSubmissionId: '42',
          completeness: 'complete',
          submittedAt: c.input.submittedAt,
          diagnostics: { expectedOutput: '7' },
          reflection: { markdown: 'Preserve this.', revision: 1 },
        },
      })
      const { items } = await reopened.listSubmissionMetadata('two-sum', 50)
      expect(items).toHaveLength(1)
      expect(items[0]).not.toHaveProperty('codePayloadId')
      expect(items[0]).not.toHaveProperty('reflection')
      expect(await reopened.listPendingInvalidations()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            problemSlug: 'two-sum',
            tags: ['notes', 'submissions', 'sync'],
          }),
        ]),
      )
    } finally {
      await c.close()
    }
  })

  it('uses verified outcome metadata to promote provisional data without replacing the pinned submission', async () => {
    const c = await setup()
    try {
      const provisional: SubmissionUpsert = {
        ...c.input,
        language: 'JavaScript',
        code: { completeness: 'complete', body },
        diagnostics: { errorMessage: 'provisional error', expectedOutput: '6' },
      }
      const saved = await c.repository.upsertSubmission(provisional)
      if (saved.status !== 'saved') throw new Error('expected saved submission')
      const { submissionId } = saved
      await c.repository.saveDocument({
        commandId: 'reflect-provisional',
        problemSlug: provisional.problemSlug,
        scope: provisional.scope,
        target: { kind: 'reflection', submissionId },
        expectedRevision: 0,
        markdown: 'Keep the reflection.',
      })
      const verified: SubmissionUpsert = {
        ...provisional,
        externalSubmissionId: '821',
        submittedAt: '2026-10-31T12:00:25Z',
        status: 'accepted',
        statusText: 'Accepted',
        language: 'TypeScript',
        diagnostics: { expectedOutput: '7' },
      }
      expect(await c.repository.upsertSubmission(verified)).toEqual({
        status: 'saved',
        submissionId,
        changed: true,
      })
      const afterPromotion = await c.localStore.readHead()
      expect(await c.repository.upsertSubmission(verified)).toEqual({
        status: 'saved',
        submissionId,
        changed: false,
      })
      expect(await c.repository.upsertSubmission(provisional)).toEqual({
        status: 'saved',
        submissionId,
        changed: false,
      })
      expect(
        await c.repository.upsertSubmission({
          ...verified,
          status: 'wrong-answer',
          statusText: 'Wrong Answer',
          language: 'JavaScript',
          diagnostics: { errorMessage: 'later error' },
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(await c.localStore.readHead()).toEqual(afterPromotion)
      expect(
        await c.repository.readSubmissionEntry('two-sum', submissionId),
      ).toMatchObject({
        code: body,
        submission: {
          id: submissionId,
          externalSubmissionId: '821',
          submittedAt: provisional.submittedAt,
          status: 'accepted',
          statusText: 'Accepted',
          language: 'TypeScript',
          diagnostics: { errorMessage: null, expectedOutput: '7' },
          reflection: { markdown: 'Keep the reflection.', revision: 1 },
        },
      })
    } finally {
      await c.close()
    }
  })

  it('keeps identical distinct attempts, rejects conflicting verified IDs and checks scope', async () => {
    const c = await setup()
    try {
      const first = await c.repository.upsertSubmission({
        ...c.input,
        externalSubmissionId: '41',
      })
      const second = await c.repository.upsertSubmission({
        ...c.input,
        attemptId: 'attempt-2',
        externalSubmissionId: '42',
      })
      expect(first).toMatchObject({ status: 'saved' })
      expect(second).toMatchObject({ status: 'saved' })
      expect(second).not.toEqual(first)
      const head = await c.localStore.readHead()
      expect(
        await c.repository.upsertSubmission({
          ...c.input,
          externalSubmissionId: '42',
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(
        await c.repository.upsertSubmission({
          ...c.input,
          scope: { ...c.input.scope, problemToken: 'stale' },
        }),
      ).toEqual({ status: 'stale-scope' })
      expect(await c.localStore.readHead()).toEqual(head)
      expect(
        (await c.repository.listSubmissionMetadata('two-sum', 50)).items,
      ).toHaveLength(2)
    } finally {
      await c.close()
    }
  })

  it('serializes concurrent replays and refuses to reuse a corrupted immutable body', async () => {
    const c = await setup()
    try {
      const code = { completeness: 'complete', body } as const
      const input = { ...c.input, code }
      const [one, two] = await Promise.all([
        c.repository.upsertSubmission(input),
        createNotesRepository(c.localStore).upsertSubmission(input),
      ])
      expect(
        [one, two].filter(
          (result) => result.status === 'saved' && result.changed,
        ),
      ).toHaveLength(1)
      if (one.status !== 'saved' || two.status !== 'saved')
        throw new Error('expected saved submissions')
      expect(one.submissionId).toBe(two.submissionId)

      const { payload } = await prepareSubmissionCode(code)
      if (!payload) throw new Error('expected complete payload')
      await c.localStore.transact(['payloads'], 'readwrite', (s, done) => {
        s.payloads.put({ ...payload, body: 'changed bytes' }, payload.id)
        done(undefined)
      })
      const head = await c.localStore.readHead()
      expect(
        await c.repository.upsertSubmission({
          ...input,
          attemptId: 'second-body-reference',
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(await c.localStore.readHead()).toEqual(head)
      expect(
        (await c.repository.listSubmissionMetadata('two-sum')).items,
      ).toHaveLength(1)
    } finally {
      await c.close()
    }
  })

  it('restores native attempt aliases, retains them through unrelated resets, and drops them for excluded problems', async () => {
    const c = await setup()
    try {
      const archive = await makeNotesArchive()
      await c.generations.stageImportedArchive({
        nextGeneration: 'restored',
        archive,
      })
      const stagedAlias = (generation: string) =>
        c.localStore.transact(['submissions'], 'readonly', (s, done) => {
          const request = s.submissions
            .index('byAttemptAlias')
            .get([generation, 'attempt-1'])
          request.onsuccess = () => done(request.result as unknown)
        })
      expect(await stagedAlias('restored')).toMatchObject({
        submissionId: 'submission-1',
        problemSlug: 'two-sum',
      })
      await c.generations.stageArchiveGeneration({
        sourceGeneration: 'restored',
        nextGeneration: 'kept',
        excludedProblemSlugs: ['other'],
      })
      expect(await stagedAlias('kept')).toMatchObject({
        submissionId: 'submission-1',
      })
      const head = (await c.localStore.readHead())!
      await c.localStore.writeTechnicalRecord('active', {
        ...head,
        archiveGeneration: 'kept',
      })
      const scope = await c.repository.acquireScope('two-sum')
      expect(
        await c.repository.upsertSubmission({
          ...c.input,
          scope,
          externalSubmissionId: '123',
          status: 'accepted',
          statusText: 'Accepted',
          code: { completeness: 'missing' },
        }),
      ).toEqual({
        status: 'saved',
        submissionId: 'submission-1',
        changed: false,
      })
      expect(await c.generations.readArchiveGeneration('kept')).toEqual(archive)
      await c.generations.stageArchiveGeneration({
        sourceGeneration: 'kept',
        nextGeneration: 'removed',
        excludedProblemSlugs: ['two-sum'],
      })
      expect(await stagedAlias('removed')).toBeUndefined()
    } finally {
      await c.close()
    }
  })

  it('recovers a legacy attempt alias even when the active archive has another scope', async () => {
    const c = await setup()
    try {
      const archive = await makeNotesArchive()
      const head = (await c.localStore.readHead())!
      const legacy = archive.submissions[0]!
      await c.localStore.transact(['submissions'], 'readwrite', (s, done) => {
        s.submissions.put(
          {
            ...legacy,
            archiveGeneration: head.archiveGeneration,
            submittedAtSortKey: '2026-10-31T12:00:00.',
            externalSubmissionId: null,
            completeness: 'missing',
            codePayloadId: null,
          },
          [head.archiveGeneration, legacy.id],
        )
        done(undefined)
      })
      const otherScope = await c.repository.acquireScope('other')
      expect(
        await c.repository.upsertSubmission({
          ...c.input,
          problemSlug: 'other',
          scope: otherScope,
        }),
      ).toEqual({ status: 'identity-conflict' })
      expect(
        await c.repository.upsertSubmission({
          ...c.input,
          code: { completeness: 'missing' },
        }),
      ).toEqual({ status: 'saved', submissionId: legacy.id, changed: false })
      expect(await c.localStore.readHead()).toEqual(head)
    } finally {
      await c.close()
    }
  })
})
