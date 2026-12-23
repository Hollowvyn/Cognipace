import { message as uiMessage } from '@/lib/i18n'
import { msgCogniPaceBackup } from '@/lib/i18n/messages'
import type {
  BackupFile,
  BackupReplacementResult,
  BackupRestorePreview,
} from '@/features/backup/api/backup-contracts'
import type { PreparedBackupRestore } from '@/features/backup/domain/backup-preflight'
import type { LocalHead } from '@/platform/db/local-store-types'
import {
  DriveClientError,
  DriveDataListingEntryError,
  isDriveBackupFolder,
  type DriveClient,
  type DriveFile,
} from '@/platform/google/drive-client'
import type {
  createDriveBackupStore,
  DriveBackupFailure,
  DriveBackupState,
  DriveBackupUpload,
} from '../data/drive-backup-store'
import {
  parseDriveBackupFile,
  prepareDriveBackupEnvelope,
  selectDriveBackupHead,
  selectDriveBackupRetention,
  verifyDriveBackupEnvelope,
  type VerifiedDriveBackupVersion,
} from '../domain/drive-backup-envelope'

type Binding = NonNullable<DriveBackupState['binding']>
type RestoreIntent = NonNullable<DriveBackupState['restoreIntent']>
type Candidate = ReturnType<typeof parseDriveBackupFile> & { file: DriveFile }
type Receipt = NonNullable<DriveBackupState['verifiedFiles']>[number]

export class DriveBackupError extends Error {
  constructor(readonly code: DriveBackupFailure) {
    super(code)
    this.name = 'DriveBackupError'
  }
}

export type DriveBackupDependencies = {
  store: ReturnType<typeof createDriveBackupStore>
  authorize: (
    accountId?: string,
  ) => Promise<{ accountId: string; client: DriveClient }>
  readHead: () => Promise<LocalHead | null>
  exportBackup: () => Promise<{
    backup: BackupFile
    revision: number
    datasetToken: string
  }>
  acknowledge: (
    revision: number,
    expectedDatasetToken?: string,
  ) => Promise<void>
  validateRestore: (
    prepared: PreparedBackupRestore,
    commandId: string,
    sourceIdentity: string,
  ) => Promise<number>
  preview: (
    prepared: PreparedBackupRestore,
    sourceIdentity: string,
  ) => Promise<BackupRestorePreview>
  restore: (
    prepared: PreparedBackupRestore,
    intent: RestoreIntent,
    sourceIdentity: string,
  ) => Promise<BackupReplacementResult>
  readRestoreDataset: (commandId: string) => Promise<string | null>
  now?: () => number
  random?: () => number
}

const quietPeriod = 30_000
const maxPendingAge = 5 * 60_000
const minute = 60_000

function requireBinding(state: DriveBackupState): Binding {
  if (!state.binding) throw new DriveBackupError('reconnect-required')
  return state.binding
}

function parseCandidate(file: DriveFile, folderId: string): Candidate {
  try {
    return { ...parseDriveBackupFile(file, folderId), file }
  } catch {
    throw new DriveBackupError('corrupt-backup')
  }
}

function failCode(error: unknown): DriveBackupFailure {
  if (error instanceof DriveBackupError) return error.code
  if (error instanceof DriveClientError) {
    if (error.code === 'authorization') return 'reconnect-required'
    if (error.code === 'quota') return 'quota-exceeded'
    if (error.code === 'conflict') return 'head-conflict'
    if (error.code === 'retryable') return 'transport'
    return 'corrupt-backup'
  }
  return 'local-storage'
}

function receiptMatches(
  receipt: Receipt,
  binding: Binding,
  candidate: Candidate,
) {
  return (
    receipt.accountId === binding.accountId &&
    receipt.folderId === binding.folderId &&
    receipt.fileId === candidate.file.id &&
    receipt.fileVersion === candidate.file.version &&
    receipt.outerSha256 === candidate.outerSha256 &&
    receipt.size === candidate.size
  )
}

function versionOf(candidate: Candidate): VerifiedDriveBackupVersion {
  return {
    file: candidate.file,
    metadata: {
      operationId: candidate.operationId,
      writerGeneration: candidate.writerGeneration,
      deviceId: candidate.deviceId,
      localRevision: candidate.localRevision,
      createdAt: candidate.file.createdTime,
    },
    outerSha256: candidate.outerSha256,
  }
}

function sourceIdentity(
  intent: Pick<RestoreIntent, 'accountId' | 'folderId' | 'fileId' | 'sha256'>,
) {
  return JSON.stringify([
    'drive',
    intent.accountId,
    intent.folderId,
    intent.fileId,
    intent.sha256,
  ])
}

function nextGeneration(local: number, remote: number) {
  const next = Math.max(local, remote) + 1
  if (!Number.isSafeInteger(next)) throw new DriveBackupError('head-conflict')
  return next
}

export function createDriveBackupService(deps: DriveBackupDependencies) {
  const now = deps.now ?? Date.now
  const random = deps.random ?? Math.random
  let tail: Promise<unknown> = Promise.resolve()

  function exclusive<T>(work: () => Promise<T>) {
    const result = tail.then(work)
    tail = result.catch(() => {})
    return result
  }

  async function readCandidates(
    client: DriveClient,
    binding: Binding,
    recovery = false,
  ) {
    const folder = await client.getFile(binding.folderId)
    if (!folder || !isDriveBackupFolder(folder))
      throw new DriveBackupError('folder-unavailable')
    const folders = await client.listFolders()
    if (folders.some(({ id }) => id !== binding.folderId))
      throw new DriveBackupError('folder-unavailable')
    const files = await client.listDataFiles(binding.folderId, { recovery })
    const operations = new Map<string, string>()
    const candidates: Candidate[] = []
    for (const file of files) {
      let candidate: Candidate
      try {
        candidate = parseCandidate(file, binding.folderId)
      } catch (error) {
        if (!recovery) throw error
        continue
      }
      candidates.push(candidate)
      if (recovery) continue
      const identity = JSON.stringify([
        candidate.writerGeneration,
        candidate.deviceId,
        candidate.localRevision,
        candidate.outerSha256,
      ])
      const earlier = operations.get(candidate.operationId)
      if (earlier !== undefined && earlier !== identity)
        throw new DriveBackupError('head-conflict')
      operations.set(candidate.operationId, identity)
    }
    return candidates
  }

  async function verify(
    client: DriveClient,
    binding: Binding,
    item: Candidate,
  ) {
    const blob = await client
      .downloadFile(item.file.id, item.size)
      .catch((error: unknown) => {
        // A malformed media response is a corrupt entry. Keep provider status
        // and transport failures distinct from an unusable readback.
        if (
          error instanceof DriveClientError &&
          error.code === 'invalid-response' &&
          error.status === null
        )
          throw new DriveBackupError('corrupt-backup')
        throw error
      })
    try {
      return await verifyDriveBackupEnvelope(blob, item.file, binding.folderId)
    } catch {
      throw new DriveBackupError('corrupt-backup')
    }
  }

  function remember(
    state: DriveBackupState,
    binding: Binding,
    item: Candidate,
  ) {
    if (item.file.version === null) return
    state.verifiedFiles = [
      {
        accountId: binding.accountId,
        folderId: binding.folderId,
        fileId: item.file.id,
        outerSha256: item.outerSha256,
        size: item.size,
        fileVersion: item.file.version,
      },
      ...(state.verifiedFiles ?? []).filter(
        (entry) =>
          entry.accountId !== binding.accountId ||
          entry.folderId !== binding.folderId ||
          entry.fileId !== item.file.id,
      ),
    ].slice(0, 64)
  }

  async function readRemote(
    client: DriveClient,
    state: DriveBackupState,
    binding: Binding,
    current?: Candidate,
    minimumVerifiedGeneration = 0,
  ) {
    const files = await readCandidates(client, binding)
    if (current && !files.some((item) => item.file.id === current.file.id)) {
      // Confirm it still exists when files.list has not yet indexed the upload.
      const exact = await client.getFile(current.file.id)
      if (!exact) throw new DriveBackupError('transport')
      const candidate = parseCandidate(exact, binding.folderId)
      if (
        candidate.file.version !== current.file.version ||
        candidate.outerSha256 !== current.outerSha256 ||
        candidate.size !== current.size
      )
        throw new DriveBackupError('corrupt-backup')
      files.push(candidate)
    }
    const generation = files.reduce(
      (max, item) => Math.max(max, item.writerGeneration),
      0,
    )
    const governing: VerifiedDriveBackupVersion[] = []
    for (const item of files) {
      if (
        item.writerGeneration !== generation ||
        generation < minimumVerifiedGeneration
      )
        continue
      const justVerified =
        current?.file.id === item.file.id &&
        current.file.version === item.file.version &&
        current.outerSha256 === item.outerSha256 &&
        current.size === item.size
      if (
        !justVerified &&
        !state.verifiedFiles?.some((entry) =>
          receiptMatches(entry, binding, item),
        )
      ) {
        await verify(client, binding, item)
        remember(state, binding, item)
      }
      governing.push(versionOf(item))
    }
    const head = selectDriveBackupHead(governing)
    return { head, files, generation }
  }

  async function retain(
    client: DriveClient,
    state: DriveBackupState,
    binding: Binding,
    files: Candidate[],
  ) {
    const known = files.filter((item) =>
      state.verifiedFiles?.some((entry) =>
        receiptMatches(entry, binding, item),
      ),
    )
    const { prune } = selectDriveBackupRetention(known.map(versionOf))
    for (const { file } of prune) {
      const latest = await client.getFile(file.id)
      if (!latest) continue
      const item = parseCandidate(latest, binding.folderId)
      if (
        !state.verifiedFiles?.some((entry) =>
          receiptMatches(entry, binding, item),
        )
      )
        continue
      await client.deleteFile(file.id)
      state.verifiedFiles =
        state.verifiedFiles?.filter(
          (entry) =>
            entry.accountId !== binding.accountId ||
            entry.folderId !== binding.folderId ||
            entry.fileId !== file.id,
        ) ?? []
    }
  }

  async function scheduleState(state: DriveBackupState, changed: boolean) {
    if (state.mode !== 'enabled' || state.restoreIntent) return
    const head = await deps.readHead()
    const dirty =
      head &&
      (!state.lastVerified || head.revision > state.lastVerified.revision)
    if (!dirty && !state.cleanupPending) {
      state.pendingSince = null
      state.nextAttemptAt = null
      return
    }
    const time = now()
    if (
      state.retryCount > 0 ||
      (state.nextAttemptAt !== null &&
        (!changed || state.nextAttemptAt <= time))
    )
      return
    state.pendingSince ??= time
    state.nextAttemptAt = Math.min(
      time + quietPeriod,
      state.pendingSince + maxPendingAge,
    )
  }

  function successfulState(state: DriveBackupState) {
    state.mode = 'enabled'
    state.failure = null
    state.pendingSince = null
    state.nextAttemptAt = null
    state.retryCount = 0
  }

  async function recordFailure(state: DriveBackupState, error: unknown) {
    const code = failCode(error)
    if (state.restoreIntent) {
      state.mode = 'paused'
      state.failure = code === 'transport' ? 'restore-takeover-pending' : code
      state.nextAttemptAt = null
    } else if (code === 'transport' && state.mode === 'enabled') {
      const backoff = minute * 2 ** Math.min(6, state.retryCount)
      state.nextAttemptAt =
        now() + Math.round(Math.min(60 * minute, backoff * (1 + random() / 4)))
      state.retryCount = Math.min(7, state.retryCount + 1)
      state.failure = code
    } else {
      state.mode = state.binding ? 'paused' : 'disconnected'
      state.failure = code
      state.nextAttemptAt = null
    }
    await deps.store.writeState(state)
    return state
  }

  async function stage(
    client: DriveClient,
    binding: Binding,
    generation: number,
    purpose: DriveBackupUpload['descriptor']['purpose'],
    expectedDataset?: string,
  ) {
    const id = await client.allocateFileId()
    const snapshot = await deps.exportBackup()
    if (
      expectedDataset !== undefined &&
      expectedDataset !== snapshot.datasetToken
    )
      throw new DriveBackupError('head-conflict')
    const envelope = await prepareDriveBackupEnvelope(snapshot.backup, {
      writerGeneration: generation,
      deviceId: binding.deviceId,
      localRevision: snapshot.revision,
      createdAt: new Date(now()).toISOString(),
    })
    return deps.store.stageUpload(
      {
        accountId: binding.accountId,
        folderId: binding.folderId,
        id,
        operationId: envelope.metadata.operationId,
        writerGeneration: generation,
        localRevision: snapshot.revision,
        size: envelope.blob.size,
        sha256: envelope.appProperties.sha256,
        name: uiMessage(msgCogniPaceBackup, {
          createdAt: envelope.metadata.createdAt,
        }),
        purpose,
        appProperties: envelope.appProperties,
      },
      envelope.blob,
    )
  }

  async function finishUpload(
    client: DriveClient,
    state: DriveBackupState,
    binding: Binding,
    upload: DriveBackupUpload,
    expectedDataset?: string,
    existingHead?: Awaited<ReturnType<typeof readRemote>>,
  ) {
    const { descriptor } = upload
    if (
      descriptor.accountId !== binding.accountId ||
      descriptor.folderId !== binding.folderId
    )
      throw new DriveBackupError('account-mismatch')
    let file = await client.getFile(descriptor.id)
    if (!file) {
      if (
        existingHead?.head.status === 'ready' &&
        existingHead.generation === descriptor.writerGeneration &&
        existingHead.head.version.metadata.deviceId !== binding.deviceId
      )
        throw new DriveBackupError('head-conflict')
      if (
        expectedDataset !== undefined &&
        (await deps.readHead())?.datasetToken !== expectedDataset
      )
        throw new DriveBackupError('head-conflict')
      const blob = await deps.store.readUploadBlob(descriptor)
      let session = upload.session ?? null
      try {
        await client.uploadFile(
          { ...descriptor, blob },
          {
            session,
            saveSession: async (next) => {
              await deps.store.setUploadSession(descriptor, session, next)
              session = next
            },
          },
        )
      } catch (error) {
        if (
          !(error instanceof DriveClientError) ||
          !['conflict', 'retryable'].includes(error.code)
        )
          throw error
        file = await client.getFile(descriptor.id)
        if (!file) throw error
      }
      file ??= await client.getFile(descriptor.id)
    }
    if (!file) throw new DriveBackupError('transport')
    const item = parseCandidate(file, binding.folderId)
    if (
      item.file.id !== descriptor.id ||
      item.operationId !== descriptor.operationId ||
      item.deviceId !== binding.deviceId ||
      item.writerGeneration !== descriptor.writerGeneration ||
      item.localRevision !== descriptor.localRevision ||
      item.outerSha256 !== descriptor.sha256 ||
      item.size !== descriptor.size
    )
      throw new DriveBackupError('corrupt-backup')
    if (
      !state.verifiedFiles?.some((entry) =>
        receiptMatches(entry, binding, item),
      )
    ) {
      await verify(client, binding, item)
      remember(state, binding, item)
    }
    const remote = await readRemote(client, state, binding, item)
    if (
      remote.head.status !== 'ready' ||
      remote.head.version.metadata.operationId !== descriptor.operationId ||
      remote.head.version.outerSha256 !== descriptor.sha256
    )
      throw new DriveBackupError('head-conflict')

    const verifiedAt = upload.verifiedAt ?? new Date(now()).toISOString()
    await deps.store.markUploadVerified(descriptor, verifiedAt)
    await deps.authorize(binding.accountId)
    await deps.acknowledge(descriptor.localRevision, expectedDataset)
    binding.writerGeneration = descriptor.writerGeneration
    state.firstVerifiedFileId ??= item.file.id
    state.lastVerified = {
      fileId: item.file.id,
      revision: item.localRevision,
      writerGeneration: item.writerGeneration,
      verifiedAt,
      ...(item.file.version === null
        ? {}
        : {
            outerSha256: item.outerSha256,
            size: item.size,
            fileVersion: item.file.version,
          }),
    }
    state.restoreIntent = null
    successfulState(state)
    // Keep the verified receipt durable even if cleanup or alarm repair fails.
    state.cleanupPending = true
    await deps.store.writeState(state)
    await deps.store.clearUpload(descriptor.operationId)
    await cleanUp(client, state, binding, remote.files)
    await scheduleState(state, false)
    return deps.store.writeState(state)
  }

  async function cleanUp(
    client: DriveClient,
    state: DriveBackupState,
    binding: Binding,
    files: Candidate[],
  ) {
    try {
      await retain(client, state, binding, files)
      state.cleanupPending = false
    } catch {
      state.cleanupPending = true
      state.nextAttemptAt = now() + minute
    }
  }

  function assertAutomaticWriter(
    state: DriveBackupState,
    binding: Binding,
    remote: Awaited<ReturnType<typeof readRemote>>,
  ) {
    if (remote.head.status === 'empty' && !state.lastVerified) return
    if (
      remote.head.status !== 'ready' ||
      remote.head.version.metadata.deviceId !== binding.deviceId ||
      remote.generation !== binding.writerGeneration ||
      (state.lastVerified &&
        remote.head.version.metadata.localRevision !==
          state.lastVerified.revision)
    )
      throw new DriveBackupError('head-conflict')
  }

  async function uploadLocal(state: DriveBackupState, force: boolean) {
    const binding = requireBinding(state)
    const { client } = await deps.authorize(binding.accountId)
    let staged = await deps.store.readUpload()
    if (
      staged?.verifiedAt &&
      staged.descriptor.id === state.lastVerified?.fileId
    ) {
      await deps.store.clearUpload(staged.descriptor.operationId)
      staged = null
    }
    const remote = await readRemote(
      client,
      state,
      binding,
      undefined,
      force ? Infinity : 0,
    )
    if (staged && force) {
      await deps.store.clearUpload(staged.descriptor.operationId)
      staged = null
    }
    if (staged) {
      if (staged.descriptor.purpose === 'takeover')
        throw new DriveBackupError('head-conflict')
      // When the old request already created this exact file, it may be the
      // only valid head. finishUpload checks it against all active contenders.
      if (
        staged.descriptor.writerGeneration < remote.generation ||
        (remote.head.status === 'conflict' &&
          staged.descriptor.writerGeneration <= remote.generation)
      )
        throw new DriveBackupError('head-conflict')
      return finishUpload(client, state, binding, staged, undefined, remote)
    }
    if (!force) {
      assertAutomaticWriter(state, binding, remote)
      const head = await deps.readHead()
      if (
        state.lastVerified &&
        head &&
        head.revision <= state.lastVerified.revision
      ) {
        successfulState(state)
        if (state.cleanupPending)
          await cleanUp(client, state, binding, remote.files)
        return deps.store.writeState(state)
      }
    }
    const generation = force
      ? nextGeneration(binding.writerGeneration, remote.generation)
      : binding.writerGeneration
    const upload = await stage(
      client,
      binding,
      generation,
      force ? 'push' : 'automatic',
    )
    if (force) {
      state.mode = 'enabled'
      state.pendingSince ??= now()
      state.nextAttemptAt = now()
      await deps.store.writeState(state)
    }
    return finishUpload(client, state, binding, upload, undefined, remote)
  }

  async function selected(
    client: DriveClient,
    binding: Binding,
    fileId: string,
  ) {
    const folder = await client.getFile(binding.folderId)
    if (!folder || !isDriveBackupFolder(folder))
      throw new DriveBackupError('folder-unavailable')
    const file = await client.getFile(fileId)
    if (!file) throw new DriveBackupError('folder-unavailable')
    const candidate = parseCandidate(file, binding.folderId)
    return { candidate, backup: await verify(client, binding, candidate) }
  }

  async function finishRestore(
    state: DriveBackupState,
    prepared?: PreparedBackupRestore,
  ) {
    const binding = requireBinding(state)
    const intent = state.restoreIntent
    if (!intent) throw new DriveBackupError('local-storage')

    let dataset = await deps.readRestoreDataset(intent.commandId)
    if (!dataset) {
      if ((await deps.readHead())?.revision !== intent.expectedLocalRevision)
        throw new DriveBackupError('head-conflict')
      if (!prepared) {
        const { client } = await deps.authorize(binding.accountId)
        const { candidate, backup } = await selected(
          client,
          binding,
          intent.fileId,
        )
        if (candidate.outerSha256 !== intent.sha256)
          throw new DriveBackupError('corrupt-backup')
        prepared = backup.prepared
      }
      const result = await deps.restore(
        prepared,
        intent,
        sourceIdentity(intent),
      )
      if (result.status !== 'durable') return { state, localRestored: false }
      dataset = await deps.readRestoreDataset(intent.commandId)
    }
    if (!dataset || (await deps.readHead())?.datasetToken !== dataset)
      throw new DriveBackupError('head-conflict')

    try {
      const { client } = await deps.authorize(binding.accountId)
      const remote = await readRemote(
        client,
        state,
        binding,
        undefined,
        intent.writerGeneration ?? 0,
      )
      let upload = await deps.store.readUpload()
      const unassignedGeneration = intent.writerGeneration === null
      if (intent.writerGeneration === null)
        intent.writerGeneration = nextGeneration(
          binding.writerGeneration,
          remote.generation,
        )
      if (
        upload &&
        (unassignedGeneration || upload.descriptor.purpose !== 'takeover')
      ) {
        await deps.store.clearUpload(upload.descriptor.operationId)
        upload = null
      }
      if (unassignedGeneration) {
        await deps.store.writeState(state)
      }
      if (
        remote.generation > intent.writerGeneration ||
        (remote.generation === intent.writerGeneration &&
          (!upload ||
            remote.head.status !== 'ready' ||
            remote.head.version.metadata.operationId !==
              upload.descriptor.operationId))
      )
        throw new DriveBackupError('head-conflict')
      upload ??= await stage(
        client,
        binding,
        intent.writerGeneration,
        'takeover',
        dataset,
      )
      await finishUpload(client, state, binding, upload, dataset, remote)
    } catch (error) {
      await recordFailure(state, error)
    }
    return { state, localRestored: true }
  }

  return {
    readState: () => deps.store.readState(),
    async hasPendingTakeover(state: DriveBackupState) {
      const intent = state.restoreIntent
      return Boolean(
        intent && (await deps.readRestoreDataset(intent.commandId)),
      )
    },
    connect: () =>
      exclusive(async () => {
        const state = await deps.store.readState()
        try {
          const existing = state.binding
          const { accountId, client } = await deps.authorize(
            existing?.accountId,
          )
          const folders = await client.listFolders()
          if (existing && !folders.some(({ id }) => id === existing.folderId))
            throw new DriveBackupError('folder-unavailable')
          if (!existing && folders.length > 1)
            throw new DriveBackupError('folder-unavailable')
          const binding = existing ?? {
            accountId,
            folderId: (folders[0] ?? (await client.createFolder())).id,
            deviceId: crypto.randomUUID(),
            writerGeneration: 1,
          }
          state.binding = binding
          if (state.restoreIntent) {
            if (
              state.failure === 'reconnect-required' ||
              state.failure === 'account-mismatch'
            ) {
              state.failure = null
              await deps.store.writeState(state)
            }
            return state
          }
          successfulState(state)
          if (await deps.store.readUpload()) {
            state.pendingSince = now()
            state.nextAttemptAt = now() + quietPeriod
          } else if (!state.lastVerified) {
            if ((await readCandidates(client, binding)).length)
              state.mode = 'direction-required'
            else await scheduleState(state, false)
          } else {
            const remote = await readRemote(client, state, binding)
            assertAutomaticWriter(state, binding, remote)
            await scheduleState(state, false)
          }
          await deps.store.writeState(state)
          return state
        } catch (error) {
          return recordFailure(state, error)
        }
      }),
    disconnect: () =>
      exclusive(async () => {
        const state = await deps.store.readState()
        const upload = await deps.store.readUpload()
        if (upload) await deps.store.clearUpload(upload.descriptor.operationId)
        successfulState(state)
        state.mode = 'disconnected'
        state.binding = null
        state.lastVerified = null
        state.restoreIntent = null
        state.cleanupPending = false
        state.verifiedFiles = []
        await deps.store.writeState(state)
        return state
      }),
    async listVersions() {
      const binding = requireBinding(await deps.store.readState())
      const { client } = await deps.authorize(binding.accountId)
      const versions = await readCandidates(client, binding, true)
      return versions
        .sort(
          (left, right) =>
            right.writerGeneration - left.writerGeneration ||
            right.localRevision - left.localRevision ||
            Date.parse(right.file.createdTime) -
              Date.parse(left.file.createdTime),
        )
        .map(({ file, size }) => ({
          versionId: file.id,
          createdAt: file.createdTime,
          size,
        }))
    },
    async previewRestore(fileId: string) {
      const binding = requireBinding(await deps.store.readState())
      const { client } = await deps.authorize(binding.accountId)
      const { candidate, backup } = await selected(client, binding, fileId)
      return deps
        .preview(
          backup.prepared,
          sourceIdentity({
            ...binding,
            fileId,
            sha256: candidate.outerSha256,
          }),
        )
        .then((preview) => ({
          version: {
            versionId: candidate.file.id,
            createdAt: candidate.file.createdTime,
            size: candidate.size,
          },
          preview,
        }))
    },
    restore: (fileId: string, commandId: string) =>
      exclusive(async () => {
        const state = await deps.store.readState()
        if (state.restoreIntent?.commandId === commandId) {
          if (state.restoreIntent.fileId !== fileId)
            throw new DriveBackupError('corrupt-backup')
          return finishRestore(state)
        }
        const priorState = structuredClone(state)
        const binding = requireBinding(state)
        const { client } = await deps.authorize(binding.accountId)
        let writerGeneration: number | null = null
        try {
          const remote = await readRemote(client, state, binding)
          writerGeneration = nextGeneration(
            binding.writerGeneration,
            remote.generation,
          )
        } catch (error) {
          // Local recovery can still use an independently verified selection.
          // A failed or incomplete search cannot establish the bound folder.
          if (
            !(error instanceof DriveDataListingEntryError) &&
            !(
              error instanceof DriveBackupError &&
              ['corrupt-backup', 'head-conflict'].includes(error.code)
            )
          )
            throw error
        }
        const { candidate, backup } = await selected(client, binding, fileId)
        const selectedSource = {
          ...binding,
          fileId,
          sha256: candidate.outerSha256,
        }
        const expectedLocalRevision = await deps.validateRestore(
          backup.prepared,
          commandId,
          sourceIdentity(selectedSource),
        )
        if (await deps.readRestoreDataset(commandId))
          return { state, localRestored: true }
        state.restoreIntent = {
          accountId: binding.accountId,
          folderId: binding.folderId,
          fileId,
          commandId,
          sha256: candidate.outerSha256,
          expectedLocalRevision,
          writerGeneration,
        }
        state.mode = 'paused'
        state.failure = null
        state.nextAttemptAt = null
        await deps.store.writeState(state)
        try {
          return await finishRestore(state, backup.prepared)
        } catch (error) {
          // A local save may win between preview validation and placement in
          // the replacement queue. No takeover was authorized for that revision.
          if (
            (await deps.readHead())?.revision !== expectedLocalRevision &&
            !(await deps.readRestoreDataset(commandId))
          )
            await deps.store.writeState(priorState)
          throw error
        }
      }),
    push: (takeover: boolean) =>
      exclusive(async () => {
        const state = await deps.store.readState()
        try {
          if (state.restoreIntent) {
            if (!takeover || state.restoreIntent.writerGeneration === null)
              return (await finishRestore(state)).state
            const dataset = await deps.readRestoreDataset(
              state.restoreIntent.commandId,
            )
            if (!dataset) throw new DriveBackupError('head-conflict')
            const upload = await deps.store.readUpload()
            if ((await deps.readHead())?.datasetToken !== dataset) {
              if (upload)
                await deps.store.clearUpload(upload.descriptor.operationId)
              state.restoreIntent = null
              await deps.store.writeState(state)
              await uploadLocal(state, true)
              return state
            }
            const binding = requireBinding(state)
            const { client } = await deps.authorize(binding.accountId)
            const remote = await readRemote(
              client,
              state,
              binding,
              undefined,
              Infinity,
            )
            if (upload)
              await deps.store.clearUpload(upload.descriptor.operationId)
            state.restoreIntent.writerGeneration = nextGeneration(
              state.restoreIntent.writerGeneration,
              remote.generation,
            )
            await deps.store.writeState(state)
            return (await finishRestore(state)).state
          }
          if (!takeover && state.mode !== 'enabled') return state
          await uploadLocal(state, takeover)
          return state
        } catch (error) {
          return recordFailure(state, error)
        }
      }),
    retry: () =>
      exclusive(async () => {
        const state = await deps.store.readState()
        try {
          if (state.restoreIntent) return (await finishRestore(state)).state
          if (!state.binding) return state
          const staged = await deps.store.readUpload()
          if (
            state.mode === 'direction-required' &&
            staged?.descriptor.purpose !== 'push'
          )
            return state
          if (
            !staged &&
            !state.lastVerified &&
            state.failure === 'head-conflict'
          )
            return state
          state.mode = 'enabled'
          await uploadLocal(state, false)
          return state
        } catch (error) {
          return recordFailure(state, error)
        }
      }),
    reconcile: (changed: boolean) =>
      exclusive(async () => {
        const state = await deps.store.readState()
        const previousSince = state.pendingSince
        const previousDue = state.nextAttemptAt
        const previousMode = state.mode
        if (
          state.mode === 'direction-required' &&
          state.binding &&
          (await deps.store.readUpload())?.descriptor.purpose === 'push'
        ) {
          state.mode = 'enabled'
          state.pendingSince = now()
          state.nextAttemptAt = now()
        }
        await scheduleState(state, changed)
        if (
          previousSince !== state.pendingSince ||
          previousDue !== state.nextAttemptAt ||
          previousMode !== state.mode
        )
          await deps.store.writeState(state)
        return state.nextAttemptAt
      }),
    runDue: () =>
      exclusive(async () => {
        const state = await deps.store.readState()
        if (
          state.mode !== 'enabled' ||
          state.nextAttemptAt === null ||
          state.nextAttemptAt > now()
        )
          return state.nextAttemptAt
        try {
          await uploadLocal(state, false)
        } catch (error) {
          await recordFailure(state, error)
        }
        return state.nextAttemptAt
      }),
  }
}
