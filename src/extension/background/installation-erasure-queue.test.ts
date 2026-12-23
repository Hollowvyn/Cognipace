import { afterEach, expect, it, vi } from 'vitest'
import {
  runInMutationQueue,
  runInstallationErasureQueue,
} from './mutation-queue'
import { writeErasureMarker } from '@/platform/storage/installation-erasure-state'

afterEach(() => vi.unstubAllGlobals())
it('rejects an old queued writer while admitting only erasure resumption', async () => {
  const data: Record<string, unknown> = {}
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: (key: string) => Promise.resolve({ [key]: data[key] }),
        set: (values: Record<string, unknown>) => {
          Object.assign(data, values)
          return Promise.resolve()
        },
        remove: () => Promise.resolve(),
      },
    },
  })
  let release!: () => void
  const hold = new Promise<void>((resolve) => {
    release = resolve
  })
  const accepting = runInstallationErasureQueue(async () => {
    await writeErasureMarker(chrome.storage.local, {
      phase: 'reset',
      commandId: 'accepted',
    })
    await hold
  })
  const oldWrite = vi.fn(() => Promise.resolve())
  const stale = runInMutationQueue(oldWrite)
  const rejection = expect(stale).rejects.toThrow(/erasure/i)
  release()
  await accepting
  await rejection
  expect(oldWrite).not.toHaveBeenCalled()
  await expect(
    runInstallationErasureQueue(() => Promise.resolve('resumed')),
  ).resolves.toBe('resumed')
})
