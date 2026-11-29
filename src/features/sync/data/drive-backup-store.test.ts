// @vitest-environment node
import { createHash } from 'node:crypto'
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createLocalIdbStore } from '@/platform/db/local-idb'
import {
  createDriveBackupStore,
  type DriveBackupUploadDescriptor,
} from './drive-backup-store'

const chunkBytes = 256 * 1024
const verifiedAt = '2026-11-28T22:00:00.000Z'
const binding = {
  accountId: 'account-a',
  folderId: 'folder-a',
  deviceId: 'device-a',
  writerGeneration: 2,
}

function fixture(bytes: Uint8Array<ArrayBuffer>, operationId = 'op-a') {
  const sha256 = createHash('sha256').update(bytes).digest('hex')
  const descriptor: DriveBackupUploadDescriptor = {
    accountId: binding.accountId,
    folderId: binding.folderId,
    id: `file-${operationId}`,
    operationId,
    writerGeneration: binding.writerGeneration,
    localRevision: 7,
    size: bytes.byteLength,
    sha256,
    name: 'CogniPace fixture backup',
    purpose: 'automatic',
    appProperties: {
      app: 'cognipace',
      kind: 'data',
      formatVersion: '1',
      operationId,
      writerGeneration: String(binding.writerGeneration),
      deviceId: binding.deviceId,
      localRevision: '7',
      sha256,
    },
  }
  return { blob: new Blob([bytes]), descriptor }
}

function setup() {
  const local = createLocalIdbStore(new IDBFactory(), 'drive-spool-test')
  return { local, store: createDriveBackupStore(local) }
}

const chunkKey = (operationId: string, index: number) => [
  'drive-backup-upload-chunk',
  operationId,
  index,
]

beforeEach(() => vi.stubGlobal('IDBKeyRange', IDBKeyRange))
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('durable Drive backup state', () => {
  it('persists the destination, pending deadlines, and verified metadata without publishing credentials', async () => {
    const { store, local } = setup()
    const initial = await store.readState()
    expect(initial).toMatchObject({
      mode: 'disconnected',
      binding: null,
      firstVerifiedFileId: null,
      lastVerified: null,
    })
    const saved = {
      ...initial,
      mode: 'enabled' as const,
      binding,
      firstVerifiedFileId: 'file-1',
      lastVerified: {
        fileId: 'file-2',
        revision: 6,
        writerGeneration: 2,
        verifiedAt,
      },
      pendingSince: 1000,
      nextAttemptAt: 31000,
      retryCount: 1,
      failure: 'transport' as const,
      cleanupPending: true,
    }
    await store.writeState(saved)
    await expect(createDriveBackupStore(local).readState()).resolves.toEqual(
      saved,
    )
    await expect(
      store.writeState({
        ...saved,
        token: 'synthetic-unexpected',
      } as typeof saved),
    ).rejects.toThrow()
    await expect(store.readState()).resolves.toEqual(saved)
  })
})

describe('durable Drive upload spool', () => {
  it('persists an opaque resumable session only against the matching staged upload', async () => {
    const { local, store } = setup()
    const { blob, descriptor } = fixture(new Uint8Array([2, 3, 5]))
    await store.stageUpload(descriptor, blob)
    const session = {
      uploadId: 'drive-session-1',
      includeUploadType: true,
      includeFields: false,
    }
    await store.setUploadSession(descriptor, null, session)
    const restarted = createDriveBackupStore(local)
    await expect(restarted.readUpload()).resolves.toMatchObject({
      descriptor,
      session,
    })
    await expect(
      restarted.setUploadSession(descriptor, null, null),
    ).rejects.toThrow('has changed')
    await expect(
      restarted.setUploadSession(descriptor, session, {
        ...session,
        uploadId: 'https://unexpected.example/',
      }),
    ).rejects.toThrow()
    await expect(restarted.readUpload()).resolves.toMatchObject({
      descriptor,
      session,
    })
    await restarted.markUploadVerified(descriptor, verifiedAt)
    await expect(restarted.readUpload()).resolves.toEqual({
      descriptor,
      verifiedAt,
    })
    await expect(
      restarted.setUploadSession(descriptor, null, session),
    ).rejects.toThrow('has changed')
  })

  it('stages bounded exact binary chunks and retains verification until exact-operation cleanup', async () => {
    const { store, local } = setup()
    const bytes = new Uint8Array(chunkBytes * 2 + 3)
    bytes[0] = 255
    bytes[chunkBytes] = 128
    bytes[bytes.length - 1] = 64
    const { blob, descriptor } = fixture(bytes)
    await expect(store.stageUpload(descriptor, blob)).resolves.toEqual({
      descriptor,
      verifiedAt: null,
    })
    for (const [index, size] of [chunkBytes, chunkBytes, 3].entries()) {
      const stored = (await local.readRecord(
        chunkKey(descriptor.operationId, index),
      )) as ArrayBuffer
      expect(stored.byteLength).toBe(size)
    }

    const restarted = createDriveBackupStore(local)
    expect(
      new Uint8Array(
        await (await restarted.readUploadBlob(descriptor)).arrayBuffer(),
      ),
    ).toEqual(bytes)
    await expect(restarted.clearUpload('older-operation')).resolves.toBe(false)
    await expect(
      restarted.markUploadVerified(descriptor, verifiedAt),
    ).resolves.toEqual({ descriptor, verifiedAt })
    await expect(
      restarted.markUploadVerified(descriptor, '2026-11-28T23:00:00.000Z'),
    ).resolves.toEqual({ descriptor, verifiedAt })
    await expect(createDriveBackupStore(local).readUpload()).resolves.toEqual({
      descriptor,
      verifiedAt,
    })
    await expect(restarted.clearUpload(descriptor.operationId)).resolves.toBe(
      true,
    )
    await expect(restarted.clearUpload(descriptor.operationId)).resolves.toBe(
      false,
    )
    await expect(restarted.readUpload()).resolves.toBeNull()
    for (const index of [0, 1, 2])
      await expect(
        local.readRecord(chunkKey(descriptor.operationId, index)),
      ).resolves.toBeUndefined()
  })

  it('can replace an interrupted stage but never silently replaces a completed upload', async () => {
    const { store, local } = setup()
    const first = fixture(new Uint8Array(chunkBytes + 1))
    const slice = first.blob.slice.bind(first.blob)
    vi.spyOn(first.blob, 'slice')
      .mockImplementationOnce(slice)
      .mockImplementationOnce(() => {
        throw new Error('worker stopped before final chunk')
      })
    await expect(
      store.stageUpload(first.descriptor, first.blob),
    ).rejects.toThrow('worker stopped')
    await expect(store.readUpload()).resolves.toBeNull()
    expect(await local.readRecord(chunkKey('op-a', 0))).toBeDefined()

    const second = fixture(new Uint8Array([4, 3, 2, 1]), 'op-b')
    const restarted = createDriveBackupStore(local)
    await restarted.stageUpload(second.descriptor, second.blob)
    await expect(local.readRecord(chunkKey('op-a', 0))).resolves.toBeUndefined()
    await expect(
      restarted.stageUpload(
        first.descriptor,
        new Blob([new Uint8Array(chunkBytes + 1)]),
      ),
    ).rejects.toThrow(/different.+upload/i)
    await expect(restarted.clearUpload('op-a')).resolves.toBe(false)
    await expect(restarted.readUpload()).resolves.toMatchObject({
      descriptor: second.descriptor,
    })
  })

  it('rejects invalid size, mismatched descriptor, and changed bytes before upload', async () => {
    const { store, local } = setup()
    const { blob, descriptor } = fixture(new Uint8Array([4, 2]))
    await expect(
      store.stageUpload({ ...descriptor, size: 8 }, blob),
    ).rejects.toThrow(/size/i)
    await expect(
      store.stageUpload(
        {
          ...descriptor,
          sha256: 'f'.repeat(64),
          appProperties: {
            ...descriptor.appProperties,
            sha256: 'f'.repeat(64),
          },
        },
        blob,
      ),
    ).rejects.toThrow(/checksum/i)
    await expect(store.readUpload()).resolves.toBeNull()
    await store.stageUpload(descriptor, blob)
    await expect(
      store.readUploadBlob({ ...descriptor, accountId: 'other' }),
    ).rejects.toThrow(/match/i)
    await expect(
      store.markUploadVerified({ ...descriptor, id: 'other' }, verifiedAt),
    ).rejects.toThrow(/match/i)
    await local.writeTechnicalRecord(
      chunkKey(descriptor.operationId, 0),
      new Uint8Array([4, 3]).buffer,
    )
    await expect(store.readUploadBlob(descriptor)).rejects.toThrow(/checksum/i)
  })

  it('rejects contradictory or undeclared persistent Drive properties', async () => {
    const { store } = setup()
    const { blob, descriptor } = fixture(new Uint8Array([4, 2]))
    await expect(
      store.stageUpload(
        {
          ...descriptor,
          appProperties: {
            ...descriptor.appProperties,
            operationId: 'another',
          },
        },
        blob,
      ),
    ).rejects.toThrow(/properties/i)
    await expect(
      store.stageUpload(
        {
          ...descriptor,
          appProperties: {
            ...descriptor.appProperties,
            undeclared: 'synthetic',
          },
        },
        blob,
      ),
    ).rejects.toThrow(/properties/i)
    await expect(store.readUpload()).resolves.toBeNull()
  })

  it('fences a delayed partial writer after another operation stages', async () => {
    const { store, local } = setup()
    const first = fixture(new Uint8Array([1]))
    const chunk = first.blob.slice()
    const read = chunk.arrayBuffer.bind(chunk)
    let signalStarted!: () => void
    let releaseRead!: () => void
    const started = new Promise<void>((resolve) => {
      signalStarted = resolve
    })
    const gate = new Promise<void>((resolve) => {
      releaseRead = resolve
    })
    vi.spyOn(first.blob, 'slice').mockReturnValueOnce(chunk)
    vi.spyOn(chunk, 'arrayBuffer').mockImplementationOnce(() => {
      signalStarted()
      return gate.then(read)
    })
    const pending = store.stageUpload(first.descriptor, first.blob)
    await started
    const second = fixture(new Uint8Array([2]), 'op-b')
    await createDriveBackupStore(local).stageUpload(
      second.descriptor,
      second.blob,
    )
    releaseRead()
    await expect(pending).rejects.toThrow(/operation has changed/i)
    await expect(store.readUpload()).resolves.toMatchObject({
      descriptor: second.descriptor,
    })
    expect(await local.readRecord(chunkKey('op-a', 0))).toBeUndefined()
  })
})
