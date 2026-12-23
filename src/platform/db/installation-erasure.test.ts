import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createLocalIdbStore } from './local-idb'
import { archiveStoreNames } from './local-idb-schema'
import { purgePreviousInstallationData } from './installation-erasure'

const privateSentinel = 'synthetic-private-note-and-submission-code'
const head = {
  key: 'active',
  formatVersion: 2,
  coreSnapshotId: 'fresh-core',
  archiveGeneration: 'fresh-archive',
  datasetToken: 'fresh-dataset',
  fingerprint: 'schema',
  revision: 4,
  lastVerifiedRevision: 0,
  savedAt: '2026-11-29T17:00:00Z',
  replacementId: 'erase-command',
} as const
const marker = {
  phase: 'purge',
  commandId: 'erase-command',
  freshHead: {
    coreSnapshotId: head.coreSnapshotId,
    archiveGeneration: head.archiveGeneration,
    datasetToken: head.datasetToken,
    revision: head.revision,
  },
} as const
const names = ['records', 'coreSnapshots', ...archiveStoreNames] as const

async function fixture() {
  const local = createLocalIdbStore(new IDBFactory(), 'erasure-test', {
    allowErasure: true,
  })
  await local.transact(names, 'readwrite', (s, done) => {
    s.records.put(head, 'active')
    s.records.put({ identity: 'fresh', status: 'ready', storeIndex: 5 }, [
      'archive-generation',
      head.archiveGeneration,
    ])
    s.records.put({ privateSentinel }, 'recovery')
    s.records.put({ privateSentinel }, ['replacement-source', 'old-command'])
    s.records.put({ privateSentinel }, ['notes-outbox', 'old-document'])
    s.records.put({ privateSentinel }, ['drive-backup-state'])
    s.coreSnapshots.put(new Uint8Array([1, 2, 3]), head.coreSnapshotId)
    s.coreSnapshots.put(new TextEncoder().encode(privateSentinel), 'old-core')
    s.coreSnapshots.put({ privateSentinel }, ['recordReference', 'recovery'])
    for (const name of archiveStoreNames)
      s[name].put({ privateSentinel, archiveGeneration: 'old-generation' }, [
        'old-generation',
        'private',
      ])
    s.problemScopes.put(
      { datasetToken: head.datasetToken, problemToken: 'new-token' },
      [head.archiveGeneration, 'two-sum'],
    )
    done(undefined)
  })
  return local
}
async function inventory(local: Awaited<ReturnType<typeof fixture>>) {
  return local.transact<Record<string, unknown[]>, (typeof names)[number]>(
    names,
    'readonly',
    (s, done) => {
      const result: Record<string, unknown[]> = {}
      let remaining = names.length
      for (const name of names) {
        const request = s[name].getAll()
        request.onsuccess = () => {
          result[name] = request.result
          if (--remaining === 0) done(result)
        }
      }
    },
  )
}

beforeEach(() => vi.stubGlobal('IDBKeyRange', IDBKeyRange))
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('installation erasure purge', () => {
  it('removes every historical namespace and retains only the verified fresh active roots', async () => {
    const local = await fixture()
    await purgePreviousInstallationData(local, marker)
    const values = await inventory(local)
    expect(JSON.stringify(values)).not.toContain(privateSentinel)
    expect(values.coreSnapshots).toHaveLength(1)
    expect(values.records).toHaveLength(3)
    expect(values.problemScopes).toHaveLength(1)
    for (const name of archiveStoreNames.filter(
      (name) => name !== 'problemScopes',
    ))
      expect(values[name]).toHaveLength(0)
    expect(await local.readHead()).toEqual(head)
    await expect(
      purgePreviousInstallationData(local, marker),
    ).resolves.toBeUndefined()
  })

  it('refuses a stale fresh-head identity without deleting any prior data', async () => {
    const local = await fixture()
    await expect(
      purgePreviousInstallationData(local, {
        ...marker,
        freshHead: { ...marker.freshHead, revision: 3 },
      }),
    ).rejects.toThrow(/changed|match/i)
    expect(JSON.stringify(await inventory(local))).toContain(privateSentinel)
  })

  it('refuses an unexpectedly populated active archive rather than calling it fresh', async () => {
    const local = await fixture()
    await local.transact(['problemNotes'], 'readwrite', (s, done) => {
      s.problemNotes.put({ privateSentinel }, [
        head.archiveGeneration,
        'two-sum',
      ])
      done(undefined)
    })
    await expect(purgePreviousInstallationData(local, marker)).rejects.toThrow(
      /fresh|empty/i,
    )
    expect(JSON.stringify(await inventory(local))).toContain(privateSentinel)
  })

  it('rolls back all deletions if the strict purge transaction aborts', async () => {
    const local = await fixture()
    const original = Object.getOwnPropertyDescriptor(
      IDBObjectStore.prototype,
      'clear',
    )!.value as (this: IDBObjectStore) => IDBRequest<undefined>
    vi.spyOn(IDBObjectStore.prototype, 'clear').mockImplementation(function (
      this: IDBObjectStore,
    ) {
      if (this.name === 'payloads') throw new Error('synthetic purge failure')
      return original.call(this)
    })
    await expect(purgePreviousInstallationData(local, marker)).rejects.toThrow()
    expect(await local.readHead()).toEqual(head)
    expect(JSON.stringify(await inventory(local))).toContain(privateSentinel)
  })
})
