import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, expect, it, vi } from 'vitest'
import {
  getAppDb,
  flushDbSnapshot,
  resetAppDbForTesting,
} from '@/platform/db/instance'
import { createLocalIdbStore } from '@/platform/db/local-idb'
import { preparePracticeStorage } from '@/features/practice/server/practice-storage-service'
import { createProblem } from '@/features/problems/server/problems-service'
import { exportFullBackup } from '@/features/backup/server/backup-service'
import { createArchiveGenerationRepository } from '@/features/notes/data/archive-generation-repository'
import { makeNotesArchive } from '@/features/notes/testing/notes-fixtures'
import { createBackgroundInstallationErasure } from './installation-erasure'
import {
  erasureEpochKey,
  erasureMarkerKey,
} from '@/platform/storage/installation-erasure-state'
import { saveSecret } from '@/platform/secrets'

const mocks = vi.hoisted(() => ({
  reload: vi.fn(),
  sendMessage: vi.fn(() => Promise.resolve(null)),
  sessionClear: vi.fn(() => Promise.resolve()),
  manifest: vi.fn(() => ({
    permissions: [] as string[],
    optional_permissions: [] as string[],
  })),
  containsIdentity: vi.fn(() => Promise.resolve(false)),
  clearIdentityTokens: vi.fn(() => Promise.resolve()),
  requestPermissions: vi.fn(),
}))
vi.mock('@/extension/messaging', () => ({ sendMessage: mocks.sendMessage }))
vi.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      reload: mocks.reload,
      getManifest: mocks.manifest,
      getContexts: () => Promise.resolve([]),
    },
    storage: { session: { clear: mocks.sessionClear } },
    permissions: {
      contains: mocks.containsIdentity,
      request: mocks.requestPermissions,
    },
    identity: { clearAllCachedAuthTokens: mocks.clearIdentityTokens },
    alarms: { clearAll: () => Promise.resolve(true) },
    notifications: { clear: () => Promise.resolve(true) },
    tabs: { query: () => Promise.resolve([]) },
  },
}))

afterEach(() => {
  resetAppDbForTesting()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
async function fixture() {
  resetAppDbForTesting()
  mocks.reload.mockClear()
  mocks.manifest.mockReturnValue({ permissions: [], optional_permissions: [] })
  mocks.containsIdentity.mockReset().mockResolvedValue(false)
  mocks.clearIdentityTokens.mockClear()
  mocks.requestPermissions.mockClear()
  const data: Record<string, unknown> = {}
  const localStorage = {
    get: (keys: string | string[] | null) =>
      Promise.resolve(
        Object.fromEntries(
          (keys === null
            ? Object.keys(data)
            : typeof keys === 'string'
              ? [keys]
              : keys
          )
            .filter((key) => key in data)
            .map((key) => [key, data[key]]),
        ),
      ),
    set: (values: Record<string, unknown>) => {
      Object.assign(data, structuredClone(values))
      return Promise.resolve()
    },
    remove: (keys: string | string[]) => {
      for (const key of typeof keys === 'string' ? [keys] : keys)
        delete data[key]
      return Promise.resolve()
    },
    setAccessLevel: () => Promise.resolve(),
  }
  vi.stubGlobal('chrome', { storage: { local: localStorage } })
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  const handle = await getAppDb({
    beforePublish: ({ db }) => preparePracticeStorage(db),
  })
  await createProblem(handle.db, {
    surface: 'dashboard',
    slugOrUrl: 'synthetic-private-problem',
    title: 'SYNTHETIC_PRIVATE_ERASURE_TITLE',
    difficulty: 'easy',
    isPremium: false,
    topicLabels: [],
    companyLabels: [],
  })
  await flushDbSnapshot()
  const local = createLocalIdbStore(indexedDB)
  const archive = await makeNotesArchive()
  archive.notes[0]!.document.markdown = 'SYNTHETIC_PRIVATE_ERASURE_NOTE'
  await createArchiveGenerationRepository(local).stageImportedArchive({
    nextGeneration: 'old-private-generation',
    archive,
  })
  await local.writeTechnicalRecord('active', {
    ...(await local.readHead())!,
    archiveGeneration: 'old-private-generation',
  })
  await local.writeTechnicalRecord(['replacement-source', 'old'], {
    text: 'SYNTHETIC_PRIVATE_ERASURE_TRANSFER',
  })
  await saveSecret('genai:openai', 'SYNTHETIC_PRIVATE_ERASURE_KEY')
  data.cognipace_db_recovery_topics_v1 = {
    text: 'SYNTHETIC_PRIVATE_ERASURE_LEGACY',
  }
  data.cognipace_sync_metadata_v1 = { gistId: 'synthetic-private-id' }
  return { data, localStorage, local }
}

it('erases real SQLite/IndexedDB/Chrome synthetic data and fences old writers until runtime reload', async () => {
  const f = await fixture()
  const preflight = vi.fn(() => flushDbSnapshot())
  const service = createBackgroundInstallationErasure(preflight)
  await expect(service.erase('accepted-erasure')).resolves.toEqual({
    status: 'erased',
  })
  expect(f.data).toEqual({ [erasureEpochKey]: 'accepted-erasure' })
  const head = (await f.local.readHead())!
  const bytes = (await f.local.readCore(head.coreSnapshotId))!
  expect(new TextDecoder().decode(bytes)).not.toContain(
    'SYNTHETIC_PRIVATE_ERASURE',
  )
  expect(
    (await exportFullBackup((await getAppDb()).db)).data.problems.some(
      (problem) => problem.slug === 'synthetic-private-problem',
    ),
  ).toBe(false)
  expect(
    (
      await createArchiveGenerationRepository(f.local).readArchiveGeneration(
        head.archiveGeneration,
      )
    ).notes,
  ).toEqual([])
  await expect(
    f.local.writeTechnicalRecord(['stale-client'], { privateText: 'old' }),
  ).rejects.toThrow(/erasure/i)
  expect(mocks.sendMessage).toHaveBeenCalledWith('installation.erased', {
    epoch: 'accepted-erasure',
  })
  await vi.waitFor(() => expect(mocks.reload).toHaveBeenCalledTimes(1))
  resetAppDbForTesting()
  vi.stubGlobal('chrome', { storage: { local: { ...f.localStorage } } })
  const reopened = await getAppDb({
    beforePublish: ({ db }) => preparePracticeStorage(db),
  })
  expect(
    (await exportFullBackup(reopened.db)).data.problems.some(
      (problem) => problem.slug === 'synthetic-private-problem',
    ),
  ).toBe(false)
  expect((await f.local.readHead())?.coreSnapshotId).toBe(head.coreSnapshotId)
})

it('resumes Chrome cleanup after a storage failure with no new reset or retained recovery', async () => {
  const f = await fixture()
  const remove = f.localStorage.remove
  f.localStorage.remove = vi
    .fn()
    .mockRejectedValueOnce(new Error('synthetic credential removal failure'))
    .mockImplementation(remove)
  const preflight = vi.fn(() => flushDbSnapshot())
  await expect(
    createBackgroundInstallationErasure(preflight).erase('accepted-erasure'),
  ).rejects.toThrow()
  expect(f.data[erasureMarkerKey]).toMatchObject({ phase: 'storage' })
  const fresh = (await f.local.readHead())!
  // A new storage wrapper models worker restart and reloads the durable marker.
  vi.stubGlobal('chrome', { storage: { local: { ...f.localStorage } } })
  await expect(
    createBackgroundInstallationErasure(preflight).erase('new-retry-id'),
  ).resolves.toEqual({ status: 'erased' })
  expect(await f.local.readHead()).toEqual(fresh)
  expect(preflight).toHaveBeenCalledTimes(1)
  expect(f.data).toEqual({ [erasureEpochKey]: 'accepted-erasure' })
  await vi.waitFor(() => expect(mocks.reload).toHaveBeenCalledTimes(1))
})

it.each([
  { name: 'default package', optional: false, granted: false, checked: false },
  {
    name: 'ungranted optional identity',
    optional: true,
    granted: false,
    checked: true,
  },
  {
    name: 'granted optional identity',
    optional: true,
    granted: true,
    checked: true,
  },
])(
  'respects existing identity access for $name during erasure',
  async ({ optional, granted, checked }) => {
    await fixture()
    mocks.manifest.mockReturnValue({
      permissions: ['storage'],
      optional_permissions: optional ? ['identity'] : [],
    })
    mocks.containsIdentity.mockResolvedValue(granted)
    await createBackgroundInstallationErasure(() => flushDbSnapshot()).erase(
      'permission-test-erasure',
    )
    expect(mocks.containsIdentity).toHaveBeenCalledTimes(checked ? 1 : 0)
    if (checked)
      expect(mocks.containsIdentity).toHaveBeenCalledWith({
        permissions: ['identity'],
      })
    expect(mocks.clearIdentityTokens).toHaveBeenCalledTimes(granted ? 1 : 0)
    expect(mocks.requestPermissions).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(mocks.reload).toHaveBeenCalledTimes(1))
  },
)

it('keeps new persisted study data and a new key when the completed UUID is redelivered after reload', async () => {
  const f = await fixture()
  const commandId = '4a915dbe-ad68-4f2a-a807-e6a924564b44'
  const preflight = vi.fn(() => flushDbSnapshot())
  await createBackgroundInstallationErasure(preflight).erase(commandId)
  await vi.waitFor(() => expect(mocks.reload).toHaveBeenCalledTimes(1))
  resetAppDbForTesting()
  vi.stubGlobal('chrome', { storage: { local: { ...f.localStorage } } })
  const current = await getAppDb({
    beforePublish: ({ db }) => preparePracticeStorage(db),
  })
  await createProblem(current.db, {
    surface: 'dashboard',
    slugOrUrl: 'new-after-erasure',
    title: 'New study data after completed erasure',
    difficulty: 'easy',
    isPremium: false,
    topicLabels: [],
    companyLabels: [],
  })
  await saveSecret('genai:openai', 'synthetic-new-key-after-completion')
  await flushDbSnapshot()
  const before = await f.local.readHead()
  await expect(
    createBackgroundInstallationErasure(preflight).erase(commandId),
  ).resolves.toEqual({ status: 'erased' })
  expect(preflight).toHaveBeenCalledTimes(1)
  expect(await f.local.readHead()).toEqual(before)
  expect(
    (await exportFullBackup(current.db)).data.problems.some(
      (problem) => problem.slug === 'new-after-erasure',
    ),
  ).toBe(true)
  expect(f.data).toHaveProperty('cognipace_secret_v1:genai:openai')
  expect(mocks.reload).toHaveBeenCalledTimes(1)
})
