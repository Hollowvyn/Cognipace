import { describe, expect, it, vi } from 'vitest'
import { createInstallationErasureService } from './installation-erasure-service'
import {
  erasureEpochKey,
  erasureMarkerKey,
  waitForInstallationWriteAdmission,
  type ErasureStorage,
} from '@/platform/storage/installation-erasure-state'

const freshHead = {
  coreSnapshotId: 'fresh-core',
  archiveGeneration: 'fresh-archive',
  datasetToken: 'fresh-dataset',
  revision: 2,
}
function fixture() {
  const backing: Record<string, unknown> = {
    dummySecret: 'synthetic-private-key',
    oldRecovery: 'synthetic-private-note',
  }
  const area: ErasureStorage = {
    get: (keys) =>
      Promise.resolve(
        keys === null
          ? { ...backing }
          : Object.fromEntries(keys.map((key) => [key, backing[key]])),
      ),
    set: (values) => {
      Object.assign(backing, structuredClone(values))
      return Promise.resolve()
    },
    remove: (keys) => {
      for (const key of typeof keys === 'string' ? [keys] : keys)
        delete backing[key]
      return Promise.resolve()
    },
  }
  const deps = {
    storage: area,
    runExclusive: <T>(work: () => Promise<T>) => work(),
    preflight: vi.fn(() => Promise.resolve()),
    cancelWork: vi.fn(() => Promise.resolve()),
    reset: vi.fn(() => Promise.resolve(freshHead)),
    purge: vi.fn(() => Promise.resolve()),
    clearSessionStorage: vi.fn(() => Promise.resolve()),
    broadcastErased: vi.fn(() => Promise.resolve()),
    reloadSoon: vi.fn(),
  }
  const restart = () =>
    createInstallationErasureService({ ...deps, storage: { ...area } })
  return { backing, area, deps, restart }
}

describe('resumable installation erasure', () => {
  it('acknowledges a completed command after worker restart without erasing newly created data', async () => {
    const f = fixture()
    const commandId = '4a915dbe-ad68-4f2a-a807-e6a924564b44'
    await f.restart().erase(commandId)
    f.backing.newStudyData = 'synthetic-study-data-created-after-erasure'
    f.backing.newProviderKey = 'synthetic-provider-key-created-after-erasure'
    await expect(f.restart().erase(commandId)).resolves.toEqual({
      status: 'erased',
    })
    expect(f.deps.preflight).toHaveBeenCalledTimes(1)
    expect(f.deps.reset).toHaveBeenCalledTimes(1)
    expect(f.deps.purge).toHaveBeenCalledTimes(1)
    expect(f.deps.cancelWork).toHaveBeenCalledTimes(1)
    expect(f.deps.reloadSoon).toHaveBeenCalledTimes(1)
    expect(f.backing).toEqual({
      [erasureEpochKey]: commandId,
      newStudyData: 'synthetic-study-data-created-after-erasure',
      newProviderKey: 'synthetic-provider-key-created-after-erasure',
    })
  })
  it('keeps only a nonpersonal epoch and performs no network operation', async () => {
    const f = fixture()
    const service = f.restart()
    await expect(service.erase('accepted-command')).resolves.toEqual({
      status: 'erased',
    })
    expect(f.backing).toEqual({ [erasureEpochKey]: 'accepted-command' })
    expect(f.deps.reset).toHaveBeenCalledExactlyOnceWith('accepted-command')
    expect(f.deps.purge).toHaveBeenCalledExactlyOnceWith({
      phase: 'purge',
      commandId: 'accepted-command',
      freshHead,
    })
    expect(f.deps.broadcastErased).toHaveBeenCalledExactlyOnceWith(
      'accepted-command',
    )
    expect(f.deps.reloadSoon).toHaveBeenCalledTimes(1)
  })

  it('does not mistake a published epoch for completion while the same command is still pending', async () => {
    const f = fixture()
    f.deps.clearSessionStorage.mockRejectedValueOnce(
      new Error('synthetic cleanup failure'),
    )
    await expect(f.restart().erase('accepted-command')).rejects.toThrow()
    expect(f.backing[erasureEpochKey]).toBe('accepted-command')
    expect(f.backing[erasureMarkerKey]).toMatchObject({ phase: 'storage' })
    await expect(f.restart().erase('accepted-command')).resolves.toEqual({
      status: 'erased',
    })
    expect(f.deps.reset).toHaveBeenCalledTimes(1)
    expect(f.deps.purge).toHaveBeenCalledTimes(1)
    expect(f.deps.clearSessionStorage).toHaveBeenCalledTimes(2)
    expect(f.backing).toEqual({ [erasureEpochKey]: 'accepted-command' })
  })

  it.each([
    'reset',
    'purge',
    'clearSessionStorage',
    'broadcastErased',
  ] as const)(
    'resumes after %s failure and worker restart without repeating completed phases',
    async (stage) => {
      const f = fixture()
      f.deps[stage].mockRejectedValueOnce(new Error('synthetic stage failure'))
      await expect(f.restart().erase('accepted-command')).rejects.toThrow()
      expect(f.backing).toHaveProperty(erasureMarkerKey)
      await expect(
        waitForInstallationWriteAdmission({ ...f.area }),
      ).rejects.toThrow(/erasure/i)
      await expect(f.restart().erase('new-request-id')).resolves.toEqual({
        status: 'erased',
      })
      expect(f.deps.reset).toHaveBeenCalledTimes(stage === 'reset' ? 2 : 1)
      expect(f.deps.reset).toHaveBeenLastCalledWith('accepted-command')
      expect(f.deps.purge).toHaveBeenCalledTimes(stage === 'purge' ? 2 : 1)
      expect(f.backing).toEqual({ [erasureEpochKey]: 'accepted-command' })
    },
  )

  it.each(['purge', 'storage'] as const)(
    'resumes after persisting the %s phase fails before acknowledgement',
    async (phase) => {
      const f = fixture()
      const original = f.area.set.bind(f.area)
      let fail = true
      f.area.set = (values) => {
        if (
          fail &&
          (values[erasureMarkerKey] as { phase?: string } | undefined)
            ?.phase === phase
        ) {
          fail = false
          return Promise.reject(
            new Error('synthetic marker persistence failure'),
          )
        }
        return original(values)
      }
      await expect(f.restart().erase('accepted-command')).rejects.toThrow()
      await expect(f.restart().erase('retry-command')).resolves.toEqual({
        status: 'erased',
      })
      expect(f.deps.reset).toHaveBeenLastCalledWith('accepted-command')
      expect(f.backing).toEqual({ [erasureEpochKey]: 'accepted-command' })
    },
  )

  it('retains its accepted storage phase when credential-key removal fails', async () => {
    const f = fixture()
    const remove = f.area.remove.bind(f.area)
    f.area.remove = vi
      .fn()
      .mockRejectedValueOnce(new Error('synthetic remove failure'))
      .mockImplementation(remove)
    await expect(f.restart().erase('accepted-command')).rejects.toThrow()
    expect(f.backing[erasureMarkerKey]).toMatchObject({ phase: 'storage' })
    expect(f.deps.reloadSoon).not.toHaveBeenCalled()
    await f.restart().erase('retry')
    expect(f.deps.reset).toHaveBeenCalledTimes(1)
    expect(f.deps.purge).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(f.backing)).not.toContain('synthetic-private')
  })

  it('does no destructive work if admission cannot persist the accepted operation', async () => {
    const f = fixture()
    f.area.set = () =>
      Promise.reject(new Error('synthetic storage unavailable'))
    await expect(f.restart().erase('accepted-command')).rejects.toThrow()
    expect(f.deps.reset).not.toHaveBeenCalled()
    expect(f.deps.purge).not.toHaveBeenCalled()
    expect(f.backing.dummySecret).toBe('synthetic-private-key')
  })
})
