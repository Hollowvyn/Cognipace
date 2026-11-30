import { message as uiMessage } from '@/lib/i18n'
import {
  msgFullBackupRestoresRequireDetachedPairPreparation,
  msgGistRestoreConfirmationIdentityConflictsReviewAFreshPreview,
  msgLocalDataChangedButSyncMetadataCouldNotBe,
  msgLocalNotesStorageIsUnavailable,
  msgProblemDataCommandIdentityConflictRefreshAndTryAgain,
  msgProblemDoesNotExist,
  msgRefreshRequiredReloadCogniPaceBeforeResettingOrDeletingProblem,
  msgSavedAIConnectionCouldNotBeLoadedPleaseRetry,
  msgSavedAIKeysCouldNotBeLoadedPleaseRetry,
  msgSyncConflictDetectedLocalDataChangedBeforeRemoteData,
  msgTheAIKeyRemovalCouldNotBeCompletedPlease,
  msgTheAIKeySaveCouldNotBeCompletedPlease,
  msgThePreviousAssessmentRequestCouldNotBeRecoveredRetry,
  msgThePreviousSuggestedCodeRequestCouldNotBeRecovered,
  msgUseBoundedBackupTransferSessions,
} from '@/lib/i18n/messages'
import { createDriveBackupStore } from '@/features/sync/data/drive-backup-store'
import {
  createDriveBackupService,
  DriveBackupError,
} from '@/features/sync/server/drive-backup-service'
import { createDriveClient } from '@/platform/google/drive-client'
import { isDriveBackupConfigured } from '@/platform/google/drive-permissions'
import { rawGistOrigin } from '@/platform/google/drive-configuration'
import { createDriveAuth, DriveAuthError } from './google-auth'
import { createDriveBackupJob } from './drive-backup-job'
import { registerDriveBackupHandlers } from './drive-backup-handlers'
import {
  resumePendingReplacement,
  validatePendingReplacement,
} from './replacement-resume'
import { createNotesMaintenanceService } from '@/features/notes/server/notes-maintenance-service'
import { registerNotesMaintenance } from './scheduler/notes-maintenance'
import { createTransferOwnerInventory } from './scheduler/transfer-owner-inventory'
import { githubGistBackupCapabilities } from '@/lib/github'
import {
  createBackupTransferService,
  reconcileCompletedBackupTransfers,
  collectBackupTransferTechnicalBatch,
} from '@/features/backup/server/backup-transfer-service'
import {
  beginTransferRequestSchema,
  transferRequestSchema,
  readTransferChunkRequestSchema,
  appendTransferChunkRequestSchema,
  finishTransferRequestSchema,
  transferSessionSchema,
  transferChunkSchema,
  finishTransferResultSchema,
} from '@/features/backup/api/backup-transfer-contracts'
import { backupTransferDocumentOwner } from './runtime-policy'
import {
  exportDurableFullBackup,
  createFullBackupPreview,
  validateFullBackupConfirmation,
  validatePreparedFullBackupConfirmation,
  persistFullBackupPreview,
  prepareFullBackupReplacement,
  prepareGistFullBackupReplacement,
} from './full-backup-service'
import {
  replacementCommandKey,
  replacementCommandRecordSchema,
} from '@/platform/db/snapshot-idb'
import {
  prepareProblemDataReplacement,
  problemDataRequestFingerprint,
  type ProblemDataReplacementInput,
} from './problem-data-service'
import { problemsResetProblemDataRequestSchema } from '@/features/problems/api/problems-contracts'
import { registerNotesHandlers } from './notes-handlers'
import { createNotesEditScopes, notesEditOwner } from './notes-edit-scopes'
import { createSubmissionCaptureLeases } from './submission-capture-leases'
import {
  assessmentArchiveRequestDigest,
  createAssessmentArchiveService,
} from './assessment-archive-service'
import { notesRuntimeSchemas } from '@/features/notes/api/notes-contracts'
import { createNotesRepository } from '@/features/notes/data/notes-repository'
import {
  readSavedAiNoteSummaries,
  readSubmissionAssessmentSummaries,
} from '@/features/notes/data/saved-ai-note-summaries'
import { createNotesService } from '@/features/notes/server/notes-service'
import { getProblemContext } from '@/features/problems/server/problems-service'
import { createLocalIdbStore } from '@/platform/db/local-idb'
import { waitForPendingDbSnapshot } from '@/platform/db/instance'
import {
  configureMutationQueue,
  runInMutationQueue,
  runIdleMaintenanceBatch,
  runGatedMutationQueue,
  runConsistentRead,
  resumePendingLocalSave,
  isLocalSavePending,
  setPendingLocalSave,
  clearRecoveredMutationRetry,
  setRecoveredMutationRetry,
  takeRecoveredMutationRetry,
  localSaveError,
} from './mutation-queue'
import {
  generateLeetCodeImplementationRequestSchema,
  generateLeetCodeImplementationResponseSchema,
  implementationIdentity,
  cancelLeetCodeImplementationRequestSchema,
  cancelLeetCodeImplementationResponseSchema,
} from '@/features/leetcode-review-assistant/api/code-implementation-contracts'
import { generateLeetCodeImplementationInBackground } from '@/features/leetcode-review-assistant/server/implementation-runtime-service'
import { timeOverlayStartup } from '@/lib/performance/overlay-startup-timing'

import {
  analyticsSummaryRequestSchema,
  analyticsSummarySchema,
  backupPayloadRequestSchema,
  backupRequestSchema,
  backupResetRequestSchema,
  backupReplacementResultSchema,
  backupReplacementStateSchema,
  clearAiProviderSecretRequestSchema,
  devSmokeReportSchema,
  devSmokeRequestSchema,
  getAiProviderSecretPresenceRequestSchema,
  leetcodeProblemRemoteRuntimeRequestSchema,
  leetcodeSubmissionResultRemoteRuntimeRequestSchema,
  onMessage,
  openDashboardRequestSchema,
  pingRequestSchema,
  problemBulkUpdateResponseSchema,
  problemForEditResponseSchema,
  problemLibraryResponseSchema,
  problemsBulkDeleteRequestSchema,
  problemsBulkUpdateProblemsRequestSchema,
  problemsCreateProblemRequestSchema,
  problemsDeleteProblemRequestSchema,
  problemsGetLibraryRequestSchema,
  problemsGetProblemForEditRequestSchema,
  problemsUpdateProblemRequestSchema,
  problemsUpsertFromPageRequestSchema,
  queueRequestSchema,
  setAiProviderSecretRequestSchema,
  testAiConnectionRequestSchema,
  testAiConnectionResponseSchema,
  settingsCycleThemeModeRequestSchema,
  settingsRequestSchema,
  settingsToggleStudyModeRequestSchema,
  settingsUpdateRequestSchema,
  syncActionResultSchema,
  syncGithubGistRequestSchema,
  syncGithubTokenRequestSchema,
  syncPullLatestRequestSchema,
  syncPushLocalRequestSchema,
  syncRequestSchema,
  syncSetEnabledRequestSchema,
  syncStatusSchema,
  todayQueueSchema,
  trackForEditResponseSchema,
  tracksClearActiveTrackRequestSchema,
  tracksCreateTrackRequestSchema,
  tracksDeleteTrackRequestSchema,
  tracksGetTrackForEditRequestSchema,
  tracksGetWorkspaceRequestSchema,
  tracksNullResponseSchema,
  tracksRemoveProblemRequestSchema,
  tracksResetTrackProgressRequestSchema,
  tracksRequestSchema,
  tracksSetActiveTrackRequestSchema,
  tracksUpdateTrackRequestSchema,
  trackWorkspaceResponseSchema,
  type SerializedActiveTrack,
  type SerializedTodayQueue,
  type UiSurface,
} from '@/extension/messaging'
import { browser } from 'wxt/browser'
import {
  appShellDataSchema,
  appShellRequestSchema,
  type AppShellRequest,
} from '@/features/app-shell/api/app-shell-contracts'
import { getAppShellData } from '@/features/app-shell/server/app-shell-service'
import {
  settingsAppearanceRequestSchema,
  settingsAppearanceSchema,
} from '@/features/settings/api/appearance-contracts'
import { getAnalyticsSummary } from '@/features/analytics/server/analytics-service'
import {
  clearAiProviderSecret,
  getAiProviderSecretPresence,
  getAiHintConnectionStatus,
  loadActiveProviderArchiveStamp,
  loadActiveProviderConfig,
  setAiProviderSecret,
} from '@/features/genai/server/genai-settings-service'
import { testAiConnection } from '@/features/genai/server/genai-connection-service'
import { aiProviderSecretPresenceSchema } from '@/features/genai/domain'
import { generateJson, withAiDeadline } from '@/lib/ai'
import {
  hintConnectionRequestSchema,
  hintConnectionStatusSchema,
} from '@/features/genai/api/hint-connection-contracts'
import {
  readLeetCodeProblemContentInBackground,
  readLeetCodeProblemMetadataInBackground,
  readLeetCodeSubmissionResultInBackground,
  releaseLeetCodeSubmissionAttemptCache,
} from '@/features/leetcode-capture/server/leetcode-capture-service'
import {
  analysisIdentity,
  analyzeLeetCodeSubmissionRequestSchema,
  analyzeLeetCodeSubmissionResponseSchema,
  cancelLeetCodeAnalysisRequestSchema,
  cancelLeetCodeAnalysisResponseSchema,
} from '@/features/leetcode-review-assistant/api/code-analysis-contracts'
import {
  generateLeetCodeHintsRequestSchema,
  generateLeetCodeHintsResponseSchema,
  cancelLeetCodeHintsRequestSchema,
  cancelLeetCodeHintsResponseSchema,
} from '@/features/leetcode-review-assistant/api/code-hint-contracts'
import { generateLeetCodeHintsInBackground } from '@/features/leetcode-review-assistant/server/hint-runtime-service'
import { analyzeLeetCodeSubmissionInBackground } from '@/features/leetcode-review-assistant/server/analysis-runtime-service'
import {
  practiceDetailsRequestSchema,
  practicePreviewRequestSchema,
  practicePreviewResponseSchema,
  practiceReviewCommandResultSchema,
  practiceOverrideLastReviewResultRequestSchema,
  practiceResetScheduleRequestSchema,
  practiceSaveReviewResultRequestSchema,
  practiceSetSuspendedRequestSchema,
} from '@/features/practice/api/practice-contracts'
import {
  acceptedPracticeReviewCommandSchema,
  type AcceptedPracticeReviewCommand,
} from '@/features/practice/domain'
import { serializePracticeDetails } from '@/features/practice/api/practice-serializers'
import {
  getPracticeDetails,
  previewPracticeReview,
  executePracticeReviewCommand,
  setPracticeSuspended,
} from '@/features/practice/server/practice-service'
import {
  bulkUpdateProblems,
  createProblem,
  getProblemForEdit,
  getProblemLibrary,
  updateProblem,
  upsertProblemFromPage,
} from '@/features/problems/server/problems-service'
import type { QueueItem, TodayQueue } from '@/features/queue/domain'
import { getTodayQueue } from '@/features/queue/server/queue-service'
import type { UserSettings } from '@/features/settings/domain'
import {
  cycleThemeMode,
  getSettings,
  toggleStudyMode,
  updateSettings,
} from '@/features/settings/server/settings-service'
import {
  readSyncMetadata,
  writeSyncMetadata,
} from '@/features/sync/data/sync-metadata-store'
import {
  createBackgroundSyncService,
  markSyncLocalDataChanged,
  remoteReplacementMetadataSchema,
} from '@/features/sync/server/sync-service'
import { serializeActiveTrack as serializeActiveTrackContract } from '@/features/tracks/api/tracks-serializers'
import type { ActiveTrack } from '@/features/tracks/domain'
import {
  clearActiveTrack,
  createTrack,
  deleteTrack,
  getActiveTrack,
  getTrackForEdit,
  getWorkspace,
  removeTrackProblem,
  resetTrackProgress,
  setActiveTrack,
  updateTrack,
} from '@/features/tracks/server/tracks-service'
import { getDashboardUrl } from '@/platform/chrome/extension-pages'
import { flushDbSnapshot, type Db } from '@/platform/db'
import {
  createSnapshotIdbStore,
  type ReplacementContinuation,
} from '@/platform/db/snapshot-idb'
import { z } from 'zod'

import {
  analysisOwner,
  runOwnedImplementation,
  cancelOwnedImplementation,
  cancelOwnedAnalysis,
  cancelOwnedHints,
  runOwnedHints,
  runOwnedAnalysis,
} from './leetcode-analysis-operations'
import { broadcastCacheInvalidation } from './cache-invalidation-broadcaster'
import {
  computeNotificationDryRun,
  createDevSmokeService,
  readChromeStorageCapacity,
} from './dev-smoke-service'
import { registerImportHandlers } from './import-handlers'
import { createBackupReplacementCoordinator } from './backup-replacement'
import { createBackgroundInstallationErasure } from './installation-erasure'
import { readErasureMarker } from '@/platform/storage/installation-erasure-state'
import {
  eraseInstallationRequestSchema,
  installationErasureStateSchema,
  installationErasedResultSchema,
} from '@/features/backup/api/installation-erasure-contracts'
import {
  assertCanSenderCallExtensionMethod,
  assertHintProblemSender,
  assertNotesProblemSender,
} from './runtime-policy'
import {
  getBackgroundDb as getAppDb,
  verifyBackgroundReplacementAdoption,
  withBackgroundDb,
  withBackgroundDbLoader,
} from './app-db'
import { createAlarmScheduler } from './scheduler/alarm-scheduler'
import { createSyncAutoSync } from './sync-auto-sync'
import {
  createDueNotification,
  readDueNotificationState,
  writeDueNotificationState,
} from './due-notification'

const alarmScheduler = createAlarmScheduler()
let driveBackupStore: ReturnType<typeof createDriveBackupStore> | undefined
let driveBackupService: ReturnType<typeof createDriveBackupService> | undefined
let driveBackupJob: ReturnType<typeof createDriveBackupJob> | undefined

async function hasVerifiedDriveBackup() {
  // Any state read failure leaves the old automatic provider fail-closed.
  return (
    driveBackupStore
      ?.readState()
      .then((state) => state.firstVerifiedFileId !== null)
      .catch(() => true) ?? false
  )
}
let requestNotesMaintenance: (() => Promise<unknown>) | undefined
const replacementStore =
  typeof indexedDB === 'undefined'
    ? undefined
    : createSnapshotIdbStore(indexedDB)
const backupReplacement = createBackupReplacementCoordinator({
  ...(replacementStore ? { store: replacementStore } : {}),
  validatePrepared: (record) =>
    validatePendingReplacement(createLocalIdbStore(indexedDB), record).then(
      () => {},
    ),
  resumePrepared: (record) =>
    resumePendingReplacement(createLocalIdbStore(indexedDB), record),
  resumeAdoption: verifyBackgroundReplacementAdoption,
  resume: (record: ReplacementContinuation) => ({
    onDurable: () => broadcastDataManagementInvalidation('dashboard'),
    finishSyncMetadata: async () => {
      if (record.kind === 'gist-pull') {
        const patch = remoteReplacementMetadataSchema.parse(
          record.syncMetadataPatch,
        )
        const { autoSyncRetryAttempt, lastAutoSyncAt, ...required } = patch
        await writeSyncMetadata({
          ...required,
          ...(autoSyncRetryAttempt === undefined
            ? {}
            : { autoSyncRetryAttempt }),
          ...(lastAutoSyncAt === undefined ? {} : { lastAutoSyncAt }),
        })
      } else {
        await markSyncLocalDataChanged()
        hasPendingDirtyMarkRetry = false
        await scheduleAutoPushAfterMutationBestEffort()
      }
    },
  }),
})
configureMutationQueue({
  ready: () => backupReplacement.ready(),
  assertIdle: () => backupReplacement.assertIdle(),
  assertReadable: () => backupReplacement.assertReadable(),
  flush: flushDbSnapshot,
  waitForPendingCoreSave: waitForPendingDbSnapshot,
})
let clearPendingImportPersistence = () => {}
let hasPendingImportPersistence = () => false
const syncAutoSync = createSyncAutoSync({
  backupCapabilities: githubGistBackupCapabilities,
  hasVerifiedDriveBackup,
  scheduler: alarmScheduler,
  hasPendingDirtyMarkRetry: () => hasPendingDirtyMarkRetry,
  now: () => new Date(),
  readMetadata: readSyncMetadata,
  writeMetadata: (patch) =>
    runGatedMutationQueue(() => writeSyncMetadata(patch)),
  runSafePush: async (input) => {
    const { db } = await getAppDb()

    return parseSyncActionResult(
      await runQueuedSyncAction(db, (service) =>
        service.pushLocal({ ...input, automatic: true }),
      ),
    )
  },
  runCleanPullCheck: async () => {
    const { db } = await getAppDb()

    try {
      return parseSyncActionResult(
        await runQueuedSyncAction(db, (service) => service.checkRemoteOnOpen()),
      )
    } finally {
      try {
        await broadcastSyncInvalidation('dashboard')
      } catch {
        // Sync status refresh is best-effort after background open checks.
      }
    }
  },
})

const dueNotification = createDueNotification({
  now: () => new Date(),
  readSettings: () => withBackgroundDb(({ db }) => getSettings(db)),
  readQueueSummary: () =>
    withBackgroundDb(async ({ db }) => {
      const queue = await getTodayQueue(db, new Date())
      return { dueToday: queue.dueToday }
    }),
  readState: readDueNotificationState,
  writeState: writeDueNotificationState,
  notify: async (title, message) => {
    await browser.notifications.create('due-review-reminder', {
      type: 'basic',
      iconUrl: '/icon-128.png',
      title,
      message,
    })
  },
  checkAlarmScheduled: async (name) => {
    const alarm = await browser.alarms.get(name)
    return alarm !== undefined
  },
  scheduler: alarmScheduler,
})

export function registerBackgroundHandlers() {
  let installationErasure:
    | ReturnType<typeof createBackgroundInstallationErasure>
    | undefined
  const requireInstallationErasure = () => {
    installationErasure ??= createBackgroundInstallationErasure(async () => {
      await backupReplacement.ready()
      backupReplacement.assertIdle()
      await resumePendingLocalSave()
      await getAppDb()
      await flushDbSnapshot()
    })
    return installationErasure
  }
  const notesLocal =
    typeof indexedDB === 'undefined'
      ? undefined
      : createLocalIdbStore(indexedDB)
  const requireNotesLocal = () => {
    if (!notesLocal)
      throw new Error(uiMessage(msgLocalNotesStorageIsUnavailable))
    return notesLocal
  }
  driveBackupStore = notesLocal && createDriveBackupStore(notesLocal)
  if (
    notesLocal &&
    driveBackupStore &&
    typeof browser.runtime.getManifest === 'function' &&
    isDriveBackupConfigured()
  ) {
    const local = notesLocal
    const authorize = createDriveAuth({ createClient: createDriveClient })
    driveBackupService = createDriveBackupService({
      store: driveBackupStore,
      authorize: async (expectedAccountId) => {
        try {
          return await authorize(expectedAccountId)
        } catch (error) {
          if (error instanceof DriveAuthError)
            throw new DriveBackupError(
              error.code === 'account-changed'
                ? 'account-mismatch'
                : 'reconnect-required',
            )
          throw error
        }
      },
      readHead: () => local.readHead(),
      exportBackup: () =>
        runGatedMutationQueue(() => exportDurableFullBackup(local)),
      acknowledge: (revision, datasetToken) =>
        createSnapshotIdbStore(indexedDB).acknowledgeVerifiedRevision(
          revision,
          datasetToken,
        ),
      preview: (prepared, sourceIdentity) =>
        runGatedMutationQueue(async () => {
          await getAppDb()
          await flushDbSnapshot()
          const head = await local.readHead()
          if (!head) throw new DriveBackupError('local-storage')
          return persistFullBackupPreview(local, prepared, head.revision, {
            sourceIdentity,
          })
        }),
      validateRestore: (prepared, commandId, sourceIdentity) =>
        runGatedMutationQueue(() =>
          validatePreparedFullBackupConfirmation(local, prepared, commandId, {
            sourceIdentity,
          }),
        ),
      readRestoreDataset: async (commandId) => {
        const raw = await local.readRecord(replacementCommandKey(commandId))
        if (raw === undefined) return null
        const command = replacementCommandRecordSchema.parse(raw)
        if (
          command.kind !== 'restore' ||
          command.commandId !== commandId ||
          !command.datasetToken
        )
          throw new DriveBackupError('head-conflict')
        return command.datasetToken
      },
      restore: (prepared, intent, sourceIdentity) =>
        runInMutationQueue(async () => {
          await backupReplacement.ready()
          if (backupReplacement.getState().status !== 'idle') {
            const continuation = await replacementStore?.readContinuation()
            const pending = await replacementStore?.readPendingPreparation?.()
            if (
              continuation?.replacementId === intent.commandId ||
              pending?.descriptor.replacementId === intent.commandId
            )
              return backupReplacement.retry()
            backupReplacement.assertIdle()
          }
          await resumePendingLocalSave()
          const revision = await validatePreparedFullBackupConfirmation(
            local,
            prepared,
            intent.commandId,
            { sourceIdentity },
          )
          if (revision !== intent.expectedLocalRevision)
            throw new DriveBackupError('head-conflict')
          return backupReplacement.run({
            kind: 'restore',
            prepare: () =>
              prepareFullBackupReplacement(local, {
                prepared,
                commandId: intent.commandId,
                sourceIdentity,
                captureDatasetReceipt: true,
              }),
            onDurable: async () => {
              clearPendingImportPersistence()
              recoveredReviewRetry = null
              clearRecoveredMutationRetry()
              await broadcastDataManagementInvalidation('dashboard')
            },
            finishSyncMetadata: async () => {
              await markSyncLocalDataChanged()
              hasPendingDirtyMarkRetry = false
              await scheduleAutoPushAfterMutationBestEffort()
            },
          })
        }),
    })
    driveBackupJob = createDriveBackupJob({
      service: driveBackupService,
      scheduler: alarmScheduler,
      onRun: () => broadcastSyncInvalidation('dashboard'),
    })
    void driveBackupJob.repaired().catch(() => {})
  }
  registerDriveBackupHandlers({
    readService: () => driveBackupService,
    readHead: () => notesLocal?.readHead() ?? Promise.resolve(null),
    armWatchdog: () => driveBackupJob?.armWatchdog() ?? Promise.resolve(),
    repairAlarm: async () => {
      if (!driveBackupJob) return
      await driveBackupJob.repaired()
      await broadcastSyncInvalidation('dashboard')
    },
  })
  const ownerIsAbsent = createTransferOwnerInventory(
    typeof browser.runtime.getContexts === 'function'
      ? (filter) => browser.runtime.getContexts(filter)
      : undefined,
  )
  const maintenance = registerNotesMaintenance(alarmScheduler, () =>
    runIdleMaintenanceBatch(async () => {
      const local = requireNotesLocal()
      // Complete bounded spool batches before starting a new archive mark.
      // Startup/generic Retry saving owns settled-receipt reconciliation.
      if (
        (await local.readRecord(['notes-maintenance-progress'])) === undefined
      ) {
        const transfer = await collectBackupTransferTechnicalBatch(local, {
          ownerIsAbsent,
        })
        if (transfer.hasMore) return transfer
      }
      const result = await createNotesMaintenanceService({
        local,
      }).collectBatch()
      if (result.hasMore) return result
      return collectBackupTransferTechnicalBatch(local, { ownerIsAbsent })
    }),
  )
  requestNotesMaintenance = maintenance.request
  async function retryReplacementWithTransferReceipts() {
    const result = await backupReplacement.retry()
    if (notesLocal && backupReplacement.getState().status === 'idle')
      await reconcileCompletedBackupTransfers(notesLocal)
    return result
  }
  const acceptedProblemOperations = new Map<
    string,
    {
      fingerprint: string
      result: import('@/features/backup/api/backup-contracts').BackupReplacementResult
    }
  >()
  function runProblemDataReplacement(
    input: Omit<ProblemDataReplacementInput, 'commandId'> & {
      commandId?: string | undefined
    },
    surface: 'dashboard' | 'popup' | 'content-script',
  ) {
    if (!input.commandId)
      throw new Error(
        uiMessage(
          msgRefreshRequiredReloadCogniPaceBeforeResettingOrDeletingProblem,
        ),
      )
    const commandId = input.commandId
    const fingerprint = problemDataRequestFingerprint(input)
    return runInMutationQueue(async () => {
      await backupReplacement.ready()
      const completed = await requireNotesLocal().readRecord(
        replacementCommandKey(commandId),
      )
      if (completed !== undefined) {
        const command = replacementCommandRecordSchema.parse(completed)
        if (
          command.requestFingerprint !== fingerprint ||
          command.kind !== input.kind
        )
          throw new Error(
            uiMessage(msgProblemDataCommandIdentityConflictRefreshAndTryAgain),
          )
        const continuation = await replacementStore?.readContinuation()
        if (continuation?.replacementId === commandId)
          return backupReplacementResultSchema.parse(
            await backupReplacement.retry(),
          )
        return backupReplacementResultSchema.parse({
          status: 'durable',
          kind: input.kind,
          summary: null,
          syncMetadataPending: false,
        })
      }
      const accepted = acceptedProblemOperations.get(commandId)
      if (accepted) {
        if (accepted.fingerprint !== fingerprint)
          throw new Error(
            uiMessage(msgProblemDataCommandIdentityConflictRefreshAndTryAgain),
          )
        if (backupReplacement.getState().status !== 'idle') {
          accepted.result = backupReplacementResultSchema.parse(
            await backupReplacement.retry(),
          )
        } else {
          accepted.result = backupReplacementResultSchema.parse({
            status: 'durable',
            kind: input.kind,
            summary: null,
            syncMetadataPending: false,
          })
        }
        return accepted.result
      }
      backupReplacement.assertIdle()
      await resumePendingLocalSave()
      await getAppDb()
      await markSyncLocalDataChanged()
      hasPendingDirtyMarkRetry = false
      const result = backupReplacementResultSchema.parse(
        await backupReplacement.run({
          kind: input.kind,
          prepare: () =>
            prepareProblemDataReplacement(requireNotesLocal(), {
              ...input,
              commandId,
            }),
          onDurable: async () => {
            clearPendingImportPersistence()
            recoveredReviewRetry = null
            clearRecoveredMutationRetry()
            await broadcastDataManagementInvalidation(surface)
          },
          finishSyncMetadata: async () => {
            await markSyncLocalDataChanged()
            hasPendingDirtyMarkRetry = false
            await scheduleAutoPushAfterMutationBestEffort()
          },
        }),
      )
      acceptedProblemOperations.set(commandId, { fingerprint, result })
      return result
    })
  }
  const notesLeases = () => createNotesEditScopes(requireNotesLocal())
  async function getNotesService() {
    await getAppDb()
    return createNotesService(
      createNotesRepository(requireNotesLocal()),
      (slug) =>
        withBackgroundDb(
          async ({ db: current }) =>
            (await getProblemContext(current, slug)) !== null,
        ),
    )
  }
  async function getCaptureLeases() {
    const service = await getNotesService()
    return createSubmissionCaptureLeases(requireNotesLocal(), (slug) =>
      service.readScope(slug),
    )
  }
  const notes = registerNotesHandlers({
    getService: getNotesService,
    getCaptureLeases,
    readSubmissionAssessments: (slug, id) =>
      readSubmissionAssessmentSummaries(requireNotesLocal(), slug, id),
    readSavedAiSummaries: async (problemSlug) => {
      const service = await getNotesService()
      await service.readScope(problemSlug)
      return readSavedAiNoteSummaries(requireNotesLocal(), problemSlug)
    },
    getArchiveUsage: async () => {
      await getAppDb()
      const usage = await createNotesMaintenanceService({
        local: requireNotesLocal(),
      }).getArchiveUsage()
      let browserStorageEstimate: import('@/features/notes/api/notes-contracts').NotesResult<'notes.getArchiveUsage'>['browserStorageEstimate'] =
        null
      try {
        const estimate = await globalThis.navigator?.storage?.estimate?.()
        if (estimate)
          browserStorageEstimate = {
            ...(estimate.usage !== undefined
              ? { usageBytes: estimate.usage }
              : {}),
            ...(estimate.quota !== undefined
              ? { quotaBytes: estimate.quota }
              : {}),
          }
      } catch {
        /* Optional physical estimate unavailable. */
      }
      return { ...usage, browserStorageEstimate }
    },
    getLeases: notesLeases,
    runRead: runConsistentRead,
    runMutation: runGatedMutationQueue,
    // This check runs inside the same serialized callback as any legacy idle
    // technical side effects; relaxed read admission alone never permits writes.
    canMutate: () => {
      try {
        backupReplacement.assertIdle()
        return true
      } catch {
        return false
      }
    },
    emit: async (problemSlug, source, tags) => {
      const changesBackup = tags.some((tag) => tag === 'sync')
      if (changesBackup) await markSyncLocalDataChanged()
      await broadcastCacheInvalidation({
        reason: 'notes-updated',
        source,
        problemSlug,
        tags,
      })
      if (changesBackup) await scheduleAutoPushAfterMutationBestEffort()
    },
  })
  const assessmentArchive = createAssessmentArchiveService({
    getLocal: requireNotesLocal,
    runMutation: runGatedMutationQueue,
    readLease: async (owner, id) => (await getCaptureLeases()).read(owner, id),
    readScope: async (slug) => (await getNotesService()).readScope(slug),
    readSubmission: async (slug, id) =>
      (await getNotesService()).readSubmissionEntry(slug, id),
    readAssessment: async (slug, id) =>
      (await getNotesService()).readAssessment(slug, id),
    readConfigStamp: () =>
      withBackgroundDb(({ db }) => loadActiveProviderArchiveStamp(db)),
    attachAssessment: async (input) =>
      (await getNotesService()).attachAssessment(input),
    attachImplementation: async (input) =>
      (await getNotesService()).attachImplementation(input),
    readAssessmentPublication: async (input) =>
      (await getNotesService()).readAssessmentPublication(input),
    afterSaved: notes.drainPendingForContentScript,
  })
  onMessage('notes.retryAssessmentPublication', async ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.retryAssessmentPublication']
    const request = schema.request.parse(data)
    assertCanSenderCallExtensionMethod(
      'notes.retryAssessmentPublication',
      request.surface,
      sender,
    )
    assertNotesProblemSender(sender, request.problemSlug)
    return schema.result.parse(
      await assessmentArchive.retry(
        notesEditOwner(request.surface, sender),
        request,
      ),
    )
  })
  if (replacementStore) {
    void backupReplacement
      .ready()
      .then(() => {
        // Startup may settle committed bookkeeping, but prepublication resume
        // requires the existing authenticated generic Retry saving command.
        if (backupReplacement.getState().status === 'persistence-pending')
          return
        return runInMutationQueue(retryReplacementWithTransferReceipts)
      })
      .catch(() => {
        // Failed continuation or receipt bookkeeping stays recoverable on retry.
      })
  }
  syncAutoSync.registerJobs()
  void syncAutoSync.repairStartupAlarms()

  dueNotification.registerJobs()
  void dueNotification.handleStartup()

  const importHandlers = registerImportHandlers({
    runInMutationQueue: (work, retryPersistence) =>
      retryPersistence
        ? runInMutationQueue(async () => {
            backupReplacement.assertIdle()
            if (!hasPendingImportPersistence()) await resumePendingLocalSave()
            clearRecoveredMutationRetry()
            return work()
          })
        : runGatedMutationQueue(work),
    getDb: async () => (await getAppDb()).db,
    flush: flushDbSnapshot,
    onPersistencePending: (onDurable) => {
      setPendingLocalSave(onDurable)
    },
    retrySharedPendingPersistence: resumePendingLocalSave,
    markDirty: markSyncLocalDataChangedBestEffort,
    invalidate: async () =>
      broadcastCacheInvalidation({
        reason: 'problem-catalog-updated',
        source: 'dashboard',
        tags: ['problems', 'tracks', 'analytics'],
      }),
    scheduleSync: scheduleAutoPushAfterMutationBestEffort,
  })
  clearPendingImportPersistence = importHandlers.clearPendingPersistence
  hasPendingImportPersistence = importHandlers.hasPendingPersistence

  onMessage('runtime.ping', ({ data, sender }) => {
    const request = pingRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod('runtime.ping', request.surface, sender)
    return {
      ok: true,
      surface: request.surface,
      receivedAt: new Date().toISOString(),
    }
  })

  onMessage('app.getShellData', ({ data, sender }) => {
    const request = appShellRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'app.getShellData',
      getAppShellRuntimeSurface(request),
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      appShellDataSchema.parse(
        await timeOverlayStartup('worker.app-shell', () =>
          getAppShellData(db, request),
        ),
      ),
    )
  })

  onMessage('app.openDashboard', ({ data, sender }) => {
    const request = openDashboardRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'app.openDashboard',
      request.surface,
      sender,
    )
    const route = request.route
    const open = () =>
      browser.tabs.create({ url: getDashboardUrl(route) }).then(() => null)
    if (typeof route !== 'object') return open()

    assertNotesProblemSender(sender, route.problemSlug)
    return runConsistentRead(() =>
      withBackgroundDb(async ({ db }) => {
        if (!(await getProblemContext(db, route.problemSlug))) {
          throw new Error(uiMessage(msgProblemDoesNotExist))
        }
      }),
    ).then(open)
  })

  // Legacy object IPC is explicitly disabled by runtime policy. Internal
  // object helpers remain available only to trusted owners and service tests.
  onMessage('backup.exportFullBackup', ({ data, sender }) => {
    const request = backupRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'backup.exportFullBackup',
      request.surface,
      sender,
    )
    throw new Error(uiMessage(msgUseBoundedBackupTransferSessions))
  })
  onMessage('backup.validateFullBackup', ({ data, sender }) => {
    const request = backupPayloadRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'backup.validateFullBackup',
      request.surface,
      sender,
    )
    throw new Error(uiMessage(msgUseBoundedBackupTransferSessions))
  })
  onMessage('backup.restoreFullBackup', ({ data, sender }) => {
    const request = backupPayloadRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'backup.restoreFullBackup',
      request.surface,
      sender,
    )
    throw new Error(uiMessage(msgUseBoundedBackupTransferSessions))
  })
  onMessage('backup.beginTransfer', ({ data, sender }) => {
    const request = beginTransferRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'backup.beginTransfer',
      request.surface,
      sender,
    )
    const owner = backupTransferDocumentOwner(sender)
    const run =
      request.direction === 'export'
        ? runGatedMutationQueue
        : runInMutationQueue
    return run(async () =>
      transferSessionSchema
        .strip()
        .parse(await transferFor(owner).begin(owner, request)),
    )
  })
  onMessage('backup.appendTransferChunk', ({ data, sender }) => {
    const request = appendTransferChunkRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'backup.appendTransferChunk',
      request.surface,
      sender,
    )
    const owner = backupTransferDocumentOwner(sender)
    return runInMutationQueue(async () =>
      transferSessionSchema
        .strip()
        .parse(
          await transferFor(owner).append(
            owner,
            request,
            request.sequence,
            request.text,
          ),
        ),
    )
  })
  onMessage('backup.readTransferChunk', ({ data, sender }) => {
    const request = readTransferChunkRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'backup.readTransferChunk',
      request.surface,
      sender,
    )
    const owner = backupTransferDocumentOwner(sender)
    return runInMutationQueue(async () =>
      transferChunkSchema.parse(
        await transferFor(owner).read(owner, request, request.sequence),
      ),
    )
  })
  onMessage('backup.finishTransfer', ({ data, sender }) => {
    const request = finishTransferRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'backup.finishTransfer',
      request.surface,
      sender,
    )
    const owner = backupTransferDocumentOwner(sender)
    const run = request.confirmationToken
      ? runInMutationQueue
      : runGatedMutationQueue
    const transfer = transferFor(owner)
    return transfer
      .assertOwned(owner, request)
      .then(() =>
        run(async () =>
          finishTransferResultSchema.parse(
            await transfer.finish(owner, request, request),
          ),
        ),
      )
  })
  onMessage('backup.cancelTransfer', ({ data, sender }) => {
    const request = transferRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'backup.cancelTransfer',
      request.surface,
      sender,
    )
    const owner = backupTransferDocumentOwner(sender)
    return runInMutationQueue(() => transferFor(owner).cancel(owner, request))
  })

  onMessage('sync.getStatus', ({ data, sender }) => {
    const request = syncRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'sync.getStatus',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      syncStatusSchema.parse(await createSyncServiceForDb(db).getStatus()),
    )
  })

  onMessage('sync.validateGithubToken', ({ data, sender }) => {
    const request = syncGithubTokenRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'sync.validateGithubToken',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      parseSyncActionResult(
        await runQueuedSyncAction(db, (service) =>
          service.validateGithubToken(request.token),
        ),
      ),
    )
  })

  onMessage('sync.validateStoredGithubToken', ({ data, sender }) => {
    const request = syncRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'sync.validateStoredGithubToken',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      parseSyncActionResult(
        await runQueuedSyncAction(db, (service) =>
          service.validateStoredGithubToken(),
        ),
      ),
    )
  })

  onMessage('sync.saveGithubToken', ({ data, sender }) => {
    const request = syncGithubTokenRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'sync.saveGithubToken',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      parseSyncActionResult(
        await runQueuedSyncAction(db, (service) =>
          service.saveGithubToken(request.token),
        ),
      ),
    )
  })

  onMessage('sync.deleteGithubToken', ({ data, sender }) => {
    const request = syncRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'sync.deleteGithubToken',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) => {
      const result = parseSyncActionResult(
        await runQueuedSyncAction(db, (service) => service.deleteGithubToken()),
      )

      if (result.outcome === 'success') {
        await clearPendingAutomaticSyncBestEffort()
      }

      return result
    })
  })

  onMessage('sync.createGithubGist', ({ data, sender }) => {
    const request = syncRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'sync.createGithubGist',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) => {
      const result = parseSyncActionResult(
        await runQueuedSyncAction(db, (service) => service.createGithubGist()),
      )

      if (result.outcome === 'success') {
        await clearPendingAutomaticSyncBestEffort()
      }

      return result
    })
  })

  onMessage('sync.connectGithubGist', ({ data, sender }) => {
    const request = syncGithubGistRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'sync.connectGithubGist',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      parseSyncActionResult(
        await runQueuedSyncAction(db, (service) =>
          service.connectGithubGist(request.gistId),
        ),
      ),
    )
  })

  onMessage('sync.setEnabled', ({ data, sender }) => {
    const request = syncSetEnabledRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'sync.setEnabled',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) => {
      const result = parseSyncActionResult(
        await runQueuedSyncAction(db, (service) =>
          service.setEnabled(request.enabled),
        ),
      )

      if (!request.enabled && result.outcome === 'success') {
        await clearPendingAutomaticSyncBestEffort()
      }

      return result
    })
  })

  onMessage('sync.checkRemoteOnOpen', ({ data, sender }) => {
    const request = syncRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'sync.checkRemoteOnOpen',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      parseSyncActionResult(
        await runQueuedSyncAction(db, (service) => service.checkRemoteOnOpen()),
      ),
    )
  })

  onMessage('sync.requestOpenCheck', ({ data, sender }) => {
    const request = syncRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'sync.requestOpenCheck',
      request.surface,
      sender,
    )

    backupReplacement.assertIdle()

    void syncAutoSync.requestOpenCheckAfterSurfaceOpen().catch(() => {
      // Opening a UI surface must not fail when automatic sync scheduling fails.
    })

    return null
  })

  onMessage('sync.pullLatest', ({ data, sender }) => {
    const request = syncPullLatestRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'sync.pullLatest',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) => {
      const result = parseSyncActionResult(
        await runQueuedSyncAction(db, (service) =>
          service.pullLatest({
            confirmLocalOverwrite: request.confirmLocalOverwrite,
            ...(request.confirmationToken
              ? { confirmationToken: request.confirmationToken }
              : {}),
          }),
        ),
      )

      if (result.outcome === 'success') {
        await clearPendingAutomaticSyncBestEffort()
      }

      return result
    })
  })

  onMessage('sync.pushLocal', ({ data, sender }) => {
    const request = syncPushLocalRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'sync.pushLocal',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) => {
      const result = parseSyncActionResult(
        await runQueuedSyncAction(db, (service) =>
          service.pushLocal({
            confirmRemoteOverwrite: request.confirmRemoteOverwrite,
            ...(request.confirmInitialUploadTo
              ? { confirmInitialUploadTo: request.confirmInitialUploadTo }
              : {}),
          }),
        ),
      )

      if (result.outcome === 'success') {
        await clearPendingAutomaticSyncBestEffort()
      }

      return result
    })
  })

  function transferFor(owner: string) {
    return createBackupTransferService({
      local: requireNotesLocal(),
      currentRevision: async () =>
        (await requireNotesLocal().readHead())?.revision ?? 0,
      exportSnapshot: async (consume) => {
        const snapshot = await exportDurableFullBackup(requireNotesLocal())
        await consume(snapshot.backup, snapshot.revision)
      },
      preview: (backup, sessionId) =>
        createFullBackupPreview(requireNotesLocal(), backup, {
          sourceIdentity: JSON.stringify([
            'dashboard-transfer',
            owner,
            sessionId,
          ]),
        }),
      restore: async (backup, confirmationToken, sessionId) => {
        const sourceIdentity = JSON.stringify([
          'dashboard-transfer',
          owner,
          sessionId,
        ])
        await backupReplacement.ready()
        const local = requireNotesLocal()
        const prepared = await validateFullBackupConfirmation(
          local,
          backup,
          confirmationToken,
          { sourceIdentity },
        )
        const commandId = confirmationToken
        const completed = await local.readRecord(
          replacementCommandKey(commandId),
        )
        if (completed !== undefined) {
          const continuation = await replacementStore?.readContinuation()
          return backupReplacementResultSchema.parse(
            continuation?.replacementId === commandId
              ? await backupReplacement.retry()
              : {
                  status: 'durable',
                  kind: 'restore',
                  summary: prepared.summary,
                  syncMetadataPending: false,
                },
          )
        }
        backupReplacement.assertIdle()
        await resumePendingLocalSave()
        await markSyncLocalDataChanged()
        hasPendingDirtyMarkRetry = false
        return backupReplacementResultSchema.parse(
          await backupReplacement.run({
            kind: 'restore',
            prepare: () =>
              prepareFullBackupReplacement(local, { prepared, commandId }),
            onDurable: async () => {
              clearPendingImportPersistence()
              recoveredReviewRetry = null
              clearRecoveredMutationRetry()
              await broadcastDataManagementInvalidation('dashboard')
            },
            finishSyncMetadata: async () => {
              await markSyncLocalDataChanged()
              hasPendingDirtyMarkRetry = false
              await scheduleAutoPushAfterMutationBestEffort()
            },
          }),
        )
      },
    })
  }

  onMessage('backup.resetLocalData', ({ data, sender }) => {
    const request = backupResetRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'backup.resetLocalData',
      request.surface,
      sender,
    )
    return runProblemDataReplacement(
      { kind: 'reset', problemSlugs: [], commandId: request.commandId },
      request.surface,
    )
  })

  onMessage('backup.getInstallationErasureState', ({ data, sender }) => {
    const request = backupRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'backup.getInstallationErasureState',
      request.surface,
      sender,
    )
    return readErasureMarker(chrome.storage.local).then((marker) =>
      installationErasureStateSchema.parse({ pending: marker !== null }),
    )
  })

  onMessage('backup.eraseInstallation', ({ data, sender }) => {
    const request = eraseInstallationRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'backup.eraseInstallation',
      request.surface,
      sender,
    )
    return requireInstallationErasure()
      .erase(request.commandId)
      .then((result) => installationErasedResultSchema.parse(result))
  })

  onMessage('backup.getPendingReplacement', ({ data, sender }) => {
    const request = backupRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'backup.getPendingReplacement',
      request.surface,
      sender,
    )
    return backupReplacement
      .ready()
      .then(() =>
        backupReplacementStateSchema.parse(backupReplacement.getState()),
      )
  })

  onMessage('backup.retryPendingReplacement', ({ data, sender }) => {
    const request = backupRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'backup.retryPendingReplacement',
      request.surface,
      sender,
    )
    return runInMutationQueue(async () => {
      await backupReplacement.ready()
      await resumePendingLocalSave()
      clearRecoveredMutationRetry()
      return backupReplacementResultSchema.parse(
        await retryReplacementWithTransferReceipts(),
      )
    })
  })

  onMessage('problems.upsertFromPage', ({ data, sender }) => {
    const request = problemsUpsertFromPageRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'problems.upsertFromPage',
      request.surface,
      sender,
    )
    return timeOverlayStartup('worker.upsert', () =>
      runDbMutation(
        (db) => upsertProblemFromPage(db, request),
        (problem) =>
          broadcastProblemCatalogInvalidation({
            problemSlug: problem.slug,
            source: request.surface,
          }),
        { retryKey: mutationRetryKey('problems.upsertFromPage', request) },
      ),
    )
  })

  onMessage('problems.getLibrary', ({ data, sender }) => {
    const request = problemsGetLibraryRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'problems.getLibrary',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      problemLibraryResponseSchema.parse(await getProblemLibrary(db, request)),
    )
  })

  onMessage('problems.getProblemForEdit', ({ data, sender }) => {
    const request = problemsGetProblemForEditRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'problems.getProblemForEdit',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      problemForEditResponseSchema.parse(await getProblemForEdit(db, request)),
    )
  })

  onMessage('problems.createProblem', ({ data, sender }) => {
    const request = problemsCreateProblemRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'problems.createProblem',
      request.surface,
      sender,
    )
    return runDbMutation(
      async (db) =>
        problemForEditResponseSchema.parse(await createProblem(db, request)),
      (problemForEdit) =>
        broadcastProblemCatalogInvalidation({
          problemSlug: problemForEdit.problem.slug,
          source: request.surface,
        }),
      { retryKey: mutationRetryKey('problems.createProblem', request) },
    )
  })

  onMessage('problems.updateProblem', ({ data, sender }) => {
    const request = problemsUpdateProblemRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'problems.updateProblem',
      request.surface,
      sender,
    )
    return runDbMutation(
      async (db) =>
        problemForEditResponseSchema.parse(await updateProblem(db, request)),
      (problemForEdit) =>
        broadcastProblemCatalogInvalidation({
          problemSlug: problemForEdit.problem.slug,
          source: request.surface,
        }),
      { retryKey: mutationRetryKey('problems.updateProblem', request) },
    )
  })

  onMessage('problems.resetProblemData', ({ data, sender }) => {
    const request = problemsResetProblemDataRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'problems.resetProblemData',
      request.surface,
      sender,
    )
    return runProblemDataReplacement(
      {
        kind: 'problem-reset',
        problemSlugs: request.problemSlugs,
        commandId: request.commandId,
      },
      request.surface,
    )
  })

  onMessage('problems.deleteProblem', ({ data, sender }) => {
    const request = problemsDeleteProblemRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'problems.deleteProblem',
      request.surface,
      sender,
    )
    return runProblemDataReplacement(
      {
        kind: 'problem-delete',
        problemSlugs: [request.problemSlug],
        commandId: request.commandId,
      },
      request.surface,
    )
  })

  onMessage('problems.bulkUpdateProblems', ({ data, sender }) => {
    const request = problemsBulkUpdateProblemsRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'problems.bulkUpdateProblems',
      request.surface,
      sender,
    )
    return runDbMutation(
      async (db) =>
        problemBulkUpdateResponseSchema.parse(
          await bulkUpdateProblems(db, request),
        ),
      () =>
        broadcastProblemCatalogInvalidation({
          problemSlug: readSingleChangedProblemSlug(request.problemSlugs),
          source: request.surface,
        }),
      { retryKey: mutationRetryKey('problems.bulkUpdateProblems', request) },
    )
  })

  onMessage('problems.bulkDelete', ({ data, sender }) => {
    const request = problemsBulkDeleteRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'problems.bulkDelete',
      request.surface,
      sender,
    )
    return runProblemDataReplacement(
      {
        kind: 'problem-delete',
        problemSlugs: request.problemSlugs,
        commandId: request.commandId,
      },
      request.surface,
    )
  })

  onMessage('practice.getDetails', ({ data, sender }) => {
    const request = practiceDetailsRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'practice.getDetails',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) => {
      const details = await getPracticeDetails(db, request.problemSlug, {
        ...(request.at ? { now: new Date(request.at) } : {}),
      })

      return serializePracticeDetails(details)
    })
  })

  onMessage('practice.previewReview', ({ data, sender }) => {
    const request = practicePreviewRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'practice.previewReview',
      request.surface,
      sender,
    )
    const { surface: _surface, ...input } = request
    void _surface
    return runGatedMutationQueue(async () => {
      const { db } = await getAppDb()
      return practicePreviewResponseSchema.parse(
        await previewPracticeReview(db, input),
      )
    })
  })

  onMessage('practice.saveReviewResult', ({ data, sender }) => {
    const request = practiceSaveReviewResultRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'practice.saveReviewResult',
      request.surface,
      sender,
    )
    const { surface, ...command } = request
    return runPracticeReviewCommand(
      acceptedPracticeReviewCommandSchema.parse({
        ...command,
        operation: 'save',
      }),
      surface,
    )
  })

  onMessage('practice.overrideLastReviewResult', ({ data, sender }) => {
    const request = practiceOverrideLastReviewResultRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'practice.overrideLastReviewResult',
      request.surface,
      sender,
    )
    const { surface, ...command } = request
    return runPracticeReviewCommand(
      acceptedPracticeReviewCommandSchema.parse({
        ...command,
        operation: 'update',
      }),
      surface,
    )
  })

  onMessage('practice.setSuspended', ({ data, sender }) => {
    const request = practiceSetSuspendedRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'practice.setSuspended',
      request.surface,
      sender,
    )
    return runDbMutation(
      async (db) => {
        const details = await setPracticeSuspended(db, {
          problemSlug: request.problemSlug,
          suspended: request.suspended,
        })

        return serializePracticeDetails(details)
      },
      () =>
        broadcastPracticeInvalidation({
          problemSlug: request.problemSlug,
          source: request.surface,
        }),
      { retryKey: mutationRetryKey('practice.setSuspended', request) },
    )
  })

  onMessage('practice.resetSchedule', ({ data, sender }) => {
    const request = practiceResetScheduleRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'practice.resetSchedule',
      request.surface,
      sender,
    )
    return runProblemDataReplacement(
      {
        kind: 'problem-reset',
        problemSlugs: [request.problemSlug],
        commandId: request.commandId,
      },
      request.surface,
    )
  })

  onMessage('analytics.getSummary', ({ data, sender }) => {
    const request = analyticsSummaryRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'analytics.getSummary',
      request.surface,
      sender,
    )

    return withBackgroundDb(async ({ db }) => {
      const summaryOptions = request.at
        ? {
            range: request.range,
            now: new Date(request.at),
            timeZone: request.timeZone,
          }
        : { range: request.range, timeZone: request.timeZone }
      const summary = await getAnalyticsSummary(db, summaryOptions)

      return analyticsSummarySchema.parse({
        ...summary,
        observedRatingQuality: {
          value: summary.lowSample ? null : summary.observedRatingQuality,
          sampleSize: summary.observedRatingSampleSize,
          lowSample: summary.lowSample,
        },
      })
    })
  })

  onMessage('devSmoke.run', ({ data, sender }) => {
    const request = devSmokeRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod('devSmoke.run', request.surface, sender)

    return withBackgroundDb(async ({ db }) => {
      const smoke = createDevSmokeService({
        now: () => new Date(),
        readAnalyticsSummary: () =>
          runGatedMutationQueue(() => getAnalyticsSummary(db)),
        readQueueSummary: () =>
          runGatedMutationQueue(async () => {
            const queue = await getTodayQueue(db, new Date())

            return {
              dueToday: queue.dueToday,
              newAvailable: queue.newAvailable,
              queueLoad: queue.queueLoad,
              recommendationReason: queue.recommendationReason,
            }
          }),
        readGenAiConfig: () =>
          runGatedMutationQueue(async () => {
            const settings = await getSettings(db)
            const ai = settings.aiAssessment
            const secretPresence = await getAiProviderSecretPresence()
            const hasConfiguredModel = ai.model.trim() !== ''

            if (!ai.enabled || !hasConfiguredModel) {
              return {
                enabled: false,
                provider: ai.provider,
                model: hasConfiguredModel ? ai.model : 'not-configured',
                hasSecret: secretPresence[ai.provider],
              }
            }

            return {
              enabled: true,
              provider: ai.provider,
              model: ai.model,
              hasSecret: secretPresence[ai.provider],
            }
          }),
        runNotificationDryRun: () =>
          runGatedMutationQueue(() => runNotificationSmokeDryRun(db)),
        runLiveGenAi: () => runLiveGenAiSmoke(),
        readCapacityStorage: () =>
          runGatedMutationQueue(() =>
            readChromeStorageCapacity(chrome.storage.local),
          ),
      })

      return devSmokeReportSchema.parse(
        await smoke.run({
          ...(request.runLiveGenAi !== undefined
            ? { runLiveGenAi: request.runLiveGenAi }
            : {}),
          ...(request.includeCapacity !== undefined
            ? { includeCapacity: request.includeCapacity }
            : {}),
        }),
      )
    })
  })

  onMessage('queue.getTodayQueue', ({ data, sender }) => {
    const request = queueRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'queue.getTodayQueue',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      serializeTodayQueue(
        await getTodayQueue(
          db,
          request.at ? new Date(request.at) : undefined,
          request.intent,
        ),
        request,
      ),
    )
  })

  onMessage('tracks.getActiveTrack', ({ data, sender }) => {
    const request = tracksRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'tracks.getActiveTrack',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      serializeActiveTrack(await getActiveTrack(db)),
    )
  })

  onMessage('tracks.getWorkspace', ({ data, sender }) => {
    const request = tracksGetWorkspaceRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'tracks.getWorkspace',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      trackWorkspaceResponseSchema.parse(await getWorkspace(db, request)),
    )
  })

  onMessage('tracks.getTrackForEdit', ({ data, sender }) => {
    const request = tracksGetTrackForEditRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'tracks.getTrackForEdit',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) =>
      trackForEditResponseSchema.parse(await getTrackForEdit(db, request)),
    )
  })

  onMessage('tracks.setActiveTrack', ({ data, sender }) => {
    const request = tracksSetActiveTrackRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'tracks.setActiveTrack',
      request.surface,
      sender,
    )
    return runDbMutation(
      async (db) => {
        await setActiveTrack(db, request)

        return tracksNullResponseSchema.parse(null)
      },
      () =>
        broadcastTracksInvalidation({
          source: request.surface,
          tags: ['tracks'],
        }),
      { retryKey: mutationRetryKey('tracks.setActiveTrack', request) },
    )
  })

  onMessage('tracks.clearActiveTrack', ({ data, sender }) => {
    const request = tracksClearActiveTrackRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'tracks.clearActiveTrack',
      request.surface,
      sender,
    )
    return runDbMutation(
      async (db) => {
        await clearActiveTrack(db, request)

        return tracksNullResponseSchema.parse(null)
      },
      () =>
        broadcastTracksInvalidation({
          source: request.surface,
          tags: ['tracks'],
        }),
      { retryKey: mutationRetryKey('tracks.clearActiveTrack', request) },
    )
  })

  onMessage('tracks.createTrack', ({ data, sender }) => {
    const request = tracksCreateTrackRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'tracks.createTrack',
      request.surface,
      sender,
    )
    return runDbMutation(
      async (db) =>
        trackForEditResponseSchema.parse(await createTrack(db, request)),
      () =>
        broadcastTracksInvalidation({
          source: request.surface,
          tags: ['tracks', 'problems'],
        }),
      { retryKey: mutationRetryKey('tracks.createTrack', request) },
    )
  })

  onMessage('tracks.updateTrack', ({ data, sender }) => {
    const request = tracksUpdateTrackRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'tracks.updateTrack',
      request.surface,
      sender,
    )
    return runDbMutation(
      async (db) =>
        trackForEditResponseSchema.parse(await updateTrack(db, request)),
      () =>
        broadcastTracksInvalidation({
          source: request.surface,
          tags: ['tracks', 'problems'],
        }),
      { retryKey: mutationRetryKey('tracks.updateTrack', request) },
    )
  })

  onMessage('tracks.removeProblem', ({ data, sender }) => {
    const request = tracksRemoveProblemRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'tracks.removeProblem',
      request.surface,
      sender,
    )
    return runDbMutation(
      async (db) => {
        await removeTrackProblem(db, request)
        return tracksNullResponseSchema.parse(null)
      },
      () =>
        broadcastTracksInvalidation({
          source: request.surface,
          tags: ['tracks', 'problems'],
        }),
      { retryKey: mutationRetryKey('tracks.removeProblem', request) },
    )
  })

  onMessage('tracks.deleteTrack', ({ data, sender }) => {
    const request = tracksDeleteTrackRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'tracks.deleteTrack',
      request.surface,
      sender,
    )
    return runDbMutation(
      async (db) => {
        await deleteTrack(db, request)

        return tracksNullResponseSchema.parse(null)
      },
      () =>
        broadcastTracksInvalidation({
          source: request.surface,
          tags: ['tracks', 'problems'],
        }),
      { retryKey: mutationRetryKey('tracks.deleteTrack', request) },
    )
  })

  onMessage('tracks.resetTrackProgress', ({ data, sender }) => {
    const request = tracksResetTrackProgressRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'tracks.resetTrackProgress',
      request.surface,
      sender,
    )
    return runDbMutation(
      async (db) => {
        await resetTrackProgress(db, request)

        return tracksNullResponseSchema.parse(null)
      },
      () =>
        broadcastTracksInvalidation({
          source: request.surface,
          tags: ['tracks', 'problems'],
        }),
      { retryKey: mutationRetryKey('tracks.resetTrackProgress', request) },
    )
  })

  onMessage('settings.getAppearance', ({ data, sender }) => {
    const request = settingsAppearanceRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'settings.getAppearance',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) => {
      const settings = await getSettings(db)
      return settingsAppearanceSchema.parse({
        themeMode: settings.appearance.themeMode,
      })
    })
  })

  onMessage('settings.getSettings', ({ data, sender }) => {
    const request = settingsRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'settings.getSettings',
      request.surface,
      sender,
    )
    return withBackgroundDb(async ({ db }) => {
      const settings = await getSettings(db)
      return settings satisfies UserSettings
    })
  })

  onMessage('settings.updateSettings', ({ data, sender }) => {
    const request = settingsUpdateRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'settings.updateSettings',
      request.surface,
      sender,
    )
    return runSettingsMutation(
      mutationRetryKey('settings.updateSettings', request),
      request.surface,
      (db) => updateSettings(db, request.patch),
      request.patch.aiAssessment !== undefined,
    )
  })

  onMessage('settings.toggleStudyMode', ({ data, sender }) => {
    const request = settingsToggleStudyModeRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'settings.toggleStudyMode',
      request.surface,
      sender,
    )
    return runSettingsMutation(
      mutationRetryKey('settings.toggleStudyMode', request),
      request.surface,
      (db) => toggleStudyMode(db),
    ).then(() => null)
  })

  onMessage('settings.cycleThemeMode', ({ data, sender }) => {
    const request = settingsCycleThemeModeRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'settings.cycleThemeMode',
      request.surface,
      sender,
    )
    return runSettingsMutation(
      mutationRetryKey('settings.cycleThemeMode', request),
      request.surface,
      (db) => cycleThemeMode(db),
    ).then(() => null)
  })

  onMessage('genai.getAiProviderSecretPresence', ({ data, sender }) => {
    const request = getAiProviderSecretPresenceRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'genai.getAiProviderSecretPresence',
      request.surface,
      sender,
    )
    return getAiProviderSecretPresence()
      .then((presence) => aiProviderSecretPresenceSchema.parse(presence))
      .catch(() => {
        throw new Error(uiMessage(msgSavedAIKeysCouldNotBeLoadedPleaseRetry))
      })
  })

  onMessage('genai.setAiProviderSecret', ({ data, sender }) => {
    const request = setAiProviderSecretRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'genai.setAiProviderSecret',
      request.surface,
      sender,
    )
    return setAiProviderSecret(request.provider, request.secret, async () => {
      await broadcastCacheInvalidation({
        reason: 'genai-updated',
        source: request.surface,
        tags: ['genai'],
        hintProvider: request.provider,
      })
    })
      .then((presence) => aiProviderSecretPresenceSchema.parse(presence))
      .catch(() => {
        throw new Error(uiMessage(msgTheAIKeySaveCouldNotBeCompletedPlease))
      })
  })

  onMessage('genai.clearAiProviderSecret', ({ data, sender }) => {
    const request = clearAiProviderSecretRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'genai.clearAiProviderSecret',
      request.surface,
      sender,
    )
    return clearAiProviderSecret(request.provider, async () => {
      await broadcastCacheInvalidation({
        reason: 'genai-updated',
        source: request.surface,
        tags: ['genai'],
        hintProvider: request.provider,
      })
    })
      .then((presence) => aiProviderSecretPresenceSchema.parse(presence))
      .catch(() => {
        throw new Error(uiMessage(msgTheAIKeyRemovalCouldNotBeCompletedPlease))
      })
  })

  onMessage('genai.testConnection', ({ data, sender }) => {
    const request = testAiConnectionRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'genai.testConnection',
      request.surface,
      sender,
    )
    return withBackgroundDbLoader((loadDb) =>
      testAiConnection(request, loadDb),
    ).then((result) => testAiConnectionResponseSchema.parse(result))
  })

  onMessage('genai.getHintConnection', ({ data, sender }) => {
    const request = hintConnectionRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'genai.getHintConnection',
      request.surface,
      sender,
    )
    return withAiDeadline({ timeoutMs: 20_000 }, async (signal) => {
      return withBackgroundDb(async ({ db }) => {
        signal.throwIfAborted()
        const status = await getAiHintConnectionStatus(db)
        signal.throwIfAborted()
        return hintConnectionStatusSchema.parse(status)
      })
    }).catch(() => {
      throw new Error(
        uiMessage(msgSavedAIConnectionCouldNotBeLoadedPleaseRetry),
      )
    })
  })

  onMessage('genai.generateLeetCodeHints', ({ data, sender }) => {
    const request = generateLeetCodeHintsRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'genai.generateLeetCodeHints',
      request.surface,
      sender,
    )
    assertHintProblemSender(sender, request.problem)
    return runOwnedHints(
      analysisOwner(sender),
      request.requestId,
      request.connectionProvider,
      async (signal) =>
        generateLeetCodeHintsResponseSchema.parse(
          await withBackgroundDbLoader((loadDb) =>
            generateLeetCodeHintsInBackground(request, loadDb, signal),
          ),
        ),
    )
  })

  onMessage('genai.cancelLeetCodeHints', ({ data, sender }) => {
    const request = cancelLeetCodeHintsRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'genai.cancelLeetCodeHints',
      request.surface,
      sender,
    )
    return cancelLeetCodeHintsResponseSchema.parse({
      requestId: request.requestId,
      cancelled: cancelOwnedHints(analysisOwner(sender), request.requestId),
    })
  })

  onMessage('genai.generateLeetCodeImplementation', ({ data, sender }) => {
    const request = generateLeetCodeImplementationRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'genai.generateLeetCodeImplementation',
      request.surface,
      sender,
    )
    assertHintProblemSender(sender, {
      host: request.host,
      slug: request.assessment.problemSlug,
    })
    const owner = analysisOwner(sender)
    const generate = async (signal: AbortSignal) =>
      generateLeetCodeImplementationResponseSchema.parse(
        await withBackgroundDbLoader((loadDb) =>
          generateLeetCodeImplementationInBackground(request, loadDb, signal),
        ),
      )
    const source = request.assessment.archiveSource
    const assessmentId = request.archiveAssessmentId
    if (!source || !assessmentId)
      return runOwnedImplementation(owner, request.requestId, generate)

    const document = notesEditOwner(request.surface, sender)
    return assessmentArchiveRequestDigest(request).then((requestDigest) =>
      runOwnedImplementation(
        owner,
        request.requestId,
        async (signal) => {
          const issue = await assessmentArchive.issue(
            {
              kind: 'implementation',
              owner: document,
              source,
              assessmentId,
              request,
            },
            signal,
          )
          if (
            issue.status === 'replayed' &&
            issue.artifact.kind === 'implementation'
          ) {
            return generateLeetCodeImplementationResponseSchema.parse({
              status: 'ready',
              ...implementationIdentity(request),
              report: issue.artifact.report,
              providerMetadata: issue.artifact.providerMetadata,
              archive: issue.archive,
            })
          }
          if (issue.status === 'blocked' || issue.status === 'replayed') {
            return generateLeetCodeImplementationResponseSchema.parse({
              status: 'error',
              ...implementationIdentity(request),
              code: 'invalid-output',
              message: uiMessage(
                msgThePreviousSuggestedCodeRequestCouldNotBeRecovered,
              ),
            })
          }
          const response = await generate(signal)
          if (response.status !== 'ready' || response.report.status !== 'ready')
            return response
          const archive =
            issue.status === 'issued'
              ? await assessmentArchive.publish(
                  issue.operation,
                  {
                    kind: 'implementation',
                    report: response.report,
                    providerMetadata: response.providerMetadata,
                  },
                  signal,
                )
              : issue.archive
          return generateLeetCodeImplementationResponseSchema.parse({
            ...response,
            archive,
          })
        },
        requestDigest,
      ),
    )
  })
  onMessage('genai.cancelLeetCodeImplementation', ({ data, sender }) => {
    const request = cancelLeetCodeImplementationRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'genai.cancelLeetCodeImplementation',
      request.surface,
      sender,
    )
    return cancelLeetCodeImplementationResponseSchema.parse({
      requestId: request.requestId,
      cancelled: cancelOwnedImplementation(
        analysisOwner(sender),
        request.requestId,
      ),
    })
  })

  onMessage('genai.analyzeLeetCodeSubmission', ({ data, sender }) => {
    const request = analyzeLeetCodeSubmissionRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'genai.analyzeLeetCodeSubmission',
      request.surface,
      sender,
    )
    const owner = analysisOwner(sender)
    const generate = async (signal: AbortSignal) =>
      analyzeLeetCodeSubmissionResponseSchema.parse(
        await withBackgroundDbLoader((loadDb) =>
          analyzeLeetCodeSubmissionInBackground(request, loadDb, signal),
        ),
      )
    const source = request.archiveSource
    if (!source) return runOwnedAnalysis(owner, request.requestId, generate)

    assertNotesProblemSender(sender, request.problemSlug)
    const document = notesEditOwner(request.surface, sender)
    return assessmentArchiveRequestDigest(request).then((requestDigest) =>
      runOwnedAnalysis(
        owner,
        request.requestId,
        async (signal) => {
          const issue = await assessmentArchive.issue(
            {
              kind: 'assessment',
              owner: document,
              source,
              request,
            },
            signal,
          )
          if (
            issue.status === 'replayed' &&
            issue.artifact.kind === 'assessment'
          ) {
            return analyzeLeetCodeSubmissionResponseSchema.parse({
              status: 'ready',
              ...analysisIdentity(request),
              report: issue.artifact.report,
              providerMetadata: issue.artifact.providerMetadata,
              archive: issue.archive,
            })
          }
          if (issue.status === 'blocked' || issue.status === 'replayed') {
            return analyzeLeetCodeSubmissionResponseSchema.parse({
              status: 'error',
              ...analysisIdentity(request),
              code: 'invalid-output',
              message: uiMessage(
                msgThePreviousAssessmentRequestCouldNotBeRecoveredRetry,
              ),
            })
          }
          const response = await generate(signal)
          if (response.status !== 'ready') return response
          const archive =
            issue.status === 'issued'
              ? await assessmentArchive.publish(
                  issue.operation,
                  {
                    kind: 'assessment',
                    report: response.report,
                    providerMetadata: response.providerMetadata,
                  },
                  signal,
                )
              : issue.archive
          return analyzeLeetCodeSubmissionResponseSchema.parse({
            ...response,
            archive,
          })
        },
        requestDigest,
      ),
    )
  })

  onMessage('genai.cancelLeetCodeAnalysis', ({ data, sender }) => {
    const request = cancelLeetCodeAnalysisRequestSchema.parse(data)
    assertCanSenderCallExtensionMethod(
      'genai.cancelLeetCodeAnalysis',
      request.surface,
      sender,
    )
    const owner = analysisOwner(sender)
    return cancelLeetCodeAnalysisResponseSchema.parse({
      requestId: request.requestId,
      cancelled: cancelOwnedAnalysis(owner, request.requestId),
    })
  })

  onMessage('leetcode.readProblemMetadata', ({ data, sender }) => {
    const request = leetcodeProblemRemoteRuntimeRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'leetcode.readProblemMetadata',
      request.surface,
      sender,
    )
    return timeOverlayStartup('worker.metadata', () =>
      readLeetCodeProblemMetadataInBackground(request),
    )
  })

  onMessage('leetcode.readProblemContent', ({ data, sender }) => {
    const request = leetcodeProblemRemoteRuntimeRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'leetcode.readProblemContent',
      request.surface,
      sender,
    )
    return readLeetCodeProblemContentInBackground(request)
  })

  onMessage('leetcode.readSubmissionResult', ({ data, sender }) => {
    const request =
      leetcodeSubmissionResultRemoteRuntimeRequestSchema.parse(data)

    assertCanSenderCallExtensionMethod(
      'leetcode.readSubmissionResult',
      request.surface,
      sender,
    )
    if (!request.captureLeaseId)
      return readLeetCodeSubmissionResultInBackground(request)
    assertNotesProblemSender(sender, request.location.slug)
    assertHintProblemSender(sender, request.location)
    return notes
      .archivePoll(
        notesEditOwner(request.surface, sender),
        request,
        readLeetCodeSubmissionResultInBackground,
      )
      .then((response) => {
        if (response.archive?.status === 'saved')
          releaseLeetCodeSubmissionAttemptCache(request)
        return response
      })
  })
}

const genAiLiveSmokeSchema = z.object({
  ok: z.literal(true),
})

async function runNotificationSmokeDryRun(db: Db) {
  const now = new Date()
  const [settings, queue, state] = await Promise.all([
    getSettings(db),
    getTodayQueue(db, now),
    readDueNotificationState(),
  ])

  return computeNotificationDryRun({
    now,
    reminders: settings.reminders,
    dueToday: queue.dueToday,
    lastNotifiedDate: state.lastNotifiedDate,
  })
}

async function runLiveGenAiSmoke() {
  const config = await runGatedMutationQueue(() =>
    withBackgroundDb(({ db }) => loadActiveProviderConfig(db)),
  )

  if (!config) {
    return {
      status: 'skip' as const,
      detail: 'Live GenAI skipped because no active provider config exists.',
    }
  }

  const result = await generateJson({
    ...config,
    prompt: {
      system:
        'Return compact JSON for a CogniPace developer smoke test. No prose.',
      user: 'Return {"ok":true}.',
    },
    schema: genAiLiveSmokeSchema,
    temperature: 0,
    timeoutMs: 10_000,
  })

  if (result.status === 'success') {
    return {
      status: 'pass' as const,
      detail: `Provider ${config.provider} responded for model ${config.model}.`,
      latencyMs: result.providerMetadata.durationMs,
    }
  }

  return {
    status:
      result.code === 'rate-limit' ||
      result.code === 'network' ||
      result.code === 'timeout'
        ? ('warn' as const)
        : ('fail' as const),
    detail: `Provider ${config.provider} returned ${result.code}: ${result.message}`,
    latencyMs: result.providerMetadata.durationMs,
  }
}

async function runSettingsMutation(
  retryKey: string,
  source: 'popup' | 'dashboard',
  writeSettings: (db: Db) => Promise<UserSettings>,
  affectsGenAi = false,
) {
  let prev: UserSettings | undefined
  return runDbMutation(
    async (db) => {
      prev = await getSettings(db)
      return writeSettings(db)
    },
    async (next) => {
      await broadcastCacheInvalidation({
        reason: 'settings-updated',
        source,
        tags: affectsGenAi ? ['settings', 'genai'] : ['settings'],
        ...(affectsGenAi
          ? {
              hintConnectionChanged:
                prev === undefined ||
                prev.aiAssessment.provider !== next.aiAssessment.provider ||
                prev.aiAssessment.model.trim() !==
                  next.aiAssessment.model.trim(),
            }
          : {}),
      })
      if (prev !== undefined) {
        try {
          await dueNotification.onSettingsChanged(prev, next)
        } catch {
          // Notification rescheduling must not fail settings mutations.
        }
      }
    },
    { retryKey },
  )
}

function createSyncServiceForDb(db: Db) {
  return createSyncServiceForDbInQueue(db, false)
}

function createSyncServiceForDbInQueue(db: Db, isInsideMutationQueue: boolean) {
  return createBackgroundSyncService(
    db,
    async () => {
      await broadcastDataManagementInvalidation('dashboard')
    },
    {
      withDb: (work) => withBackgroundDb(({ db: current }) => work(current)),
      hasVerifiedDriveBackup,
      canReadRawGist: () =>
        browser.permissions
          .contains({ origins: [rawGistOrigin] })
          .catch(() => false),
      acknowledgeVerifiedRevision: (revision) =>
        createSnapshotIdbStore(indexedDB).acknowledgeVerifiedRevision(revision),
      exportFullBackup: () => {
        const work = () =>
          exportDurableFullBackup(createLocalIdbStore(indexedDB))
        return isInsideMutationQueue ? work() : runGatedMutationQueue(work)
      },
      previewRemoteRestore: (input, sourceIdentity) =>
        createFullBackupPreview(createLocalIdbStore(indexedDB), input, {
          kind: 'gist-pull',
          sourceIdentity,
        }),
      reconcileRemoteRestore: async (confirmationToken) => {
        const local = createLocalIdbStore(indexedDB)
        const raw = await local.readRecord(
          replacementCommandKey(confirmationToken),
        )
        if (raw === undefined) return null
        const command = replacementCommandRecordSchema.parse(raw)
        if (command.kind !== 'gist-pull')
          throw new Error(
            uiMessage(
              msgGistRestoreConfirmationIdentityConflictsReviewAFreshPreview,
            ),
          )
        const continuation = await replacementStore?.readContinuation()
        return continuation?.replacementId === confirmationToken
          ? backupReplacement.retry()
          : {
              status: 'durable',
              kind: 'gist-pull',
              summary: null,
              syncMetadataPending: false,
            }
      },
      runFullBackupReplacement: async (prepared, continuations, context) => {
        const local = createLocalIdbStore(indexedDB)
        if (context?.confirmationToken) {
          prepared = await validateFullBackupConfirmation(
            local,
            context.sourceInput,
            context.confirmationToken,
            { kind: 'gist-pull', sourceIdentity: context.sourceIdentity },
          )
        }
        return backupReplacement.run({
          kind: 'gist-pull',
          prepare: () =>
            context?.confirmationToken
              ? prepareFullBackupReplacement(local, {
                  prepared,
                  commandId: context.confirmationToken,
                  kind: 'gist-pull',
                  sourceIdentity: context.sourceIdentity,
                })
              : prepareGistFullBackupReplacement(
                  local,
                  prepared,
                  context?.sourceIdentity,
                ),
          ...continuations,
          onDurable: async () => {
            clearPendingImportPersistence()
            recoveredReviewRetry = null
            clearRecoveredMutationRetry()
            await continuations.onDurable()
          },
        })
      },
      runRemoteRestore: (work, context) =>
        runRemoteRestoreInMutationQueue(work, isInsideMutationQueue, context),
      runReplacement: () =>
        Promise.reject(
          new Error(
            uiMessage(msgFullBackupRestoresRequireDetachedPairPreparation),
          ),
        ),
    },
  )
}

type BackgroundSyncService = ReturnType<typeof createBackgroundSyncService>

function runQueuedSyncAction<T>(
  db: Db,
  action: (service: BackgroundSyncService) => Promise<T>,
) {
  return runGatedMutationQueue(async () => {
    const dirtyMarkReady = await retryPendingDirtyMark()

    if (!dirtyMarkReady) {
      throw new Error(uiMessage(msgLocalDataChangedButSyncMetadataCouldNotBe))
    }

    return action(createSyncServiceForDbInQueue(db, true))
  })
}

function parseSyncActionResult(result: unknown) {
  return syncActionResultSchema.parse(result)
}

type DbMutationSyncMode = 'mark-dirty' | 'none'

let hasPendingDirtyMarkRetry = false
let recoveredReviewRetry: {
  key: string
  result: ReturnType<typeof practiceReviewCommandResultSchema.parse>
} | null = null

function runPracticeReviewCommand(
  command: AcceptedPracticeReviewCommand,
  source: UiSurface,
) {
  return runGatedMutationQueue(async () => {
    const key = JSON.stringify([command, source])
    if (recoveredReviewRetry?.key === key) {
      const saved = recoveredReviewRetry.result
      recoveredReviewRetry = null
      return saved
    }
    recoveredReviewRetry = null
    const { db } = await getAppDb()
    const result = practiceReviewCommandResultSchema.parse(
      await executePracticeReviewCommand(db, command),
    )
    if (result.status === 'conflict') return result
    // Persist the overwrite guard before a published review can outlive this worker.
    await markSyncLocalDataChangedBestEffort()
    const afterDurable = async () => {
      await broadcastPracticeInvalidation({
        problemSlug: command.problemSlug,
        source,
      })
      await scheduleAutoPushAfterMutationBestEffort()
    }
    try {
      await flushDbSnapshot()
    } catch {
      hasPendingDirtyMarkRetry = true
      setPendingLocalSave(async () => {
        await afterDurable()
        recoveredReviewRetry = { key, result }
      })
      return practiceReviewCommandResultSchema.parse({
        ...result,
        status: 'persistence-pending',
      })
    }
    await afterDurable()
    return practiceReviewCommandResultSchema.parse(result)
  })
}

function runDbMutation<T>(
  write: (db: Db) => Promise<T>,
  afterFlush: ((result: T) => unknown) | undefined,
  options: { retryKey: string; syncMode?: DbMutationSyncMode },
) {
  const syncMode = options.syncMode ?? 'mark-dirty'
  return runGatedMutationQueue(async () => {
    const recovered = takeRecoveredMutationRetry<T>(options.retryKey)
    if (recovered) return recovered.result
    const { db } = await getAppDb()
    const result = await write(db)

    if (syncMode === 'mark-dirty') {
      await markSyncLocalDataChangedBestEffort()
    }

    const afterDurable = async () => {
      await afterFlush?.(result)
      if (syncMode === 'mark-dirty') {
        await scheduleAutoPushAfterMutationBestEffort()
      }
    }
    try {
      await timeOverlayStartup('worker.snapshot-publish', () =>
        flushDbSnapshot(),
      )
    } catch (error) {
      setPendingLocalSave(async () => {
        await afterDurable()
        setRecoveredMutationRetry(options.retryKey, result)
      })
      throw new Error(localSaveError, { cause: error })
    }
    await afterDurable()

    return result
  }, options.retryKey)
}

function mutationRetryKey(method: string, request: unknown) {
  return JSON.stringify([method, request])
}

async function scheduleAutoPushAfterMutationBestEffort() {
  // Some callers hold the DB mutation gate. Drive jobs use that gate when
  // extracting a snapshot, so the durable-change notification cannot await it.
  void driveBackupJob
    ?.changed()
    .then(() => broadcastSyncInvalidation('dashboard'))
    .catch(() => {})
  try {
    await syncAutoSync.scheduleAutoPushAfterMutation()
  } catch {
    // Local saves already succeeded; automatic sync scheduling must not fail them.
  }
}

async function clearPendingAutomaticSyncBestEffort() {
  try {
    await syncAutoSync.clearPendingAutomaticSync()
  } catch {
    // Manual sync already succeeded; alarm cleanup should not change its result.
  }
}

async function markSyncLocalDataChangedBestEffort() {
  try {
    await markSyncLocalDataChanged()
    hasPendingDirtyMarkRetry = false
  } catch {
    hasPendingDirtyMarkRetry = true
    // Local data is already written; sync metadata failure must not fail saves.
  }
}

async function retryPendingDirtyMark() {
  if (!hasPendingDirtyMarkRetry) {
    return true
  }

  try {
    if (isLocalSavePending()) await resumePendingLocalSave()
    else await flushDbSnapshot()
    await markSyncLocalDataChanged()
    hasPendingDirtyMarkRetry = false
    return true
  } catch {
    return false
  }
}

function runRemoteRestoreInMutationQueue<T>(
  work: () => Promise<T>,
  isInsideMutationQueue: boolean,
  context: { confirmLocalOverwrite?: boolean } = {},
) {
  const guardedWork = async () => {
    backupReplacement.assertIdle()
    const metadata = await readSyncMetadata()

    if (metadata.dirtySinceLastSync && context.confirmLocalOverwrite !== true) {
      throw new Error(
        uiMessage(msgSyncConflictDetectedLocalDataChangedBeforeRemoteData),
      )
    }

    return work()
  }

  if (isInsideMutationQueue) {
    return guardedWork()
  }

  return runGatedMutationQueue(guardedWork)
}

function readSingleChangedProblemSlug(problemSlugs: readonly string[]) {
  return problemSlugs.length === 1 ? problemSlugs[0] : undefined
}

function broadcastProblemCatalogInvalidation(input: {
  archive?: boolean
  problemSlug?: string | undefined
  source: UiSurface
}) {
  return broadcastCacheInvalidation({
    ...(input.problemSlug ? { problemSlug: input.problemSlug } : {}),
    reason: 'problem-catalog-updated',
    source: input.source,
    tags: input.archive ? ['problems', 'notes', 'submissions'] : ['problems'],
  })
}

function broadcastPracticeInvalidation(input: {
  problemSlug: string
  source: UiSurface
}) {
  return broadcastCacheInvalidation({
    problemSlug: input.problemSlug,
    reason: 'practice-updated',
    source: input.source,
    tags: ['practice'],
  })
}

function broadcastTracksInvalidation(input: {
  source: UiSurface
  tags?: Parameters<typeof broadcastCacheInvalidation>[0]['tags']
}) {
  return broadcastCacheInvalidation({
    reason: 'tracks-updated',
    source: input.source,
    tags: input.tags ?? ['tracks'],
  })
}

function broadcastSyncInvalidation(source: 'dashboard') {
  return broadcastCacheInvalidation({
    reason: 'sync-updated',
    source,
    tags: ['sync'],
  })
}

function broadcastDataManagementInvalidation(
  source: 'dashboard' | 'popup' | 'content-script',
) {
  // Best effort only: cleanup scheduling cannot fail durable saves/notifications.
  void requestNotesMaintenance?.().catch(() => undefined)
  return broadcastCacheInvalidation({
    hintConnectionReset: true,
    reason: 'problem-catalog-updated',
    source,
    tags: [
      'settings',
      'genai',
      'problems',
      'notes',
      'submissions',
      'practice',
      'queue',
      'tracks',
      'app-shell',
    ],
  })
}

function serializeTodayQueue(
  queue: TodayQueue,
  request: {
    surface: 'popup' | 'dashboard'
    intent: 'automatic' | 'extra-practice'
  },
): SerializedTodayQueue {
  const serializeItem = (item: QueueItem) => ({
    problemSlug: item.problemSlug,
    title: item.title,
    difficulty: item.difficulty,
    isPremium: item.isPremium,
  })

  return todayQueueSchema.parse({
    generatedAt: queue.generatedAt.toISOString(),
    items: queue.items
      .slice(
        0,
        request.intent === 'extra-practice'
          ? 1
          : request.surface === 'popup'
            ? 3
            : 5,
      )
      .map(serializeItem),
    topRecommendation: queue.topRecommendation
      ? serializeItem(queue.topRecommendation)
      : null,
  })
}

export function getAppShellRuntimeSurface(
  request: AppShellRequest,
): 'popup' | 'dashboard' | 'content-script' {
  return request.surface === 'overlay' ? 'content-script' : request.surface
}

export function serializeActiveTrack(
  activeTrack: ActiveTrack | null,
): SerializedActiveTrack {
  return serializeActiveTrackContract(activeTrack)
}
