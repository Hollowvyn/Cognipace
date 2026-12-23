import { describe, expect, it } from 'vitest'
import {
  assertInstallationWriteAllowed,
  erasureMarkerKey,
  readErasureMarker,
  waitForInstallationWriteAdmission,
  writeErasureMarker,
  type ErasureStorage,
} from './installation-erasure-state'

function fixture(data: Record<string, unknown> = {}) {
  const backing = { ...data }
  const area: ErasureStorage = {
    get: (keys) =>
      Promise.resolve(
        Object.fromEntries(
          (keys === null ? Object.keys(backing) : keys).map((key) => [
            key,
            backing[key],
          ]),
        ),
      ),
    set: (values) => {
      Object.assign(backing, values)
      return Promise.resolve()
    },
    remove: (keys) => {
      for (const key of typeof keys === 'string' ? [keys] : keys)
        delete backing[key]
      return Promise.resolve()
    },
  }
  return { area, backing }
}

describe('installation erasure write admission', () => {
  it('fences a writer that awaited ordinary admission before erasure was accepted', async () => {
    const f = fixture()
    await waitForInstallationWriteAdmission(f.area)
    await writeErasureMarker(f.area, {
      phase: 'reset',
      commandId: 'synthetic-erasure',
    })
    expect(() => assertInstallationWriteAllowed(f.area)).toThrow(/erasure/i)
    await expect(waitForInstallationWriteAdmission(f.area)).rejects.toThrow(
      /erasure/i,
    )
  })

  it('blocks writes after worker restart and keeps the original worker fenced until reload', async () => {
    const f = fixture({
      [erasureMarkerKey]: { phase: 'reset', commandId: 'accepted' },
    })
    expect(await readErasureMarker(f.area)).toMatchObject({
      commandId: 'accepted',
    })
    await expect(
      waitForInstallationWriteAdmission({ ...f.area }),
    ).rejects.toThrow(/erasure/i)
    await f.area.remove(erasureMarkerKey)
    await expect(waitForInstallationWriteAdmission(f.area)).rejects.toThrow(
      /erasure/i,
    )
    await expect(
      waitForInstallationWriteAdmission({ ...f.area }),
    ).resolves.toBeUndefined()
  })

  it('fails closed for an invalid persistent erasure marker', async () => {
    const f = fixture({ [erasureMarkerKey]: { phase: 'corrupt' } })
    await expect(waitForInstallationWriteAdmission(f.area)).rejects.toThrow()
  })

  it('keeps a synchronous fence after ambiguous marker-write failure', async () => {
    const f = fixture()
    const area = {
      ...f.area,
      set: () => Promise.reject(new Error('synthetic unavailable storage')),
    }
    await expect(
      writeErasureMarker(area, { phase: 'reset', commandId: 'accepted' }),
    ).rejects.toThrow()
    expect(() => assertInstallationWriteAllowed(area)).toThrow(/erasure/i)
  })
})
