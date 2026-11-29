// @vitest-environment node
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import fixture from '../../../../docs/superpowers/fixtures/notes-phase-1-v7.json'
import {
  backupFileSchema,
  type BackupRestorePreview,
} from '@/features/backup/api/backup-contracts'
import { createLocalIdbStore } from '@/platform/db/local-idb'
import {
  DriveClientError,
  type DriveClient,
  type DriveFile,
} from '@/platform/google/drive-client'
import type { LocalHead } from '@/platform/db/local-store-types'
import { createDriveBackupStore } from '../data/drive-backup-store'
import { prepareDriveBackupEnvelope } from '../domain/drive-backup-envelope'
import {
  createDriveBackupService,
  DriveBackupError,
  type DriveBackupDependencies,
} from './drive-backup-service'

const date = '2026-11-28T12:00:00.000Z'
const folder: DriveFile = {
  id: 'folder-one',
  createdTime: date,
  size: null,
  appProperties: { app: 'cognipace', kind: 'folder' },
  parents: [],
  trashed: false,
  ownedByMe: true,
  shared: false,
  mimeType: 'application/vnd.google-apps.folder',
  version: '1',
}

beforeEach(() => {
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  return () => vi.unstubAllGlobals()
})

function setup() {
  const store = createDriveBackupStore(
    createLocalIdbStore(new IDBFactory(), 'drive-test'),
  )
  const cloud = new Map<string, { file: DriveFile; blob: Blob }>()
  let time = Date.parse(date)
  let ids = 0
  const current = {
    account: 'account-one',
    head: {
      key: 'active',
      formatVersion: 2,
      coreSnapshotId: 'core',
      archiveGeneration: 'archive',
      datasetToken: 'local-data',
      fingerprint: 'fingerprint',
      revision: 7,
      lastVerifiedRevision: 7,
      savedAt: date,
    } satisfies LocalHead,
    folder,
  }
  const client = {
    getAccountId: vi.fn(() => Promise.resolve(current.account)),
    listFolders: vi.fn(() => Promise.resolve([current.folder])),
    createFolder: vi.fn(() => Promise.resolve(current.folder)),
    listDataFiles: vi.fn(() =>
      Promise.resolve([...cloud.values()].map(({ file }) => file)),
    ),
    allocateFileId: vi.fn(() => Promise.resolve(`file-${++ids}`)),
    getFile: vi.fn<DriveClient['getFile']>((id) =>
      Promise.resolve(
        id === folder.id ? current.folder : (cloud.get(id)?.file ?? null),
      ),
    ),
    uploadFile: vi.fn<DriveClient['uploadFile']>((data) => {
      const file = {
        ...folder,
        id: data.id,
        size: data.blob.size,
        appProperties: data.appProperties,
        parents: [data.folderId],
        mimeType: 'application/octet-stream',
      }
      cloud.set(file.id, { file, blob: data.blob })
      return Promise.resolve(file)
    }),
    downloadFile: vi.fn<DriveClient['downloadFile']>((id) =>
      Promise.resolve(cloud.get(id)!.blob),
    ),
    deleteFile: vi.fn<DriveClient['deleteFile']>((id) => {
      cloud.delete(id)
      return Promise.resolve()
    }),
  } satisfies DriveClient
  const backup = backupFileSchema.parse(fixture)
  const publish = client.uploadFile.getMockImplementation()!
  const datasets = new Map<string, string>()
  const deps = {
    store,
    authorize: vi.fn<DriveBackupDependencies['authorize']>((expected) => {
      if (expected && expected !== current.account)
        return Promise.reject(new DriveBackupError('account-mismatch'))
      return Promise.resolve({ accountId: current.account, client })
    }),
    exportBackup: vi.fn(() =>
      Promise.resolve({
        backup,
        revision: current.head.revision,
        datasetToken: current.head.datasetToken,
      }),
    ),
    readHead: () => Promise.resolve({ ...current.head }),
    acknowledge: vi.fn<DriveBackupDependencies['acknowledge']>(
      (revision, dataset) => {
        if (dataset && dataset !== current.head.datasetToken)
          return Promise.reject(new Error('Dataset changed'))
        current.head.lastVerifiedRevision = Math.max(
          current.head.lastVerifiedRevision,
          revision,
        )
        return Promise.resolve()
      },
    ),
    preview: vi.fn<DriveBackupDependencies['preview']>((source) =>
      Promise.resolve({
        ...source.summary,
        sourceSchemaVersion: 7,
        confirmationToken: 'confirmed',
        archiveAbsent: false,
        removesCurrentArchive: false,
      } satisfies BackupRestorePreview),
    ),
    validateRestore: vi.fn<DriveBackupDependencies['validateRestore']>(
      (_prepared, command, source) => {
        if (command !== 'confirmed' || !source.includes('remote'))
          return Promise.reject(new Error('Preview no longer matches'))
        return Promise.resolve(current.head.revision)
      },
    ),
    restore: vi.fn<DriveBackupDependencies['restore']>((source, intent) => {
      current.head.revision += 1
      current.head.datasetToken = 'restored-data'
      datasets.set(intent.commandId, current.head.datasetToken)
      return Promise.resolve({
        status: 'durable',
        kind: 'restore',
        summary: source.summary,
        syncMetadataPending: false,
      })
    }),
    readRestoreDataset: (command) =>
      Promise.resolve(datasets.get(command) ?? null),
    now: () => time,
    random: () => 0,
  } satisfies DriveBackupDependencies
  async function populate(deviceId = 'old-device', generation = 4) {
    const { blob, appProperties } = await prepareDriveBackupEnvelope(backup, {
      deviceId,
      writerGeneration: generation,
      localRevision: 6,
      createdAt: date,
    })
    return publish({
      id: 'remote-file',
      folderId: folder.id,
      name: 'Backup',
      appProperties,
      blob,
    })
  }
  return {
    client,
    cloud,
    current,
    deps,
    publish,
    populate,
    advance: (ms: number) => {
      time += ms
    },
    create: () => createDriveBackupService(deps),
  }
}

describe('Drive backup worker', () => {
  it('acks only exact readback and schedules new edits made during upload despite a previous global ack', async () => {
    const f = setup()
    const service = f.create()
    await service.connect()
    f.client.uploadFile.mockImplementationOnce(async (input) => {
      f.current.head.revision = 8
      expect(f.deps.acknowledge).not.toHaveBeenCalled()
      return f.publish(input)
    })
    f.advance(30_000)
    const next = await service.runDue()
    expect(f.deps.acknowledge).toHaveBeenCalledExactlyOnceWith(7, undefined)
    expect(f.client.downloadFile).toHaveBeenCalledWith(
      'file-1',
      expect.any(Number),
    )
    expect(await service.readState()).toMatchObject({
      firstVerifiedFileId: 'file-1',
      lastVerified: { revision: 7 },
    })
    expect(next).toBe(Date.parse(date) + 60_000)
    expect(await f.deps.store.readUpload()).toBeNull()
  })

  it('reconstructs the same operation after a committed upload loses its response and the worker restarts', async () => {
    const f = setup()
    const service = f.create()
    await service.connect()
    const getFile = f.client.getFile.getMockImplementation()!
    f.client.uploadFile.mockImplementationOnce(async (data) => {
      await f.publish(data)
      f.client.getFile.mockImplementationOnce((id) =>
        id === data.id ? Promise.resolve(null) : getFile(id),
      )
      throw new DriveClientError('retryable', 'connection lost')
    })
    f.advance(30_000)
    const next = await service.runDue()
    expect(next).toBe(Date.parse(date) + 90_000)
    expect(f.deps.acknowledge).not.toHaveBeenCalled()
    expect(await f.deps.store.readUpload()).toMatchObject({
      descriptor: { id: 'file-1' },
    })
    f.advance(60_000)
    const restarted = f.create()
    expect(await restarted.reconcile(false)).toBe(next)
    await restarted.runDue()
    expect(f.client.uploadFile).toHaveBeenCalledOnce()
    expect(f.client.allocateFileId).toHaveBeenCalledOnce()
    expect(await restarted.readState()).toMatchObject({
      firstVerifiedFileId: 'file-1',
      failure: null,
    })
  })

  it('pauses for a changed account before writing and rejects corrupt readback', async () => {
    const f = setup()
    const service = f.create()
    await service.connect()
    f.current.account = 'wrong-account'
    expect(await service.push(false)).toMatchObject({
      mode: 'paused',
      failure: 'account-mismatch',
    })
    expect(f.client.uploadFile).not.toHaveBeenCalled()
    f.current.account = 'account-one'
    f.client.downloadFile.mockResolvedValueOnce(new Blob(['bad bytes']))
    expect(await service.retry()).toMatchObject({
      mode: 'paused',
      failure: 'corrupt-backup',
      firstVerifiedFileId: null,
    })
    expect(f.deps.acknowledge).not.toHaveBeenCalled()
  })

  it('does not auto-write over a discovered remote or a same-generation staged contender', async () => {
    const f = setup()
    await f.populate()
    const service = f.create()
    expect(await service.connect()).toMatchObject({
      mode: 'direction-required',
      nextAttemptAt: null,
    })
    await service.push(false)
    expect(f.client.uploadFile).not.toHaveBeenCalled()
    expect(await service.push(true)).toMatchObject({
      binding: { writerGeneration: 5 },
    })

    f.current.head.revision += 1
    f.client.uploadFile.mockRejectedValueOnce(
      new DriveClientError('retryable', 'connection lost'),
    )
    await service.push(false)
    f.cloud.clear()
    await f.populate('another-device', 5)
    expect(await f.create().retry()).toMatchObject({
      mode: 'paused',
      failure: 'head-conflict',
    })
    expect(f.client.uploadFile).toHaveBeenCalledTimes(2)
  })

  it('keeps stale confirmations harmless and replays a durable restore without another takeover', async () => {
    const f = setup()
    const file = await f.populate()
    const service = f.create()
    await service.connect()
    await expect(service.restore(file.id, 'stale')).rejects.toThrow(
      'Preview no longer matches',
    )
    expect(await service.readState()).toMatchObject({
      mode: 'direction-required',
    })
    expect(f.deps.restore).not.toHaveBeenCalled()

    const result = await service.restore(file.id, 'confirmed')
    expect(result).toMatchObject({
      localRestored: true,
      state: {
        mode: 'enabled',
        restoreIntent: null,
        binding: { writerGeneration: 5 },
      },
    })
    expect(f.deps.acknowledge).toHaveBeenCalledWith(8, 'restored-data')
    await f.create().restore(file.id, 'confirmed')
    expect(f.deps.restore).toHaveBeenCalledOnce()
    expect(f.client.uploadFile).toHaveBeenCalledOnce()
  })

  it('leaves the existing backup state active when a local edit wins restore admission', async () => {
    const f = setup()
    const file = await f.populate()
    const service = f.create()
    const before = await service.connect()
    f.deps.validateRestore.mockImplementationOnce(() => {
      const previewRevision = f.current.head.revision
      f.current.head.revision += 1
      return Promise.resolve(previewRevision)
    })
    await expect(service.restore(file.id, 'confirmed')).rejects.toMatchObject({
      code: 'head-conflict',
    })
    expect(await service.readState()).toEqual(before)
    expect(f.deps.restore).not.toHaveBeenCalled()
    expect(f.client.uploadFile).not.toHaveBeenCalled()
  })

  it('reports local restore separately from a failed cloud takeover and resumes the original generation', async () => {
    const f = setup()
    const file = await f.populate()
    const service = f.create()
    await service.connect()
    f.client.uploadFile.mockRejectedValueOnce(
      new DriveClientError('retryable', 'offline'),
    )
    expect(await service.restore(file.id, 'confirmed')).toMatchObject({
      localRestored: true,
      state: {
        failure: 'restore-takeover-pending',
        restoreIntent: { writerGeneration: 5 },
      },
    })
    expect(f.deps.acknowledge).not.toHaveBeenCalled()
    const resumed = await f.create().retry()
    expect(resumed).toMatchObject({
      mode: 'enabled',
      restoreIntent: null,
      binding: { writerGeneration: 5 },
    })
    expect(f.deps.restore).toHaveBeenCalledOnce()
    expect(f.client.uploadFile.mock.calls.map(([{ id }]) => id)).toEqual([
      'file-1',
      'file-1',
    ])
  })
})
