import {
  configureMutationQueue,
  runConsistentRead,
  runGatedMutationQueue,
} from './mutation-queue'
import { createBackupReplacementCoordinator } from './backup-replacement'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { registerNotesHandlers } from './notes-handlers'
import { createNotesTestContext } from '@/features/notes/testing/notes-test-context'
import { createNotesRepository } from '@/features/notes/data/notes-repository'
import { createArchiveGenerationRepository } from '@/features/notes/data/archive-generation-repository'
import { createNotesService } from '@/features/notes/server/notes-service'
import { createNotesEditScopes } from './notes-edit-scopes'
import { createSubmissionCaptureLeases } from './submission-capture-leases'
import { makeNotesArchive } from '@/features/notes/testing/notes-fixtures'
import { notesPreviewResultSchema } from '@/features/notes/api/notes-preview-contracts'
import { utcIsoSortKey } from '@/lib/utc-iso-sort-key'

const handlers = vi.hoisted(
  () =>
    new Map<string, (message: { data: unknown; sender: unknown }) => unknown>(),
)
vi.mock('@/extension/messaging', () => ({
  onMessage: (
    name: string,
    handler: (message: { data: unknown; sender: unknown }) => unknown,
  ) => handlers.set(name, handler),
}))
describe('notes handler authorization before database access', () => {
  beforeEach(() => handlers.clear())
  it('parses an authorized preview without touching storage, queues or edit leases', () => {
    const getService = vi.fn()
    const getLeases = vi.fn()
    const runRead = vi.fn()
    const runMutation = vi.fn()
    const emit = vi.fn()
    registerNotesHandlers({
      getService,
      getLeases,
      runRead,
      runMutation,
      canMutate: () => false,
      emit,
    })
    const preview = handlers.get('notes.parsePreview')!
    const result = preview({
      data: { surface: 'dashboard', markdown: '**Safe** preview' },
      sender: { url: 'chrome-extension://extension-id/dashboard.html' },
    })
    expect(notesPreviewResultSchema.parse(result).tokens).toContainEqual({
      kind: 'text',
      value: 'Safe',
    })
    expect(() =>
      preview({
        data: { surface: 'dashboard', markdown: 'spoof' },
        sender: {
          tab: { id: 7 },
          url: 'https://leetcode.com/problems/two-sum/',
        },
      }),
    ).toThrow()
    expect(() =>
      preview({
        data: { surface: 'dashboard', markdown: 'x', unexpected: true },
        sender: { url: 'chrome-extension://extension-id/dashboard.html' },
      }),
    ).toThrow()
    for (const dependency of [
      getService,
      getLeases,
      runRead,
      runMutation,
      emit,
    ])
      expect(dependency).not.toHaveBeenCalled()
  })
  it('rejects spoofed surfaces, popup, arbitrary slug, unknown fields and missing scopes before access', async () => {
    const getService = vi.fn()
    registerNotesHandlers({
      getService,
      getLeases: vi.fn(),
      runRead: (work) => work(),
      runMutation: (work) => work(),
      canMutate: () => true,
      emit: vi.fn(),
    })
    const content = {
      tab: { id: 7 },
      documentId: 'doc',
      url: 'https://leetcode.com/problems/two-sum/',
    }
    for (const [name, data, sender] of [
      [
        'notes.getProblemNotes',
        { surface: 'dashboard', problemSlug: 'two-sum' },
        content,
      ],
      [
        'notes.openEditor',
        {
          surface: 'popup',
          problemSlug: 'two-sum',
          target: { kind: 'problem' },
        },
        { url: 'chrome-extension://id/popup.html' },
      ],
      [
        'notes.getProblemNotes',
        { surface: 'content-script', problemSlug: 'other' },
        content,
      ],
      [
        'notes.getProblemNotes',
        { surface: 'content-script', problemSlug: 'two-sum', extra: true },
        content,
      ],
      [
        'notes.listSubmissionIdentityConflicts',
        { surface: 'dashboard', problemSlug: 'two-sum' },
        content,
      ],
      [
        'notes.saveDocument',
        {
          surface: 'content-script',
          editLeaseId: 'lease',
          command: {
            commandId: 'c',
            problemSlug: 'two-sum',
            target: { kind: 'problem' },
            expectedRevision: 0,
            markdown: 'a',
          },
        },
        content,
      ],
    ] as const)
      await expect(
        async () => await handlers.get(name)!({ data, sender }),
      ).rejects.toThrow()
    expect(getService).not.toHaveBeenCalled()
  })
})

describe('Notes runtime with owning service and durable IDB', () => {
  const content = {
    tab: { id: 7 },
    documentId: 'document-a',
    url: 'https://leetcode.com/problems/two-sum/',
  }
  const dashboard = {
    documentId: 'dashboard-a',
    url: 'chrome-extension://extension-id/dashboard.html',
  }
  async function setup() {
    handlers.clear()
    const c = await createNotesTestContext()
    const service = createNotesService(c.repository, (slug) =>
      Promise.resolve(['two-sum', 'add-two-numbers'].includes(slug)),
    )
    const getService = vi.fn(() => Promise.resolve(service))
    const emit = vi.fn(() => Promise.resolve(undefined))
    let now = 0
    const clock = () => now
    const register = () =>
      registerNotesHandlers({
        getService,
        now: clock,
        getLeases: () => createNotesEditScopes(c.localStore),
        getCaptureLeases: () =>
          Promise.resolve(
            createSubmissionCaptureLeases(
              c.localStore,
              (slug) => service.readScope(slug),
              clock,
            ),
          ),
        runRead: (work) => work(),
        runMutation: (work) => work(),
        canMutate: () => true,
        readSavedAiSummaries: () =>
          Promise.resolve({ collectionRevision: 0, items: [] }),
        readSubmissionAssessments: () => Promise.resolve([]),
        emit,
      })
    register()
    const call = async (
      name: string,
      data: unknown,
      sender: unknown = content,
    ) => await handlers.get(name)!({ data, sender })
    const open = async (
      surface = 'content-script',
      sender: unknown = content,
    ) =>
      (await call(
        'notes.openEditor',
        { surface, problemSlug: 'two-sum', target: { kind: 'problem' } },
        sender,
      )) as {
        scope: { datasetToken: string; problemToken: string }
        editLeaseId: string
      }
    return {
      ...c,
      service,
      getService,
      emit,
      register,
      call,
      open,
      clock,
      advanceOutboxRetry: () => {
        now += 1000
      },
    }
  }

  it('refreshes a scoped editor document without issuing a new edit lease', async () => {
    const c = await setup()
    const input = {
      surface: 'content-script',
      problemSlug: 'two-sum',
      target: { kind: 'problem' },
    }
    try {
      expect(await c.call('notes.readEditor', input)).toEqual({
        scope: null,
        document: null,
      })
      const opened = await c.open()
      const command = {
        commandId: 'normalize-input',
        problemSlug: 'two-sum',
        scope: opened.scope,
        target: input.target,
        expectedRevision: 0,
        markdown: 'Normalize the input first.',
      }
      const saved = await c.call('notes.saveDocument', {
        surface: input.surface,
        editLeaseId: opened.editLeaseId,
        command,
      })
      expect(await c.call('notes.readEditor', input)).toMatchObject({
        scope: opened.scope,
        document: { revision: 1, markdown: command.markdown },
      })
      expect(saved).toMatchObject({ status: 'saved' })
      const leaseCount = await c.localStore.transact(
        ['records'],
        'readonly',
        (stores, done) => {
          const count = stores.records.count(
            IDBKeyRange.bound(['notes-edit-lease'], ['notes-edit-lease', []]),
          )
          count.onsuccess = () => done(count.result)
        },
      )
      expect(leaseCount).toBe(1)
    } finally {
      await c.close()
    }
  })

  it('requires a verified identity proof before resolving two reflections', async () => {
    const c = await setup()
    try {
      const { scope } = await c.open('dashboard', dashboard)
      const problemSlug = 'two-sum'
      const surface = 'dashboard'
      expect(
        await c.call(
          'notes.listSubmissionIdentityConflicts',
          {
            surface,
            problemSlug,
          },
          dashboard,
        ),
      ).toEqual({ scope, conflicts: [] })
      const before = await c.localStore.readHead()
      expect(
        await c.call(
          'notes.resolveSubmissionIdentity',
          {
            surface,
            command: {
              commandId: 'resolve-request',
              problemSlug,
              scope,
              provisionalSubmissionId: 'unverified-attempt',
              canonicalSubmissionId: 'archive-row',
              expectedProvisionalReflectionRevision: 0,
              expectedCanonicalReflectionRevision: 0,
              markdown: 'Keep both ideas.',
            },
          },
          dashboard,
        ),
      ).toEqual({ status: 'identity-conflict' })
      expect(await c.localStore.readHead()).toEqual(before)
    } finally {
      await c.close()
    }
  })
  it('archives an owned observed DOM terminal once and keeps the SQLite snapshot untouched', async () => {
    const c = await setup()
    try {
      const surface = 'content-script'
      const { scope } = (await c.call('notes.getSubmissionCaptureScope', {
        surface,
        problemSlug: 'two-sum',
      })) as { scope: Awaited<ReturnType<typeof c.service.acquireScope>> }
      const location = {
        host: 'leetcode.com',
        slug: 'two-sum',
        url: content.url,
      }
      const code = {
        language: 'Python3',
        code: 'return a + b',
        source: 'textarea',
        completeness: 'partial',
        capturedAt: c.clock(),
      }
      const attempt = {
        attemptId: 'observed-attempt',
        location,
        submittedCodeSnapshot: code,
        submitButtonText: 'Submit',
        clickedAt: c.clock(),
      }
      const begin = { surface, attempt, expectedScope: scope }
      const first = (await c.call('notes.beginSubmissionCapture', begin)) as {
        captureLeaseId: string
      }
      expect(await c.call('notes.beginSubmissionCapture', begin)).toEqual(first)
      const final = {
        surface,
        attempt,
        captureLeaseId: first.captureLeaseId,
        result: {
          location,
          source: 'dom',
          submissionId: null,
          status: 'wrong-answer',
          statusText: 'Wrong Answer',
          checkedAt: c.clock(),
          runtime: null,
          memory: null,
          passedTestCount: null,
          totalTestCount: null,
          failingTestcase: null,
          errorMessage: null,
          compileError: null,
          runtimeError: null,
          lastTestcase: null,
          codeOutput: null,
          expectedOutput: null,
          stdOutput: null,
          resultCodeSnapshot: code,
        },
      }
      const before = await c.localStore.readHead()
      expect(
        await c.call('notes.archiveSubmission', final, {
          ...content,
          documentId: 'other-document',
        }),
      ).toEqual({ status: 'unsaved' })
      expect(await c.localStore.readHead()).toEqual(before)
      const saved = await c.call('notes.archiveSubmission', final)
      expect(saved).toMatchObject({ status: 'saved' })
      expect(await c.call('notes.archiveSubmission', final)).toEqual(saved)
      expect(await c.localStore.readHead()).toMatchObject({
        coreSnapshotId: before?.coreSnapshotId,
        revision: (before?.revision ?? 0) + 1,
      })
      expect(c.emit).toHaveBeenCalledExactlyOnceWith('two-sum', surface, [
        'notes',
        'submissions',
        'sync',
      ])
      expect(
        await c.call(
          'notes.listSubmissions',
          {
            surface: 'dashboard',
            problemSlug: 'two-sum',
          },
          dashboard,
        ),
      ).toMatchObject({
        items: [{ status: 'wrong-answer', completeness: 'partial' }],
      })
    } finally {
      await c.close()
    }
  })
  it('allows a dashboard document without tab identity and rejects URL-only leases', async () => {
    const c = await setup()
    try {
      const lease = await c.open('dashboard', dashboard)
      expect(lease.editLeaseId).toBeTruthy()
      await expect(
        c.open('dashboard', { url: dashboard.url }),
      ).rejects.toThrow()
      await expect(
        c.call(
          'notes.saveDocument',
          {
            surface: 'dashboard',
            editLeaseId: lease.editLeaseId,
            command: {
              commandId: 'dashboard-save',
              problemSlug: 'two-sum',
              scope: lease.scope,
              target: { kind: 'problem' },
              expectedRevision: 0,
              markdown: 'Dashboard',
            },
          },
          dashboard,
        ),
      ).resolves.toMatchObject({ status: 'saved' })
    } finally {
      await c.close()
    }
  })
  it('permits final A flush after SPA to B, forbids B and wrong tab/document/host before owner service', async () => {
    const c = await setup()
    try {
      const lease = await c.open()
      const spa = {
        ...content,
        url: 'https://leetcode.com/problems/add-two-numbers/',
      }
      const command = {
        commandId: 'save-a',
        problemSlug: 'two-sum',
        scope: lease.scope,
        target: { kind: 'problem' },
        expectedRevision: 0,
        markdown: 'Final A',
      }
      c.getService.mockClear()
      for (const sender of [
        { ...spa, tab: { id: 8 } },
        { ...spa, documentId: 'other' },
        { ...spa, url: 'https://www.leetcode.com/problems/add-two-numbers/' },
      ])
        await expect(
          c.call(
            'notes.saveDocument',
            {
              surface: 'content-script',
              editLeaseId: lease.editLeaseId,
              command,
            },
            sender,
          ),
        ).rejects.toThrow('Notes edit owner does not match.')
      await expect(
        c.call(
          'notes.saveDocument',
          {
            surface: 'content-script',
            editLeaseId: lease.editLeaseId,
            command: { ...command, problemSlug: 'add-two-numbers' },
          },
          spa,
        ),
      ).rejects.toThrow('lease does not match')
      expect(c.getService).not.toHaveBeenCalled()
      await expect(
        c.call(
          'notes.saveDocument',
          {
            surface: 'content-script',
            editLeaseId: lease.editLeaseId,
            command,
          },
          spa,
        ),
      ).resolves.toMatchObject({
        status: 'saved',
        document: { markdown: 'Final A' },
      })
      await expect(
        c.call(
          'notes.getProblemNotes',
          { surface: 'content-script', problemSlug: 'two-sum' },
          spa,
        ),
      ).rejects.toThrow('must match')
    } finally {
      await c.close()
    }
  })
  it('rejects nonexistent reflections and token rebinding; old scope returns stale after reset', async () => {
    const c = await setup()
    try {
      await expect(
        c.call('notes.openEditor', {
          surface: 'content-script',
          problemSlug: 'two-sum',
          target: { kind: 'reflection', submissionId: 'missing' },
        }),
      ).rejects.toThrow('Submission does not belong')
      const lease = await c.open()
      const head = (await c.localStore.readHead())!
      await c.localStore.writeTechnicalRecord('active', {
        ...head,
        datasetToken: 'reset',
      })
      const scope = await c.repository.acquireScope('two-sum')
      const command = {
        commandId: 'reset-save',
        problemSlug: 'two-sum',
        scope,
        target: { kind: 'problem' },
        expectedRevision: 0,
        markdown: 'Old draft',
      }
      c.getService.mockClear()
      await expect(
        c.call('notes.saveDocument', {
          surface: 'content-script',
          editLeaseId: lease.editLeaseId,
          command,
        }),
      ).rejects.toThrow('lease does not match')
      expect(c.getService).not.toHaveBeenCalled()
      await expect(
        c.call('notes.saveDocument', {
          surface: 'content-script',
          editLeaseId: lease.editLeaseId,
          command: { ...command, scope: lease.scope },
        }),
      ).resolves.toEqual({ status: 'stale-scope' })
    } finally {
      await c.close()
    }
  })
  it('keeps invalidation failure durable across restart and never reexecutes the domain write', async () => {
    const c = await setup()
    try {
      const lease = await c.open()
      c.emit.mockRejectedValue(new Error('offline'))
      const request = {
        surface: 'content-script',
        editLeaseId: lease.editLeaseId,
        command: {
          commandId: 'save',
          problemSlug: 'two-sum',
          scope: lease.scope,
          target: { kind: 'problem' },
          expectedRevision: 0,
          markdown: 'Durable',
        },
      }
      const first = await c.call('notes.saveDocument', request)
      expect(await c.repository.listPendingInvalidations()).toEqual([
        expect.objectContaining({
          problemSlug: 'two-sum',
          tags: ['notes', 'sync'],
        }),
      ])
      expect(c.emit).toHaveBeenCalledWith('two-sum', 'content-script', [
        'notes',
        'sync',
      ])
      const head = await c.localStore.readHead()
      c.register()
      expect(await c.call('notes.saveDocument', request)).toEqual(first)
      expect(await c.localStore.readHead()).toEqual(head)
      c.emit.mockResolvedValue(undefined)
      c.advanceOutboxRetry()
      await c.call('notes.getProblemNotes', {
        surface: 'content-script',
        problemSlug: 'two-sum',
      })
      expect(await c.repository.listPendingInvalidations()).toEqual([])
      expect(await c.localStore.readHead()).toEqual(head)
    } finally {
      await c.close()
    }
  })
  it('invalidates submission reads immediately after reflection saves', async () => {
    const c = await setup()
    try {
      const archive = await makeNotesArchive()
      const head = (await c.localStore.readHead())!
      await c.localStore.transact(
        ['submissions', 'payloads'],
        'readwrite',
        (stores, done) => {
          const payload = archive.payloads[0]!
          stores.payloads.put(payload, payload.id)
          const row = archive.submissions[0]!
          stores.submissions.put(
            {
              ...row,
              archiveGeneration: head.archiveGeneration,
              submittedAtSortKey: utcIsoSortKey(row.submittedAt),
            },
            [head.archiveGeneration, row.id],
          )
          done(undefined)
        },
      )
      const target = { kind: 'reflection', submissionId: 'submission-1' }
      const lease = (await c.call('notes.openEditor', {
        surface: 'content-script',
        problemSlug: 'two-sum',
        target,
      })) as {
        editLeaseId: string
        scope: { datasetToken: string; problemToken: string }
      }
      expect(
        await c.call('notes.saveDocument', {
          surface: 'content-script',
          editLeaseId: lease.editLeaseId,
          command: {
            commandId: 'reflection',
            problemSlug: 'two-sum',
            scope: lease.scope,
            target,
            expectedRevision: 0,
            markdown: 'Reflect',
          },
        }),
      ).toMatchObject({ status: 'saved', document: { revision: 1 } })
      expect(c.emit).toHaveBeenCalledWith('two-sum', 'content-script', [
        'notes',
        'submissions',
        'sync',
      ])
      expect(await c.repository.listPendingInvalidations()).toEqual([])
    } finally {
      await c.close()
    }
  })
  it('recovers persisted reflection invalidation on an authorized read in a fresh worker without replaying the save', async () => {
    const c = await setup()
    try {
      const archive = await makeNotesArchive()
      const initial = (await c.localStore.readHead())!
      await c.localStore.transact(
        ['submissions', 'payloads'],
        'readwrite',
        (stores, done) => {
          const payload = archive.payloads[0]!
          stores.payloads.put(payload, payload.id)
          const row = archive.submissions[0]!
          stores.submissions.put(
            {
              ...row,
              archiveGeneration: initial.archiveGeneration,
              submittedAtSortKey: utcIsoSortKey(row.submittedAt),
            },
            [initial.archiveGeneration, row.id],
          )
          done(undefined)
        },
      )
      const target = { kind: 'reflection', submissionId: 'submission-1' }
      const lease = (await c.call('notes.openEditor', {
        surface: 'content-script',
        problemSlug: 'two-sum',
        target,
      })) as {
        editLeaseId: string
        scope: { datasetToken: string; problemToken: string }
      }
      c.emit.mockRejectedValue(new Error('offline'))
      await c.call('notes.saveDocument', {
        surface: 'content-script',
        editLeaseId: lease.editLeaseId,
        command: {
          commandId: 'reflection',
          problemSlug: 'two-sum',
          scope: lease.scope,
          target,
          expectedRevision: 0,
          markdown: 'Durable reflection',
        },
      })
      expect(await c.repository.listPendingInvalidations()).toEqual([
        expect.objectContaining({
          problemSlug: 'two-sum',
          tags: ['notes', 'submissions', 'sync'],
        }),
      ])
      const head = await c.localStore.readHead()
      const repository = createNotesRepository(c.localStore)
      const save = vi.spyOn(repository, 'saveDocument')
      const service = createNotesService(repository, () =>
        Promise.resolve(true),
      )
      const emit = vi.fn(() => Promise.resolve())
      handlers.clear()
      registerNotesHandlers({
        getService: () => Promise.resolve(service),
        getLeases: () => createNotesEditScopes(c.localStore),
        runRead: (work) => work(),
        runMutation: (work) => work(),
        canMutate: () => true,
        emit,
      })
      expect(
        await c.call('notes.getSubmission', {
          surface: 'content-script',
          problemSlug: 'two-sum',
          submissionId: 'submission-1',
        }),
      ).toMatchObject({
        submission: {
          reflection: { revision: 1, markdown: 'Durable reflection' },
        },
      })
      expect(emit).toHaveBeenCalledWith('two-sum', 'content-script', [
        'notes',
        'submissions',
        'sync',
      ])
      expect(save).not.toHaveBeenCalled()
      expect(await c.repository.listPendingInvalidations()).toEqual([])
      expect(await c.localStore.readHead()).toEqual(head)
    } finally {
      await c.close()
    }
  })
  it.each(['acknowledgement', 'partial-emission'] as const)(
    'bounds emitted-refetch retry when %s fails and retains the durable outbox until recovery',
    async (failure) => {
      const c = await setup()
      try {
        const lease = await c.open()
        const coordinator = createBackupReplacementCoordinator()
        configureMutationQueue({
          ready: coordinator.ready,
          assertIdle: coordinator.assertIdle,
          assertReadable: coordinator.assertReadable,
          flush: () => Promise.resolve(),
          waitForPendingCoreSave: () => Promise.resolve(),
        })
        registerNotesHandlers({
          getService: c.getService,
          getLeases: () => createNotesEditScopes(c.localStore),
          runRead: runConsistentRead,
          runMutation: runGatedMutationQueue,
          canMutate: () => {
            coordinator.assertIdle()
            return true
          },
          now: c.clock,
          emit: c.emit,
        })
        const acknowledge = c.service.acknowledgeInvalidation.bind(c.service)
        const ack = vi.spyOn(c.service, 'acknowledgeInvalidation')
        if (failure === 'acknowledgement')
          ack.mockRejectedValue(new Error('ack transaction aborted'))
        let refetch: Promise<unknown> | undefined
        let emits = 0
        c.emit.mockImplementation(() => {
          if (++emits === 1)
            refetch = c.call('notes.getProblemNotes', {
              surface: 'content-script',
              problemSlug: 'two-sum',
            })
          return failure === 'partial-emission'
            ? Promise.reject(
                new Error('one recipient failed after another received'),
              )
            : Promise.resolve(undefined)
        })
        await c.call('notes.saveDocument', {
          surface: 'content-script',
          editLeaseId: lease.editLeaseId,
          command: {
            commandId: 'save-with-refetch',
            problemSlug: 'two-sum',
            scope: lease.scope,
            target: { kind: 'problem' },
            expectedRevision: 0,
            markdown: 'durable',
          },
        })
        await refetch
        expect(c.emit).toHaveBeenCalledTimes(1)
        expect(await c.repository.listPendingInvalidations()).toHaveLength(1)
        c.advanceOutboxRetry()
        ack.mockImplementation(acknowledge)
        c.emit.mockResolvedValue(undefined)
        await c.call('notes.getProblemNotes', {
          surface: 'content-script',
          problemSlug: 'two-sum',
        })
        expect(await c.repository.listPendingInvalidations()).toEqual([])
        expect(c.emit).toHaveBeenCalledTimes(
          failure === 'acknowledgement' ? 1 : 2,
        )
      } finally {
        await c.close()
      }
    },
  )

  it('preserves idle lazy scope initialization and drains outbox once only after explicit full mutation admission', async () => {
    const c = await setup()
    try {
      const coordinator = createBackupReplacementCoordinator()
      configureMutationQueue({
        ready: coordinator.ready,
        assertIdle: coordinator.assertIdle,
        assertReadable: coordinator.assertReadable,
        flush: () => Promise.resolve(),
        waitForPendingCoreSave: () => Promise.resolve(),
      })
      const admit = vi.fn(() => {
        coordinator.assertIdle()
        return true
      })
      registerNotesHandlers({
        getService: c.getService,
        getLeases: () => createNotesEditScopes(c.localStore),
        runRead: runConsistentRead,
        runMutation: runGatedMutationQueue,
        canMutate: admit,
        emit: c.emit,
      })
      expect(await c.repository.readScope('two-sum')).toBeNull()
      const request = { surface: 'content-script', problemSlug: 'two-sum' }
      await c.call('notes.getProblemNotes', request)
      const scope = (await c.repository.readScope('two-sum'))!
      expect(scope).not.toBeNull()
      await c.repository.saveDocument({
        commandId: 'idle-outbox',
        problemSlug: 'two-sum',
        scope,
        target: { kind: 'problem' },
        expectedRevision: 0,
        markdown: 'idle',
      })
      await c.call('notes.getProblemNotes', request)
      await c.call('notes.getProblemNotes', request)
      expect(c.emit).toHaveBeenCalledTimes(1)
      expect(await c.repository.listPendingInvalidations()).toEqual([])
      expect(admit).toHaveBeenCalled()
    } finally {
      await c.close()
    }
  })

  it.each(['sync-metadata', 'notification-flag'] as const)(
    'keeps runtime document and saved-AI mutations gated during adopted %s pending while read refetch stays read-only',
    async (failure) => {
      const c = await setup()
      try {
        const lease = await c.open()
        await c.repository.saveDocument({
          commandId: 'before-pending',
          problemSlug: 'two-sum',
          scope: lease.scope,
          target: { kind: 'problem' },
          expectedRevision: 0,
          markdown: 'original',
        })
        const coordinator = createBackupReplacementCoordinator()
        await coordinator.run({
          kind: 'reset',
          commit: () => Promise.resolve(null),
          flush: () => Promise.resolve(),
          onDurable: () =>
            failure === 'notification-flag'
              ? Promise.reject(new Error('notification unavailable'))
              : Promise.resolve(),
          finishSyncMetadata: () =>
            Promise.reject(new Error('metadata unavailable')),
        })
        configureMutationQueue({
          ready: coordinator.ready,
          assertIdle: coordinator.assertIdle,
          assertReadable: coordinator.assertReadable,
          flush: () => Promise.resolve(),
          waitForPendingCoreSave: () => Promise.resolve(),
        })
        registerNotesHandlers({
          getService: c.getService,
          getLeases: () => createNotesEditScopes(c.localStore),
          runRead: runConsistentRead,
          runMutation: runGatedMutationQueue,
          canMutate: () => coordinator.getState().status === 'idle',
          emit: c.emit,
        })
        c.emit.mockClear()
        const before = await c.localStore.readHead()
        await expect(
          c.call('notes.saveDocument', {
            surface: 'content-script',
            editLeaseId: lease.editLeaseId,
            command: {
              commandId: 'blocked-save',
              problemSlug: 'two-sum',
              scope: lease.scope,
              target: { kind: 'problem' },
              expectedRevision: 1,
              markdown: 'must not save',
            },
          }),
        ).rejects.toThrow('still needs saving')
        await expect(
          c.call('notes.setSavedAiNote', {
            surface: 'content-script',
            editLeaseId: lease.editLeaseId,
            command: {
              commandId: 'blocked-include',
              problemSlug: 'two-sum',
              scope: lease.scope,
              assessmentId: 'assessment-1',
              expectedCollectionRevision: 0,
              saved: true,
            },
          }),
        ).rejects.toThrow('still needs saving')
        const transact = c.localStore.transact.bind(c.localStore)
        const pureRead = vi
          .spyOn(c.localStore, 'transact')
          .mockImplementation((...args) => {
            if (args[1] !== 'readonly')
              throw new Error('Pending read attempted a write transaction')
            return transact(...args)
          })
        await expect(
          c.call('notes.getProblemNotes', {
            surface: 'content-script',
            problemSlug: 'two-sum',
          }),
        ).resolves.toMatchObject({
          document: { markdown: 'original', revision: 1 },
        })
        await expect(
          c.call('notes.listSubmissions', {
            surface: 'content-script',
            problemSlug: 'two-sum',
          }),
        ).resolves.toMatchObject({ items: [] })
        await expect(
          c.call('notes.getSubmission', {
            surface: 'content-script',
            problemSlug: 'two-sum',
            submissionId: 'missing',
          }),
        ).resolves.toBeNull()
        await expect(
          c.call('notes.getAssessment', {
            surface: 'content-script',
            problemSlug: 'two-sum',
            assessmentId: 'missing',
          }),
        ).resolves.toBeNull()
        pureRead.mockRestore()

        expect(await c.localStore.readHead()).toEqual(before)
        expect(c.emit).not.toHaveBeenCalled()
        expect(await c.repository.listPendingInvalidations()).toHaveLength(1)
      } finally {
        await c.close()
      }
    },
  )

  it('returns only selected archive bodies, metadata pages and scoped cursors', async () => {
    const c = await setup()
    try {
      const archive = await makeNotesArchive()
      const head = (await c.localStore.readHead())!
      await c.localStore.transact(
        ['submissions', 'analysisReports', 'payloads'],
        'readwrite',
        (s, done) => {
          for (let i = 1; i <= 4; i++)
            s.submissions.put(
              {
                ...archive.submissions[0],
                ...(i === 4 && {
                  completeness: 'complete',
                  codePayloadId: null,
                }),
                id: 'submission-' + i,
                externalSubmissionId: 'external-' + i,
                archiveGeneration: head.archiveGeneration,
                submittedAtSortKey: utcIsoSortKey(
                  archive.submissions[0]!.submittedAt,
                ),
              },
              [head.archiveGeneration, 'submission-' + i],
            )
          for (const row of archive.assessments)
            s.analysisReports.put(
              { ...row, archiveGeneration: head.archiveGeneration },
              [head.archiveGeneration, row.id],
            )
          for (const row of archive.payloads) s.payloads.put(row, row.id)
          done(undefined)
        },
      )
      const request = { surface: 'content-script', problemSlug: 'two-sum' }
      const page = (await c.call('notes.listSubmissions', {
        ...request,
        limit: 3,
      })) as { items: unknown[]; nextCursor: unknown }
      expect(page.items).toHaveLength(3)
      expect(page.items[0]).not.toHaveProperty('reflection')
      expect(page.items[0]).not.toHaveProperty('code')
      expect(page.items[0]).toMatchObject({
        id: 'submission-4',
        completeness: 'missing',
        codeUnavailableReason: 'missing',
      })
      expect(
        await c.repository.readSubmission('two-sum', 'submission-4'),
      ).toMatchObject({ completeness: 'complete', codePayloadId: null })
      expect(page.nextCursor).toMatchObject({ problemSlug: 'two-sum' })
      expect(
        await c.call('notes.listSubmissions', {
          ...request,
          limit: 3,
          cursor: page.nextCursor,
        }),
      ).toMatchObject({ items: [{ id: 'submission-1' }], nextCursor: null })
      expect(
        await c.call('notes.getSubmission', {
          ...request,
          submissionId: 'submission-1',
        }),
      ).toMatchObject({ code: 'function twoSum() {}' })
      const assessment = await c.call('notes.getAssessment', {
        ...request,
        assessmentId: 'assessment-1',
      })
      expect(assessment).toHaveProperty('feedback')
      expect(assessment).not.toHaveProperty('code')
      expect(await c.call('notes.getProblemNotes', request)).not.toHaveProperty(
        'feedback',
      )
      const lease = await c.open()
      expect(
        await c.call('notes.setSavedAiNote', {
          surface: 'content-script',
          editLeaseId: lease.editLeaseId,
          command: {
            commandId: 'include',
            problemSlug: 'two-sum',
            scope: lease.scope,
            assessmentId: 'assessment-1',
            expectedCollectionRevision: 0,
            saved: true,
          },
        }),
      ).toMatchObject({ status: 'saved', collectionRevision: 1 })
      const newHead = (await c.localStore.readHead())!
      await c.localStore.writeTechnicalRecord('active', {
        ...newHead,
        datasetToken: 'reset',
      })
      await expect(
        c.call('notes.listSubmissions', {
          ...request,
          limit: 3,
          cursor: page.nextCursor,
        }),
      ).rejects.toThrow('cursor is stale')
    } finally {
      await c.close()
    }
  })

  it('rejects stale scoped archive reads before payload or metadata access without acquiring scope', async () => {
    const c = await setup()
    try {
      const { scope } = await c.open('dashboard', dashboard)
      const request = {
        surface: 'dashboard',
        problemSlug: 'two-sum',
        expectedScope: scope,
      }
      const reads = [
        ['notes.listSubmissions', { ...request, limit: 50 }],
        ['notes.getSubmission', { ...request, submissionId: 'same-id' }],
        [
          'notes.listSubmissionAssessments',
          { ...request, submissionId: 'same-id' },
        ],
        ['notes.getAssessment', { ...request, assessmentId: 'same-id' }],
        ['notes.listSavedAiNoteSummaries', request],
      ] as const
      for (const [method, args] of reads)
        await expect(c.call(method, args, dashboard)).resolves.toBeDefined()

      const head = (await c.localStore.readHead())!
      await createArchiveGenerationRepository(
        c.localStore,
      ).stageImportedArchive({
        nextGeneration: 'replacement',
        archive: await makeNotesArchive(),
      })
      await c.localStore.writeTechnicalRecord('active', {
        ...head,
        datasetToken: 'replaced',
        archiveGeneration: 'replacement',
      })
      const acquire = vi.spyOn(c.service, 'acquireScope')
      const readBodies = vi.spyOn(c.service, 'readSubmissionEntry')
      const readReport = vi.spyOn(c.service, 'readAssessment')
      const readMetadata = vi.spyOn(c.service, 'listSubmissionMetadata')
      for (const [method, args] of reads)
        await expect(c.call(method, args, dashboard)).rejects.toThrow(
          'The problem archive changed.',
        )
      expect(acquire).not.toHaveBeenCalled()
      expect(readBodies).not.toHaveBeenCalled()
      expect(readReport).not.toHaveBeenCalled()
      expect(readMetadata).not.toHaveBeenCalled()
      expect(await c.repository.readScope('two-sum')).toBeNull()
    } finally {
      await c.close()
    }
  })
})

it('exposes logical archive usage only to the actual dashboard before any storage access', async () => {
  handlers.clear()
  const getArchiveUsage = vi.fn(() =>
    Promise.resolve({
      active: {
        notes: 1,
        submissions: 2,
        assessments: 1,
        savedAiNotes: 0,
        payloads: 3,
        logicalPayloadBytes: 40,
      },
      recoveryLogicalPayloadBytes: 70,
      technicalRecords: 8,
      browserStorageEstimate: { usageBytes: 1000, quotaBytes: 2000 },
    }),
  )
  registerNotesHandlers({
    getService: vi.fn(),
    getLeases: vi.fn(),
    getArchiveUsage,
    runRead: (work) => work(),
    runMutation: (work) => work(),
    canMutate: () => true,
    emit: vi.fn(),
  })
  const handler = handlers.get('notes.getArchiveUsage')!
  for (const [surface, url] of [
    ['content-script', 'https://leetcode.com/problems/two-sum/'],
    ['popup', 'chrome-extension://id/popup.html'],
    ['dashboard', 'https://evil.example/'],
  ] as const)
    await expect(
      async () =>
        await handler({
          data: { surface },
          sender: { url, documentId: 'doc' },
        }),
    ).rejects.toThrow()
  expect(getArchiveUsage).not.toHaveBeenCalled()
  expect(
    await handler({
      data: { surface: 'dashboard' },
      sender: {
        url: 'chrome-extension://id/dashboard.html',
        documentId: 'doc',
      },
    }),
  ).toMatchObject({
    active: { logicalPayloadBytes: 40 },
    browserStorageEstimate: { usageBytes: 1000 },
  })
})
