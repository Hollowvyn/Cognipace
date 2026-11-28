// @vitest-environment node
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, expect, it, vi } from 'vitest'

import { getBackgroundDb } from '@/extension/background/app-db'
import { createBackupReplacementCoordinator } from '@/extension/background/backup-replacement'
import {
  createFullBackupPreview,
  exportDurableFullBackup,
  prepareFullBackupReplacement,
  validateFullBackupConfirmation,
} from '@/extension/background/full-backup-service'
import { restoreFullBackup } from '@/features/backup/server/backup-service'
import { createFrozenV6BackupFixture } from '@/features/backup/testing/backup-v6-fixture'
import { flushDbSnapshot, resetAppDbForTesting } from '@/platform/db/instance'
import { createLocalIdbStore } from '@/platform/db/local-idb'
import { createSnapshotIdbStore } from '@/platform/db/snapshot-idb'
import { createNotesAssessmentRepository } from './data/notes-assessment-repository'
import { createNotesRepository } from './data/notes-repository'
import type { SaveNoteCommand } from './domain/notes-records'
import type { SubmissionUpsert } from './domain/submission-enrichment'
import {
  makeNotesFeedback,
  makeNotesImplementation,
} from './testing/notes-fixtures'

afterEach(() => {
  resetAppDbForTesting()
  vi.unstubAllGlobals()
})

it('restores a live Notes archive and original Practice after a legacy replacement and worker restart', async () => {
  const factory = new IDBFactory()
  vi.stubGlobal('indexedDB', factory)
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: () => Promise.resolve({}),
        set: () => Promise.resolve(),
        remove: () => Promise.resolve(),
      },
    },
  })
  const legacy = createFrozenV6BackupFixture()
  const { db } = await getBackgroundDb()
  await restoreFullBackup(db, legacy)
  await flushDbSnapshot()
  const local = createLocalIdbStore(factory)
  const baseline = await exportDurableFullBackup(local)
  const notes = createNotesRepository(local)
  const reports = createNotesAssessmentRepository(local)
  const problemSlug = 'two-sum'
  const scope = await notes.acquireScope(problemSlug)
  const note = {
    problemSlug,
    scope,
    commandId: 'save-problem-note',
    target: { kind: 'problem' },
    expectedRevision: 0,
    markdown: '## Complements\n\nKeep cafés and trailing spaces.  \n',
  } satisfies SaveNoteCommand
  expect(await notes.saveDocument(note)).toMatchObject({
    status: 'saved',
    document: { markdown: note.markdown, revision: 1 },
  })
  expect(
    await notes.saveDocument({
      ...note,
      commandId: 'second-tab',
      markdown: 'A second draft',
    }),
  ).toMatchObject({ status: 'conflict', document: { markdown: note.markdown } })

  const firstAttempt = {
    problemSlug,
    scope,
    host: 'leetcode.com',
    attemptId: 'failed-1',
    externalSubmissionId: '42',
    submittedAt: '2026-10-31T11:00:00Z',
    status: 'wrong-answer',
    statusText: 'Wrong Answer',
    language: 'JavaScript',
    code: { completeness: 'partial' },
  } satisfies SubmissionUpsert
  const code = '\n  const café = "🧩";\r\n'
  expect(await notes.upsertSubmission(firstAttempt)).toMatchObject({
    status: 'saved',
  })
  const completed = {
    ...firstAttempt,
    attemptId: 'accepted-2',
    externalSubmissionId: '43',
    submittedAt: '2026-10-31T11:05:00.500Z',
    status: 'accepted',
    statusText: 'Accepted',
    code: { completeness: 'complete', body: code },
  } satisfies SubmissionUpsert
  const accepted = await notes.upsertSubmission(completed)
  if (accepted.status !== 'saved') throw new Error('Expected accepted attempt')
  const { submissionId } = accepted
  expect(
    await createNotesRepository(local).upsertSubmission(completed),
  ).toEqual({ status: 'saved', submissionId, changed: false })

  const assessment = {
    problemSlug,
    scope,
    submissionId,
    assessmentId: 'notes-lifecycle-assessment',
    operationId: 'notes-lifecycle-feedback',
    generatedAt: '2026-10-31T11:05:03Z',
    providerMetadata: {
      provider: 'openai' as const,
      model: 'fixture',
      durationMs: 10,
    },
    report: makeNotesFeedback(),
  }
  expect(await reports.attachAssessment(assessment)).toMatchObject({
    status: 'saved',
  })
  const feedback = await notes.readAssessment(
    problemSlug,
    assessment.assessmentId,
  )
  if (!feedback) throw new Error('Expected saved feedback')
  const implementation = {
    ...assessment,
    operationId: 'notes-lifecycle-implementation',
    feedbackPayloadId: feedback.assessment.feedbackPayloadId,
    report: makeNotesImplementation(),
  }
  expect(await reports.attachImplementation(implementation)).toMatchObject({
    status: 'saved',
    changed: true,
  })
  const saveAi = {
    problemSlug,
    scope,
    assessmentId: assessment.assessmentId,
    commandId: 'notes-lifecycle-save-ai',
    expectedCollectionRevision: 0,
    saved: true,
  }
  expect(await notes.setSavedAiNote(saveAi)).toMatchObject({ status: 'saved' })
  const reflection = 'Check duplicate complements.  \n'
  expect(
    await notes.saveDocument({
      ...note,
      commandId: 'notes-lifecycle-reflection',
      target: { kind: 'reflection', submissionId },
      markdown: reflection,
    }),
  ).toMatchObject({ status: 'saved' })
  const exported = await exportDurableFullBackup(local)
  expect(exported.backup.data.practice).toEqual(baseline.backup.data.practice)
  expect(exported.backup.notesArchive.submissions).toHaveLength(2)

  const replace = async (input: unknown) => {
    const preview = await createFullBackupPreview(local, input)
    const prepared = await validateFullBackupConfirmation(
      local,
      input,
      preview.confirmationToken,
    )
    const coordinator = createBackupReplacementCoordinator({
      store: createSnapshotIdbStore(factory),
    })
    expect(
      await coordinator.run({
        kind: 'restore',
        prepare: () =>
          prepareFullBackupReplacement(local, {
            prepared,
            commandId: preview.confirmationToken,
          }),
        onDurable: () => Promise.resolve(),
        finishSyncMetadata: () => Promise.resolve(),
      }),
    ).toMatchObject({ status: 'durable' })
    return preview
  }
  expect(await replace(legacy)).toMatchObject({
    archiveAbsent: true,
    removesCurrentArchive: true,
  })
  expect(
    (await exportDurableFullBackup(local)).backup.notesArchive.submissions,
  ).toEqual([])
  expect(await notes.setSavedAiNote(saveAi)).toEqual({ status: 'stale-scope' })

  await replace(JSON.parse(JSON.stringify(exported.backup)))
  resetAppDbForTesting()
  const restored = await exportDurableFullBackup(local)
  expect(restored.backup.notesArchive).toEqual(exported.backup.notesArchive)
  const comparablePractice = (
    practice: typeof restored.backup.data.practice,
  ) => {
    const data = { ...practice }
    Reflect.deleteProperty(data, 'generations')
    Reflect.deleteProperty(data, 'commandReceipts')
    return data
  }
  expect(comparablePractice(restored.backup.data.practice)).toEqual(
    comparablePractice(exported.backup.data.practice),
  )
  const reopened = createNotesRepository(local)
  expect(await reopened.acquireScope(problemSlug)).not.toEqual(scope)
  expect(await reopened.saveDocument(note)).toEqual({ status: 'stale-scope' })
  expect(await reopened.setSavedAiNote(saveAi)).toEqual({
    status: 'stale-scope',
  })
  expect(
    await createNotesAssessmentRepository(local).attachImplementation(
      implementation,
    ),
  ).toEqual({
    status: 'stale-scope',
  })
  expect(
    await reopened.readSubmissionEntry(problemSlug, submissionId),
  ).toMatchObject({
    code,
    submission: {
      submittedAt: completed.submittedAt,
      reflection: { markdown: reflection },
    },
  })
})
