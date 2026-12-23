import {
  erasureEpochKey,
  erasureMarkerKey,
  readErasureMarker,
  writeErasureMarker,
  type ErasureMarker,
  type ErasureStorage,
} from '@/platform/storage/installation-erasure-state'

type FreshHead = Extract<ErasureMarker, { phase: 'purge' }>['freshHead']
export interface InstallationErasureDependencies {
  storage: ErasureStorage
  runExclusive<T>(work: () => Promise<T>): Promise<T>
  preflight(): Promise<void>
  cancelWork(): Promise<void>
  reset(commandId: string): Promise<FreshHead>
  purge(
    marker: Extract<ErasureMarker, { phase: 'purge' | 'storage' }>,
  ): Promise<void>
  clearSessionStorage(): Promise<void>
  broadcastErased(epoch: string): Promise<void>
  reloadSoon(): void
}

/** The durable phase marker retains the accepted command across worker restart. */
export function createInstallationErasureService(
  deps: InstallationErasureDependencies,
) {
  async function erase(commandId: string): Promise<{ status: 'erased' }> {
    return deps.runExclusive(async () => {
      let marker = await readErasureMarker(deps.storage)
      if (!marker) {
        // The epoch is published before final cleanup, so it is a completion
        // receipt only after the pending marker has been removed.
        const completed = await deps.storage.get([erasureEpochKey])
        if (completed[erasureEpochKey] === commandId)
          return { status: 'erased' }
        await deps.preflight()
        marker = { phase: 'reset', commandId }
      }
      // Re-persist even on retry: an earlier marker write may have failed after
      // the current worker installed its in-memory fail-closed fence.
      await writeErasureMarker(deps.storage, marker)
      await deps.cancelWork()
      if (marker.phase === 'reset') {
        const freshHead = await deps.reset(marker.commandId)
        marker = { phase: 'purge', commandId: marker.commandId, freshHead }
        await writeErasureMarker(deps.storage, marker)
      }
      if (marker.phase === 'purge') {
        await deps.purge(marker)
        marker = { ...marker, phase: 'storage' }
        await writeErasureMarker(deps.storage, marker)
      }
      // Install the nonpersonal epoch before removing any keys. Tabs restored
      // later can clear their own old session drafts even if they missed the event.
      await deps.storage.set({ [erasureEpochKey]: marker.commandId })
      const values = await deps.storage.get(null)
      const keys = Object.keys(values).filter(
        (key) => key !== erasureMarkerKey && key !== erasureEpochKey,
      )
      if (keys.length) await deps.storage.remove(keys)
      await deps.clearSessionStorage()
      await deps.broadcastErased(marker.commandId)
      await deps.storage.remove(erasureMarkerKey)
      // Do not lift this worker's cached fence. Reload invalidates old contexts
      // and the next worker sees the completed, nonpersonal storage inventory.
      deps.reloadSoon()
      return { status: 'erased' }
    })
  }
  return {
    erase,
    pending: async () => ({
      pending: (await readErasureMarker(deps.storage)) !== null,
    }),
  }
}
