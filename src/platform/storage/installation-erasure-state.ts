import { z } from 'zod'

export const erasureMarkerKey = 'cognipace_installation_erasure_v1'
export const erasureEpochKey = 'cognipace_installation_erasure_epoch_v1'
export const erasurePendingMessage =
  'Installation erasure is incomplete. Open Settings and retry erasure before editing.'

const freshHeadIdentitySchema = z.strictObject({
  coreSnapshotId: z.string().min(1),
  archiveGeneration: z.string().min(1),
  datasetToken: z.string().min(1),
  revision: z.number().int().positive(),
})
export const erasureMarkerSchema = z.discriminatedUnion('phase', [
  z.strictObject({ phase: z.literal('reset'), commandId: z.string().min(1) }),
  z.strictObject({
    phase: z.literal('purge'),
    commandId: z.string().min(1),
    freshHead: freshHeadIdentitySchema,
  }),
  z.strictObject({
    phase: z.literal('storage'),
    commandId: z.string().min(1),
    freshHead: freshHeadIdentitySchema,
  }),
])
export type ErasureMarker = z.infer<typeof erasureMarkerSchema>
export interface ErasureStorage {
  get(keys: string[] | null): Promise<Record<string, unknown>>
  set(values: Record<string, unknown>): Promise<void>
  remove(keys: string | string[]): Promise<void>
}

type Gate = {
  loaded: boolean
  marker: ErasureMarker | null
  loading: Promise<void> | null
  revision: number
}
const gates = new WeakMap<ErasureStorage, Gate>()

function defaultArea(): ErasureStorage | undefined {
  return typeof chrome === 'undefined' ? undefined : chrome.storage?.local
}
function gateFor(area: ErasureStorage) {
  let gate = gates.get(area)
  if (!gate) {
    gate = { loaded: false, marker: null, loading: null, revision: 0 }
    gates.set(area, gate)
  }
  return gate
}
async function loadGate(area: ErasureStorage) {
  const gate = gateFor(area)
  if (!gate.loaded) {
    const revision = gate.revision
    gate.loading ??= area
      .get([erasureMarkerKey])
      .then((values) => {
        if (gate.revision !== revision) return
        const value = values[erasureMarkerKey]
        gate.marker =
          value === undefined ? null : erasureMarkerSchema.parse(value)
        gate.loaded = true
      })
      .finally(() => {
        gate.loading = null
      })
    await gate.loading
  }
  return gate
}

export async function readErasureMarker(area: ErasureStorage) {
  return (await loadGate(area)).marker
}

export async function waitForInstallationWriteAdmission(area = defaultArea()) {
  const pending = installationWriteAdmission(area)
  if (pending) await pending
}

// Ordinary cached admission is synchronous, preserving queue scheduling and
// avoiding an extra storage read/microtask on every local note mutation.
export function installationWriteAdmission(
  area = defaultArea(),
): Promise<void> | null {
  if (!area) return null
  if (gateFor(area).loaded) {
    assertInstallationWriteAllowed(area)
    return null
  }
  return loadGate(area).then(() => {
    assertInstallationWriteAllowed(area)
  })
}

// Call immediately before starting a write, with no await between this check and
// the storage API. Earlier asynchronous preparation cannot authorize a late write.
export function assertInstallationWriteAllowed(area = defaultArea()) {
  if (area && gateFor(area).marker !== null)
    throw new Error(erasurePendingMessage)
}

export async function writeErasureMarker(
  area: ErasureStorage,
  marker: ErasureMarker,
) {
  const validated = erasureMarkerSchema.parse(marker)
  const gate = gateFor(area)
  gate.revision += 1
  gate.loaded = true
  gate.marker = validated
  // Ambiguous write failures remain fenced in this worker. A deliberate retry
  // persists the same accepted identity before continuing; restart reads storage.
  await area.set({ [erasureMarkerKey]: validated })
}
