import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb'
import { expect, it, vi, afterEach } from 'vitest'
import { createLocalIdbStore } from '@/platform/db/local-idb'
import { createArchiveGenerationRepository } from './archive-generation-repository'
import { makeNotesArchive, makeNotesPayload } from '../testing/notes-fixtures'
import { assertArchiveReferences } from '../domain/archive-validation'
import { createSnapshotIdbStore } from '@/platform/db/snapshot-idb'
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
it('copies metadata in resumable batches, reuses bodies, preserves non-target scopes and collection revisions', async () => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const local = createLocalIdbStore(new IDBFactory())
  await local.transact(
    ['problemNotes', 'problemScopes', 'payloads'],
    'readwrite',
    (s, done) => {
      // Cross the production 500-row cursor boundary even with one excluded row.
      for (let n = 0; n < 501; n++) {
        const slug = `problem-${n}`
        s.problemNotes.put(
          {
            problemSlug: slug,
            savedAiCollectionRevision: n,
            document: { markdown: slug },
          },
          ['old', slug],
        )
        s.problemScopes.put({ datasetToken: 'dataset', problemToken: slug }, [
          'old',
          slug,
        ])
      }
      s.payloads.put({ body: 'immutable code' }, 'code')
      done(undefined)
    },
  )
  await createArchiveGenerationRepository(local).stageArchiveGeneration({
    sourceGeneration: 'old',
    nextGeneration: 'new',
    excludedProblemSlugs: ['problem-0'],
  })
  expect(await local.readRecord(['archive-generation', 'new'])).toMatchObject({
    status: 'ready',
  })
  await local.transact(
    ['problemNotes', 'problemScopes', 'payloads'],
    'readonly',
    (s, done) => {
      const excluded = s.problemNotes.get(['new', 'problem-0'])
      excluded.onsuccess = () => expect(excluded.result).toBeUndefined()
      const excludedScope = s.problemScopes.get(['new', 'problem-0'])
      excludedScope.onsuccess = () =>
        expect(excludedScope.result).toBeUndefined()
      const note = s.problemNotes.get(['new', 'problem-1'])
      note.onsuccess = () =>
        expect(
          (note.result as { savedAiCollectionRevision: number })
            .savedAiCollectionRevision,
        ).toBe(1)
      const scope = s.problemScopes.get(['new', 'problem-1'])
      scope.onsuccess = () =>
        expect(scope.result).toEqual({
          datasetToken: 'dataset',
          problemToken: 'problem-1',
        })
      // Unpadded string keys place problem-99 in the second cursor batch.
      const tail = s.problemNotes.get(['new', 'problem-99'])
      tail.onsuccess = () =>
        expect(tail.result).toEqual({
          problemSlug: 'problem-99',
          savedAiCollectionRevision: 99,
          document: { markdown: 'problem-99' },
        })
      const tailScope = s.problemScopes.get(['new', 'problem-99'])
      tailScope.onsuccess = () =>
        expect(tailScope.result).toEqual({
          datasetToken: 'dataset',
          problemToken: 'problem-99',
        })
      for (const store of [s.problemNotes, s.problemScopes]) {
        const copied = store.count(IDBKeyRange.bound(['new'], ['new', []]))
        copied.onsuccess = () => expect(copied.result).toBe(500)
      }
      const body = s.payloads.get('code')
      body.onsuccess = () =>
        expect(body.result).toEqual({ body: 'immutable code' })
      const count = s.payloads.count()
      count.onsuccess = () => {
        expect(count.result).toBe(1)
        done(undefined)
      }
    },
  )
})

it('resumes from the last durable cursor after a mid-copy transaction abort', async () => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const factory = new IDBFactory()
  const local = createLocalIdbStore(factory)
  await local.transact(['problemNotes'], 'readwrite', (s, done) => {
    for (let n = 0; n < 501; n++)
      s.problemNotes.put(
        { problemSlug: `p-${n}`, document: { markdown: `body-${n}` } },
        ['old', `p-${n}`],
      )
    done(undefined)
  })
  const put = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'put')!
    .value as typeof IDBObjectStore.prototype.put
  let writes = 0
  const fault = vi
    .spyOn(IDBObjectStore.prototype, 'put')
    .mockImplementation(function (this: globalThis.IDBObjectStore, ...args) {
      const request = put.apply(this, args)
      if (
        this.name === 'problemNotes' &&
        Array.isArray(args[1]) &&
        args[1][0] === 'new' &&
        ++writes === 501
      )
        this.transaction.abort()
      return request
    })
  const input = {
    sourceGeneration: 'old',
    nextGeneration: 'new',
    excludedProblemSlugs: [],
  }
  await expect(
    createArchiveGenerationRepository(local).stageArchiveGeneration(input),
  ).rejects.toThrow()
  fault.mockRestore()
  expect(writes).toBe(501)
  expect(await local.readRecord(['archive-generation', 'new'])).toMatchObject({
    status: 'staging',
    storeIndex: 0,
    lastKey: ['old', 'p-98'],
  })
  await local.transact(['problemNotes'], 'readonly', (s, done) => {
    const tail = s.problemNotes.get(['new', 'p-99'])
    tail.onsuccess = () => expect(tail.result).toBeUndefined()
    const count = s.problemNotes.count(IDBKeyRange.bound(['new'], ['new', []]))
    count.onsuccess = () => {
      expect(count.result).toBe(500)
      done(undefined)
    }
  })
  const reopened = createLocalIdbStore(factory)
  expect(
    await reopened.readRecord(['archive-generation', 'new']),
  ).toMatchObject({
    status: 'staging',
    storeIndex: 0,
    lastKey: ['old', 'p-98'],
  })
  await createArchiveGenerationRepository(reopened).stageArchiveGeneration(
    input,
  )
  expect(
    await reopened.readRecord(['archive-generation', 'new']),
  ).toMatchObject({ status: 'ready' })
  await reopened.transact(['problemNotes'], 'readonly', (s, done) => {
    const tail = s.problemNotes.get(['new', 'p-99'])
    tail.onsuccess = () =>
      expect(tail.result).toEqual({
        problemSlug: 'p-99',
        document: { markdown: 'body-99' },
      })
    const count = s.problemNotes.count(IDBKeyRange.bound(['new'], ['new', []]))
    count.onsuccess = () => {
      expect(count.result).toBe(501)
      done(undefined)
    }
  })
})
it('stages an imported archive without changing active data or duplicating immutable bodies', async () => {
  const local = createLocalIdbStore(new IDBFactory())
  const payload = await makeNotesPayload('submitted-code', 'return 42', 'code')
  const archive = {
    formatVersion: 1 as const,
    notes: [],
    submissions: [],
    assessments: [],
    savedAiNotes: [],
    payloads: [payload],
  }
  const repository = createArchiveGenerationRepository(local)
  await repository.stageImportedArchive({ nextGeneration: 'imported', archive })
  await repository.stageImportedArchive({ nextGeneration: 'imported', archive })
  await expect(local.readHead()).rejects.toThrow(/Recovery required/)
  await local.transact(['payloads'], 'readonly', (s, done) => {
    const request = s.payloads.get('code')
    request.onsuccess = () => {
      expect((request.result as { body: string }).body).toBe('return 42')
      done(undefined)
    }
  })
  await expect(
    repository.stageImportedArchive({
      nextGeneration: 'another',
      archive: {
        ...archive,
        payloads: [await makeNotesPayload('submitted-code', 'changed', 'code')],
      },
    }),
  ).rejects.toThrow('collision')
  expect(
    await local.readRecord(['archive-generation', 'another']),
  ).toBeUndefined()
})

it('rejects different exact code strings even if UTF-8 encodes them identically', async () => {
  const local = createLocalIdbStore(new IDBFactory())
  const two = await makeNotesArchive()
  const original = await makeNotesPayload('submitted-code', '\uD800', 'code-1')
  const changed = await makeNotesPayload('submitted-code', '\uD801', 'code-1')
  expect(changed.sha256).toBe(original.sha256)
  expect(changed.byteLength).toBe(original.byteLength)
  two.payloads[0] = changed
  await local.transact(['payloads'], 'readwrite', (s, done) => {
    s.payloads.add(original, original.id)
    done(undefined)
  })
  const repository = createArchiveGenerationRepository(local)
  await expect(repository.validateImportedArchive(two)).rejects.toThrow(
    'Immutable archive payload identity collision.',
  )
})

it('rechecks the exact existing code after preflight and before staging it', async () => {
  const local = createLocalIdbStore(new IDBFactory())
  const payload = await makeNotesPayload('submitted-code', 'return 42', 'code')
  const archive = {
    formatVersion: 1 as const,
    notes: [],
    submissions: [],
    assessments: [],
    savedAiNotes: [],
    payloads: [payload],
  }
  await local.transact(['payloads'], 'readwrite', (s, done) => {
    s.payloads.add(payload, payload.id)
    done(undefined)
  })
  const digest = crypto.subtle.digest.bind(crypto.subtle)
  let hashed = 0
  vi.spyOn(crypto.subtle, 'digest').mockImplementation(async (...input) => {
    const result = await digest(...input)
    if (++hashed === 2)
      await local.transact(['payloads'], 'readwrite', (s, done) => {
        s.payloads.put({ ...payload, body: 'return 43' }, payload.id)
        done(undefined)
      })
    return result
  })

  await expect(
    createArchiveGenerationRepository(local).stageImportedArchive({
      nextGeneration: 'raced',
      archive,
    }),
  ).rejects.toThrow('Immutable archive payload changed during staging.')
  expect(await local.readRecord(['archive-generation', 'raced'])).toMatchObject(
    { status: 'staging' },
  )
})

it('reads generation presence from metadata and verifies exact staged payloads in bounded batches', async () => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const local = createLocalIdbStore(new IDBFactory())
  const repository = createArchiveGenerationRepository(local)
  const archive = await makeNotesArchive()
  const template = archive.submissions[0]!
  for (let index = 0; index < 55; index++) {
    const id = 'code-batch-' + String(index)
    archive.submissions.push({
      ...template,
      id: 'submission-batch-' + String(index),
      observedAttemptIds: [],
      externalSubmissionId: null,
      codePayloadId: id,
    })
    archive.payloads.push(
      await makeNotesPayload('submitted-code', `return ${index}`, id),
    )
  }
  await repository.stageImportedArchive({
    nextGeneration: 'staged',
    archive,
  })
  await repository.stageImportedArchive({
    nextGeneration: 'empty',
    archive: {
      ...archive,
      notes: [],
      submissions: [],
      assessments: [],
      savedAiNotes: [],
      payloads: [],
    },
  })
  const seen = new Map<IDBTransaction, Array<IDBValidKey | IDBKeyRange>>()
  const get = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'get')!
    .value as typeof IDBObjectStore.prototype.get
  vi.spyOn(IDBObjectStore.prototype, 'get').mockImplementation(function (
    this: IDBObjectStore,
    key,
  ) {
    if (this.name === 'payloads') {
      const reads = seen.get(this.transaction) ?? []
      reads.push(key)
      seen.set(this.transaction, reads)
    }
    return get.call(this, key)
  })
  await expect(repository.hasArchiveData('empty')).resolves.toBe(false)
  await expect(repository.hasArchiveData('staged')).resolves.toBe(true)
  await expect(repository.hasArchiveData('missing')).rejects.toThrow(
    'archive generation readiness',
  )
  expect(seen.size).toBe(0)
  await repository.verifyImportedArchive('staged', ['two-sum'])
  expect([...seen.values()].flat()).toEqual(
    expect.arrayContaining(archive.payloads.map(({ id }) => id)),
  )
  expect([...seen.values()].flat()).toHaveLength(archive.payloads.length)
  expect(seen.size).toBeGreaterThan(1)
  expect(
    Math.max(...[...seen.values()].map((batch) => batch.length)),
  ).toBeLessThanOrEqual(50)

  const last = archive.payloads.at(-1)!
  await local.transact(['payloads'], 'readwrite', (s, done) => {
    s.payloads.put({ ...last, body: 'changed' }, last.id)
    done(undefined)
  })
  await expect(
    repository.verifyImportedArchive('staged', ['two-sum']),
  ).rejects.toThrow('Archive payload integrity does not match.')
})

it('reads only generation-reachable bodies, excluding prior recovery and orphan payloads', async () => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const local = createLocalIdbStore(new IDBFactory())
  const { submissionDiagnosticsSchema } =
    await import('../domain/notes-records')
  const diagnostics = submissionDiagnosticsSchema.parse(
    Object.fromEntries(
      Object.keys(submissionDiagnosticsSchema.shape).map((key) => [key, null]),
    ),
  )
  const row = {
    id: 'submission',
    problemSlug: 'two-sum',
    observedAttemptIds: [],
    externalSubmissionId: null,
    host: 'leetcode.com' as const,
    submittedAt: '2026-10-31T12:00:00.000Z',
    status: 'accepted' as const,
    statusText: 'Accepted',
    language: 'TypeScript',
    completeness: 'complete' as const,
    codePayloadId: 'active-code',
    diagnostics,
    omittedDiagnostics: [],
    reflection: {
      formatVersion: 1 as const,
      revision: 0,
      markdown: '',
      updatedAt: null,
    },
  }
  const archive = {
    formatVersion: 1 as const,
    notes: [],
    submissions: [row],
    assessments: [],
    savedAiNotes: [],
    payloads: [
      await makeNotesPayload('submitted-code', 'active body', 'active-code'),
    ],
  }
  const repository = createArchiveGenerationRepository(local)
  await repository.stageImportedArchive({ nextGeneration: 'active', archive })
  const recoveryPayload = await makeNotesPayload(
    'submitted-code',
    'private prior body',
    'recovery-code',
  )
  const orphanPayload = await makeNotesPayload(
    'submitted-code',
    'orphan body',
    'orphan-code',
  )
  await local.transact(['payloads', 'submissions'], 'readwrite', (s, done) => {
    s.payloads.put(recoveryPayload, 'recovery-code')
    s.payloads.put(orphanPayload, 'orphan-code')
    s.submissions.put({ ...row, codePayloadId: 'recovery-code' }, [
      'recovery',
      'submission',
    ])
    done(undefined)
  })
  await local.writeTechnicalRecord(['archive-generation', 'active'], {
    identity: 'fixture',
    status: 'ready',
    storeIndex: 5,
  })
  await local.writeTechnicalRecord(['archive-generation', 'recovery'], {
    identity: 'fixture',
    status: 'ready',
    storeIndex: 5,
  })
  const exported = await repository.readArchiveGeneration('active')
  expect(exported).toEqual(archive)
  expect(JSON.stringify(exported)).not.toContain('private prior body')
  expect(JSON.stringify(exported)).not.toContain('orphan body')
  expect(
    (await repository.readArchiveGeneration('recovery')).payloads.map(
      (row) => row.body,
    ),
  ).toEqual(['private prior body'])
})

it.each([
  'duplicate-notes',
  'duplicate-submissions',
  'duplicate-assessments',
  'duplicate-savedAiNotes',
  'duplicate-payloads',
  'missing-code',
  'missing-report',
  'missing-implementation',
  'missing-submission',
  'missing-saved-assessment',
  'wrong-kind',
  'cross-problem-report',
  'cross-problem-saved',
  'missing-collection',
  'length',
  'digest',
  'external-alias',
  'attempt-alias',
])(
  'rejects %s before any staging write and preserves the active and recovery roots',
  async (fault) => {
    const factory = new IDBFactory()
    const local = createLocalIdbStore(factory)
    const snapshots = createSnapshotIdbStore(factory)
    await snapshots.commitSnapshot(new Uint8Array([1]), 'test', new Date())
    await snapshots.commitReplacement(new Uint8Array([2]), 'test', new Date(), {
      kind: 'restore',
      replacementId: 'baseline',
    })
    const active = await local.readHead()
    const recovery = await local.readRecord('recovery')
    const archive = await makeNotesArchive()
    if (fault.startsWith('duplicate-')) {
      const name = fault.slice('duplicate-'.length) as
        | 'notes'
        | 'submissions'
        | 'assessments'
        | 'savedAiNotes'
        | 'payloads'
      archive[name].push(structuredClone(archive[name][0]!) as never)
    } else if (fault === 'missing-code')
      archive.submissions[0]!.codePayloadId = 'missing'
    else if (fault === 'missing-report')
      archive.assessments[0]!.feedbackPayloadId = 'missing'
    else if (fault === 'missing-implementation')
      archive.assessments[0]!.implementationPayloadId = 'missing'
    else if (fault === 'missing-submission')
      archive.assessments[0]!.submissionId = 'missing'
    else if (fault === 'missing-saved-assessment')
      archive.savedAiNotes[0]!.assessmentId = 'missing'
    else if (fault === 'wrong-kind')
      archive.submissions[0]!.codePayloadId = 'feedback-1'
    else if (fault === 'cross-problem-report')
      archive.assessments[0]!.problemSlug = 'three-sum'
    else if (fault === 'cross-problem-saved')
      archive.savedAiNotes[0]!.problemSlug = 'three-sum'
    else if (fault === 'missing-collection') archive.notes = []
    else if (fault === 'external-alias' || fault === 'attempt-alias') {
      archive.submissions.push({
        ...structuredClone(archive.submissions[0]!),
        id: 'another-submission',
        externalSubmissionId: fault === 'external-alias' ? '123' : null,
      })
      if (fault === 'external-alias')
        archive.submissions[1]!.observedAttemptIds = []
    } else if (fault === 'length') archive.payloads[0]!.byteLength = 999
    else archive.payloads[0]!.sha256 = '0'.repeat(64)
    const transact = vi.spyOn(local, 'transact')
    await expect(
      createArchiveGenerationRepository(local).stageImportedArchive({
        nextGeneration: 'invalid',
        archive,
      }),
    ).rejects.toThrow()
    expect(transact).not.toHaveBeenCalled()
    transact.mockRestore()
    expect(await local.readHead()).toEqual(active)
    expect(await local.readRecord('recovery')).toEqual(recovery)
    expect(
      await local.readRecord(['archive-generation', 'invalid']),
    ).toBeUndefined()
  },
)
it('reuses validated stored payloads regardless of object property order, including report bodies', async () => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const local = createLocalIdbStore(new IDBFactory())
  const archive = await makeNotesArchive()
  const retainedPayloads = await Promise.all(
    archive.payloads.map((payload) =>
      payload.kind === 'submitted-code'
        ? Promise.resolve(payload)
        : makeNotesPayload(
            payload.kind,
            Object.fromEntries(
              Object.entries(payload.body).reverse(),
            ) as typeof payload.body,
            payload.id,
          ),
    ),
  )
  await local.transact(['payloads'], 'readwrite', (s, done) => {
    for (const payload of retainedPayloads)
      s.payloads.put(
        Object.fromEntries(Object.entries(payload).reverse()),
        payload.id,
      )
    done(undefined)
  })
  const repository = createArchiveGenerationRepository(local)
  await repository.stageImportedArchive({
    nextGeneration: 'canonical',
    archive,
  })
  const exported = await repository.readArchiveGeneration('canonical')
  await expect(
    assertArchiveReferences(exported, ['two-sum']),
  ).resolves.toBeUndefined()
  expect(exported).toEqual({ ...archive, payloads: retainedPayloads })
})
it('preserves valid original report serialization rather than schema-normalizing its digest', async () => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const local = createLocalIdbStore(new IDBFactory())
  const archive = await makeNotesArchive()
  const report = archive.payloads.find((p) => p.kind === 'feedback-v1')!
  if (report.kind !== 'feedback-v1') throw new Error('missing fixture report')
  const reordered = Object.fromEntries(
    Object.entries(report.body).reverse(),
  ) as typeof report.body
  reordered.summary = ` ${reordered.summary} `
  archive.payloads[archive.payloads.indexOf(report)] = await makeNotesPayload(
    'feedback-v1',
    reordered,
    report.id,
  )
  const repository = createArchiveGenerationRepository(local)
  await repository.stageImportedArchive({ nextGeneration: 'original', archive })
  const exported = await repository.readArchiveGeneration('original')
  await expect(
    assertArchiveReferences(exported, ['two-sum']),
  ).resolves.toBeUndefined()
  expect(
    JSON.stringify(exported.payloads.find((p) => p.id === report.id)!.body),
  ).toBe(JSON.stringify(reordered))
})

it('stages canonical validated metadata while retaining original digest-bound payload bodies', async () => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const local = createLocalIdbStore(new IDBFactory())
  const archive = await makeNotesArchive()
  archive.notes[0]!.problemSlug = ' two-sum '
  archive.assessments[0]!.problemSlug = '  two-sum '
  archive.assessments[0]!.providerMetadata.model = ' test-model '
  const repository = createArchiveGenerationRepository(local)
  await repository.stageImportedArchive({
    nextGeneration: 'normalized',
    archive,
  })
  const exported = await repository.readArchiveGeneration('normalized')
  expect(exported.notes[0]!.problemSlug).toBe('two-sum')
  expect(exported.assessments[0]!.problemSlug).toBe('two-sum')
  await expect(
    assertArchiveReferences(exported, ['two-sum']),
  ).resolves.toBeUndefined()
})
