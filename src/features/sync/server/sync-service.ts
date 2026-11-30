import { message as uiMessage } from '@/lib/i18n'
import {
  msgACurrentGistBackupPreviewIsRequiredPullLatest,
  msgASelectedGistBackupPreviewIsRequiredBeforeReplacement,
  msgAllowAccessToTheGitHubGistRawFileTo,
  msgAutoSyncPaused451730,
  msgAutoSyncResumed,
  msgAutomaticCleanPullChecksResumedAutomaticUploadsAreUnavailable,
  msgAutomaticUploadsAreUnavailableWithoutCompleteBackupVerificationUse,
  msgBadCredentials,
  msgChooseWhetherToPullRemoteDataOrPushLocal,
  msgCompleteBackupVerificationIsUnavailable,
  msgDetachedFullBackupReplacementIsUnavailable,
  msgFailedToFetch,
  msgGitHubGistConnectedUsePullLatestToUpdateThis,
  msgGitHubGistDoesNotContainCogniPaceSyncData,
  msgGitHubGistSyncFileContainsInvalidJSON,
  msgGitHubGistSyncFileIsEmpty,
  msgGitHubGistSyncFileIsTruncatedAndCannotBe,
  msgGitHubGistSyncIsNotConfigured,
  msgGitHubTokenDeleted,
  msgGitHubTokenIsNotConfigured,
  msgGitHubTokenSaved,
  msgGitHubTokenValidated,
  msgGoogleDriveNowHandlesAutomaticBackupsGitHubGistRemains,
  msgInvalidBackup,
  msgInvalidJson,
  msgLatestGistDataPulled,
  msgLatestGistDataPulledLocalChangesWereOverwritten,
  msgLoadFailed,
  msgLocalDataPushedToGist,
  msgLocalDataUploadedToGistButTheBackupIs,
  msgNoRemoteChanges,
  msgNotACognipace,
  msgNotFound,
  msgPrivateGitHubGistCreatedAndVerifiedNoStudyData,
  msgPrivateGitHubGistVerifiedAndConnectedNoStudyData,
  msgPullBlockedLocalChangesHaveNotBeenPushed,
  msgRateLimit,
  msgRemoteChangedSinceThisBrowserLastSynced,
  msgRemoteCheckFoundNoChanges,
  msgRemoteCheckSkippedGitHubGistSyncIsNotConfigured,
  msgRemoteCheckSkippedLocalChangesRemainPendingBackup,
  msgReviewTheSelectedGistBackupBeforeReplacingLocalData,
  msgSelectedGistRestoreWasAlreadyAccepted,
  msgSyncData,
  msgSyncFailed,
  msgSyncFile,
  msgTheGitHubGistRawSyncFileIsEmpty,
  msgTheGitHubGistRawSyncFileMetadataIsIncomplete,
  msgTheGitHubGistSyncFileDoesNotMatchThe,
  msgThisOlderBackupHasNoNotesArchiveUsePull,
  msgUploadingRequiresAVerifiedPrivateGitHubGistWithThe,
  msgVerifiedPrivateGistTheFirstUploadSendsTheFull,
  msgVerifiedRevisionAcknowledgementIsUnavailable,
} from '@/lib/i18n/messages'
import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import type { BackupRestorePreview } from '@/features/backup/api/backup-contracts'
import type { PreparedBackupRestore } from '@/features/backup/domain/backup-preflight'
import {
  needsArchiveRestoreReview,
  syncEnvelopeBackupInput,
} from '../domain/sync-envelope'
import {
  exportFullBackup,
  prepareFullBackupRestore,
  type BackupReplacementWork,
} from '@/features/backup/server/backup-service'
import type {
  BackupFile,
  BackupReplacementResult,
} from '@/features/backup/api/backup-contracts'
import {
  createGitHubGistClient,
  githubGistBackupCapabilities,
  type BackupCapabilities,
  type GitHubGistClient,
} from '@/lib/github'
import {
  pendingGistContent,
  type GitHubGistSummary,
} from '@/lib/github/api/gist-contracts'
import { createUtf8Sha256 } from '@/lib/utf8-sha256'
import type { Db } from '@/platform/db'
import { flushDbSnapshot } from '@/platform/db'
import { HttpRequestError, isRetryableHttpStatus } from '@/platform/http'
import { z } from 'zod'
import {
  deleteSecret,
  getSecretStatus,
  readSecret,
  saveSecret,
  type SecretStatus,
} from '@/platform/secrets'

import type {
  SerializedSyncStatus,
  SyncActionResult,
} from '../api/sync-contracts'
import {
  markLocalDataChanged,
  readSyncMetadata,
  writeSyncMetadata,
  type SyncMetadata,
} from '../data/sync-metadata-store'
import { createSyncConflict } from '../domain/sync-conflict'
import {
  buildSyncEnvelope,
  parseSyncEnvelopeForCurrentApp,
} from '../domain/sync-envelope'
import type {
  SyncAction,
  SyncActionDirection,
  SyncActionOutcome,
  SyncActionReason,
  SyncErrorKind,
  SyncErrorSummary,
} from '../domain/sync-status'

type MaybePromise<T> = T | Promise<T>

type PushLocalOptions = {
  automatic?: boolean
  confirmRemoteOverwrite?: boolean
  confirmInitialUploadTo?: string
}

type PullLatestOptions = {
  confirmLocalOverwrite?: boolean
  confirmationToken?: string
}

export type SyncOperationCoordinator = {
  isRunning: () => boolean
  run: <T>(work: () => Promise<T>) => Promise<T>
}

type SyncOperationState = {
  queue: Promise<void>
  running: boolean
}

export type RemoteRestoreContext = {
  sourceInput: unknown
  sourceIdentity: string
  confirmationToken?: string
}
export type SyncServiceDependencies = {
  backupCapabilities?: BackupCapabilities | undefined
  canReadRawGist?: (() => Promise<boolean>) | undefined
  hasVerifiedDriveBackup?: (() => Promise<boolean>) | undefined
  acknowledgeVerifiedRevision?:
    | ((revision: number) => Promise<void>)
    | undefined
  previewRemoteRestore?: (
    input: unknown,
    sourceIdentity: string,
  ) => Promise<BackupRestorePreview>
  reconcileRemoteRestore?: (
    confirmationToken: string,
  ) => Promise<BackupReplacementResult | null>
  readToken: () => Promise<string | null>
  saveToken: (token: string) => Promise<unknown>
  deleteToken: () => Promise<unknown>
  getTokenStatus: () => Promise<SecretStatus>
  createGitHubClient: (token: string) => GitHubGistClient
  readMetadata: () => Promise<SyncMetadata>
  writeMetadata: (patch: Partial<SyncMetadata>) => Promise<SyncMetadata>
  exportFullBackup: () => Promise<
    BackupFile | { backup: BackupFile; revision: number }
  >
  runFullBackupReplacement?: (
    prepared: PreparedBackupRestore,
    continuations: Omit<BackupReplacementWork, 'kind' | 'commit'>,
    context?: RemoteRestoreContext,
  ) => Promise<BackupReplacementResult>
  flushDbSnapshot: () => Promise<unknown>
  broadcastInvalidation: () => MaybePromise<void>
  runReplacement: (
    work: BackupReplacementWork,
  ) => Promise<BackupReplacementResult>
  runRemoteRestore?:
    | (<T>(work: () => Promise<T>, context?: PullLatestOptions) => Promise<T>)
    | undefined
  syncCoordinator?: SyncOperationCoordinator | undefined
  now: () => Date
}

const sharedSyncOperationCoordinator = createSyncOperationCoordinator({
  queue: Promise.resolve(),
  running: false,
})

const rawGistPermission = {
  reason: 'raw-gist-permission-required',
  message: uiMessage(msgAllowAccessToTheGitHubGistRawFileTo),
} as const

const legacyGistOnlyMessage = uiMessage(
  msgGoogleDriveNowHandlesAutomaticBackupsGitHubGistRemains,
)

export const remoteReplacementMetadataSchema = z.strictObject({
  enabled: z.boolean(),
  gistId: z.string().min(1),
  lastSyncAt: utcIsoDatetimeSchema,
  lastSyncDirection: z.literal('pull'),
  lastPullAt: utcIsoDatetimeSchema,
  lastRemoteVersion: z.string().nullable(),
  lastRemoteUpdatedAt: utcIsoDatetimeSchema,
  localDataUpdatedAt: utcIsoDatetimeSchema,
  dirtySinceLastSync: z.literal(false),
  lastBlockingReason: z.null(),
  conflict: z.null(),
  lastError: z.null(),
  autoSyncRetryAttempt: z.literal(0).optional(),
  lastAutoSyncAt: utcIsoDatetimeSchema.optional(),
})

export function createSyncOperationCoordinator(
  state: SyncOperationState = {
    queue: Promise.resolve(),
    running: false,
  },
): SyncOperationCoordinator {
  return {
    isRunning: () => state.running,
    run: (work) => {
      const queued = state.queue.then(async () => {
        state.running = true

        try {
          return await work()
        } finally {
          state.running = false
        }
      })

      state.queue = queued.then(
        () => undefined,
        () => undefined,
      )

      return queued
    },
  }
}

export function createSyncService(deps: SyncServiceDependencies) {
  const syncCoordinator = deps.syncCoordinator ?? sharedSyncOperationCoordinator
  const backupCapabilities =
    deps.backupCapabilities ?? githubGistBackupCapabilities

  async function getStatus(): Promise<SerializedSyncStatus> {
    const [metadata, tokenStatus] = await Promise.all([
      deps.readMetadata(),
      deps.getTokenStatus(),
    ])

    return createStatus(
      metadata,
      tokenStatus,
      syncCoordinator.isRunning(),
      backupCapabilities,
    )
  }

  async function validateGithubToken(token: string): Promise<SyncActionResult> {
    const client = deps.createGitHubClient(token)
    await client.validateToken()

    return createActionResult({
      action: 'validate-token',
      direction: null,
      message: uiMessage(msgGitHubTokenValidated),
    })
  }

  async function validateStoredGithubToken(): Promise<SyncActionResult> {
    const message = await runExclusive(
      async () => {
        const client = await readConfiguredClient()
        await client.validateToken()
        await deps.writeMetadata({ lastError: null })

        return uiMessage(msgGitHubTokenValidated)
      },
      { recordErrors: false },
    )

    return createActionResult({
      action: 'validate-token',
      direction: null,
      message,
    })
  }

  async function saveGithubToken(token: string): Promise<SyncActionResult> {
    const client = deps.createGitHubClient(token)
    await client.validateToken()

    const message = await runExclusive(async () => {
      await deps.saveToken(token)
      await deps.writeMetadata({ lastError: null })

      return uiMessage(msgGitHubTokenSaved)
    })

    return createActionResult({
      action: 'save-token',
      direction: null,
      message,
    })
  }

  async function deleteGithubToken(): Promise<SyncActionResult> {
    const message = await runExclusive(async () => {
      await deps.deleteToken()
      await deps.writeMetadata({
        enabled: false,
        lastError: null,
        conflict: null,
      })

      return uiMessage(msgGitHubTokenDeleted)
    })

    return createActionResult({
      action: 'delete-token',
      direction: null,
      message,
    })
  }

  async function createGithubGist(): Promise<SyncActionResult> {
    const result = await runExclusive(async () => {
      const client = await readConfiguredClient()
      const created = await client.createSyncGist()
      if (created.public !== false) return blockedDestination()
      const gist = await client.getGist(created.id)
      if (!isPrivateDestination(gist, created.id)) return blockedDestination()
      await connectEmptyDestination(gist)
      return {
        message: uiMessage(msgPrivateGitHubGistCreatedAndVerifiedNoStudyData, {
          id: gist.id,
        }),
      }
    })

    return createActionResult({
      action: 'create-gist',
      direction: null,
      ...result,
    })
  }

  async function connectGithubGist(gistId: string): Promise<SyncActionResult> {
    const result = await runExclusive(async () => {
      const client = await readConfiguredClient()
      const metadata = await deps.readMetadata()
      const selected = await client.getGist(gistId)
      if (!isPrivateDestination(selected, gistId))
        return { direction: null, ...blockedDestination() }
      const gist = await readManualGist(client, selected, gistId)
      if (!gist) return { direction: null, ...rawGistPermission }

      assertReadableRemoteSyncContent(gist)

      if (!gist.content || gist.content === pendingGistContent) {
        await connectEmptyDestination(gist)
        return {
          direction: null,
          message: uiMessage(
            msgPrivateGitHubGistVerifiedAndConnectedNoStudyData,
            { id: gist.id },
          ),
        } as const
      }

      parseRemoteSyncEnvelope(gist)

      if (!metadata.dirtySinceLastSync) {
        await deps.writeMetadata({
          enabled: true,
          gistId,
          lastPushAt: null,
          lastBlockingReason: null,
          conflict: null,
          lastError: null,
        })

        return {
          direction: null,
          message: uiMessage(msgGitHubGistConnectedUsePullLatestToUpdateThis),
        } as const
      }

      await deps.writeMetadata({
        enabled: true,
        gistId,
        lastPushAt: null,
        lastBlockingReason: 'remote-changed',
        conflict: createSyncConflict({
          detectedAt: deps.now(),
          localDataUpdatedAt: metadata.localDataUpdatedAt,
          remoteUpdatedAt: gist.updatedAt,
          remoteVersion: getRemoteIdentity(gist),
        }),
        lastError: null,
      })

      return {
        direction: null,
        message: uiMessage(msgChooseWhetherToPullRemoteDataOrPushLocal),
      } as const
    })

    if ('reason' in result && result.reason === rawGistPermission.reason) {
      return createActionResult({
        action: 'connect-gist',
        direction: null,
        outcome: 'blocked',
        ...rawGistPermission,
      })
    }
    if (
      result.message ===
      'Choose whether to pull remote data or push local data.'
    ) {
      return createActionResult({
        action: 'connect-gist',
        direction: result.direction,
        outcome: 'confirmation-required',
        reason: 'remote-changed',
        retryable: false,
        message: result.message,
      })
    }

    return createActionResult({
      action: 'connect-gist',
      direction: result.direction,
      ...('outcome' in result ? { outcome: result.outcome } : {}),
      reason: 'reason' in result ? result.reason : null,
      message: result.message,
    })
  }

  async function connectEmptyDestination(gist: GitHubGistSummary) {
    await deps.writeMetadata({
      enabled: false,
      gistId: gist.id,
      lastRemoteVersion: gist.remoteVersion,
      lastRemoteUpdatedAt: gist.updatedAt,
      lastSyncAt: null,
      lastSyncDirection: null,
      lastPushAt: null,
      lastPullAt: null,
      dirtySinceLastSync: true,
      lastBlockingReason: 'initial-upload-required',
      conflict: null,
      lastError: null,
    })
  }

  async function setEnabled(enabled: boolean): Promise<SyncActionResult> {
    const message = await runExclusive(async () => {
      if (enabled && (await deps.hasVerifiedDriveBackup?.())) {
        return legacyGistOnlyMessage
      }
      await deps.writeMetadata({ enabled })

      return enabled
        ? backupCapabilities.verifiedFullBackup
          ? uiMessage(msgAutoSyncResumed)
          : uiMessage(
              msgAutomaticCleanPullChecksResumedAutomaticUploadsAreUnavailable,
            )
        : uiMessage(msgAutoSyncPaused451730)
    })

    return createActionResult({
      action: 'set-enabled',
      direction: null,
      message,
      outcome: message === legacyGistOnlyMessage ? 'no-change' : 'success',
    })
  }

  async function checkRemoteOnOpen(): Promise<SyncActionResult> {
    return runAction('check-remote-on-open', null, async () => {
      if (await deps.hasVerifiedDriveBackup?.())
        return automaticGistCutover('check-remote-on-open')
      const [metadata, tokenStatus] = await Promise.all([
        deps.readMetadata(),
        deps.getTokenStatus(),
      ])

      if (!metadata.enabled || !metadata.gistId || !tokenStatus.configured) {
        return createActionResult({
          action: 'check-remote-on-open',
          direction: null,
          outcome: 'no-change',
          reason: 'not-configured',
          message: uiMessage(
            msgRemoteCheckSkippedGitHubGistSyncIsNotConfigured,
          ),
        })
      }

      if (metadata.dirtySinceLastSync) {
        return createActionResult({
          action: 'check-remote-on-open',
          direction: null,
          outcome: 'no-change',
          reason: 'local-dirty',
          message: uiMessage(
            msgRemoteCheckSkippedLocalChangesRemainPendingBackup,
          ),
        })
      }

      const client = await readConfiguredClient()
      const remote = await client.getGist(metadata.gistId)

      if (await deps.hasVerifiedDriveBackup?.())
        return automaticGistCutover('check-remote-on-open')
      if (!hasRemoteChanged(remote, metadata)) {
        await deps.writeMetadata({
          lastSyncAt: deps.now().toISOString(),
          lastSyncDirection: 'no-change',
          lastRemoteVersion: remote.remoteVersion,
          lastRemoteUpdatedAt: remote.updatedAt,
          lastBlockingReason: null,
          conflict: null,
          lastError: null,
          lastAutoSyncAt: deps.now().toISOString(),
        })

        return createActionResult({
          action: 'check-remote-on-open',
          direction: null,
          outcome: 'no-change',
          reason: 'remote-unchanged',
          message: uiMessage(msgRemoteCheckFoundNoChanges),
        })
      }

      return pullRemote(remote, {
        enabled: metadata.enabled,
        automatic: true,
        action: 'check-remote-on-open',
        message: uiMessage(msgLatestGistDataPulled),
        metadata,
        tokenStatus,
      })
    })
  }

  async function pullLatest(
    options: PullLatestOptions = {},
  ): Promise<SyncActionResult> {
    return runAction('pull-latest', 'pull', async () => {
      const [metadata, tokenStatus] = await Promise.all([
        deps.readMetadata(),
        deps.getTokenStatus(),
      ])

      if (options.confirmationToken && deps.reconcileRemoteRestore) {
        const accepted = await deps.reconcileRemoteRestore(
          options.confirmationToken,
        )
        if (accepted)
          return createReplacementActionResult(
            accepted,
            {
              action: 'pull-latest',
              message: uiMessage(msgSelectedGistRestoreWasAlreadyAccepted),
              metadata,
              tokenStatus,
            },
            {},
          )
      }
      if (options.confirmLocalOverwrite === true && !options.confirmationToken)
        throw new Error(
          uiMessage(msgACurrentGistBackupPreviewIsRequiredPullLatest),
        )

      if (!metadata.gistId || !tokenStatus.configured) {
        await deps.writeMetadata({ lastBlockingReason: 'not-configured' })

        return createActionResult({
          action: 'pull-latest',
          direction: 'pull',
          outcome: 'blocked',
          reason: 'not-configured',
          message: uiMessage(msgGitHubGistSyncIsNotConfigured),
        })
      }

      const localIsDirty = metadata.dirtySinceLastSync

      if (
        localIsDirty &&
        options.confirmLocalOverwrite !== true &&
        !deps.previewRemoteRestore
      ) {
        await deps.writeMetadata({
          lastBlockingReason: 'local-dirty',
          lastError: null,
        })

        return createActionResult({
          action: 'pull-latest',
          direction: 'pull',
          outcome: 'blocked',
          reason: 'local-dirty',
          message: uiMessage(msgPullBlockedLocalChangesHaveNotBeenPushed),
        })
      }

      const client = await readConfiguredClient()
      const selected = await client.getGist(metadata.gistId)

      if (
        !options.confirmationToken &&
        !localIsDirty &&
        !hasRemoteChanged(selected, metadata)
      ) {
        await deps.writeMetadata({
          lastSyncAt: deps.now().toISOString(),
          lastSyncDirection: 'no-change',
          lastRemoteVersion: selected.remoteVersion,
          lastRemoteUpdatedAt: selected.updatedAt,
          lastBlockingReason: null,
          lastError: null,
        })

        return createActionResult({
          action: 'pull-latest',
          direction: 'pull',
          outcome: 'no-change',
          reason: 'remote-unchanged',
          message: uiMessage(msgNoRemoteChanges),
        })
      }

      const remote = await readManualGist(client, selected, metadata.gistId)
      if (!remote) {
        return createActionResult({
          action: 'pull-latest',
          direction: 'pull',
          outcome: 'blocked',
          ...rawGistPermission,
        })
      }

      if (!options.confirmationToken) {
        if (!deps.previewRemoteRestore)
          throw new Error(
            uiMessage(msgASelectedGistBackupPreviewIsRequiredBeforeReplacement),
          )
        const envelope = parseRemoteSyncEnvelope(remote)
        const sourceInput = syncEnvelopeBackupInput(envelope)
        const restorePreview = await deps.previewRemoteRestore(
          sourceInput,
          remotePreviewIdentity(remote),
        )
        return createActionResult({
          action: 'pull-latest',
          direction: 'pull',
          outcome: 'confirmation-required',
          reason: null,
          message: uiMessage(
            msgReviewTheSelectedGistBackupBeforeReplacingLocalData,
          ),
          restorePreview,
        })
      }

      return pullRemote(remote, {
        enabled: metadata.enabled,
        action: 'pull-latest',
        confirmLocalOverwrite: options.confirmLocalOverwrite === true,
        ...(options.confirmationToken
          ? { confirmationToken: options.confirmationToken }
          : {}),
        metadata,
        tokenStatus,
        message: localIsDirty
          ? uiMessage(msgLatestGistDataPulledLocalChangesWereOverwritten)
          : uiMessage(msgLatestGistDataPulled),
      })
    })
  }

  async function pushLocal(
    options: PushLocalOptions = {},
  ): Promise<SyncActionResult> {
    return runAction('push-local', 'push', async () => {
      if (options.automatic && (await deps.hasVerifiedDriveBackup?.()))
        return automaticGistCutover('push-local')
      const [metadata, tokenStatus] = await Promise.all([
        deps.readMetadata(),
        deps.getTokenStatus(),
      ])

      if (!metadata.gistId || !tokenStatus.configured) {
        await deps.writeMetadata({ lastBlockingReason: 'not-configured' })

        return createActionResult({
          action: 'push-local',
          direction: 'push',
          outcome: 'blocked',
          reason: 'not-configured',
          message: uiMessage(msgGitHubGistSyncIsNotConfigured),
        })
      }

      if (options.automatic && !backupCapabilities.verifiedFullBackup) {
        return createActionResult({
          action: 'push-local',
          direction: 'push',
          outcome: 'blocked',
          reason: 'backup-verification-unavailable',
          message: uiMessage(
            msgAutomaticUploadsAreUnavailableWithoutCompleteBackupVerificationUse,
          ),
        })
      }
      const client = await readConfiguredClient()
      const remote = await client.getGist(metadata.gistId)

      if (!isPrivateDestination(remote, metadata.gistId)) {
        return createActionResult({
          action: 'push-local',
          direction: 'push',
          ...blockedDestination(),
        })
      }
      if (options.automatic && (await deps.hasVerifiedDriveBackup?.()))
        return automaticGistCutover('push-local')
      if (
        hasRemoteChanged(remote, metadata) &&
        options.confirmRemoteOverwrite !== true
      ) {
        await deps.writeMetadata({
          conflict: createSyncConflict({
            detectedAt: deps.now(),
            localDataUpdatedAt: metadata.localDataUpdatedAt,
            remoteUpdatedAt: remote.updatedAt,
            remoteVersion: getRemoteIdentity(remote),
          }),
          lastBlockingReason: 'remote-changed',
          lastError: null,
        })

        return createActionResult({
          action: 'push-local',
          direction: 'push',
          outcome: 'confirmation-required',
          reason: 'remote-changed',
          message: uiMessage(msgRemoteChangedSinceThisBrowserLastSynced),
        })
      }

      if (
        metadata.lastPushAt === null &&
        (options.automatic || options.confirmInitialUploadTo !== remote.id)
      ) {
        return createActionResult({
          action: 'push-local',
          direction: 'push',
          outcome: 'confirmation-required',
          reason: 'initial-upload-required',
          message: uiMessage(msgVerifiedPrivateGistTheFirstUploadSendsTheFull, {
            id: remote.id,
          }),
        })
      }
      const local = await createLocalEnvelopeContent()
      if (options.automatic && (await deps.hasVerifiedDriveBackup?.()))
        return automaticGistCutover('push-local')
      const updated = await client.updateSyncGist(
        metadata.gistId,
        local.content,
      )
      if (options.automatic && (await deps.hasVerifiedDriveBackup?.()))
        return automaticGistCutover('push-local')
      await recordPush(updated, local, client, {
        enabled: metadata.enabled,
      })

      return createActionResult({
        action: 'push-local',
        direction: 'push',
        reason: backupCapabilities.verifiedFullBackup
          ? null
          : 'backup-verification-unavailable',
        message: backupCapabilities.verifiedFullBackup
          ? uiMessage(msgLocalDataPushedToGist)
          : uiMessage(msgLocalDataUploadedToGistButTheBackupIs),
      })
    })
  }

  async function readManualGist(
    client: GitHubGistClient,
    gist: GitHubGistSummary,
    gistId: string,
  ) {
    if (!gist.contentTruncated) return gist
    if (gist.id !== gistId)
      throw new Error(uiMessage(msgTheGitHubGistSyncFileDoesNotMatchThe))
    if (!gist.rawUrl || gist.rawSize === undefined)
      throw new Error(
        uiMessage(msgTheGitHubGistRawSyncFileMetadataIsIncomplete),
      )
    if (!(await deps.canReadRawGist?.()) || !client.readRawSyncContent)
      return null
    const content = await client.readRawSyncContent(gist)
    if (!content.trim())
      throw new Error(uiMessage(msgTheGitHubGistRawSyncFileIsEmpty))
    return { ...gist, content, contentTruncated: false }
  }

  function automaticGistCutover(action: 'check-remote-on-open' | 'push-local') {
    return createActionResult({
      action,
      direction: action === 'push-local' ? 'push' : null,
      outcome: action === 'push-local' ? 'blocked' : 'no-change',
      message: legacyGistOnlyMessage,
    })
  }

  async function pullRemote(
    gist: GitHubGistSummary,
    options: {
      enabled: boolean
      automatic?: boolean
      confirmLocalOverwrite?: boolean
      confirmationToken?: string
      action: SyncAction
      message: string
      metadata: SyncMetadata
      tokenStatus: SecretStatus
    },
  ) {
    const envelope = parseRemoteSyncEnvelope(gist)
    const sourceInput = syncEnvelopeBackupInput(envelope)
    const prepared = await prepareFullBackupRestore(sourceInput)
    if (options.automatic && prepared.sourceSchemaVersion < 7) {
      const currentArchiveHasData = await exportedArchiveHasData()
      if (await deps.hasVerifiedDriveBackup?.())
        return automaticGistCutover('check-remote-on-open')
      if (
        needsArchiveRestoreReview({
          automatic: true,
          sourceSchemaVersion: prepared.sourceSchemaVersion,
          currentArchiveHasData,
        })
      ) {
        await deps.writeMetadata({
          lastBlockingReason: 'archive-review-required',
          lastError: null,
        })
        return createActionResult({
          action: options.action,
          direction: 'pull',
          outcome: 'blocked',
          reason: 'archive-review-required',
          message: uiMessage(msgThisOlderBackupHasNoNotesArchiveUsePull),
        })
      }
    }
    const sourceIdentity = remotePreviewIdentity(gist)
    const completedAt = deps.now().toISOString()
    const patch: Partial<SyncMetadata> = {
      enabled: options.enabled,
      gistId: gist.id,
      lastSyncAt: completedAt,
      lastSyncDirection: 'pull',
      lastPullAt: completedAt,
      lastRemoteVersion: gist.remoteVersion,
      lastRemoteUpdatedAt: gist.updatedAt,
      localDataUpdatedAt: envelope.dataUpdatedAt,
      dirtySinceLastSync: false,
      lastBlockingReason: null,
      conflict: null,
      lastError: null,
      ...(options.automatic
        ? { autoSyncRetryAttempt: 0, lastAutoSyncAt: completedAt }
        : {}),
    }
    remoteReplacementMetadataSchema.parse(patch)
    if (!deps.runFullBackupReplacement)
      throw new Error(uiMessage(msgDetachedFullBackupReplacementIsUnavailable))
    const applyFullReplacement = deps.runFullBackupReplacement
    const result = await runRemoteRestore(
      async () => {
        if (options.automatic && (await deps.hasVerifiedDriveBackup?.()))
          return null
        return applyFullReplacement(
          prepared,
          createRemoteReplacementContinuations(deps, patch),
          {
            sourceInput,
            sourceIdentity,
            ...(options.confirmationToken
              ? { confirmationToken: options.confirmationToken }
              : {}),
          },
        )
      },
      { confirmLocalOverwrite: options.confirmLocalOverwrite === true },
    )
    if (!result) return automaticGistCutover('check-remote-on-open')
    return createReplacementActionResult(result, options, patch)
  }

  async function createReplacementActionResult(
    result: BackupReplacementResult,
    options: {
      action: SyncAction
      message: string
      metadata: SyncMetadata
      tokenStatus: SecretStatus
    },
    patch: Partial<SyncMetadata>,
  ): Promise<SyncActionResult> {
    const pending =
      result.status === 'persistence-pending' ||
      (result.status === 'durable' && result.syncMetadataPending)
    const message =
      result.status === 'persistence-pending'
        ? 'Gist data was applied in memory but still needs saving. Open Settings > Data Management and choose Retry saving.'
        : pending
          ? 'Gist data is saved locally, but sync status still needs saving. Open Settings > Data Management and choose Retry saving.'
          : options.message
    const error: SyncErrorSummary | null = pending
      ? {
          kind: 'unknown',
          message,
          occurredAt: deps.now().toISOString(),
          retryable: true,
        }
      : null
    if (error) {
      try {
        await deps.writeMetadata({ lastError: error })
      } catch {
        // Recovery belongs to the frozen replacement continuation even if status storage fails.
      }
    }
    let status: SerializedSyncStatus
    try {
      status = await getStatus()
    } catch {
      const knownMetadata =
        !pending && result.status === 'durable'
          ? { ...options.metadata, ...patch }
          : options.metadata
      status = createStatus(
        { ...knownMetadata, ...(error ? { lastError: error } : {}) },
        options.tokenStatus,
        syncCoordinator.isRunning(),
        backupCapabilities,
      )
    }
    return {
      action: options.action,
      direction: 'pull',
      outcome: pending ? 'error' : 'success',
      reason: pending ? 'unknown' : null,
      retryable: pending,
      message,
      status,
      occurredAt: deps.now().toISOString(),
    }
  }

  async function recordPush(
    gist: GitHubGistSummary,
    local: {
      content: string
      dataUpdatedAt: string
      revision: number | undefined
    },
    client: GitHubGistClient,
    options: { enabled?: boolean } = {},
  ) {
    const { dataUpdatedAt } = local
    if (backupCapabilities.verifiedFullBackup) {
      if (!client.verifyCompleteBackup)
        throw new Error(uiMessage(msgCompleteBackupVerificationIsUnavailable))
      await client.verifyCompleteBackup(gist.id, local.content)
      if (local.revision !== undefined) {
        if (!deps.acknowledgeVerifiedRevision)
          throw new Error(
            uiMessage(msgVerifiedRevisionAcknowledgementIsUnavailable),
          )
        await deps.acknowledgeVerifiedRevision(local.revision)
      }
    }
    const metadata = await deps.readMetadata()
    const changedDuringPush =
      metadata.dirtySinceLastSync &&
      metadata.localDataUpdatedAt !== null &&
      metadata.localDataUpdatedAt !== dataUpdatedAt

    await deps.writeMetadata({
      enabled: options.enabled ?? true,
      gistId: gist.id,
      lastSyncAt: deps.now().toISOString(),
      lastSyncDirection: 'push',
      lastPushAt: deps.now().toISOString(),
      lastRemoteVersion: gist.remoteVersion,
      lastRemoteUpdatedAt: gist.updatedAt,
      localDataUpdatedAt: changedDuringPush
        ? metadata.localDataUpdatedAt
        : dataUpdatedAt,
      dirtySinceLastSync:
        !backupCapabilities.verifiedFullBackup || changedDuringPush,
      lastBlockingReason: backupCapabilities.verifiedFullBackup
        ? null
        : 'backup-verification-unavailable',
      conflict: null,
      lastError: null,
    })
  }

  async function createLocalEnvelopeContent() {
    const metadata = await deps.readMetadata()
    const dataUpdatedAt =
      metadata.localDataUpdatedAt ?? deps.now().toISOString()
    const exported = await deps.exportFullBackup()
    const backup = 'backup' in exported ? exported.backup : exported
    await prepareFullBackupRestore(backup)

    return {
      content: JSON.stringify(
        buildSyncEnvelope({
          backup,
          dataUpdatedAt,
          exportedAt: deps.now(),
        }),
        null,
        2,
      ),
      dataUpdatedAt,
      revision: 'backup' in exported ? exported.revision : undefined,
    }
  }

  async function exportedArchiveHasData() {
    const exported = await deps.exportFullBackup()
    const archive = ('backup' in exported ? exported.backup : exported)
      .notesArchive
    return Object.values(archive).some(
      (rows) => Array.isArray(rows) && rows.length > 0,
    )
  }

  async function readConfiguredClient() {
    const token = await deps.readToken()

    if (!token) {
      throw new Error(uiMessage(msgGitHubTokenIsNotConfigured))
    }

    return deps.createGitHubClient(token)
  }

  async function createActionResult(input: {
    action: SyncAction
    direction: SyncActionDirection
    message: string
    outcome?: SyncActionOutcome
    reason?: SyncActionReason | null
    retryable?: boolean
    restorePreview?: BackupRestorePreview
  }): Promise<SyncActionResult> {
    return {
      ...(input.restorePreview ? { restorePreview: input.restorePreview } : {}),
      action: input.action,
      direction: input.direction,
      outcome: input.outcome ?? 'success',
      reason: input.reason ?? null,
      retryable: input.retryable ?? false,
      message: input.message,
      status: await getStatus(),
      occurredAt: deps.now().toISOString(),
    }
  }

  async function createErrorActionResult(
    action: SyncAction,
    direction: SyncActionDirection,
    error: unknown,
  ): Promise<SyncActionResult> {
    const retryable = isRetryableSyncError(error)

    await recordError(error, retryable)

    return createActionResult({
      action,
      direction,
      outcome: 'error',
      reason: mapErrorKindToActionReason(classifySyncError(error)),
      retryable,
      message: createSafeSyncErrorMessage(error),
    })
  }

  async function runAction(
    action: SyncAction,
    direction: SyncActionDirection,
    work: () => Promise<SyncActionResult>,
  ): Promise<SyncActionResult> {
    return syncCoordinator.run(async () => {
      try {
        return await work()
      } catch (error) {
        return createErrorActionResult(action, direction, error)
      }
    })
  }

  async function recordError(error: unknown, retryable: boolean) {
    const summary: SyncErrorSummary = {
      kind: classifySyncError(error),
      message: createSafeSyncErrorMessage(error),
      occurredAt: deps.now().toISOString(),
      retryable,
    }

    await deps.writeMetadata({ lastError: summary })
  }

  async function runExclusive<T>(
    work: () => Promise<T>,
    options: { recordErrors?: boolean } = {},
  ): Promise<T> {
    return syncCoordinator.run(async () => {
      try {
        return await work()
      } catch (error) {
        if (options.recordErrors !== false) {
          await recordError(error, isRetryableSyncError(error))
        }

        throw error
      }
    })
  }

  function runRemoteRestore<T>(
    work: () => Promise<T>,
    context: PullLatestOptions,
  ) {
    return deps.runRemoteRestore ? deps.runRemoteRestore(work, context) : work()
  }

  return {
    checkRemoteOnOpen,
    connectGithubGist,
    createGithubGist,
    deleteGithubToken,
    getStatus,
    pullLatest,
    pushLocal,
    saveGithubToken,
    setEnabled,
    validateGithubToken,
    validateStoredGithubToken,
  }
}

export function createBackgroundSyncService(
  db: Db,
  broadcastInvalidation: () => MaybePromise<void>,
  options: {
    runReplacement: SyncServiceDependencies['runReplacement']
    canReadRawGist?: SyncServiceDependencies['canReadRawGist']
    hasVerifiedDriveBackup?: SyncServiceDependencies['hasVerifiedDriveBackup']
    runFullBackupReplacement?: SyncServiceDependencies['runFullBackupReplacement']
    previewRemoteRestore?: SyncServiceDependencies['previewRemoteRestore']
    reconcileRemoteRestore?: SyncServiceDependencies['reconcileRemoteRestore']
    exportFullBackup?: SyncServiceDependencies['exportFullBackup']
    acknowledgeVerifiedRevision?: SyncServiceDependencies['acknowledgeVerifiedRevision']
    withDb?: <T>(work: (db: Db) => Promise<T>) => Promise<T>
    runRemoteRestore?: SyncServiceDependencies['runRemoteRestore']
    syncCoordinator?: SyncOperationCoordinator
  },
) {
  return createSyncService({
    backupCapabilities: githubGistBackupCapabilities,
    canReadRawGist: options.canReadRawGist,
    hasVerifiedDriveBackup: options.hasVerifiedDriveBackup,
    acknowledgeVerifiedRevision: options.acknowledgeVerifiedRevision,
    readToken: () => readSecret('github:gist'),
    saveToken: (token) => saveSecret('github:gist', token),
    deleteToken: () => deleteSecret('github:gist'),
    getTokenStatus: () => getSecretStatus('github:gist'),
    createGitHubClient: (token) => createGitHubGistClient({ token }),
    readMetadata: readSyncMetadata,
    writeMetadata: writeSyncMetadata,
    exportFullBackup:
      options.exportFullBackup ??
      (() =>
        options.withDb
          ? options.withDb(exportFullBackup)
          : exportFullBackup(db)),
    ...(options.runFullBackupReplacement
      ? { runFullBackupReplacement: options.runFullBackupReplacement }
      : {}),
    flushDbSnapshot,
    broadcastInvalidation,
    runReplacement: options.runReplacement,
    ...(options.previewRemoteRestore
      ? { previewRemoteRestore: options.previewRemoteRestore }
      : {}),
    ...(options.reconcileRemoteRestore
      ? { reconcileRemoteRestore: options.reconcileRemoteRestore }
      : {}),
    syncCoordinator: options.syncCoordinator ?? sharedSyncOperationCoordinator,
    ...(options.runRemoteRestore
      ? { runRemoteRestore: options.runRemoteRestore }
      : {}),
    now: () => new Date(),
  })
}

// Separate scope ensures retained continuations cannot capture the remote payload.
function createRemoteReplacementContinuations(
  deps: Pick<
    SyncServiceDependencies,
    'flushDbSnapshot' | 'broadcastInvalidation' | 'writeMetadata'
  >,
  patch: Partial<SyncMetadata>,
) {
  const frozenPatch = Object.freeze({ ...patch })
  return {
    flush: deps.flushDbSnapshot,
    onDurable: async () => deps.broadcastInvalidation(),
    finishSyncMetadata: () => deps.writeMetadata(frozenPatch),
    syncMetadataPatch: frozenPatch,
  }
}

export function markSyncLocalDataChanged(now = new Date()) {
  return markLocalDataChanged(now)
}

function createStatus(
  metadata: SyncMetadata,
  tokenStatus: SecretStatus,
  isSyncing: boolean,
  backupCapabilities: BackupCapabilities,
): SerializedSyncStatus {
  return {
    enabled: metadata.enabled,
    configured: tokenStatus.configured && Boolean(metadata.gistId),
    tokenConfigured: tokenStatus.configured,
    tokenStatus,
    gistId: metadata.gistId,
    isSyncing,
    lastSyncAt: metadata.lastSyncAt,
    lastSyncDirection: metadata.lastSyncDirection,
    lastPullAt: metadata.lastPullAt,
    lastPushAt: metadata.lastPushAt,
    needsPush: metadata.dirtySinceLastSync,
    lastBlockingReason:
      metadata.lastBlockingReason === 'archive-review-required'
        ? 'archive-review-required'
        : tokenStatus.configured &&
            metadata.gistId &&
            !backupCapabilities.verifiedFullBackup
          ? 'backup-verification-unavailable'
          : metadata.lastBlockingReason,
    lastError: metadata.lastError,
    conflict: metadata.conflict,
  }
}

function hasRemoteChanged(remote: GitHubGistSummary, metadata: SyncMetadata) {
  if (remote.remoteVersion && metadata.lastRemoteVersion) {
    return remote.remoteVersion !== metadata.lastRemoteVersion
  }

  if (metadata.lastRemoteUpdatedAt) {
    return remote.updatedAt !== metadata.lastRemoteUpdatedAt
  }

  return metadata.lastRemoteVersion === null
    ? true
    : remote.remoteVersion !== metadata.lastRemoteVersion
}

function getRemoteIdentity(remote: GitHubGistSummary) {
  return remote.remoteVersion ?? remote.updatedAt
}

function isPrivateDestination(gist: GitHubGistSummary, gistId: string) {
  return gist.id === gistId && gist.public === false
}

function blockedDestination() {
  return {
    outcome: 'blocked',
    reason: 'permission',
    message: uiMessage(msgUploadingRequiresAVerifiedPrivateGitHubGistWithThe),
  } as const
}

function parseRemoteSyncEnvelope(gist: GitHubGistSummary) {
  assertReadableRemoteSyncContent(gist)

  if (!gist.content) {
    throw new Error(uiMessage(msgGitHubGistDoesNotContainCogniPaceSyncData))
  }

  let remotePayload: unknown
  try {
    remotePayload = JSON.parse(gist.content)
  } catch (error) {
    throw new Error(uiMessage(msgGitHubGistSyncFileContainsInvalidJSON), {
      cause: error,
    })
  }

  return parseSyncEnvelopeForCurrentApp(remotePayload)
}

function assertReadableRemoteSyncContent(gist: GitHubGistSummary) {
  if (gist.contentTruncated) {
    throw new Error(uiMessage(msgGitHubGistSyncFileIsTruncatedAndCannotBe))
  }

  if (gist.content !== null && gist.content.trim().length === 0) {
    throw new Error(uiMessage(msgGitHubGistSyncFileIsEmpty))
  }
}

function classifySyncError(error: unknown): SyncErrorKind {
  const status = error instanceof HttpRequestError ? error.status : undefined
  const message = createSafeSyncErrorMessage(error).toLowerCase()

  if (
    status === 429 ||
    message.includes(uiMessage(msgRateLimit)) ||
    message.includes('rate-limit')
  ) {
    return 'rate-limit'
  }

  if (
    status === 404 ||
    message.includes(uiMessage(msgNotFound)) ||
    message.includes('404')
  ) {
    return 'gist-missing'
  }

  if (
    status === 401 ||
    status === 403 ||
    message.includes('credential') ||
    message.includes(uiMessage(msgBadCredentials)) ||
    message.includes('token') ||
    message.includes('auth') ||
    message.includes('unauthorized')
  ) {
    return 'auth'
  }

  if (message.includes('unsupported')) {
    return 'schema-unsupported'
  }

  if (
    error instanceof SyntaxError ||
    getErrorName(error) === 'ZodError' ||
    message.includes(uiMessage(msgInvalidJson)) ||
    message.includes(uiMessage(msgInvalidBackup)) ||
    message.includes(uiMessage(msgSyncFile)) ||
    message.includes(uiMessage(msgSyncData)) ||
    message.includes(uiMessage(msgNotACognipace))
  ) {
    return 'remote-invalid'
  }

  if (
    status === undefined &&
    (message.includes(uiMessage(msgFailedToFetch)) ||
      message.includes('network') ||
      message.includes('offline') ||
      message.includes('timeout') ||
      message.includes('connection') ||
      message.includes(uiMessage(msgLoadFailed)))
  ) {
    return 'network'
  }

  return 'unknown'
}

function isRetryableSyncError(error: unknown) {
  const status = error instanceof HttpRequestError ? error.status : undefined

  if (isRetryableHttpStatus(status)) {
    return true
  }

  const kind = classifySyncError(error)

  return kind === 'network' || kind === 'rate-limit' || kind === 'unknown'
}

function mapErrorKindToActionReason(kind: SyncErrorKind): SyncActionReason {
  switch (kind) {
    case 'auth':
      return 'auth'
    case 'gist-missing':
      return 'missing-gist'
    case 'network':
      return 'network'
    case 'rate-limit':
      return 'rate-limit'
    case 'remote-invalid':
      return 'invalid-remote'
    case 'schema-unsupported':
      return 'unsupported-schema'
    case 'conflict':
      return 'remote-changed'
    case 'unknown':
      return 'unknown'
  }
}

function createSafeSyncErrorMessage(error: unknown) {
  const message = getUnknownErrorMessage(error)
  const cleaned = message
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/\bgh[pousr]_[A-Za-z0-9_]+\b/g, '[redacted]')
    .replace(/\bgithub_pat_[A-Za-z0-9_]+\b/g, '[redacted]')
    .replace(/\bsk-[A-Za-z0-9_-]+\b/g, '[redacted]')
    .trim()

  return (cleaned || uiMessage(msgSyncFailed)).slice(0, 300)
}

function getErrorName(error: unknown) {
  return error instanceof Error ? error.name : null
}

function getUnknownErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }

  if (typeof error === 'string') {
    return error
  }

  return uiMessage(msgSyncFailed)
}

function remotePreviewIdentity(gist: GitHubGistSummary) {
  const hash = createUtf8Sha256()
  hash.update(gist.content ?? '')
  return JSON.stringify([
    gist.id,
    gist.remoteVersion,
    gist.updatedAt,
    hash.digestHex(),
  ])
}
