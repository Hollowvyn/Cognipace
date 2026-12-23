import { z } from 'zod'
import type { ErasureMarker } from '@/platform/storage/installation-erasure-state'
import { archiveStoreNames } from './local-idb-schema'
import { assertReadyArchive } from './local-root-validation'
import {
  isBinary,
  localHeadSchema,
  type LocalIdbStore,
} from './local-store-types'

const allStores = ['records', 'coreSnapshots', ...archiveStoreNames] as const
const freshScopeSchema = z.strictObject({
  datasetToken: z.string().min(1),
  problemToken: z.string().min(1),
})

/** Caller owns the erasure-only mutation queue and has adopted the vacuumed reset. */
export function purgePreviousInstallationData(
  local: LocalIdbStore,
  marker: Extract<ErasureMarker, { phase: 'purge' | 'storage' }>,
): Promise<void> {
  return local.transact(allStores, 'readwrite', (s, done, fail) => {
    const request = s.records.get('active')
    request.onsuccess = () => {
      try {
        const head = localHeadSchema.parse(request.result)
        if (
          head.replacementId !== marker.commandId ||
          head.coreSnapshotId !== marker.freshHead.coreSnapshotId ||
          head.archiveGeneration !== marker.freshHead.archiveGeneration ||
          head.datasetToken !== marker.freshHead.datasetToken ||
          head.revision !== marker.freshHead.revision
        ) {
          throw new Error(
            'Erasure fresh active head changed; retry without modifying local data.',
          )
        }
        let ready = 0
        let core: Uint8Array | undefined
        let epoch = 0
        const scopes: Array<{
          key: IDBValidKey
          value: z.infer<typeof freshScopeSchema>
        }> = []
        const range = IDBKeyRange.bound(
          [head.archiveGeneration],
          [head.archiveGeneration, []],
        )
        function partReady() {
          if (++ready !== 8) return
          try {
            if (!core) throw new Error('Fresh erasure core is unavailable.')
            for (const name of allStores) s[name].clear()
            s.records.put(head, 'active')
            s.records.put(
              {
                identity: `erased:${marker.commandId}`,
                status: 'ready',
                storeIndex: 5,
              },
              ['archive-generation', head.archiveGeneration],
            )
            s.records.put(epoch, ['local-technical-write-epoch'])
            s.coreSnapshots.put(core, head.coreSnapshotId)
            for (const scope of scopes)
              s.problemScopes.put(scope.value, scope.key)
            done(undefined)
          } catch (error) {
            fail(error)
          }
        }
        const binary = s.coreSnapshots.get(head.coreSnapshotId)
        binary.onsuccess = () => {
          if (!isBinary(binary.result)) {
            fail(new Error('Fresh erasure core is unavailable.'))
            return
          }
          core = binary.result
          partReady()
        }
        const readiness = s.records.get([
          'archive-generation',
          head.archiveGeneration,
        ])
        readiness.onsuccess = () => {
          try {
            assertReadyArchive(readiness.result)
            partReady()
          } catch (error) {
            fail(error)
          }
        }
        const technicalEpoch = s.records.get(['local-technical-write-epoch'])
        technicalEpoch.onsuccess = () => {
          if (
            !Number.isSafeInteger(technicalEpoch.result) ||
            Number(technicalEpoch.result) < 0
          ) {
            fail(new Error('Erasure technical epoch is invalid.'))
            return
          }
          epoch = Number(technicalEpoch.result)
          partReady()
        }
        for (const name of [
          'problemNotes',
          'submissions',
          'analysisReports',
          'savedAiNotes',
        ] as const) {
          const count = s[name].count(range)
          count.onsuccess = () => {
            if (count.result !== 0) {
              fail(new Error('Erasure requires an empty fresh archive.'))
              return
            }
            partReady()
          }
        }
        const scopeCursor = s.problemScopes.openCursor(range)
        scopeCursor.onsuccess = () => {
          try {
            const cursor = scopeCursor.result
            if (!cursor) {
              partReady()
              return
            }
            const key = z
              .tuple([z.literal(head.archiveGeneration), z.string().min(1)])
              .parse(cursor.key)
            const value = freshScopeSchema.parse(cursor.value)
            if (value.datasetToken !== head.datasetToken)
              throw new Error('Fresh erasure scope does not match active data.')
            scopes.push({ key, value })
            cursor.continue()
          } catch (error) {
            fail(error)
          }
        }
      } catch (error) {
        fail(error)
      }
    }
  })
}
