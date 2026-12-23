import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import {
  splitUtf8Text,
  transferDigest,
  type TransferSession,
} from '@/features/backup/api/backup-transfer-contracts'
import type { LocalIdbStore } from '@/platform/db/local-store-types'
let transferLocalOverride: LocalIdbStore | undefined
import { createElement } from 'react'
import { act, fireEvent, render, screen, cleanup } from '@testing-library/react'
import { GitHubSyncPanel } from '@/features/sync/components/github-sync-panel'
import { createFrozenV6BackupFixture } from '@/features/backup/testing/backup-v6-fixture'
import type {
  BackupFile,
  BackupSummary,
} from '@/features/backup/api/backup-contracts'
import type { PreparedBackupRestore } from '@/features/backup/domain/backup-preflight'
import {
  makeNotesArchive,
  makeNotesPayload,
} from '@/features/notes/testing/notes-fixtures'
import { assertArchiveReferences } from '@/features/notes/domain/archive-validation'
import { backupRestorePreviewSchema } from '@/features/backup/api/backup-contracts'
import { emptyNotesArchive } from '@/features/notes/domain/archive-validation'
import { implementationIdentity } from '@/features/leetcode-review-assistant/api/code-implementation-contracts'
import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'

import {
  activeTrackSchema,
  backupFileSchema,
  devSmokeReportSchema,
  queueRequestSchema,
  syncActionResultSchema,
  syncStatusSchema,
  trackForEditResponseSchema,
  tracksClearActiveTrackRequestSchema,
  tracksCreateTrackRequestSchema,
  tracksDeleteTrackRequestSchema,
  tracksGetTrackForEditRequestSchema,
  tracksGetWorkspaceRequestSchema,
  tracksRemoveProblemRequestSchema,
  tracksResetTrackProgressRequestSchema,
  tracksSetActiveTrackRequestSchema,
  tracksUpdateTrackRequestSchema,
  trackWorkspaceResponseSchema,
  todayQueueSchema,
} from '@/extension/messaging'
import {
  analysisIdentity,
  type AnalyzeLeetCodeSubmissionResponse,
} from '@/features/leetcode-review-assistant/api/code-analysis-contracts'
import {
  makeAnalysisRequest,
  makeValidFeedback,
} from '@/features/leetcode-review-assistant/testing/code-analysis-fixtures'
import { AiDeadlineError, withAiDeadline } from '@/lib/ai/operation'
import {
  abortLeetCodeAnalyses,
  abortLeetCodeHints,
} from './leetcode-analysis-operations'
import { generateLeetCodeHintsRequestSchema } from '@/features/leetcode-review-assistant/api/code-hint-contracts'
import type { PopupAppShellData } from '@/features/app-shell/api/app-shell-contracts'
import {
  backupSchemaVersion,
  createBackupSummary,
  parseBackupFileForCurrentApp,
} from '@/features/backup/api/backup-contracts'
import { analyticsSummarySchema } from '@/features/analytics/api/analytics-contracts'
import { defaultUserSettings } from '@/features/settings/domain'
import { practiceReviewCommandResultSchema } from '@/features/practice/api/practice-contracts'
import type { ActiveTrack } from '@/features/tracks/domain'
import {
  createSerializedPracticeDetails,
  createSerializedPracticeDisplaySummary,
} from '@/testing/practice-fixtures'
import { createSerializedAnalyticsSummary } from '@/testing/analytics-fixtures'
import { buildAnalyticsTimeFrame } from '@/features/analytics/domain/analytics-time'
import {
  createProblemForEditResponse,
  createProblemLibraryResponse,
} from '@/testing/problem-fixtures'
import {
  createTrackForEditResponse,
  createTrackWorkspaceResponse,
} from '@/testing/track-fixtures'

import {
  registerBackgroundHandlers,
  serializeActiveTrack,
} from './register-handlers'

function createReadyHistoricalReadiness() {
  const historicalReadiness =
    createSerializedAnalyticsSummary().historicalReadiness

  return {
    ...historicalReadiness,
    requested: {
      ...historicalReadiness.requested,
      ready: true,
      failingReasons: [],
    },
    recommendedRange: null,
  }
}

const backgroundMocks = vi.hoisted(() => {
  const handlers = new Map<
    string,
    (message: { data: unknown; sender: unknown }) => unknown
  >()
  const db = { kind: 'test-db' }
  let syncAutoSyncDeps: unknown
  const alarmScheduler = {
    clear: vi.fn(),
    register: vi.fn(),
    repairStartupAlarms: vi.fn(),
    schedule: vi.fn(),
  }
  const syncAutoSync = {
    clearPendingAutomaticSync: vi.fn(),
    registerJobs: vi.fn(),
    requestOpenCheckAfterSurfaceOpen: vi.fn(),
    repairStartupAlarms: vi.fn(),
    runAutoPush: vi.fn(),
    runCleanPullCheck: vi.fn(),
    scheduleAutoPushAfterMutation: vi.fn(),
  }
  const dueNotification = {
    handleStartup: vi.fn(),
    onSettingsChanged: vi.fn(),
    registerJobs: vi.fn(),
    runDailyCheck: vi.fn(),
  }

  return {
    db,
    handlers,
    assertCanSenderCallExtensionMethod: vi.fn(),
    backupExportFullBackup: vi.fn(),
    backupResetLocalData: vi.fn(),
    prepareProblemDataReplacement: vi.fn(),
    backupRestoreFullBackup: vi.fn(),
    backupPrepareFullBackupRestore: vi.fn(),
    backupValidateFullBackup: vi.fn(),
    broadcastCacheInvalidation: vi.fn(),
    getAnalyticsSummary: vi.fn(),
    previewContentImport: vi.fn(),
    applyContentImport: vi.fn(),
    getTodayQueue: vi.fn(),
    flushDbSnapshot: vi.fn(),
    getActiveTrack: vi.fn(),
    getAppDb: vi.fn(),
    getAppShellData: vi.fn(),
    getProblemLibrary: vi.fn(),
    createProblem: vi.fn(),
    deleteProblem: vi.fn(),
    bulkDeleteProblems: vi.fn(),
    createTrack: vi.fn(),
    clearActiveTrack: vi.fn(),
    deleteTrack: vi.fn(),
    bulkUpdateProblems: vi.fn(),
    getPracticeDetails: vi.fn(),
    previewPracticeReview: vi.fn(),
    executePracticeReviewCommand: vi.fn(),
    getTrackForEdit: vi.fn(),
    getWorkspace: vi.fn(),
    recordActiveTrackProblemCompletion: vi.fn(),
    overrideLastReviewResultWithTrackProgress: vi.fn(),
    overrideLastReviewResult: vi.fn(),
    resetPracticeSchedule: vi.fn(),
    removeTrackProblem: vi.fn(),
    resetTrackProgress: vi.fn(),
    saveReviewResultWithTrackProgress: vi.fn(),
    saveReviewResult: vi.fn(),
    setPracticeSuspended: vi.fn(),
    setActiveTrack: vi.fn(),
    getSettings: vi.fn(),
    getAiProviderSecretPresence: vi.fn(),
    getAiHintConnectionStatus: vi.fn(),
    generateLeetCodeHintsInBackground: vi.fn(),
    generateLeetCodeImplementationInBackground:
      vi.fn<
        (typeof import('@/features/leetcode-review-assistant/server/implementation-runtime-service'))['generateLeetCodeImplementationInBackground']
      >(),
    setAiProviderSecret: vi.fn(),
    clearAiProviderSecret: vi.fn(),
    loadActiveProviderConfig: vi.fn(),
    generateJson: vi.fn(),
    testAiConnection: vi.fn(),
    analyzeLeetCodeSubmissionInBackground:
      vi.fn<
        (typeof import('@/features/leetcode-review-assistant/server/analysis-runtime-service'))['analyzeLeetCodeSubmissionInBackground']
      >(),
    cycleThemeMode: vi.fn(),
    toggleStudyMode: vi.fn(),
    tabsCreate: vi.fn(),
    updateTrack: vi.fn(),
    onMessage: vi.fn(
      (
        method: string,
        handler: (message: { data: unknown; sender: unknown }) => unknown,
      ) => {
        handlers.set(method, handler)

        return () => undefined
      },
    ),
    updateSettings: vi.fn(),
    createBackgroundSyncService: vi.fn(),
    createAlarmScheduler: vi.fn(() => alarmScheduler),
    createSyncAutoSync: vi.fn((deps: unknown) => {
      syncAutoSyncDeps = deps

      return syncAutoSync
    }),
    readLatestSyncAutoSyncDeps: () => syncAutoSyncDeps,
    createDueNotification: vi.fn(() => dueNotification),
    readDueNotificationState: vi.fn(),
    writeDueNotificationState: vi.fn(),
    dueNotification,
    markSyncLocalDataChanged: vi.fn(),
    readSyncMetadata: vi.fn(),
    writeSyncMetadata: vi.fn(),
    readLeetCodeProblemContentInBackground: vi.fn(),
    readLeetCodeSubmissionResultInBackground: vi.fn(),
    releaseLeetCodeSubmissionAttemptCache: vi.fn(),
    alarmScheduler,
    syncAutoSync,
    syncService: {
      checkRemoteOnOpen: vi.fn(),
      connectGithubGist: vi.fn(),
      createGithubGist: vi.fn(),
      deleteGithubToken: vi.fn(),
      getStatus: vi.fn(),
      pullLatest: vi.fn(),
      pushLocal: vi.fn(),
      saveGithubToken: vi.fn(),
      setEnabled: vi.fn(),
      validateGithubToken: vi.fn(),
      validateStoredGithubToken: vi.fn(),
    },
  }
})
const extensionSender = {
  id: 'extension-id',
  documentId: 'dashboard-document',
  url: 'chrome-extension://extension-id/dashboard.html',
}

vi.mock('@/extension/messaging', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/extension/messaging')>()

  return {
    ...actual,
    onMessage: backgroundMocks.onMessage,
  }
})

// Handler tests isolate the already integration-tested detached pair owner.
vi.mock('./full-backup-service', () => ({
  exportDurableFullBackup: async () => ({
    backup: (await backgroundMocks.backupExportFullBackup(
      backgroundMocks.db,
    )) as BackupFile,
    revision: 1,
  }),
  createFullBackupPreview: async (_local: unknown, input: unknown) => ({
    ...((await backgroundMocks.backupValidateFullBackup(
      input,
    )) as BackupSummary),
    confirmationToken: 'a3e4bc9c-f233-4abc-b00c-026758671151',
    sourceSchemaVersion: (input as { schemaVersion: number }).schemaVersion,
    archiveAbsent: (input as { schemaVersion: number }).schemaVersion < 7,
    removesCurrentArchive:
      (input as { schemaVersion: number }).schemaVersion < 7,
  }),
  validateFullBackupConfirmation: (_local: unknown, input: unknown) =>
    Promise.resolve(
      backgroundMocks.backupPrepareFullBackupRestore(
        input,
      ) as PreparedBackupRestore,
    ),
  prepareGistFullBackupReplacement: async (
    _local: unknown,
    prepared: PreparedBackupRestore,
  ) => ({
    replacementId: 'gist-fixture',
    summary: (await backgroundMocks.backupRestoreFullBackup(
      backgroundMocks.db,
      prepared,
    )) as BackupSummary,
    publish: () => backgroundMocks.flushDbSnapshot() as Promise<void>,
    adopt: async () => {},
  }),
  prepareFullBackupReplacement: async (
    _local: unknown,
    input: { prepared: PreparedBackupRestore; commandId: string },
  ) => ({
    replacementId: input.commandId,
    summary: (await backgroundMocks.backupRestoreFullBackup(
      backgroundMocks.db,
      input.prepared,
    )) as BackupSummary,
    publish: () => backgroundMocks.flushDbSnapshot() as Promise<void>,
    adopt: async () => {},
  }),
}))

vi.mock('./problem-data-service', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./problem-data-service')>()),
  prepareProblemDataReplacement: backgroundMocks.prepareProblemDataReplacement,
}))
vi.mock('@/platform/db/local-idb', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/platform/db/local-idb')>()),
  createLocalIdbStore: () =>
    transferLocalOverride ?? { readRecord: () => Promise.resolve(undefined) },
}))

vi.mock('wxt/browser', () => ({
  browser: {
    runtime: {
      getURL: (path: string) => `chrome-extension://extension-id${path}`,
    },
    tabs: {
      create: backgroundMocks.tabsCreate,
    },
  },
}))

vi.mock('@/features/app-shell/server/app-shell-service', () => ({
  getAppShellData: backgroundMocks.getAppShellData,
}))

vi.mock('@/features/analytics/server/analytics-service', () => ({
  getAnalyticsSummary: backgroundMocks.getAnalyticsSummary,
}))

vi.mock('@/features/imports/server/import-service', () => ({
  applyContentImport: backgroundMocks.applyContentImport,
  previewContentImport: backgroundMocks.previewContentImport,
}))

vi.mock('@/features/queue/server/queue-service', () => ({
  getTodayQueue: backgroundMocks.getTodayQueue,
}))

vi.mock('@/features/genai/server/genai-settings-service', () => ({
  getAiProviderSecretPresence: backgroundMocks.getAiProviderSecretPresence,
  getAiHintConnectionStatus: backgroundMocks.getAiHintConnectionStatus,
  setAiProviderSecret: backgroundMocks.setAiProviderSecret,
  clearAiProviderSecret: backgroundMocks.clearAiProviderSecret,
  loadActiveProviderConfig: backgroundMocks.loadActiveProviderConfig,
}))

vi.mock('@/features/genai/server/genai-connection-service', () => ({
  testAiConnection: backgroundMocks.testAiConnection,
}))

vi.mock('@/lib/ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/ai')>()),
  generateJson: backgroundMocks.generateJson,
}))

vi.mock('@/features/backup/server/backup-service', () => ({
  exportFullBackup: backgroundMocks.backupExportFullBackup,
  resetLocalData: backgroundMocks.backupResetLocalData,
  restorePreparedFullBackup: backgroundMocks.backupRestoreFullBackup,
  prepareFullBackupRestore: backgroundMocks.backupPrepareFullBackupRestore,
  validateFullBackup: backgroundMocks.backupValidateFullBackup,
}))

vi.mock(
  '@/features/practice/server/practice-service',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('@/features/practice/server/practice-service')
      >()

    return {
      ...actual,
      getPracticeDetails: backgroundMocks.getPracticeDetails,
      previewPracticeReview: backgroundMocks.previewPracticeReview,
      executePracticeReviewCommand:
        backgroundMocks.executePracticeReviewCommand,
      overrideLastReviewResultWithTrackProgress:
        backgroundMocks.overrideLastReviewResultWithTrackProgress,
      overrideLastReviewResult: backgroundMocks.overrideLastReviewResult,
      resetPracticeSchedule: backgroundMocks.resetPracticeSchedule,
      saveReviewResultWithTrackProgress:
        backgroundMocks.saveReviewResultWithTrackProgress,
      saveReviewResult: backgroundMocks.saveReviewResult,
      setPracticeSuspended: backgroundMocks.setPracticeSuspended,
    }
  },
)

vi.mock(
  '@/features/problems/server/problems-service',
  async (importOriginal) => {
    const actual =
      await importOriginal<
        typeof import('@/features/problems/server/problems-service')
      >()

    return {
      ...actual,
      getProblemLibrary: backgroundMocks.getProblemLibrary,
      createProblem: backgroundMocks.createProblem,
      deleteProblem: backgroundMocks.deleteProblem,
      bulkDeleteProblems: backgroundMocks.bulkDeleteProblems,
      bulkUpdateProblems: backgroundMocks.bulkUpdateProblems,
    }
  },
)

vi.mock('@/features/tracks/server/tracks-service', () => ({
  createTrack: backgroundMocks.createTrack,
  deleteTrack: backgroundMocks.deleteTrack,
  getActiveTrack: backgroundMocks.getActiveTrack,
  getTrackForEdit: backgroundMocks.getTrackForEdit,
  getWorkspace: backgroundMocks.getWorkspace,
  recordActiveTrackProblemCompletion:
    backgroundMocks.recordActiveTrackProblemCompletion,
  removeTrackProblem: backgroundMocks.removeTrackProblem,
  resetTrackProgress: backgroundMocks.resetTrackProgress,
  setActiveTrack: backgroundMocks.setActiveTrack,
  clearActiveTrack: backgroundMocks.clearActiveTrack,
  updateTrack: backgroundMocks.updateTrack,
}))

vi.mock('@/features/settings/server/settings-service', () => ({
  cycleThemeMode: backgroundMocks.cycleThemeMode,
  getSettings: backgroundMocks.getSettings,
  toggleStudyMode: backgroundMocks.toggleStudyMode,
  updateSettings: backgroundMocks.updateSettings,
}))

vi.mock('@/features/sync/server/sync-service', () => ({
  createBackgroundSyncService: backgroundMocks.createBackgroundSyncService,
  markSyncLocalDataChanged: backgroundMocks.markSyncLocalDataChanged,
}))

vi.mock('@/features/sync/data/sync-metadata-store', () => ({
  readSyncMetadata: backgroundMocks.readSyncMetadata,
  writeSyncMetadata: backgroundMocks.writeSyncMetadata,
}))

vi.mock('@/platform/db', () => ({
  flushDbSnapshot: backgroundMocks.flushDbSnapshot,
}))

vi.mock('./app-db', () => ({
  verifyBackgroundReplacementAdoption: () => Promise.resolve(),
  getBackgroundDb: backgroundMocks.getAppDb,
  withBackgroundDbLoader: async (
    work: (loadDb: () => Promise<unknown>) => Promise<unknown>,
  ) =>
    work(
      async () => ((await backgroundMocks.getAppDb()) as { db: unknown }).db,
    ),
  withBackgroundDb: async (
    work: (handle: { db: unknown }) => Promise<unknown>,
  ) => work((await backgroundMocks.getAppDb()) as { db: unknown }),
}))

vi.mock('@/features/leetcode-capture/server/leetcode-capture-service', () => ({
  readLeetCodeProblemMetadataInBackground: vi.fn(),
  readLeetCodeProblemContentInBackground:
    backgroundMocks.readLeetCodeProblemContentInBackground,
  readLeetCodeSubmissionResultInBackground:
    backgroundMocks.readLeetCodeSubmissionResultInBackground,
  releaseLeetCodeSubmissionAttemptCache:
    backgroundMocks.releaseLeetCodeSubmissionAttemptCache,
}))

vi.mock(
  '@/features/leetcode-review-assistant/server/analysis-runtime-service',
  () => ({
    analyzeLeetCodeSubmissionInBackground:
      backgroundMocks.analyzeLeetCodeSubmissionInBackground,
  }),
)

vi.mock(
  '@/features/leetcode-review-assistant/server/implementation-runtime-service',
  () => ({
    generateLeetCodeImplementationInBackground:
      backgroundMocks.generateLeetCodeImplementationInBackground,
  }),
)

vi.mock(
  '@/features/leetcode-review-assistant/server/hint-runtime-service',
  () => ({
    generateLeetCodeHintsInBackground:
      backgroundMocks.generateLeetCodeHintsInBackground,
  }),
)

vi.mock('./cache-invalidation-broadcaster', () => ({
  broadcastCacheInvalidation: backgroundMocks.broadcastCacheInvalidation,
}))

vi.mock('./runtime-policy', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./runtime-policy')>()),
  assertCanSenderCallExtensionMethod:
    backgroundMocks.assertCanSenderCallExtensionMethod,
}))

vi.mock('./scheduler/alarm-scheduler', () => ({
  createAlarmScheduler: backgroundMocks.createAlarmScheduler,
}))

vi.mock('./sync-auto-sync', () => ({
  createSyncAutoSync: backgroundMocks.createSyncAutoSync,
}))

vi.mock('./due-notification', () => ({
  createDueNotification: backgroundMocks.createDueNotification,
  readDueNotificationState: backgroundMocks.readDueNotificationState,
  writeDueNotificationState: backgroundMocks.writeDueNotificationState,
}))

describe('background handler registration', () => {
  it('returns only dashboard appearance while keeping unused preference markers in the worker', async () => {
    backgroundMocks.getSettings.mockResolvedValueOnce({
      ...defaultUserSettings,
      appearance: { themeMode: 'dark' },
      aiAssessment: {
        ...defaultUserSettings.aiAssessment,
        model: 'unused-appearance-ai-model-marker',
      },
    })
    const response = await sendRuntimeMessage('settings.getAppearance', {
      surface: 'dashboard',
    })
    expectRuntimePolicy('settings.getAppearance', 'dashboard')
    expect(response).toEqual({ themeMode: 'dark' })
    expect(JSON.stringify(response)).not.toContain(
      'unused-appearance-ai-model-marker',
    )
  })

  beforeEach(() => {
    transferLocalOverride = undefined
    vi.useFakeTimers()
    vi.stubGlobal('IDBKeyRange', IDBKeyRange)
    vi.stubGlobal('indexedDB', {
      open: () => {
        throw new Error('Unexpected storage access in runtime harness')
      },
    })
    backgroundMocks.prepareProblemDataReplacement.mockImplementation(
      async (
        _local: unknown,
        input: import('./problem-data-service').ProblemDataReplacementInput,
      ) => {
        if (input.kind === 'reset')
          await backgroundMocks.backupResetLocalData(backgroundMocks.db)
        return {
          replacementId: input.commandId,
          summary: null,
          publish: () => backgroundMocks.flushDbSnapshot() as Promise<void>,
          adopt: async () => {},
        }
      },
    )
    backgroundMocks.handlers.clear()
    vi.clearAllMocks()
    backgroundMocks.backupPrepareFullBackupRestore.mockImplementation(
      (input: unknown) => {
        const backup = parseBackupFileForCurrentApp(input)
        return { data: backup.data, summary: createBackupSummary(backup) }
      },
    )
    backgroundMocks.broadcastCacheInvalidation.mockResolvedValue(null)
    backgroundMocks.previewContentImport.mockResolvedValue({
      status: 'ready',
      fingerprint: 'a'.repeat(64),
      additions: {
        problems: 1,
        topics: 0,
        companies: 0,
        problemTopics: 0,
        problemCompanies: 0,
        tracks: 0,
        groups: 0,
        memberships: 0,
      },
      items: [],
      diagnostics: [],
    })
    backgroundMocks.applyContentImport.mockResolvedValue({
      status: 'committed',
      preview: {
        status: 'ready',
        fingerprint: 'a'.repeat(64),
        additions: {
          problems: 1,
          topics: 0,
          companies: 0,
          problemTopics: 0,
          problemCompanies: 0,
          tracks: 0,
          groups: 0,
          memberships: 0,
        },
        items: [],
        diagnostics: [],
      },
    })
    backgroundMocks.getAnalyticsSummary.mockResolvedValue({
      ...createSerializedAnalyticsSummary({
        timeFrame: buildAnalyticsTimeFrame({
          asOf: new Date('2026-01-15T12:00:00Z'),
          requestedDays: 30,
          timeZone: 'UTC',
        }),
      }),
      range: 30,
      generatedAt: '2026-01-15T12:00:00.000Z',
      reviewDays: 3,
      totalReviews: 12,
      activity: {
        assessmentDays: 3,
        recordedAssessments: 12,
        knownCorrectnessAssessments: 10,
        successfulAssessments: 9,
        distinctSuccessfulProblems: 4,
        observedCorrectness: 0.9,
        timedSuccessfulAssessments: 3,
        untimedSuccessfulAssessments: 6,
        successfulRecordedSeconds: 360,
      },
      currentStreak: 2,
      observedRatingQuality: 0.75,
      observedRatingQualityLabel: '75%',
      observedRatingSampleSize: 12,
      lowSample: false,
      targetRetention: 0.9,
      predictedRecall: { value: 0.86, sampleSize: 12, lowSample: false },
      historicalReadiness: createReadyHistoricalReadiness(),
      recallQuality: [],
      practiceRhythm: [],
      ratingsMix: [],
      hardAgain: {
        selectedShare: null,
        previousShare: null,
        delta: null,
        direction: null,
        sampleSize: 0,
        previousSampleSize: 0,
        lowSample: true,
        previousLowSample: true,
      },
      topics: [],
      stability: [],
    })
    backgroundMocks.backupExportFullBackup.mockResolvedValue(validBackup)
    backgroundMocks.backupResetLocalData.mockResolvedValue(null)
    backgroundMocks.backupRestoreFullBackup.mockResolvedValue(
      validBackupSummary,
    )
    backgroundMocks.backupValidateFullBackup.mockReturnValue(validBackupSummary)
    backgroundMocks.flushDbSnapshot.mockResolvedValue(undefined)
    backgroundMocks.getAppDb.mockResolvedValue({ db: backgroundMocks.db })
    backgroundMocks.getTodayQueue.mockResolvedValue(todayQueue)
    backgroundMocks.getProblemLibrary.mockResolvedValue(problemLibraryResponse)
    backgroundMocks.createProblem.mockResolvedValue(problemForEditResponse)
    backgroundMocks.createTrack.mockResolvedValue(trackForEditResponse)
    backgroundMocks.deleteTrack.mockResolvedValue(undefined)
    backgroundMocks.bulkUpdateProblems.mockResolvedValue(undefined)
    backgroundMocks.executePracticeReviewCommand.mockResolvedValue(
      commandResult,
    )
    backgroundMocks.getPracticeDetails.mockResolvedValue(practiceDetails)
    backgroundMocks.getTrackForEdit.mockResolvedValue(trackForEditResponse)
    backgroundMocks.getWorkspace.mockResolvedValue(trackWorkspaceResponse)
    backgroundMocks.recordActiveTrackProblemCompletion.mockResolvedValue(false)
    backgroundMocks.overrideLastReviewResultWithTrackProgress.mockResolvedValue(
      undefined,
    )
    backgroundMocks.resetPracticeSchedule.mockResolvedValue(practiceDetails)
    backgroundMocks.resetTrackProgress.mockResolvedValue(undefined)
    backgroundMocks.saveReviewResultWithTrackProgress.mockResolvedValue(
      undefined,
    )
    backgroundMocks.saveReviewResult.mockResolvedValue(undefined)
    backgroundMocks.setPracticeSuspended.mockResolvedValue(practiceDetails)
    backgroundMocks.setActiveTrack.mockResolvedValue(undefined)
    backgroundMocks.clearActiveTrack.mockResolvedValue(undefined)
    backgroundMocks.getSettings.mockResolvedValue(defaultUserSettings)
    backgroundMocks.getAiProviderSecretPresence.mockResolvedValue({
      openai: false,
      anthropic: false,
      gemini: false,
      openrouter: false,
    })
    backgroundMocks.setAiProviderSecret.mockImplementation(
      async (
        _provider: unknown,
        _secret: unknown,
        afterPersist?: () => Promise<void>,
      ) => {
        await afterPersist?.()
        return {
          openai: true,
          anthropic: false,
          gemini: false,
          openrouter: false,
        }
      },
    )
    backgroundMocks.clearAiProviderSecret.mockImplementation(
      async (_provider: unknown, afterPersist?: () => Promise<void>) => {
        await afterPersist?.()
        return {
          openai: false,
          anthropic: false,
          gemini: false,
          openrouter: false,
        }
      },
    )
    backgroundMocks.loadActiveProviderConfig.mockResolvedValue(null)
    backgroundMocks.generateJson.mockResolvedValue({
      status: 'success',
      data: { ok: true },
      providerMetadata: {
        provider: 'openai',
        model: 'gpt-4.1-mini',
        durationMs: 25,
      },
    })
    backgroundMocks.cycleThemeMode.mockResolvedValue(defaultUserSettings)
    backgroundMocks.toggleStudyMode.mockResolvedValue(defaultUserSettings)
    backgroundMocks.tabsCreate.mockResolvedValue({})
    backgroundMocks.updateSettings.mockResolvedValue(defaultUserSettings)
    backgroundMocks.createBackgroundSyncService.mockReturnValue(
      backgroundMocks.syncService,
    )
    backgroundMocks.createAlarmScheduler.mockReturnValue(
      backgroundMocks.alarmScheduler,
    )
    backgroundMocks.createSyncAutoSync.mockReturnValue(
      backgroundMocks.syncAutoSync,
    )
    backgroundMocks.markSyncLocalDataChanged.mockResolvedValue(
      cleanSyncMetadata,
    )
    backgroundMocks.readSyncMetadata.mockResolvedValue(cleanSyncMetadata)
    backgroundMocks.writeSyncMetadata.mockResolvedValue(cleanSyncMetadata)
    backgroundMocks.alarmScheduler.clear.mockResolvedValue(true)
    backgroundMocks.alarmScheduler.repairStartupAlarms.mockResolvedValue(
      undefined,
    )
    backgroundMocks.alarmScheduler.schedule.mockResolvedValue(undefined)
    backgroundMocks.syncAutoSync.clearPendingAutomaticSync.mockResolvedValue(
      undefined,
    )
    backgroundMocks.syncAutoSync.repairStartupAlarms.mockResolvedValue(
      undefined,
    )
    backgroundMocks.syncAutoSync.runAutoPush.mockResolvedValue(undefined)
    backgroundMocks.syncAutoSync.runCleanPullCheck.mockResolvedValue(undefined)
    backgroundMocks.syncAutoSync.requestOpenCheckAfterSurfaceOpen.mockResolvedValue(
      undefined,
    )
    backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation.mockResolvedValue(
      undefined,
    )
    backgroundMocks.syncService.connectGithubGist.mockResolvedValue(
      syncActionResult,
    )
    backgroundMocks.syncService.checkRemoteOnOpen.mockResolvedValue(
      syncOpenCheckResult,
    )
    backgroundMocks.syncService.createGithubGist.mockResolvedValue(
      syncActionResult,
    )
    backgroundMocks.syncService.deleteGithubToken.mockResolvedValue(
      syncActionResult,
    )
    backgroundMocks.syncService.getStatus.mockResolvedValue(syncStatus)
    backgroundMocks.syncService.pullLatest.mockResolvedValue(syncActionResult)
    backgroundMocks.syncService.pushLocal.mockResolvedValue(syncActionResult)
    backgroundMocks.syncService.saveGithubToken.mockResolvedValue(
      syncActionResult,
    )
    backgroundMocks.syncService.setEnabled.mockResolvedValue(syncActionResult)
    backgroundMocks.syncService.validateGithubToken.mockResolvedValue(
      syncActionResult,
    )
    backgroundMocks.dueNotification.handleStartup.mockResolvedValue(undefined)
    backgroundMocks.dueNotification.onSettingsChanged.mockResolvedValue(
      undefined,
    )
    backgroundMocks.dueNotification.registerJobs.mockReturnValue(undefined)
    backgroundMocks.dueNotification.runDailyCheck.mockResolvedValue(undefined)
    backgroundMocks.createDueNotification.mockReturnValue(
      backgroundMocks.dueNotification,
    )
    backgroundMocks.readDueNotificationState.mockResolvedValue({
      lastNotifiedDate: null,
    })
    backgroundMocks.writeDueNotificationState.mockResolvedValue(undefined)
    backgroundMocks.syncService.validateStoredGithubToken.mockResolvedValue(
      syncActionResult,
    )
  })

  afterEach(async () => {
    backgroundMocks.flushDbSnapshot.mockResolvedValue(undefined)
    backgroundMocks.markSyncLocalDataChanged.mockResolvedValue(
      cleanSyncMetadata,
    )
    backgroundMocks.assertCanSenderCallExtensionMethod.mockReset()
    const retry = backgroundMocks.handlers.get('backup.retryPendingReplacement')
    await retry?.({ data: { surface: 'dashboard' }, sender: extensionSender })
    abortLeetCodeAnalyses()
    abortLeetCodeHints()
    vi.clearAllTimers()
    vi.useRealTimers()
  })

  it.each([
    ['genai.getAiProviderSecretPresence', { surface: 'dashboard' }],
    [
      'genai.setAiProviderSecret',
      {
        surface: 'dashboard',
        provider: 'gemini',
        secret: { apiKey: 'fake-key' },
      },
    ],
    [
      'genai.clearAiProviderSecret',
      { surface: 'dashboard', provider: 'gemini' },
    ],
  ])(
    'runs %s without opening the database or marking sync dirty',
    async (method, request) => {
      backgroundMocks.getAppDb.mockRejectedValue(
        new Error('database unavailable'),
      )
      await expect(sendRuntimeMessage(method, request)).resolves.toBeDefined()
      expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
      expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
      expect(backgroundMocks.markSyncLocalDataChanged).not.toHaveBeenCalled()
      if (method !== 'genai.getAiProviderSecretPresence') {
        expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith(
          {
            reason: 'genai-updated',
            source: 'dashboard',
            tags: ['genai'],
            hintProvider: 'gemini',
          },
        )
      }
    },
  )

  it('adds GenAI invalidation only to AI Settings patches', async () => {
    backgroundMocks.updateSettings.mockResolvedValue({
      ...defaultUserSettings,
      aiAssessment: {
        ...defaultUserSettings.aiAssessment,
        model: 'gemini-test',
      },
    })
    await sendRuntimeMessage('settings.updateSettings', {
      surface: 'dashboard',
      patch: { aiAssessment: { model: 'gemini-test' } },
    })
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      reason: 'settings-updated',
      source: 'dashboard',
      tags: ['settings', 'genai'],
      hintConnectionChanged: true,
    })
  })

  it('preserves hint connection for automatic enabled-only toggles', async () => {
    const enabled = !defaultUserSettings.aiAssessment.enabled
    backgroundMocks.updateSettings.mockResolvedValue({
      ...defaultUserSettings,
      aiAssessment: { ...defaultUserSettings.aiAssessment, enabled },
    })
    await sendRuntimeMessage('settings.updateSettings', {
      surface: 'dashboard',
      patch: { aiAssessment: { enabled } },
    })
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      reason: 'settings-updated',
      source: 'dashboard',
      tags: ['settings', 'genai'],
      hintConnectionChanged: false,
    })
  })

  describe('manual hint handlers', () => {
    const sender = {
      tab: { id: 7 },
      frameId: 0,
      url: 'https://leetcode.com/problems/two-sum/',
    }
    const problem = {
      host: 'leetcode.com' as const,
      slug: 'two-sum',
      title: 'Two Sum',
      statement: 'Find two indices.',
      examples: [],
      constraints: [],
    }
    const request = generateLeetCodeHintsRequestSchema.parse({
      surface: 'content-script',
      requestId: 'hint-1',
      problem,
      snapshot: { code: '', language: 'javascript', capturedAt: 0 },
      history: [],
      connectionRevision: '00000000-0000-4000-8000-000000000001',
      connectionProvider: 'gemini',
    })
    const response = {
      status: 'ready',
      requestId: request.requestId,
      hint: {
        text: 'Consider lookup.',
        strength: 'light',
        progress: 'initial',
      },
    }
    beforeEach(async () => {
      const actual =
        await vi.importActual<typeof import('./runtime-policy')>(
          './runtime-policy',
        )
      backgroundMocks.assertCanSenderCallExtensionMethod.mockImplementation(
        actual.assertCanSenderCallExtensionMethod,
      )
      backgroundMocks.generateLeetCodeHintsInBackground
        .mockReset()
        .mockResolvedValue(response)
      backgroundMocks.getAiHintConnectionStatus.mockReset().mockResolvedValue({
        available: true,
        provider: 'gemini',
        revision: request.connectionRevision,
      })
    })
    afterEach(() =>
      backgroundMocks.assertCanSenderCallExtensionMethod.mockReset(),
    )

    it('rejects a different actual problem before database or provider work', () => {
      const other = { ...problem, slug: 'three-sum' }
      const mismatch = {
        ...request,
        problem: other,
      }
      expect(() =>
        sendRuntimeMessage('genai.generateLeetCodeHints', mismatch, sender),
      ).toThrow(/must match/)
      expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
      expect(
        backgroundMocks.generateLeetCodeHintsInBackground,
      ).not.toHaveBeenCalled()
      expect(backgroundMocks.getAiHintConnectionStatus).not.toHaveBeenCalled()
    })
    it('uses strict hint responses and direct sender-owned cancellation without persistence', async () => {
      await expect(
        sendRuntimeMessage('genai.generateLeetCodeHints', request, sender),
      ).resolves.toEqual(response)
      expect(
        backgroundMocks.generateLeetCodeHintsInBackground,
      ).toHaveBeenCalledWith(
        request,
        expect.any(Function),
        expect.any(AbortSignal),
      )
      expect(
        sendRuntimeMessage(
          'genai.cancelLeetCodeHints',
          { surface: 'content-script', requestId: request.requestId },
          { ...sender, url: 'https://leetcode.com/explore/' },
        ),
      ).toEqual({ requestId: request.requestId, cancelled: false })
      backgroundMocks.generateLeetCodeHintsInBackground.mockResolvedValue({
        ...response,
        private: 'secret',
      })
      await expect(
        sendRuntimeMessage('genai.generateLeetCodeHints', request, sender),
      ).rejects.toThrow()
      expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
      expect(backgroundMocks.markSyncLocalDataChanged).not.toHaveBeenCalled()
      expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
    })
    it('loads only strict public connection metadata', async () => {
      await expect(
        sendRuntimeMessage(
          'genai.getHintConnection',
          { surface: 'content-script' },
          sender,
        ),
      ).resolves.toEqual({
        available: true,
        provider: 'gemini',
        revision: request.connectionRevision,
      })
      expect(backgroundMocks.getAiHintConnectionStatus).toHaveBeenCalledWith(
        backgroundMocks.db,
      )
      backgroundMocks.getAiHintConnectionStatus.mockResolvedValue({
        available: true,
        provider: 'gemini',
        revision: request.connectionRevision,
        private: 'secret',
      })
      await expect(
        sendRuntimeMessage(
          'genai.getHintConnection',
          { surface: 'content-script' },
          sender,
        ),
      ).rejects.toThrow(
        'Saved AI connection could not be loaded. Please retry.',
      )
    })
    it('bounds metadata database preparation and hides private failures', async () => {
      backgroundMocks.getAppDb.mockReturnValue(new Promise(() => {}))
      const pending = Promise.resolve(
        sendRuntimeMessage(
          'genai.getHintConnection',
          { surface: 'content-script' },
          sender,
        ),
      )
      const assertion = expect(pending).rejects.toThrow(
        'Saved AI connection could not be loaded. Please retry.',
      )
      await vi.advanceTimersByTimeAsync(20000)
      await assertion
      expect(backgroundMocks.getAiHintConnectionStatus).not.toHaveBeenCalled()
      expect(vi.getTimerCount()).toBe(0)
    })
  })

  describe('explicit implementation handlers', () => {
    const request = {
      surface: 'content-script' as const,
      requestId: 'code-1',
      assessmentRequestId: 'request-1',
      host: 'leetcode.com' as const,
      assessment: makeAnalysisRequest(),
      feedback: makeValidFeedback(),
    }
    const sender = {
      tab: { id: 7 },
      frameId: 0,
      url: 'https://leetcode.com/problems/two-sum/',
    }
    beforeEach(async () => {
      const policy =
        await vi.importActual<typeof import('./runtime-policy')>(
          './runtime-policy',
        )
      backgroundMocks.assertCanSenderCallExtensionMethod.mockImplementation(
        policy.assertCanSenderCallExtensionMethod,
      )
      backgroundMocks.generateLeetCodeImplementationInBackground
        .mockReset()
        .mockImplementation((input) =>
          Promise.resolve({
            status: 'ready',
            ...implementationIdentity(input),
            report: {
              version: 'leetcode-code-implementation-v1',
              status: 'unavailable',
              reason: 'Missing complete callable signature.',
            },
            providerMetadata: {
              provider: 'gemini',
              model: 'fixture',
              durationMs: 1,
            },
          }),
        )
    })
    it('authorizes the actual host and slug without worker-completed state or persistence', async () => {
      const value = await sendRuntimeMessage(
        'genai.generateLeetCodeImplementation',
        request,
        sender,
      )
      expect(value).toMatchObject({
        status: 'ready',
        ...implementationIdentity(request),
      })
      expect(
        backgroundMocks.generateLeetCodeImplementationInBackground,
      ).toHaveBeenCalledWith(
        request,
        expect.any(Function),
        expect.any(AbortSignal),
      )
      expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
      expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
      expect(backgroundMocks.markSyncLocalDataChanged).not.toHaveBeenCalled()
      expect(
        backgroundMocks.executePracticeReviewCommand,
      ).not.toHaveBeenCalled()
      await expect(
        sendRuntimeMessage(
          'genai.generateLeetCodeImplementation',
          { ...request, host: 'www.leetcode.com', requestId: 'code-www' },
          { ...sender, url: 'https://www.leetcode.com/problems/two-sum/' },
        ),
      ).resolves.toMatchObject({ status: 'ready' })
    })
    it('rejects wrong actual hosts/slugs and mismatched assessment IDs before generation', () => {
      for (const url of [
        'https://example.com/problems/two-sum/',
        'https://leetcode.com/problems/other-problem/',
        'https://www.leetcode.com/problems/two-sum/',
      ])
        expect(() =>
          sendRuntimeMessage('genai.generateLeetCodeImplementation', request, {
            ...sender,
            url,
          }),
        ).toThrow()
      expect(() =>
        sendRuntimeMessage(
          'genai.generateLeetCodeImplementation',
          { ...request, assessmentRequestId: 'unrelated' },
          sender,
        ),
      ).toThrow()
      expect(
        backgroundMocks.generateLeetCodeImplementationInBackground,
      ).not.toHaveBeenCalled()
    })
  })

  describe('sender-owned submission analysis handlers', () => {
    const sender = {
      tab: { id: 7 },
      frameId: 0,
      url: 'https://leetcode.com/problems/two-sum/',
    }
    const request = makeAnalysisRequest()
    const ready = (): AnalyzeLeetCodeSubmissionResponse => ({
      status: 'ready',
      ...analysisIdentity(request),
      report: makeValidFeedback(),
      providerMetadata: {
        provider: 'openai',
        model: 'gpt-test',
        durationMs: 1,
      },
    })

    const analyzeMock = backgroundMocks.analyzeLeetCodeSubmissionInBackground
    const analyze = (data: unknown = request, from: unknown = sender) =>
      sendRuntimeMessage('genai.analyzeLeetCodeSubmission', data, from)
    const cancel = (requestId = request.requestId, from: unknown = sender) =>
      sendRuntimeMessage(
        'genai.cancelLeetCodeAnalysis',
        { surface: 'content-script', requestId },
        from,
      )

    beforeEach(async () => {
      const actualPolicy =
        await vi.importActual<typeof import('./runtime-policy')>(
          './runtime-policy',
        )
      backgroundMocks.assertCanSenderCallExtensionMethod.mockImplementation(
        actualPolicy.assertCanSenderCallExtensionMethod,
      )
      analyzeMock.mockReset().mockResolvedValue(ready())
    })
    afterEach(() => {
      backgroundMocks.assertCanSenderCallExtensionMethod.mockReset()
    })

    it('validates analysis and cancel outputs and avoids persistence or invalidation', async () => {
      await expect(analyze()).resolves.toEqual(ready())
      expectRuntimePolicy(
        'genai.analyzeLeetCodeSubmission',
        'content-script',
        sender,
      )
      expect(analyzeMock).toHaveBeenCalledWith(
        request,
        expect.any(Function),
        expect.any(AbortSignal),
      )
      expect(await cancel()).toEqual({
        requestId: request.requestId,
        cancelled: false,
      })
      expectRuntimePolicy(
        'genai.cancelLeetCodeAnalysis',
        'content-script',
        sender,
      )
      expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
      expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
      expect(backgroundMocks.markSyncLocalDataChanged).not.toHaveBeenCalled()
      analyzeMock.mockResolvedValue(
        Object.assign(ready(), { apiKey: 'fake-private-key' }),
      )
      await expect(analyze()).rejects.toThrow()
    })

    it.each([
      {},
      {
        url: 'chrome-extension://extension-id/dashboard.html',
        tab: { id: 7 },
        frameId: 0,
      },
      { url: 'chrome-extension://extension-id/popup.html' },
      {
        tab: { id: 7 },
        frameId: 0,
        url: 'https://example.com/problems/two-sum/',
      },
      { frameId: 0, url: 'https://leetcode.com/problems/two-sum/' },
      { tab: { id: 7 }, url: 'https://leetcode.com/problems/two-sum/' },
    ])(
      'rejects unauthorized or incomplete actual sender %j for both methods',
      (untrusted) => {
        expect(() => analyze(request, untrusted)).toThrow()
        expect(() => cancel(request.requestId, untrusted)).toThrow()
        expect(analyzeMock).not.toHaveBeenCalled()
        expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
      },
    )

    it.each([
      { ...request, surface: 'dashboard' },
      { ...request, owner: '7:0' },
      { ...request, frameId: 0 },
      { ...request, apiKey: 'fake-private-key' },
      { ...request, submissionId: 'bad-id' },
    ])('rejects spoofed or malformed analysis payloads', (payload) => {
      expect(() => analyze(payload)).toThrow()
      expect(analyzeMock).not.toHaveBeenCalled()
    })

    it('rejects malformed cancellation payloads', () => {
      for (const payload of [
        { surface: 'dashboard', requestId: request.requestId },
        {
          surface: 'content-script',
          requestId: request.requestId,
          owner: '7:0',
        },
        { surface: 'content-script', requestId: '' },
      ])
        expect(() =>
          sendRuntimeMessage('genai.cancelLeetCodeAnalysis', payload, sender),
        ).toThrow()
    })

    it('registers ownership before database preparation and cancels while getAppDb is unresolved', async () => {
      backgroundMocks.getAppDb.mockReturnValue(new Promise(() => {}))
      analyzeMock.mockImplementation(async (input, loadDb, signal) => {
        try {
          return await withAiDeadline(
            { timeoutMs: 30_000, signal },
            async (boundedSignal) => {
              await loadDb()
              boundedSignal.throwIfAborted()
              return ready()
            },
          )
        } catch (error) {
          if (!(error instanceof AiDeadlineError)) throw error
          return {
            status: 'error',
            ...analysisIdentity(input),
            code: error.code,
            message: 'Controlled cancellation.',
          }
        }
      })
      const pending = analyze()
      await vi.advanceTimersByTimeAsync(0)
      expect(backgroundMocks.getAppDb).toHaveBeenCalledTimes(1)
      expect(cancel()).toEqual({
        requestId: request.requestId,
        cancelled: true,
      })
      await expect(pending).resolves.toMatchObject({
        status: 'error',
        code: 'cancelled',
      })
      expect(vi.getTimerCount()).toBe(0)
    })

    it('shares active duplicates, supersedes older work, and isolates actual frames and tabs', async () => {
      const signals: AbortSignal[] = []
      const finishes: Array<() => void> = []
      analyzeMock.mockImplementation((input, _loadDb, signal) => {
        signals.push(signal)
        return new Promise((resolve) => {
          finishes.push(() =>
            resolve({ ...ready(), ...analysisIdentity(input) }),
          )
        })
      })
      const first = analyze()
      const duplicate = analyze()
      expect(duplicate).toBe(first)
      await vi.advanceTimersByTimeAsync(0)
      expect(analyzeMock).toHaveBeenCalledTimes(1)
      const otherFrame = analyze(request, { ...sender, frameId: 1 })
      const otherTab = analyze(request, { ...sender, tab: { id: 8 } })
      await vi.advanceTimersByTimeAsync(0)
      const newerRequest = { ...request, requestId: 'new-request' }
      const newer = analyze(newerRequest)
      expect(signals.map((signal) => signal.aborted)).toEqual([
        true,
        false,
        false,
      ])
      expect(cancel()).toMatchObject({ cancelled: false })
      await vi.advanceTimersByTimeAsync(0)
      finishes[0]!()
      await first
      expect(
        cancel(newerRequest.requestId, {
          ...sender,
          url: 'https://leetcode.com/explore/',
        }),
      ).toMatchObject({ cancelled: true })
      expect(signals.map((signal) => signal.aborted)).toEqual([
        true,
        false,
        false,
        true,
      ])
      finishes.slice(1).forEach((finish) => finish())
      await Promise.all([otherFrame, otherTab, newer])
    })

    it('registers every protocol request method', async () => {
      const { extensionMethodNames } =
        await vi.importActual<typeof import('./runtime-policy')>(
          './runtime-policy',
        )
      registerBackgroundHandlers()
      expect([...backgroundMocks.handlers.keys()].sort()).toEqual(
        extensionMethodNames
          .filter(
            (method) =>
              method !== 'cache.invalidate' && method !== 'installation.erased',
          )
          .sort(),
      )
    })
  })

  it('registers the fixed connection service with a lazy database loader and validates its response', async () => {
    const request = {
      surface: 'dashboard',
      provider: 'gemini',
      model: 'gemini-test',
    }
    backgroundMocks.testAiConnection.mockResolvedValue({
      status: 'success',
      provider: 'gemini',
      model: 'gemini-test',
      durationMs: 1,
    })
    await expect(
      sendRuntimeMessage('genai.testConnection', request),
    ).resolves.toMatchObject({ status: 'success' })
    expectRuntimePolicy('genai.testConnection', 'dashboard')
    expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
    expect(backgroundMocks.testAiConnection).toHaveBeenCalledWith(
      request,
      expect.any(Function),
    )
    backgroundMocks.testAiConnection.mockResolvedValue({
      status: 'success',
      provider: 'gemini',
      model: 'gemini-test',
      durationMs: 1,
      apiKey: 'fake-key',
    })
    await expect(
      sendRuntimeMessage('genai.testConnection', request),
    ).rejects.toThrow()
    expect(() =>
      sendRuntimeMessage('genai.testConnection', {
        ...request,
        apiKey: 'fake-key',
      }),
    ).toThrow()
  })

  it('registers and repairs sync auto-sync alarm jobs on startup', () => {
    registerBackgroundHandlers()

    expect(backgroundMocks.syncAutoSync.registerJobs).toHaveBeenCalledTimes(1)
    expect(
      backgroundMocks.syncAutoSync.repairStartupAlarms,
    ).toHaveBeenCalledTimes(1)
  })

  it('registers due-notification jobs and fires startup handler on startup', () => {
    registerBackgroundHandlers()

    expect(backgroundMocks.dueNotification.registerJobs).toHaveBeenCalledTimes(
      1,
    )
    expect(backgroundMocks.dueNotification.handleStartup).toHaveBeenCalledTimes(
      1,
    )
  })

  it('registers app-shell payload handling with policy and schema parsing', async () => {
    const popupData = createPopupShellData()
    backgroundMocks.getAppShellData.mockResolvedValue(popupData)

    const response = await sendRuntimeMessage('app.getShellData', {
      surface: 'popup',
    })

    expectRuntimePolicy('app.getShellData', 'popup')
    expect(backgroundMocks.getAppDb).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.getAppShellData).toHaveBeenCalledWith(
      backgroundMocks.db,
      { surface: 'popup' },
    )
    expect(response).toMatchObject({
      surface: 'popup',
      activeTrack: {
        dueAt: '2026-03-01T00:00:00.000Z',
      },
    })
  })

  it('registers analytics summary handling with dashboard policy and response parsing', async () => {
    const response = await sendRuntimeMessage('analytics.getSummary', {
      surface: 'dashboard',
      range: 30,
      timeZone: 'America/New_York',
      at: '2026-01-15T12:00:00.000Z',
    })

    expectRuntimePolicy('analytics.getSummary', 'dashboard')
    expect(backgroundMocks.getAppDb).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.getAnalyticsSummary).toHaveBeenCalledWith(
      backgroundMocks.db,
      {
        range: 30,
        now: new Date('2026-01-15T12:00:00.000Z'),
        timeZone: 'America/New_York',
      },
    )
    expect(response).toMatchObject({
      generatedAt: '2026-01-15T12:00:00.000Z',
      reviewDays: 3,
      totalReviews: 12,
      activity: {
        recordedAssessments: 12,
        knownCorrectnessAssessments: 10,
        observedCorrectness: 0.9,
        successfulRecordedSeconds: 360,
      },
      currentStreak: 2,
      observedRatingQuality: {
        value: 0.75,
        sampleSize: 12,
        lowSample: false,
      },
      historicalReadiness: {
        requested: { ready: true },
      },
    })
    const parsedResponse = analyticsSummarySchema.parse(response)
    expect(parsedResponse.historicalReadiness.requested.ready).toBe(true)
    expect(parsedResponse.predictedRecall).toEqual({
      value: 0.86,
      sampleSize: 12,
      lowSample: false,
    })
  })

  it('passes range without an undefined now option when at is absent', async () => {
    await sendRuntimeMessage('analytics.getSummary', {
      surface: 'dashboard',
      range: 30,
      timeZone: 'UTC',
    })

    expect(backgroundMocks.getAnalyticsSummary).toHaveBeenCalledWith(
      backgroundMocks.db,
      { range: 30, timeZone: 'UTC' },
    )
  })

  it('preserves requested timezone grouping across a DST boundary', async () => {
    const fixture = createSerializedAnalyticsSummary({
      range: 30,
      timeFrame: {
        ...createSerializedAnalyticsSummary().timeFrame,
        requestedDays: 30,
      },
      historicalReadiness: createReadyHistoricalReadiness(),
      views: {
        ...createSerializedAnalyticsSummary().views,
        upcomingReviewLoad: {
          scale: { domain: [0, 1], ticks: [0, 1] },
          rows: Array.from({ length: 14 }, (_, index) => ({
            date: `2026-03-${String(8 + index).padStart(2, '0')}`,
            dueCount: index === 0 ? 1 : 0,
            overdueCount: 0,
            today: index === 0,
          })),
        },
      },
    })

    backgroundMocks.getAnalyticsSummary.mockResolvedValueOnce({
      ...fixture,
      observedRatingQuality: 0.75,
      observedRatingSampleSize: 12,
      lowSample: false,
    })

    const response = await sendRuntimeMessage('analytics.getSummary', {
      surface: 'dashboard',
      range: 30,
      timeZone: 'America/New_York',
      at: '2026-03-08T05:30:00.000Z',
    })

    expect(backgroundMocks.getAnalyticsSummary).toHaveBeenCalledWith(
      backgroundMocks.db,
      {
        range: 30,
        now: new Date('2026-03-08T05:30:00.000Z'),
        timeZone: 'America/New_York',
      },
    )
    const parsed = analyticsSummarySchema.parse(response)

    expect(parsed.range).toBe(30)
    expect(parsed.views.upcomingReviewLoad.rows[0]).toMatchObject({
      date: '2026-03-08',
      dueCount: 1,
      today: true,
    })
  })

  it('does not expose low-sample observed rating quality as 0%', async () => {
    backgroundMocks.getAnalyticsSummary.mockResolvedValueOnce({
      ...createSerializedAnalyticsSummary({
        range: 90,
        timeFrame: buildAnalyticsTimeFrame({
          asOf: new Date('2026-01-15T12:00:00Z'),
          requestedDays: 90,
          timeZone: 'UTC',
        }),
      }),
      range: 90,
      generatedAt: '2026-01-15T12:00:00.000Z',
      reviewDays: 3,
      totalReviews: 4,
      activity: {
        assessmentDays: 3,
        recordedAssessments: 4,
        knownCorrectnessAssessments: 0,
        successfulAssessments: 0,
        distinctSuccessfulProblems: null,
        observedCorrectness: null,
        timedSuccessfulAssessments: 0,
        untimedSuccessfulAssessments: 0,
        successfulRecordedSeconds: null,
      },
      currentStreak: 1,
      observedRatingQuality: null,
      observedRatingQualityLabel: '—',
      observedRatingSampleSize: 4,
      lowSample: true,
      targetRetention: 0.9,
      historicalReadiness: createReadyHistoricalReadiness(),
      predictedRecall: { value: null, sampleSize: 0, lowSample: true },
      recallQuality: [],
      practiceRhythm: [],
      ratingsMix: [],
      hardAgain: {
        selectedShare: null,
        previousShare: null,
        delta: null,
        direction: null,
        sampleSize: 0,
        previousSampleSize: 0,
        lowSample: true,
        previousLowSample: true,
      },
      topics: [],
      stability: [],
    })

    const response = analyticsSummarySchema.parse(
      await sendRuntimeMessage('analytics.getSummary', {
        surface: 'dashboard',
        range: 90,
        timeZone: 'UTC',
      }),
    )

    expect(response.observedRatingQuality.value).toBeNull()
    expect(response.observedRatingQuality.value).not.toBe(0)
  })

  it('serializes current and forecast analytics when the selected historical range is unready', async () => {
    const fixture = createSerializedAnalyticsSummary({
      range: 90,
      timeFrame: buildAnalyticsTimeFrame({
        asOf: new Date('2026-05-30T00:00:00Z'),
        requestedDays: 90,
        timeZone: 'UTC',
      }),
      historicalReadiness: {
        ...createSerializedAnalyticsSummary().historicalReadiness,
        requested: {
          ...createSerializedAnalyticsSummary().historicalReadiness.requested,
          requestedDays: 90,
          ready: false,
        },
      },
    })
    backgroundMocks.getAnalyticsSummary.mockResolvedValueOnce({
      ...fixture,
      observedRatingQuality: null,
      observedRatingQualityLabel: '—',
      lowSample: true,
    })

    const response = analyticsSummarySchema.parse(
      await sendRuntimeMessage('analytics.getSummary', {
        surface: 'dashboard',
        range: 90,
        timeZone: 'UTC',
      }),
    )

    expect(response.range).toBe(90)
    expect(response.historicalReadiness.requested.ready).toBe(false)
    expect(response.views.upcomingReviewLoad.rows).toHaveLength(14)
  })

  it('registers dev smoke handling with dashboard policy and response parsing', async () => {
    backgroundMocks.getSettings.mockResolvedValue({
      ...defaultUserSettings,
      reminders: {
        daily: {
          enabled: true,
          time: '09:00',
        },
      },
    })
    backgroundMocks.readDueNotificationState.mockResolvedValue({
      lastNotifiedDate: '2026-06-06',
    })

    const response = await sendRuntimeMessage('devSmoke.run', {
      surface: 'dashboard',
    })
    const report = devSmokeReportSchema.parse(response)

    expectRuntimePolicy('devSmoke.run', 'dashboard')
    expect(backgroundMocks.getAppDb).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.getSettings).toHaveBeenCalledWith(backgroundMocks.db)
    expect(backgroundMocks.getAnalyticsSummary).toHaveBeenCalledWith(
      backgroundMocks.db,
    )
    expect(backgroundMocks.getTodayQueue).toHaveBeenCalledWith(
      backgroundMocks.db,
      expect.any(Date),
    )
    expect(backgroundMocks.getAiProviderSecretPresence).toHaveBeenCalledWith()
    expect(backgroundMocks.loadActiveProviderConfig).not.toHaveBeenCalled()
    expect(backgroundMocks.readDueNotificationState).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.writeDueNotificationState).not.toHaveBeenCalled()
    expect(report.checks.map((check) => check.id)).toEqual([
      'health',
      'analytics',
      'queue',
      'notifications',
      'genai.config',
      'genai.live',
    ])
    expect(report.capacity).toBeUndefined()
    expect(
      report.checks.find((check) => check.id === 'notifications'),
    ).toMatchObject({
      status: 'pass',
      detail: 'Would send a 09:00 reminder for 1 due review.',
    })
  })

  it('returns storage byte counts only when capacity is requested', async () => {
    const getBytesInUse = vi.fn((key: string | null) =>
      Promise.resolve(
        key === null ? 900 : key === 'cognipace_db_snapshot_v1' ? 500 : 20,
      ),
    )
    const set = vi.fn()
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          QUOTA_BYTES: 1000,
          get: () => Promise.resolve({}),
          getBytesInUse,
          set,
        },
      },
    })

    const response = await sendRuntimeMessage('devSmoke.run', {
      surface: 'dashboard',
      includeCapacity: true,
      runLiveGenAi: false,
    })
    const report = devSmokeReportSchema.parse(response)

    expect(report.capacity).toMatchObject({
      status: 'available',
      storage: {
        totalBytes: 900,
        quotaBytes: 1000,
        headroomBytes: 100,
        activeSnapshotBytes: 500,
      },
    })
    expect(getBytesInUse).toHaveBeenCalledTimes(6)
    expect(set).not.toHaveBeenCalled()
    expect(backgroundMocks.generateJson).not.toHaveBeenCalled()
    expect(
      backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
    ).not.toHaveBeenCalled()
  })

  it('keeps a capacity read on the shared gate before a review save', async () => {
    let finishStorageRead: ((bytes: number) => void) | undefined
    const pendingStorageRead = new Promise<number>((resolve) => {
      finishStorageRead = resolve
    })
    const getBytesInUse = vi.fn((key: string | null) =>
      key === null ? pendingStorageRead : Promise.resolve(0),
    )
    vi.stubGlobal('chrome', {
      storage: {
        local: {
          QUOTA_BYTES: 1000,
          get: () => Promise.resolve({}),
          getBytesInUse,
        },
      },
    })

    const smoke = sendRuntimeMessage('devSmoke.run', {
      surface: 'dashboard',
      includeCapacity: true,
    })
    await vi.waitFor(() => expect(getBytesInUse).toHaveBeenCalled())
    const save = sendRuntimeMessage(
      'practice.saveReviewResult',
      saveCommandRequest,
    )
    await Promise.resolve()

    expect(backgroundMocks.executePracticeReviewCommand).not.toHaveBeenCalled()
    finishStorageRead?.(100)
    await smoke
    await save
    expect(backgroundMocks.executePracticeReviewCommand).toHaveBeenCalledTimes(
      1,
    )
  })

  it('reports the selected GenAI provider and model when the secret is missing', async () => {
    backgroundMocks.getSettings.mockResolvedValue({
      ...defaultUserSettings,
      aiAssessment: {
        enabled: true,
        provider: 'anthropic',
        model: 'claude-3-5-sonnet-latest',
      },
    })
    backgroundMocks.getAiProviderSecretPresence.mockResolvedValue({
      openai: false,
      anthropic: false,
      gemini: false,
      openrouter: false,
    })

    const response = await sendRuntimeMessage('devSmoke.run', {
      surface: 'dashboard',
    })
    const report = devSmokeReportSchema.parse(response)

    expect(backgroundMocks.loadActiveProviderConfig).not.toHaveBeenCalled()
    expect(
      report.checks.find((check) => check.id === 'genai.config'),
    ).toMatchObject({
      status: 'warn',
      detail:
        'Provider anthropic is configured with model claude-3-5-sonnet-latest; secret present: no.',
    })
  })

  it('runs live GenAI smoke when requested and redacts provider errors', async () => {
    backgroundMocks.getSettings.mockResolvedValue({
      ...defaultUserSettings,
      aiAssessment: {
        enabled: true,
        provider: 'openai',
        model: 'gpt-4.1-mini',
      },
    })
    backgroundMocks.getAiProviderSecretPresence.mockResolvedValue({
      openai: true,
      anthropic: false,
      gemini: false,
      openrouter: false,
    })
    backgroundMocks.loadActiveProviderConfig.mockResolvedValue({
      provider: 'openai',
      model: 'gpt-4.1-mini',
      apiKey: 'sk-test-secret',
    })
    backgroundMocks.generateJson.mockResolvedValue({
      status: 'error',
      code: 'auth',
      message: 'Provider rejected sk-test-secret.',
      providerMetadata: {
        provider: 'openai',
        model: 'gpt-4.1-mini',
        durationMs: 31,
      },
    })

    const response = await sendRuntimeMessage('devSmoke.run', {
      surface: 'dashboard',
      runLiveGenAi: true,
    })
    const report = devSmokeReportSchema.parse(response)

    expectRuntimePolicy('devSmoke.run', 'dashboard')
    expect(backgroundMocks.generateJson).toHaveBeenCalledTimes(1)
    expect(JSON.stringify(report)).not.toContain('sk-test-secret')
    expect(
      report.checks.find((check) => check.id === 'genai.config'),
    ).toMatchObject({
      status: 'pass',
      detail:
        'Provider openai is configured with model gpt-4.1-mini; secret present: yes.',
    })
    expect(
      report.checks.find((check) => check.id === 'genai.live'),
    ).toMatchObject({
      status: 'fail',
      detail:
        'Provider openai returned auth: Provider rejected [redacted-secret].',
      latencyMs: 31,
    })
  })

  it('opens dashboard pages from content scripts through the background tab API', async () => {
    const contentScriptSender = {
      tab: { id: 7 },
      url: 'https://leetcode.com/problems/two-sum/',
    }

    const response = await sendRuntimeMessage(
      'app.openDashboard',
      {
        surface: 'content-script',
        route: 'settings',
      },
      contentScriptSender,
    )

    expectRuntimePolicy(
      'app.openDashboard',
      'content-script',
      contentScriptSender,
    )
    expect(backgroundMocks.tabsCreate).toHaveBeenCalledWith({
      url: 'chrome-extension://extension-id/dashboard.html#/settings',
    })
    expect(response).toBeNull()
    expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
    expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
    expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
  })

  it('rejects a problem details destination that differs from the actual LeetCode sender', async () => {
    const sender = {
      tab: { id: 7 },
      url: 'https://leetcode.com/problems/two-sum/',
    }
    await expect(
      async () =>
        await sendRuntimeMessage(
          'app.openDashboard',
          {
            surface: 'content-script',
            route: {
              kind: 'problem',
              problemSlug: 'add-two-numbers',
              view: 'history',
            },
          },
          sender,
        ),
    ).rejects.toThrow(/match the actual/i)
    expect(backgroundMocks.tabsCreate).not.toHaveBeenCalled()
    expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
  })

  it('registers sync status handling with content-script policy and response parsing', async () => {
    const contentScriptSender = {
      tab: { id: 7 },
      url: 'https://leetcode.com/problems/two-sum/',
    }

    const response = await sendRuntimeMessage(
      'sync.getStatus',
      {
        surface: 'content-script',
      },
      contentScriptSender,
    )

    expectRuntimePolicy('sync.getStatus', 'content-script', contentScriptSender)
    expectSyncFactoryForDb()
    expect(backgroundMocks.syncService.getStatus).toHaveBeenCalledTimes(1)
    expect(response).toEqual(syncStatusSchema.parse(syncStatus))
  })

  it('registers sync open checks with UI-surface policy and response parsing', async () => {
    const contentScriptSender = {
      tab: { id: 7 },
      url: 'https://leetcode.com/problems/two-sum/',
    }

    const response = await sendRuntimeMessage(
      'sync.checkRemoteOnOpen',
      {
        surface: 'content-script',
      },
      contentScriptSender,
    )

    expectRuntimePolicy(
      'sync.checkRemoteOnOpen',
      'content-script',
      contentScriptSender,
    )
    expectSyncFactoryForDb()
    expect(backgroundMocks.syncService.checkRemoteOnOpen).toHaveBeenCalledTimes(
      1,
    )
    expect(response).toEqual(syncActionResultSchema.parse(syncOpenCheckResult))
  })

  it('registers lightweight sync open-check requests without service access', async () => {
    const contentScriptSender = {
      tab: { id: 7 },
      url: 'https://leetcode.com/problems/two-sum/',
    }

    const response = await sendRuntimeMessage(
      'sync.requestOpenCheck',
      {
        surface: 'content-script',
      },
      contentScriptSender,
    )

    expectRuntimePolicy(
      'sync.requestOpenCheck',
      'content-script',
      contentScriptSender,
    )
    expect(
      backgroundMocks.syncAutoSync.requestOpenCheckAfterSurfaceOpen,
    ).toHaveBeenCalledTimes(1)
    expect(response).toBeNull()
    expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
    expect(backgroundMocks.createBackgroundSyncService).not.toHaveBeenCalled()
    expect(backgroundMocks.syncService.checkRemoteOnOpen).not.toHaveBeenCalled()
    expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
  })

  it('broadcasts sync invalidation after background clean open-check dependency settles', async () => {
    const syncAutoSyncDeps = readLatestSyncAutoSyncDeps()
    backgroundMocks.syncService.checkRemoteOnOpen.mockResolvedValueOnce({
      ...syncOpenCheckResult,
      outcome: 'no-change',
      reason: null,
      retryable: false,
    })

    const response = await syncAutoSyncDeps.runCleanPullCheck()

    expect(backgroundMocks.getAppDb).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.syncService.checkRemoteOnOpen).toHaveBeenCalledTimes(
      1,
    )
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      reason: 'sync-updated',
      source: 'dashboard',
      tags: ['sync'],
    })
    expect(response).toEqual(
      syncActionResultSchema.parse({
        ...syncOpenCheckResult,
        outcome: 'no-change',
        reason: null,
        retryable: false,
      }),
    )
  })

  it('rejects malformed lightweight sync open-check requests before scheduling', () => {
    expect(() =>
      sendRuntimeMessage('sync.requestOpenCheck', {
        surface: 'popup',
        confirmLocalOverwrite: true,
      }),
    ).toThrow()

    expect(
      backgroundMocks.assertCanSenderCallExtensionMethod,
    ).not.toHaveBeenCalledWith(
      'sync.requestOpenCheck',
      expect.anything(),
      expect.anything(),
    )
    expect(
      backgroundMocks.syncAutoSync.requestOpenCheckAfterSurfaceOpen,
    ).not.toHaveBeenCalled()
    expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
  })

  it('rejects malformed sync open check requests before service access', () => {
    expect(() =>
      sendRuntimeMessage('sync.checkRemoteOnOpen', {
        surface: 'popup',
        confirmLocalOverwrite: true,
      }),
    ).toThrow()

    expect(
      backgroundMocks.assertCanSenderCallExtensionMethod,
    ).not.toHaveBeenCalledWith(
      'sync.checkRemoteOnOpen',
      expect.anything(),
      expect.anything(),
    )
    expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
    expect(backgroundMocks.syncService.checkRemoteOnOpen).not.toHaveBeenCalled()
  })

  it('registers privileged directional sync dashboard actions with request and response parsing', async () => {
    const savedToken = await sendRuntimeMessage('sync.saveGithubToken', {
      surface: 'dashboard',
      token: '  github-token  ',
    })
    const createdGist = await sendRuntimeMessage('sync.createGithubGist', {
      surface: 'dashboard',
    })
    const connectedGist = await sendRuntimeMessage('sync.connectGithubGist', {
      surface: 'dashboard',
      gistId: ' gist_1 ',
    })
    const pulledLatest = await sendRuntimeMessage('sync.pullLatest', {
      surface: 'dashboard',
      confirmLocalOverwrite: true,
    })
    const pushedLocal = await sendRuntimeMessage('sync.pushLocal', {
      surface: 'dashboard',
      confirmRemoteOverwrite: true,
    })

    expectRuntimePolicy('sync.saveGithubToken', 'dashboard')
    expectRuntimePolicy('sync.createGithubGist', 'dashboard')
    expectRuntimePolicy('sync.connectGithubGist', 'dashboard')
    expectRuntimePolicy('sync.pullLatest', 'dashboard')
    expectRuntimePolicy('sync.pushLocal', 'dashboard')
    expect(backgroundMocks.syncService.saveGithubToken).toHaveBeenCalledWith(
      'github-token',
    )
    expect(backgroundMocks.syncService.createGithubGist).toHaveBeenCalledTimes(
      1,
    )
    expect(backgroundMocks.syncService.connectGithubGist).toHaveBeenCalledWith(
      'gist_1',
    )
    expect(backgroundMocks.syncService.pullLatest).toHaveBeenCalledWith({
      confirmLocalOverwrite: true,
    })
    expect(backgroundMocks.syncService.pushLocal).toHaveBeenCalledWith({
      confirmRemoteOverwrite: true,
    })
    for (const response of [
      savedToken,
      createdGist,
      connectedGist,
      pulledLatest,
      pushedLocal,
    ]) {
      expect(response).toEqual(syncActionResultSchema.parse(syncActionResult))
    }
  })

  it('delegates stored token validation through dashboard policy without accepting token payloads', async () => {
    const response = await sendRuntimeMessage(
      'sync.validateStoredGithubToken',
      {
        surface: 'dashboard',
      },
    )

    expectRuntimePolicy('sync.validateStoredGithubToken', 'dashboard')
    expectSyncFactoryForDb()
    expect(
      backgroundMocks.syncService.validateStoredGithubToken,
    ).toHaveBeenCalledTimes(1)
    expect(response).toEqual(syncActionResultSchema.parse(syncActionResult))

    vi.clearAllMocks()
    expect(() =>
      sendRuntimeMessage('sync.validateStoredGithubToken', {
        surface: 'dashboard',
        token: 'ghp_secret',
      }),
    ).toThrow()
    expect(
      backgroundMocks.syncService.validateStoredGithubToken,
    ).not.toHaveBeenCalled()
    expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
  })

  it('defaults sync.pushLocal overwrite confirmation to false', async () => {
    const response = await sendRuntimeMessage('sync.pushLocal', {
      surface: 'dashboard',
    })

    expectRuntimePolicy('sync.pushLocal', 'dashboard')
    expect(backgroundMocks.syncService.pushLocal).toHaveBeenCalledWith({
      confirmRemoteOverwrite: false,
    })
    expect(response).toEqual(syncActionResultSchema.parse(syncActionResult))
  })

  it('requires explicit dashboard confirmation before invoking installation erasure', async () => {
    const owner = await import('./installation-erasure')
    const commandId = crypto.randomUUID()
    const erase = vi.fn().mockResolvedValue({ status: 'erased' })
    const factory = vi
      .spyOn(owner, 'createBackgroundInstallationErasure')
      .mockReturnValue({
        erase,
        pending: () => Promise.resolve({ pending: false }),
      })
    try {
      for (const request of [
        { surface: 'dashboard', commandId },
        {
          surface: 'popup',
          commandId,
          confirmation: 'erase-installation',
        },
      ])
        expect(() =>
          sendRuntimeMessage('backup.eraseInstallation', request),
        ).toThrow()
      expect(factory).not.toHaveBeenCalled()
      await expect(
        sendRuntimeMessage('backup.eraseInstallation', {
          surface: 'dashboard',
          commandId,
          confirmation: 'erase-installation',
        }),
      ).resolves.toEqual({ status: 'erased' })
      expectRuntimePolicy('backup.eraseInstallation', 'dashboard')
      expect(erase).toHaveBeenCalledExactlyOnceWith(commandId)
      expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
    } finally {
      factory.mockRestore()
    }
  })

  it('passes parsed first-upload destination confirmation through the authorized dashboard handler', async () => {
    await sendRuntimeMessage('sync.pushLocal', {
      surface: 'dashboard',
      confirmInitialUploadTo: 'chosen-gist',
    })
    expectRuntimePolicy('sync.pushLocal', 'dashboard')
    expect(backgroundMocks.syncService.pushLocal).toHaveBeenCalledWith({
      confirmRemoteOverwrite: false,
      confirmInitialUploadTo: 'chosen-gist',
    })
  })

  it('defaults sync.pullLatest local overwrite confirmation to false', async () => {
    const response = await sendRuntimeMessage('sync.pullLatest', {
      surface: 'dashboard',
    })

    expectRuntimePolicy('sync.pullLatest', 'dashboard')
    expect(backgroundMocks.syncService.pullLatest).toHaveBeenCalledWith({
      confirmLocalOverwrite: false,
    })
    expect(response).toEqual(syncActionResultSchema.parse(syncActionResult))
  })

  it('runs sync remote restores through the queued mutation path without marking dirty', async () => {
    const workOrder: string[] = []
    backgroundMocks.syncService.pullLatest.mockImplementation(async () => {
      await readLatestSyncFactoryOptions().runRemoteRestore(async () => {
        workOrder.push('remote-restore')
        await backgroundMocks.flushDbSnapshot()
        return null
      })

      return syncActionResult
    })

    const response = await sendRuntimeMessage('sync.pullLatest', {
      surface: 'dashboard',
    })

    expect(response).toEqual(syncActionResult)
    expect(workOrder).toEqual(['remote-restore'])
    expect(backgroundMocks.readSyncMetadata).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.markSyncLocalDataChanged).not.toHaveBeenCalled()
    expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(500)
    expect(backgroundMocks.syncService.pushLocal).not.toHaveBeenCalled()
  })

  it('aborts queued sync remote restores when local data becomes dirty first', async () => {
    let remoteWorkRan = false
    backgroundMocks.readSyncMetadata.mockResolvedValueOnce(dirtySyncMetadata)
    backgroundMocks.syncService.pullLatest.mockImplementation(async () => {
      await readLatestSyncFactoryOptions().runRemoteRestore(() => {
        remoteWorkRan = true

        return Promise.resolve(null)
      })

      return syncActionResult
    })

    await expect(
      sendRuntimeMessage('sync.pullLatest', {
        surface: 'dashboard',
      }),
    ).rejects.toThrow(/Local data changed/)

    expect(remoteWorkRan).toBe(false)
    expect(backgroundMocks.markSyncLocalDataChanged).not.toHaveBeenCalled()
    expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
  })

  it('registers all import methods and serializes previews with edits and sync restores', async () => {
    registerBackgroundHandlers()
    expect(backgroundMocks.handlers.has('imports.preview')).toBe(true)
    expect(backgroundMocks.handlers.has('imports.apply')).toBe(true)
    expect(backgroundMocks.handlers.has('imports.retryPersistence')).toBe(true)

    const editGate = createDeferred<typeof trackForEditResponse>()
    backgroundMocks.updateTrack.mockReturnValueOnce(editGate.promise)
    const editPromise = sendRuntimeMessage('tracks.updateTrack', {
      ...createTrackRequest(),
      trackId: 'leetcode-75',
    })
    await waitUntil(() =>
      expect(backgroundMocks.updateTrack).toHaveBeenCalled(),
    )

    const importRequest = {
      surface: 'dashboard',
      fileText: '{"format":"cognipace-content","version":1}',
    }
    const previewAfterEdit = sendRuntimeMessage(
      'imports.preview',
      importRequest,
    )
    await Promise.resolve()
    expect(backgroundMocks.previewContentImport).not.toHaveBeenCalled()

    editGate.resolve(trackForEditResponse)
    await Promise.all([editPromise, previewAfterEdit])
    expect(backgroundMocks.previewContentImport).toHaveBeenCalledTimes(1)

    let restoreStarted = false
    const restoreGate = createDeferred<void>()
    backgroundMocks.syncService.pullLatest.mockImplementationOnce(async () => {
      await readLatestSyncFactoryOptions().runRemoteRestore(async () => {
        restoreStarted = true
        await restoreGate.promise
        return null
      })
      return syncActionResult
    })

    const syncPromise = sendRuntimeMessage('sync.pullLatest', {
      surface: 'dashboard',
    })
    await waitUntil(() => expect(restoreStarted).toBe(true))
    const previewCallsBeforeRestoreRelease =
      backgroundMocks.previewContentImport.mock.calls.length
    const previewAfterRestore = sendRuntimeMessage(
      'imports.preview',
      importRequest,
    )
    await Promise.resolve()
    expect(backgroundMocks.previewContentImport).toHaveBeenCalledTimes(
      previewCallsBeforeRestoreRelease,
    )

    restoreGate.resolve()
    await Promise.all([syncPromise, previewAfterRestore])
    expect(backgroundMocks.previewContentImport).toHaveBeenCalledTimes(
      previewCallsBeforeRestoreRelease + 1,
    )
  })

  it('requires refreshed command identities before reset or deletion mutates data', () => {
    registerBackgroundHandlers()
    for (const [method, data] of [
      [
        'practice.resetSchedule',
        { surface: 'dashboard', problemSlug: 'two-sum', keepLog: true },
      ],
      [
        'problems.resetProblemData',
        { surface: 'dashboard', problemSlugs: ['two-sum'] },
      ],
      [
        'problems.deleteProblem',
        { surface: 'dashboard', problemSlug: 'two-sum' },
      ],
      [
        'problems.bulkDelete',
        { surface: 'dashboard', problemSlugs: ['two-sum'] },
      ],
      ['backup.resetLocalData', { surface: 'dashboard' }],
    ] as const) {
      expect(() =>
        backgroundMocks.handlers.get(method)!({
          data,
          sender: extensionSender,
        }),
      ).toThrow('Refresh required')
    }
    expect(backgroundMocks.prepareProblemDataReplacement).not.toHaveBeenCalled()
    expect(backgroundMocks.markSyncLocalDataChanged).not.toHaveBeenCalled()
  })
  it('binds one accepted bulk reset ID to all selected slugs, retries publication only and reconciles Data Management retry', async () => {
    registerBackgroundHandlers()
    const handler = backgroundMocks.handlers.get('problems.resetProblemData')!
    const request = {
      surface: 'dashboard',
      commandId: 'accepted-bulk',
      problemSlugs: ['two-sum', 'add-two-numbers'],
    }
    const message = (data: unknown) =>
      handler({ data, sender: extensionSender })
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('disk unavailable'),
    )
    expect(await message(request)).toMatchObject({
      status: 'persistence-pending',
    })
    await expect(
      message({ ...request, problemSlugs: ['two-sum'] }),
    ).rejects.toThrow('identity conflict')
    expect(await message(request)).toMatchObject({ status: 'durable' })
    expect(backgroundMocks.prepareProblemDataReplacement).toHaveBeenCalledTimes(
      1,
    )
    expect(await message(request)).toMatchObject({ status: 'durable' })
    expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(2)
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('disk unavailable'),
    )
    const second = { ...request, commandId: 'accepted-second' }
    expect(await message(second)).toMatchObject({
      status: 'persistence-pending',
    })
    expect(
      await backgroundMocks.handlers.get('backup.retryPendingReplacement')!({
        data: { surface: 'dashboard' },
        sender: extensionSender,
      }),
    ).toMatchObject({ status: 'durable' })
    expect(await message(second)).toMatchObject({ status: 'durable' })
    expect(backgroundMocks.prepareProblemDataReplacement).toHaveBeenCalledTimes(
      2,
    )
  })

  it('routes single and bulk deletions through coordinated pair publication', async () => {
    for (const [method, request] of [
      [
        'problems.deleteProblem',
        {
          surface: 'dashboard',
          problemSlug: 'two-sum',
          commandId: 'single-delete',
        },
      ],
      [
        'problems.bulkDelete',
        {
          surface: 'dashboard',
          problemSlugs: ['two-sum', 'add-two-numbers'],
          commandId: 'bulk-delete',
        },
      ],
    ] as const) {
      expect(await sendRuntimeMessage(method, request)).toMatchObject({
        status: 'durable',
        kind: 'problem-delete',
      })
    }
    expect(backgroundMocks.prepareProblemDataReplacement).toHaveBeenCalledTimes(
      2,
    )
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenLastCalledWith(
      expect.objectContaining({
        tags: expect.arrayContaining([
          'notes',
          'submissions',
          'practice',
          'tracks',
        ]) as string[],
      }),
    )
  })

  it('wires committed imports to snapshot, dirty-mark, invalidation, and sync scheduling', async () => {
    const response = await sendRuntimeMessage('imports.apply', {
      surface: 'dashboard',
      fileText: '{"format":"cognipace-content","version":1}',
      fingerprint: 'a'.repeat(64),
    })

    expectRuntimePolicy('imports.apply', 'dashboard')
    expect(backgroundMocks.applyContentImport).toHaveBeenCalledWith(
      backgroundMocks.db,
      '{"format":"cognipace-content","version":1}',
      'a'.repeat(64),
    )
    expect(backgroundMocks.markSyncLocalDataChanged).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      reason: 'problem-catalog-updated',
      source: 'dashboard',
      tags: ['problems', 'tracks', 'analytics'],
    })
    expect(
      backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
    ).toHaveBeenCalledTimes(1)
    expect(response).toMatchObject({ status: 'saved' })
  })

  it('registers active-track handling with runtime serialization', async () => {
    const dueAt = new Date('2026-03-01T00:00:00.000Z')
    backgroundMocks.getActiveTrack.mockResolvedValue(createActiveTrack(dueAt))

    const response = await sendRuntimeMessage('tracks.getActiveTrack', {
      surface: 'popup',
    })

    expectRuntimePolicy('tracks.getActiveTrack', 'popup')
    expect(backgroundMocks.getActiveTrack).toHaveBeenCalledWith(
      backgroundMocks.db,
    )
    expect(response).toMatchObject({
      track: {
        id: 'leetcode-75',
        dueAt: dueAt.toISOString(),
      },
      activeGroup: {
        title: 'Arrays and Hashing',
      },
      progress: {
        completedCount: 1,
        totalCount: 2,
        percent: 50,
      },
      nextProblem: {
        slug: 'two-sum',
      },
    })
  })

  it('registers track workspace handling with request and response parsing', async () => {
    const request = {
      surface: 'dashboard',
      at: '2026-01-01T10:00:00.000Z',
    } as const

    const response = await sendRuntimeMessage('tracks.getWorkspace', request)

    expectRuntimePolicy('tracks.getWorkspace', 'dashboard')
    expect(backgroundMocks.getWorkspace).toHaveBeenCalledWith(
      backgroundMocks.db,
      tracksGetWorkspaceRequestSchema.parse(request),
    )
    expect(response).toEqual(trackWorkspaceResponseSchema.parse(response))

    backgroundMocks.getWorkspace.mockResolvedValueOnce({
      ...trackWorkspaceResponse,
      generatedAt: 'not-a-date',
    })
    await expect(
      sendRuntimeMessage('tracks.getWorkspace', request),
    ).rejects.toThrow()
  })

  it('registers track edit handling for create and edit requests', async () => {
    const createRequest = { surface: 'dashboard' } as const
    const editRequest = {
      surface: 'dashboard',
      trackId: 'leetcode-75',
    } as const

    const createResponse = await sendRuntimeMessage(
      'tracks.getTrackForEdit',
      createRequest,
    )
    const editResponse = await sendRuntimeMessage(
      'tracks.getTrackForEdit',
      editRequest,
    )

    expectRuntimePolicy('tracks.getTrackForEdit', 'dashboard')
    expectRuntimePolicy('tracks.getTrackForEdit', 'dashboard')
    expect(backgroundMocks.getTrackForEdit).toHaveBeenNthCalledWith(
      1,
      backgroundMocks.db,
      tracksGetTrackForEditRequestSchema.parse(createRequest),
    )
    expect(backgroundMocks.getTrackForEdit).toHaveBeenNthCalledWith(
      2,
      backgroundMocks.db,
      tracksGetTrackForEditRequestSchema.parse(editRequest),
    )
    expect(createResponse).toEqual(
      trackForEditResponseSchema.parse(createResponse),
    )
    expect(editResponse).toEqual(trackForEditResponseSchema.parse(editResponse))
  })

  it('flushes and broadcasts tracks invalidation after active selection writes', async () => {
    await expectTrackWrite({
      method: 'tracks.setActiveTrack',
      request: {
        surface: 'dashboard',
        trackId: 'leetcode-75',
      },
      schema: tracksSetActiveTrackRequestSchema,
      service: backgroundMocks.setActiveTrack,
      expectedResponse: null,
      expectedTags: ['tracks'],
    })

    await expectTrackWrite({
      method: 'tracks.clearActiveTrack',
      request: {
        surface: 'dashboard',
      },
      schema: tracksClearActiveTrackRequestSchema,
      service: backgroundMocks.clearActiveTrack,
      expectedResponse: null,
      expectedTags: ['tracks'],
    })
  })

  it('flushes and broadcasts tracks plus problems invalidation after management writes', async () => {
    await expectTrackWrite({
      method: 'tracks.removeProblem',
      request: {
        surface: 'dashboard',
        trackId: 'leetcode-75',
        problemSlug: 'two-sum',
      },
      schema: tracksRemoveProblemRequestSchema,
      service: backgroundMocks.removeTrackProblem,
      expectedResponse: null,
      expectedTags: ['tracks', 'problems'],
    })

    await expectTrackWrite({
      method: 'tracks.createTrack',
      request: createTrackRequest(),
      schema: tracksCreateTrackRequestSchema,
      service: backgroundMocks.createTrack,
      expectedResponse: parsedTrackForEditResponse,
      expectedTags: ['tracks', 'problems'],
    })

    await expectTrackWrite({
      method: 'tracks.updateTrack',
      request: {
        ...createTrackRequest(),
        trackId: 'leetcode-75',
      },
      schema: tracksUpdateTrackRequestSchema,
      service: backgroundMocks.updateTrack,
      expectedResponse: parsedTrackForEditResponse,
      expectedTags: ['tracks', 'problems'],
    })

    await expectTrackWrite({
      method: 'tracks.deleteTrack',
      request: {
        surface: 'dashboard',
        trackId: 'leetcode-75',
      },
      schema: tracksDeleteTrackRequestSchema,
      service: backgroundMocks.deleteTrack,
      expectedResponse: null,
      expectedTags: ['tracks', 'problems'],
    })

    await expectTrackWrite({
      method: 'tracks.resetTrackProgress',
      request: {
        surface: 'dashboard',
        trackId: 'leetcode-75',
      },
      schema: tracksResetTrackProgressRequestSchema,
      service: backgroundMocks.resetTrackProgress,
      expectedResponse: null,
      expectedTags: ['tracks', 'problems'],
    })
  })

  it('broadcasts cross-surface invalidation after settings writes', async () => {
    const updatedSettings = {
      ...defaultUserSettings,
      assessment: {
        ...defaultUserSettings.assessment,
        strictTiming: true,
      },
    }
    backgroundMocks.updateSettings.mockResolvedValue(updatedSettings)

    const response = await sendRuntimeMessage('settings.updateSettings', {
      surface: 'popup',
      patch: { assessment: { strictTiming: true } },
    })

    expectRuntimePolicy('settings.updateSettings', 'popup')
    expect(backgroundMocks.updateSettings).toHaveBeenCalledWith(
      backgroundMocks.db,
      { assessment: { strictTiming: true } },
    )
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      reason: 'settings-updated',
      source: 'popup',
      tags: ['settings'],
    })
    expectFlushBeforeBroadcast()
    expect(response).toBe(updatedSettings)

    vi.clearAllMocks()
    const toggleResponse = await sendRuntimeMessage(
      'settings.toggleStudyMode',
      {
        surface: 'popup',
      },
    )

    expectRuntimePolicy('settings.toggleStudyMode', 'popup')
    expect(backgroundMocks.toggleStudyMode).toHaveBeenCalledWith(
      backgroundMocks.db,
    )
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      reason: 'settings-updated',
      source: 'popup',
      tags: ['settings'],
    })
    expectFlushBeforeBroadcast()
    expect(toggleResponse).toBeNull()

    vi.clearAllMocks()
    const cycleResponse = await sendRuntimeMessage('settings.cycleThemeMode', {
      surface: 'dashboard',
    })

    expectRuntimePolicy('settings.cycleThemeMode', 'dashboard')
    expect(backgroundMocks.cycleThemeMode).toHaveBeenCalledWith(
      backgroundMocks.db,
    )
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      reason: 'settings-updated',
      source: 'dashboard',
      tags: ['settings'],
    })
    expectFlushBeforeBroadcast()
    expect(cycleResponse).toBeNull()
  })

  it('acknowledges settings only after flush resolves and blocks later writes while local saving fails', async () => {
    const gate = createDeferred<void>()
    backgroundMocks.flushDbSnapshot.mockReturnValueOnce(gate.promise)
    const first = sendRuntimeMessage('settings.updateSettings', {
      surface: 'popup',
      patch: { assessment: { strictTiming: true } },
    })
    await waitUntil(() =>
      expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1),
    )
    expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
    gate.reject(new Error('IDB transaction aborted'))
    await expect(first).rejects.toThrow('Local data still needs saving')
    expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()

    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('IDB still unavailable'),
    )
    await expect(
      sendRuntimeMessage('settings.updateSettings', {
        surface: 'popup',
        patch: { assessment: { strictTiming: false } },
      }),
    ).rejects.toThrow('Local data still needs saving')
    expect(backgroundMocks.updateSettings).toHaveBeenCalledTimes(1)

    await expect(
      sendRuntimeMessage('settings.updateSettings', {
        surface: 'popup',
        patch: { assessment: { strictTiming: false } },
      }),
    ).resolves.toBeDefined()
    expect(backgroundMocks.updateSettings).toHaveBeenCalledTimes(2)
  })

  it.each(['settings.toggleStudyMode', 'settings.cycleThemeMode'] as const)(
    'acknowledges a recovered %s retry without toggling again',
    async (method) => {
      backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
        new Error('IDB unavailable'),
      )
      await expect(
        sendRuntimeMessage(method, { surface: 'popup' }),
      ).rejects.toThrow('Local data still needs saving')
      await expect(
        sendRuntimeMessage(method, { surface: 'popup' }),
      ).resolves.toBeNull()
      const write =
        method === 'settings.toggleStudyMode'
          ? backgroundMocks.toggleStudyMode
          : backgroundMocks.cycleThemeMode
      expect(write).toHaveBeenCalledTimes(1)
      expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledTimes(
        1,
      )
      expect(
        backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
      ).toHaveBeenCalledTimes(1)
    },
  )

  it('acknowledges a recovered track creation without creating a duplicate', async () => {
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('IDB unavailable'),
    )
    await expect(
      sendRuntimeMessage('tracks.createTrack', createTrackRequest()),
    ).rejects.toThrow('Local data still needs saving')
    await expect(
      sendRuntimeMessage('tracks.createTrack', createTrackRequest()),
    ).resolves.toEqual(parsedTrackForEditResponse)
    expect(backgroundMocks.createTrack).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledTimes(1)
  })

  it('expires a recovered toggle acknowledgment when an export intervenes', async () => {
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('IDB unavailable'),
    )
    await expect(
      sendRuntimeMessage('settings.toggleStudyMode', { surface: 'popup' }),
    ).rejects.toThrow('Local data still needs saving')
    await exportTransferFixture()
    await expect(
      sendRuntimeMessage('settings.toggleStudyMode', { surface: 'popup' }),
    ).resolves.toBeNull()
    expect(backgroundMocks.toggleStudyMode).toHaveBeenCalledTimes(2)
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledTimes(2)
  })

  it('expires a recovered toggle acknowledgment when a practice review intervenes', async () => {
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('IDB unavailable'),
    )
    await expect(
      sendRuntimeMessage('settings.toggleStudyMode', { surface: 'popup' }),
    ).rejects.toThrow('Local data still needs saving')
    await sendRuntimeMessage('practice.saveReviewResult', saveCommandRequest)
    await sendRuntimeMessage('settings.toggleStudyMode', { surface: 'popup' })
    expect(backgroundMocks.toggleStudyMode).toHaveBeenCalledTimes(2)
    expect(backgroundMocks.executePracticeReviewCommand).toHaveBeenCalledTimes(
      1,
    )
  })

  it('executes a different generic action after recovering a failed toggle', async () => {
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('IDB unavailable'),
    )
    await expect(
      sendRuntimeMessage('settings.toggleStudyMode', { surface: 'popup' }),
    ).rejects.toThrow('Local data still needs saving')
    await expect(
      sendRuntimeMessage('settings.cycleThemeMode', { surface: 'popup' }),
    ).resolves.toBeNull()
    expect(backgroundMocks.toggleStudyMode).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.cycleThemeMode).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledTimes(2)
  })

  it('blocks restore, reset, and sync push while a failed settings snapshot remains unsaved', async () => {
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('IDB unavailable'),
    )
    await expect(
      sendRuntimeMessage('settings.updateSettings', {
        surface: 'popup',
        patch: { assessment: { strictTiming: true } },
      }),
    ).rejects.toThrow('Local data still needs saving')
    backgroundMocks.flushDbSnapshot.mockRejectedValue(
      new Error('IDB unavailable'),
    )

    await expect(restoreTransferFixture(validBackup)).rejects.toThrow(
      'Local data still needs saving',
    )
    await expect(
      sendRuntimeMessage('backup.resetLocalData', {
        surface: 'dashboard',
      }),
    ).rejects.toThrow('Local data still needs saving')
    await expect(
      sendRuntimeMessage('sync.pushLocal', {
        surface: 'dashboard',
      }),
    ).rejects.toThrow('Local data still needs saving')
    expect(backgroundMocks.backupRestoreFullBackup).not.toHaveBeenCalled()
    expect(backgroundMocks.backupResetLocalData).not.toHaveBeenCalled()
    expect(backgroundMocks.syncService.pushLocal).not.toHaveBeenCalled()

    backgroundMocks.flushDbSnapshot.mockResolvedValue(undefined)
    await sendRuntimeMessage('sync.pushLocal', { surface: 'dashboard' })
    expect(backgroundMocks.syncService.pushLocal).toHaveBeenCalledTimes(1)
    expect(
      backgroundMocks.flushDbSnapshot.mock.invocationCallOrder.at(-1),
    ).toBeLessThan(
      backgroundMocks.syncService.pushLocal.mock.invocationCallOrder[0]!,
    )
    await sendRuntimeMessage('settings.updateSettings', {
      surface: 'popup',
      patch: { assessment: { strictTiming: true } },
    })
    expect(backgroundMocks.updateSettings).toHaveBeenCalledTimes(2)
  })

  it('publishes a failed settings mutation once before admitting a later practice review', async () => {
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('IDB unavailable'),
    )
    await expect(
      sendRuntimeMessage('settings.updateSettings', {
        surface: 'popup',
        patch: { assessment: { strictTiming: true } },
      }),
    ).rejects.toThrow('Local data still needs saving')
    expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
    expect(
      backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
    ).not.toHaveBeenCalled()

    await expect(
      sendRuntimeMessage('practice.saveReviewResult', saveCommandRequest),
    ).resolves.toEqual(commandResult)
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      reason: 'settings-updated',
      source: 'popup',
      tags: ['settings'],
    })
    expect(
      backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
    ).toHaveBeenCalledTimes(2)
    expect(
      backgroundMocks.broadcastCacheInvalidation.mock.invocationCallOrder[0],
    ).toBeLessThan(
      backgroundMocks.executePracticeReviewCommand.mock.invocationCallOrder[0]!,
    )
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledTimes(2)
  })

  it('reads settings through the runtime policy and DB boundary', async () => {
    const response = await sendRuntimeMessage('settings.getSettings', {
      surface: 'dashboard',
    })

    expectRuntimePolicy('settings.getSettings', 'dashboard')
    expect(backgroundMocks.getSettings).toHaveBeenCalledWith(backgroundMocks.db)
    expect(response).toBe(defaultUserSettings)
  })

  it('rejects invalid settings patches before writing or broadcasting', () => {
    expect(() =>
      sendRuntimeMessage('settings.updateSettings', {
        surface: 'dashboard',
        patch: { practice: { dailyGoal: 0 } },
      }),
    ).toThrow()
    expect(backgroundMocks.updateSettings).not.toHaveBeenCalled()
    expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
    expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
  })

  it('reads the Library without flushing or broadcasting invalidation', async () => {
    const response = await sendRuntimeMessage('problems.getLibrary', {
      surface: 'dashboard',
      at: '2026-01-01T10:00:00.000Z',
    })

    expectRuntimePolicy('problems.getLibrary', 'dashboard')
    expect(backgroundMocks.getProblemLibrary).toHaveBeenCalledWith(
      backgroundMocks.db,
      {
        surface: 'dashboard',
        at: '2026-01-01T10:00:00.000Z',
      },
    )
    expect(response).toEqual(problemLibraryResponse)
    expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
    expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
  })

  it('routes a visible legacy Gist preview from Settings through the real handler and Sync service before applying its token', async () => {
    vi.useRealTimers()
    const actual = await vi.importActual<
      typeof import('@/features/sync/server/sync-service')
    >('@/features/sync/server/sync-service')
    const { defaultSyncMetadata } = await vi.importActual<
      typeof import('@/features/sync/data/sync-metadata-store')
    >('@/features/sync/data/sync-metadata-store')
    const metadata = {
      ...defaultSyncMetadata,
      ...cleanSyncMetadata,
      lastSyncDirection: 'pull' as const,
    }
    const legacy = createFrozenV6BackupFixture()
    const getGist = vi.fn().mockResolvedValue({
      id: 'gist_1',
      htmlUrl: 'https://gist.github.com/gist_1',
      updatedAt: syncTimestamp,
      remoteVersion: 'remote-preview-version',
      content: JSON.stringify({
        syncEnvelopeVersion: 1,
        app: 'cognipace',
        exportedAt: legacy.exportedAt,
        dataUpdatedAt: legacy.exportedAt,
        backup: legacy,
      }),
      contentTruncated: false,
      rawUrl: null,
    })
    backgroundMocks.createBackgroundSyncService.mockImplementation(
      (_db: unknown, _broadcast: unknown, options: SyncFactoryOptions) =>
        actual.createSyncService({
          readToken: () => Promise.resolve('test-token'),
          saveToken: () => Promise.resolve(),
          deleteToken: () => Promise.resolve(),
          getTokenStatus: () => Promise.resolve(syncStatus.tokenStatus),
          createGitHubClient: () => ({
            getGist,
            validateToken: vi.fn(),
            createSyncGist: vi.fn(),
            updateSyncGist: vi.fn(),
          }),
          readMetadata: () => Promise.resolve(metadata),
          writeMetadata: (patch) => Promise.resolve({ ...metadata, ...patch }),
          exportFullBackup: options.exportFullBackup,
          flushDbSnapshot:
            backgroundMocks.flushDbSnapshot as () => Promise<void>,
          broadcastInvalidation: () => Promise.resolve(),
          runReplacement: options.runReplacement,
          runFullBackupReplacement: options.runFullBackupReplacement,
          previewRemoteRestore: options.previewRemoteRestore,
          reconcileRemoteRestore: options.reconcileRemoteRestore,
          runRemoteRestore: options.runRemoteRestore,
          syncCoordinator: actual.createSyncOperationCoordinator(),
          now: () => new Date(syncTimestamp),
        }),
    )
    const onPullLatest = async (
      input: {
        confirmLocalOverwrite?: boolean
        confirmationToken?: string
      } = {},
    ) =>
      syncActionResultSchema.parse(
        await sendRuntimeMessage('sync.pullLatest', {
          surface: 'dashboard',
          ...input,
        }),
      )
    const panel = render(
      createElement(GitHubSyncPanel, {
        status: syncStatus,
        actions: {
          onPullLatest,
          onConnectGist: vi.fn(),
          onCreateGist: vi.fn(),
          onDeleteToken: vi.fn(),
          onPushLocal: vi.fn(),
          onSaveToken: vi.fn(),
          onSetAutoSyncEnabled: vi.fn(),
          onValidateStoredToken: vi.fn(),
          onValidateToken: vi.fn(),
        },
      }),
    )
    try {
      act(() => {
        fireEvent.click(screen.getByRole('button', { name: 'Pull latest' }))
      })
      await screen.findByRole('dialog', { name: 'Force pull from Gist' })
      expect(
        screen.getByRole('dialog', { name: 'Force pull from Gist' }),
      ).toHaveTextContent('backup version 6')
      expect(screen.getByRole('dialog')).toHaveTextContent(
        'contains no Notes archive',
      )
      expect(backgroundMocks.backupRestoreFullBackup).not.toHaveBeenCalled()
      act(() => {
        fireEvent.click(screen.getByRole('button', { name: 'Force pull' }))
      })
      await screen.findByRole('dialog', { name: 'Pull complete' })
      expect(backgroundMocks.backupRestoreFullBackup).toHaveBeenCalledTimes(1)
      expect(getGist).toHaveBeenCalledTimes(2)
      expect(
        screen.getByRole('dialog', { name: 'Pull complete' }),
      ).toBeVisible()
    } finally {
      panel.unmount()
      cleanup()
    }
  })

  it('exports inside an explicitly owned sync queue without nesting queue admission', async () => {
    backgroundMocks.syncService.pushLocal.mockImplementationOnce(async () => {
      const pair = await readLatestSyncFactoryOptions().exportFullBackup()
      expect(pair).toEqual({ backup: validBackup, revision: 1 })
      return syncActionResult
    })
    await expect(
      sendRuntimeMessage('sync.pushLocal', { surface: 'dashboard' }),
    ).resolves.toEqual(syncActionResult)
  })

  it('queues an unowned sync export behind an unrelated mutation even while that mutation owns the queue', async () => {
    await sendRuntimeMessage('sync.getStatus', { surface: 'dashboard' })
    const options = readLatestSyncFactoryOptions()
    const { runInMutationQueue } = await import('./mutation-queue')
    const gate = createDeferred<void>()
    const started = vi.fn()
    const mutation = runInMutationQueue(async () => {
      started()
      await gate.promise
    })
    await waitUntil(() => expect(started).toHaveBeenCalled())
    const exported = options.exportFullBackup()
    await Promise.resolve()
    expect(backgroundMocks.backupExportFullBackup).not.toHaveBeenCalled()
    gate.resolve()
    await mutation
    await expect(exported).resolves.toEqual({
      backup: validBackup,
      revision: 1,
    })
  })

  it('preserves original validated report bytes in the registered export result', async () => {
    const archive = await makeNotesArchive()
    const report = archive.payloads.find((row) => row.kind === 'feedback-v1')!
    if (report.kind !== 'feedback-v1') throw new Error('Missing report fixture')
    const body = Object.fromEntries(
      Object.entries(report.body).reverse(),
    ) as typeof report.body
    body.summary = '  registered export original bytes  '
    archive.payloads[archive.payloads.indexOf(report)] = await makeNotesPayload(
      'feedback-v1',
      body,
      report.id,
    )
    backgroundMocks.backupExportFullBackup.mockResolvedValue({
      ...validBackup,
      notesArchive: archive,
    })
    const result = (await exportTransferFixture()) as typeof validBackup
    await assertArchiveReferences(result.notesArchive, ['two-sum'])
    expect(
      JSON.stringify(
        result.notesArchive.payloads.find((row) => row.id === report.id)!.body,
      ),
    ).toBe(JSON.stringify(body))
  })

  it('registers backup export handling with dashboard policy', async () => {
    const response = await exportTransferFixture()

    expectRuntimePolicy('backup.beginTransfer', 'dashboard')
    expect(backgroundMocks.backupExportFullBackup).toHaveBeenCalledWith(
      backgroundMocks.db,
    )
    expect(response).toEqual(validBackup)
  })

  it('registers backup validation without flushing the snapshot', async () => {
    const response = (await previewTransferFixture(validBackup)).preview

    expectRuntimePolicy('backup.finishTransfer', 'dashboard')
    expect(backgroundMocks.backupValidateFullBackup).toHaveBeenCalledWith(
      validBackup,
    )
    expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
    expect(backupRestorePreviewSchema.parse(response).counts.problems).toBe(
      validBackupSummary.counts.problems,
    )
  })

  it('passes backup payloads to service-owned validation before app and version rejection', async () => {
    const mismatchedBackup = {
      ...validBackup,
      app: 'other-app',
      schemaVersion: backupSchemaVersion + 1,
    }

    const response = (await previewTransferFixture(mismatchedBackup)).preview

    expectRuntimePolicy('backup.finishTransfer', 'dashboard')
    expect(backgroundMocks.backupValidateFullBackup).toHaveBeenCalledWith(
      mismatchedBackup,
    )
    expect(response).toEqual({
      ...validBackupSummary,
      confirmationToken: 'a3e4bc9c-f233-4abc-b00c-026758671151',
      sourceSchemaVersion: backupSchemaVersion + 1,
      archiveAbsent: false,
      removesCurrentArchive: false,
    })
  })

  it('registers restore handling with snapshot flush and broad invalidation', async () => {
    const response = await restoreTransferFixture(validBackup)

    expectRuntimePolicy('backup.finishTransfer', 'dashboard')
    expect(backgroundMocks.backupRestoreFullBackup).toHaveBeenCalledWith(
      backgroundMocks.db,
      { data: validBackup.data, summary: validBackupSummary },
    )
    expect(response).toEqual({
      status: 'durable',
      syncMetadataPending: false,
      kind: 'restore',
      summary: validBackupSummary,
    })
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      reason: 'problem-catalog-updated',
      source: 'dashboard',
      hintConnectionReset: true,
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
    expectFlushBeforeBroadcast()
  })

  it('authenticates strict transfer methods and disabled object routes before any storage access', async () => {
    await enableTransferStore()
    const storage = vi.spyOn(transferLocalOverride!, 'transact')
    const actual =
      await vi.importActual<typeof import('./runtime-policy')>(
        './runtime-policy',
      )
    backgroundMocks.assertCanSenderCallExtensionMethod.mockImplementation(
      actual.assertCanSenderCallExtensionMethod,
    )
    registerBackgroundHandlers()
    storage.mockClear()
    const handle = {
      sessionId: crypto.randomUUID(),
      ownerToken: crypto.randomUUID(),
    }
    const cases = [
      [
        'backup.beginTransfer',
        { direction: 'import', requestId: crypto.randomUUID() },
      ],
      ['backup.readTransferChunk', { ...handle, sequence: 0 }],
      ['backup.appendTransferChunk', { ...handle, sequence: 0, text: '{}' }],
      [
        'backup.finishTransfer',
        { ...handle, chunks: 1, digest: '0'.repeat(64) },
      ],
      ['backup.cancelTransfer', handle],
    ] as const
    for (const [method, payload] of cases) {
      const handler = backgroundMocks.handlers.get(method)!
      expect(() =>
        handler({
          data: { surface: 'dashboard', ...payload, callerOwner: 'forged' },
          sender: extensionSender,
        }),
      ).toThrow()
      expect(() =>
        handler({
          data: { surface: 'dashboard', ...payload },
          sender: {
            url: 'https://leetcode.com/problems/two-sum/',
            tab: { id: 1 },
            documentId: 'bad',
          },
        }),
      ).toThrow(/cannot claim/)
      expect(() =>
        handler({
          data: { surface: 'dashboard', ...payload },
          sender: { url: extensionSender.url },
        }),
      ).toThrow(/document identity/)
    }
    for (const [method, payload] of [
      ['backup.exportFullBackup', {}],
      ['backup.validateFullBackup', { backup: validBackup }],
      [
        'backup.restoreFullBackup',
        { backup: validBackup, confirmationToken: crypto.randomUUID() },
      ],
    ] as const)
      expect(() =>
        backgroundMocks.handlers.get(method)!({
          data: { surface: 'dashboard', ...payload },
          sender: extensionSender,
        }),
      ).toThrow(/not allowed/)
    expect(storage).not.toHaveBeenCalled()
    expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
  })
  it('binds transfer input, preview, finish, read and explicit resume to the actual dashboard document and capability', async () => {
    const selected = await previewTransferFixture(validBackup)
    const handlers = new Map(backgroundMocks.handlers)
    const forged = {
      ...extensionSender,
      documentId: 'different-dashboard-document',
    }
    const finishes = () =>
      handlers.get('backup.finishTransfer')!({
        data: {
          surface: 'dashboard',
          ...selected.finish,
          confirmationToken: selected.preview.confirmationToken,
        },
        sender: forged,
      })
    await expect(finishes()).rejects.toThrow(/owner/i)
    await expect(
      handlers.get('backup.beginTransfer')!({
        data: {
          surface: 'dashboard',
          direction: 'import',
          requestId: crypto.randomUUID(),
          resume: {
            sessionId: selected.finish.sessionId,
            ownerToken: selected.finish.ownerToken,
          },
        },
        sender: forged,
      }),
    ).rejects.toThrow(/owner/i)
    await expect(
      handlers.get('backup.cancelTransfer')!({
        data: {
          surface: 'dashboard',
          sessionId: selected.finish.sessionId,
          ownerToken: crypto.randomUUID(),
        },
        sender: extensionSender,
      }),
    ).rejects.toThrow(/owner/i)
    await expect(
      handlers.get('backup.readTransferChunk')!({
        data: {
          surface: 'dashboard',
          sessionId: selected.finish.sessionId,
          ownerToken: selected.finish.ownerToken,
          sequence: 0,
        },
        sender: forged,
      }),
    ).rejects.toThrow(/owner/i)
    expect(backgroundMocks.backupRestoreFullBackup).not.toHaveBeenCalled()
    await selected.message('backup.finishTransfer', {
      surface: 'dashboard',
      ...selected.finish,
      confirmationToken: selected.preview.confirmationToken,
    })
    expect(backgroundMocks.backupRestoreFullBackup).toHaveBeenCalledTimes(1)
  })

  it.each(['persistence', 'metadata'] as const)(
    'completes transfer receipts after generic Retry saving settles %s without applying SQL again',
    async (failure) => {
      const selected = await previewTransferFixture(validBackup)
      const token = selected.preview.confirmationToken
      if (failure === 'persistence')
        backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
          new Error('disk down'),
        )
      else
        backgroundMocks.markSyncLocalDataChanged
          .mockResolvedValueOnce(dirtySyncMetadata)
          .mockRejectedValueOnce(new Error('metadata down'))
      const first = await selected.message('backup.finishTransfer', {
        surface: 'dashboard',
        ...selected.finish,
        confirmationToken: token,
      })
      expect(first).toMatchObject(
        failure === 'persistence'
          ? { status: 'persistence-pending' }
          : { status: 'durable', syncMetadataPending: true },
      )
      const local = transferLocalOverride!
      const inputDigest = 'a'.repeat(64)
      await local.writeTechnicalRecord(['backup-preview', token], {
        inputDigest,
        revision: 1,
        sourceSchemaVersion: 7,
        kind: 'restore',
        sourceIdentity: JSON.stringify([
          'dashboard-transfer',
          extensionSender.documentId,
          selected.finish.sessionId,
        ]),
      })
      await local.writeTechnicalRecord(['replacement-command', token], {
        commandId: token,
        kind: 'restore',
        requestFingerprint: JSON.stringify(['restore', inputDigest]),
        status: 'committed',
      })
      const recovered = await selected.message(
        'backup.retryPendingReplacement',
        { surface: 'dashboard' },
      )
      expect(recovered).toMatchObject({
        status: 'durable',
        syncMetadataPending: false,
      })
      const key = ['backup-transfer-session', selected.finish.sessionId]
      expect(await local.readRecord(key)).toMatchObject({
        status: 'complete',
        confirmationToken: token,
      })
      await local.transact(['records'], 'readwrite', (stores, done) => {
        for (let index = 0; index < selected.finish.chunks; index++)
          stores.records.delete([
            'backup-transfer-chunk',
            selected.finish.sessionId,
            index,
          ])
        done(undefined)
      })
      expect(
        await selected.message('backup.finishTransfer', {
          surface: 'dashboard',
          ...selected.finish,
          confirmationToken: token,
        }),
      ).toMatchObject({ status: 'durable', syncMetadataPending: false })
      expect(backgroundMocks.backupRestoreFullBackup).toHaveBeenCalledTimes(1)
    },
  )

  it('registers local reset handling with snapshot flush and broad invalidation', async () => {
    const response = await sendRuntimeMessage('backup.resetLocalData', {
      surface: 'dashboard',
    })

    expect(response).toEqual({
      status: 'durable',
      syncMetadataPending: false,
      kind: 'reset',
      summary: null,
    })
    expectRuntimePolicy('backup.resetLocalData', 'dashboard')
    expect(backgroundMocks.backupResetLocalData).toHaveBeenCalledWith(
      backgroundMocks.db,
    )
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      reason: 'problem-catalog-updated',
      source: 'dashboard',
      hintConnectionReset: true,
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
    expectFlushBeforeBroadcast()
  })

  it('authenticates narrow recovery endpoints before access and rejects callbacks or forged surfaces', async () => {
    const status = readRegisteredHandler('backup.getPendingReplacement')
    const retry = backgroundMocks.handlers.get(
      'backup.retryPendingReplacement',
    )!
    backgroundMocks.assertCanSenderCallExtensionMethod.mockImplementationOnce(
      () => {
        throw new Error('forged sender')
      },
    )
    expect(() =>
      status({ data: { surface: 'dashboard' }, sender: {} }),
    ).toThrow('forged sender')
    expect(() =>
      retry({
        data: { surface: 'dashboard', callback: () => {} },
        sender: extensionSender,
      }),
    ).toThrow()
    expect(() =>
      status({ data: { surface: 'popup' }, sender: extensionSender }),
    ).toThrow()
    expect(backgroundMocks.getAppDb).not.toHaveBeenCalled()
    expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
    expect(
      await status({ data: { surface: 'dashboard' }, sender: extensionSender }),
    ).toEqual({ status: 'idle' })
    expect(
      await retry({ data: { surface: 'dashboard' }, sender: extensionSender }),
    ).toEqual({ status: 'no-pending' })
  })

  it('blocks writes, exports, imports and sync until authenticated retry saves the replacement', async () => {
    const selected = await previewTransferFixture(validBackup)
    const handlers = new Map(backgroundMocks.handlers)
    const restore = handlers.get('backup.finishTransfer')!
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(new Error('disk'))
    expect(
      await restore({
        data: {
          surface: 'dashboard',
          ...selected.finish,
          confirmationToken: 'a3e4bc9c-f233-4abc-b00c-026758671151',
        },
        sender: extensionSender,
      }),
    ).toMatchObject({ status: 'persistence-pending' })
    const status = handlers.get('backup.getPendingReplacement')!
    expect(
      await status({ data: { surface: 'dashboard' }, sender: extensionSender }),
    ).toMatchObject({ status: 'persistence-pending', kind: 'restore' })
    expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1)
    const rejected = [
      [
        'backup.beginTransfer',
        {
          surface: 'dashboard',
          direction: 'export',
          requestId: crypto.randomUUID(),
        },
      ],
      [
        'backup.resetLocalData',
        { surface: 'dashboard', commandId: 'queued-reset' },
      ],
      ['backup.finishTransfer', { surface: 'dashboard', ...selected.finish }],
      ['settings.toggleStudyMode', { surface: 'dashboard' }],
      ['imports.preview', { surface: 'dashboard', fileText: '{}' }],
      [
        'imports.apply',
        { surface: 'dashboard', fileText: '{}', fingerprint: 'a'.repeat(64) },
      ],
      ['imports.retryPersistence', { surface: 'dashboard' }],
      ['sync.pushLocal', { surface: 'dashboard' }],
    ] as const
    for (const [method, data] of rejected) {
      await expect(
        handlers.get(method)!({ data, sender: extensionSender }),
      ).rejects.toThrow(
        'Local data replacement still needs saving. Open Settings > Data Management and choose Retry saving.',
      )
    }
    expect(backgroundMocks.backupExportFullBackup).not.toHaveBeenCalled()
    expect(backgroundMocks.backupResetLocalData).not.toHaveBeenCalled()
    expect(backgroundMocks.applyContentImport).not.toHaveBeenCalled()
    expect(backgroundMocks.previewContentImport).not.toHaveBeenCalled()
    expect(backgroundMocks.syncService.pushLocal).not.toHaveBeenCalled()
    expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
    expect(
      await handlers.get('backup.retryPendingReplacement')!({
        data: { surface: 'dashboard' },
        sender: extensionSender,
      }),
    ).toMatchObject({ status: 'durable', syncMetadataPending: false })
    expect(backgroundMocks.backupRestoreFullBackup).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(2)
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.markSyncLocalDataChanged).toHaveBeenCalledTimes(2)
  })

  it('validates detached input and persists a strict dirty marker before destructive commit', async () => {
    await expect(restoreTransferFixture({ bad: true })).rejects.toThrow()
    const selected = await previewTransferFixture(validBackup)
    const restore = backgroundMocks.handlers.get('backup.finishTransfer')!
    expect(backgroundMocks.markSyncLocalDataChanged).not.toHaveBeenCalled()
    expect(backgroundMocks.backupRestoreFullBackup).not.toHaveBeenCalled()
    backgroundMocks.markSyncLocalDataChanged.mockRejectedValueOnce(
      new Error('metadata down'),
    )
    await expect(
      restore({
        data: {
          surface: 'dashboard',
          ...selected.finish,
          confirmationToken: 'a3e4bc9c-f233-4abc-b00c-026758671151',
        },
        sender: extensionSender,
      }),
    ).rejects.toThrow('metadata down')
    expect(backgroundMocks.backupRestoreFullBackup).not.toHaveBeenCalled()
    expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
    backgroundMocks.backupRestoreFullBackup.mockRejectedValueOnce(
      new Error('rollback'),
    )
    await expect(
      restore({
        data: {
          surface: 'dashboard',
          ...selected.finish,
          confirmationToken: 'a3e4bc9c-f233-4abc-b00c-026758671151',
        },
        sender: extensionSender,
      }),
    ).rejects.toThrow('rollback')
    expect(backgroundMocks.markSyncLocalDataChanged).toHaveBeenCalledTimes(2)
    expect(
      backgroundMocks.markSyncLocalDataChanged.mock.invocationCallOrder.at(-1),
    ).toBeLessThan(
      backgroundMocks.backupRestoreFullBackup.mock.invocationCallOrder[0]!,
    )
    expect(
      await backgroundMocks.handlers.get('backup.getPendingReplacement')!({
        data: { surface: 'dashboard' },
        sender: extensionSender,
      }),
    ).toEqual({ status: 'idle' })
  })

  it('rejects work already queued behind a replacement when its publication becomes pending', async () => {
    const flushGate = createDeferred<void>()
    await enableTransferStore()
    const reset = readRegisteredHandler('backup.resetLocalData')
    const handlers = new Map(backgroundMocks.handlers)
    backgroundMocks.flushDbSnapshot.mockReturnValueOnce(flushGate.promise)
    const replacement = reset({
      data: { surface: 'dashboard' },
      sender: extensionSender,
    })
    await waitUntil(() =>
      expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1),
    )
    const queued = [
      handlers.get('backup.beginTransfer')!({
        data: {
          surface: 'dashboard',
          direction: 'export',
          requestId: crypto.randomUUID(),
        },
        sender: extensionSender,
      }),
      handlers.get('settings.toggleStudyMode')!({
        data: { surface: 'dashboard' },
        sender: extensionSender,
      }),
      handlers.get('imports.retryPersistence')!({
        data: { surface: 'dashboard' },
        sender: extensionSender,
      }),
      handlers.get('sync.pushLocal')!({
        data: { surface: 'dashboard' },
        sender: extensionSender,
      }),
      readLatestSyncAutoSyncDeps().writeMetadata({ autoSyncRetryAttempt: 2 }),
    ]
    const rejected = Promise.all(
      queued.map((promise) =>
        expect(promise).rejects.toThrow('still needs saving'),
      ),
    )
    expect(backgroundMocks.backupExportFullBackup).not.toHaveBeenCalled()
    expect(backgroundMocks.toggleStudyMode).not.toHaveBeenCalled()
    flushGate.reject(new Error('disk unavailable'))
    expect(await replacement).toMatchObject({
      status: 'persistence-pending',
      kind: 'reset',
    })
    await rejected
    expect(backgroundMocks.writeSyncMetadata).not.toHaveBeenCalled()
    expect(backgroundMocks.syncService.pushLocal).not.toHaveBeenCalled()
    expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1)
  })

  it('keeps a committed reset gated when strict completion fails and retries metadata only', async () => {
    const reset = readRegisteredHandler('backup.resetLocalData')
    backgroundMocks.markSyncLocalDataChanged
      .mockResolvedValueOnce(dirtySyncMetadata)
      .mockRejectedValueOnce(new Error('metadata down'))
    expect(
      await reset({
        data: { surface: 'dashboard', commandId: 'accepted-clear' },
        sender: extensionSender,
      }),
    ).toEqual({
      status: 'durable',
      syncMetadataPending: true,
      kind: 'reset',
      summary: null,
    })
    expect(
      await backgroundMocks.handlers.get('backup.getPendingReplacement')!({
        data: { surface: 'dashboard' },
        sender: extensionSender,
      }),
    ).toMatchObject({ status: 'durable-sync-metadata-pending' })
    expect(
      await backgroundMocks.handlers.get('backup.retryPendingReplacement')!({
        data: { surface: 'dashboard' },
        sender: extensionSender,
      }),
    ).toMatchObject({ status: 'durable', syncMetadataPending: false })
    expect(backgroundMocks.backupResetLocalData).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledTimes(1)
  })

  it.each(['restore', 'reset', 'gist-pull'] as const)(
    'clears obsolete import persistence only after accepted %s commit',
    async (kind) => {
      await enableTransferStore()
      registerBackgroundHandlers()
      const handlers = new Map(backgroundMocks.handlers)
      const message = (method: string, data: unknown) =>
        handlers.get(method)!({ data, sender: extensionSender })
      backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
        new Error('import disk'),
      )
      expect(
        await message('imports.apply', {
          surface: 'dashboard',
          fileText: '{}',
          fingerprint: 'a'.repeat(64),
        }),
      ).toMatchObject({ status: 'persistence-error' })
      if (kind === 'gist-pull') {
        backgroundMocks.syncService.pullLatest.mockImplementationOnce(
          async () => {
            const options = readLatestSyncFactoryOptions()
            await options.runRemoteRestore(async () =>
              options.runFullBackupReplacement(
                (await backgroundMocks.backupPrepareFullBackupRestore(
                  validBackup,
                )) as PreparedBackupRestore,
                {
                  flush: backgroundMocks.flushDbSnapshot,
                  onDurable: () => Promise.resolve(),
                  finishSyncMetadata: () => Promise.resolve(),
                },
              ),
            )
            return syncActionResult
          },
        )
        await message('sync.pullLatest', { surface: 'dashboard' })
      } else if (kind === 'restore') {
        await restoreTransferFixture(validBackup, message)
      } else {
        await message('backup.resetLocalData', {
          surface: 'dashboard',
          commandId: 'accepted-clear',
        })
      }
      const flushCount = backgroundMocks.flushDbSnapshot.mock.calls.length
      expect(
        await message('imports.retryPersistence', { surface: 'dashboard' }),
      ).toEqual({ status: 'repreview' })
      expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(flushCount)
    },
  )

  it('preserves genuine pending import acknowledgement when replacement rolls back', async () => {
    registerBackgroundHandlers()
    const handlers = new Map(backgroundMocks.handlers)
    const message = (method: string, data: unknown) =>
      handlers.get(method)!({ data, sender: extensionSender })
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(new Error('disk'))
    await message('imports.apply', {
      surface: 'dashboard',
      fileText: '{}',
      fingerprint: 'a'.repeat(64),
    })
    backgroundMocks.backupResetLocalData.mockRejectedValueOnce(
      new Error('rollback'),
    )
    await expect(
      message('backup.resetLocalData', {
        surface: 'dashboard',
        commandId: 'reset-operation',
      }),
    ).rejects.toThrow('rollback')
    expect(
      await message('imports.retryPersistence', { surface: 'dashboard' }),
    ).toEqual({ status: 'saved' })
  })

  it('gates settings and practice after a failed import, then publishes the import before editing', async () => {
    registerBackgroundHandlers()
    const handlers = new Map(backgroundMocks.handlers)
    const message = (method: string, data: unknown) =>
      handlers.get(method)!({ data, sender: extensionSender })
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('IDB unavailable'),
    )
    expect(
      await message('imports.apply', {
        surface: 'dashboard',
        fileText: '{}',
        fingerprint: 'a'.repeat(64),
      }),
    ).toMatchObject({ status: 'persistence-error' })
    backgroundMocks.flushDbSnapshot.mockRejectedValue(
      new Error('IDB unavailable'),
    )
    await expect(
      message('settings.toggleStudyMode', { surface: 'dashboard' }),
    ).rejects.toThrow('Local data still needs saving')
    await expect(
      message('practice.saveReviewResult', saveCommandRequest),
    ).rejects.toThrow('Local data still needs saving')
    expect(backgroundMocks.toggleStudyMode).not.toHaveBeenCalled()
    expect(backgroundMocks.executePracticeReviewCommand).not.toHaveBeenCalled()

    backgroundMocks.flushDbSnapshot.mockResolvedValue(undefined)
    await message('settings.toggleStudyMode', { surface: 'dashboard' })
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      reason: 'problem-catalog-updated',
      source: 'dashboard',
      tags: ['problems', 'tracks', 'analytics'],
    })
    expect(
      backgroundMocks.broadcastCacheInvalidation.mock.invocationCallOrder.at(
        -2,
      ),
    ).toBeLessThan(backgroundMocks.toggleStudyMode.mock.invocationCallOrder[0]!)
    expect(
      backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
    ).toHaveBeenCalledTimes(2)
    expect(
      await message('imports.retryPersistence', { surface: 'dashboard' }),
    ).toEqual({ status: 'saved' })
    expect(backgroundMocks.applyContentImport).toHaveBeenCalledTimes(1)
  })

  it('keeps the import-specific retry result while sharing the local-save gate', async () => {
    registerBackgroundHandlers()
    const handlers = new Map(backgroundMocks.handlers)
    const message = (method: string, data: unknown) =>
      handlers.get(method)!({ data, sender: extensionSender })
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('IDB unavailable'),
    )
    expect(
      await message('imports.apply', {
        surface: 'dashboard',
        fileText: '{}',
        fingerprint: 'a'.repeat(64),
      }),
    ).toMatchObject({ status: 'persistence-error' })
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('IDB unavailable'),
    )
    expect(
      await message('imports.retryPersistence', { surface: 'dashboard' }),
    ).toEqual({ status: 'persistence-error' })
    expect(
      await message('imports.retryPersistence', { surface: 'dashboard' }),
    ).toEqual({ status: 'saved' })
    expect(
      await message('imports.retryPersistence', { surface: 'dashboard' }),
    ).toEqual({ status: 'repreview' })
    expect(backgroundMocks.applyContentImport).toHaveBeenCalledTimes(1)
    await expect(
      message('settings.toggleStudyMode', { surface: 'dashboard' }),
    ).resolves.toBeNull()
  })

  it('does not let an import retry bypass a pending generic local save', async () => {
    registerBackgroundHandlers()
    const handlers = new Map(backgroundMocks.handlers)
    const message = (method: string, data: unknown) =>
      handlers.get(method)!({ data, sender: extensionSender })
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('IDB unavailable'),
    )
    await expect(
      message('settings.toggleStudyMode', { surface: 'dashboard' }),
    ).rejects.toThrow('Local data still needs saving')
    expect(
      await message('imports.retryPersistence', { surface: 'dashboard' }),
    ).toEqual({ status: 'repreview' })
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      reason: 'settings-updated',
      source: 'dashboard',
      tags: ['settings'],
    })
    await message('settings.toggleStudyMode', { surface: 'dashboard' })
    expect(backgroundMocks.toggleStudyMode).toHaveBeenCalledTimes(2)
  })

  it('finishes replacement metadata inside the owned queue while automatic bookkeeping waits behind it', async () => {
    const finishGate = createDeferred<void>()
    const metadataStarted = vi.fn()
    backgroundMocks.syncService.pullLatest.mockImplementationOnce(async () => {
      const options = readLatestSyncFactoryOptions()
      await options.runRemoteRestore(async () =>
        options.runFullBackupReplacement(
          (await backgroundMocks.backupPrepareFullBackupRestore(
            validBackup,
          )) as PreparedBackupRestore,
          {
            flush: backgroundMocks.flushDbSnapshot,
            onDurable: () => Promise.resolve(),
            finishSyncMetadata: async () => {
              metadataStarted()
              await finishGate.promise
              await backgroundMocks.writeSyncMetadata({
                dirtySinceLastSync: false,
              })
            },
          },
        ),
      )
      return syncActionResult
    })
    const pull = sendRuntimeMessage('sync.pullLatest', { surface: 'dashboard' })
    await waitUntil(() => expect(metadataStarted).toHaveBeenCalled())
    const autoWrite = readLatestSyncAutoSyncDeps().writeMetadata({
      autoSyncRetryAttempt: 3,
    })
    await Promise.resolve()
    expect(backgroundMocks.writeSyncMetadata).not.toHaveBeenCalled()
    finishGate.resolve()
    await Promise.all([pull, autoWrite])
    expect(backgroundMocks.writeSyncMetadata.mock.calls).toEqual([
      [{ dirtySinceLastSync: false }],
      [{ autoSyncRetryAttempt: 3 }],
    ])
  })

  it('retains the persisted dirty pre-marker when a new worker loses durable metadata recovery', async () => {
    let persisted: import('@/features/sync/data/sync-metadata-store').SyncMetadata =
      {
        ...cleanSyncMetadata,
        lastSyncDirection: 'push',
        autoSyncRetryAttempt: 0,
        lastAutoSyncAt: null,
      }
    backgroundMocks.markSyncLocalDataChanged
      .mockImplementationOnce(() => {
        persisted = {
          ...persisted,
          ...dirtySyncMetadata,
          lastSyncDirection: 'push',
        }
        return Promise.resolve(persisted)
      })
      .mockRejectedValueOnce(new Error('completion store unavailable'))
    const result = await sendRuntimeMessage('backup.resetLocalData', {
      surface: 'dashboard',
    })
    expect(result).toMatchObject({
      status: 'durable',
      syncMetadataPending: true,
    })
    expect(persisted.dirtySinceLastSync).toBe(true)
    expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1)
    const { createBackupReplacementCoordinator } =
      await import('./backup-replacement')
    const { createSyncService, createSyncOperationCoordinator } =
      await vi.importActual<
        typeof import('@/features/sync/server/sync-service')
      >('@/features/sync/server/sync-service')
    const reopened = createBackupReplacementCoordinator()
    const getGist = vi.fn()
    const restore = vi.fn()
    const service = createSyncService({
      readToken: () => Promise.resolve(null),
      saveToken: () => Promise.resolve(),
      deleteToken: () => Promise.resolve(),
      getTokenStatus: () => Promise.resolve(syncStatus.tokenStatus),
      createGitHubClient: () => ({
        getGist,
        validateToken: vi.fn(),
        createSyncGist: vi.fn(),
        updateSyncGist: vi.fn(),
      }),
      readMetadata: () => Promise.resolve(persisted),
      writeMetadata: (patch) => Promise.resolve({ ...persisted, ...patch }),
      exportFullBackup: () => Promise.resolve(validBackup),
      flushDbSnapshot: () => Promise.resolve(),
      broadcastInvalidation: () => Promise.resolve(),
      runReplacement: reopened.run,
      syncCoordinator: createSyncOperationCoordinator(),
      now: () => new Date(),
    })
    expect(reopened.getState()).toEqual({ status: 'idle' })
    expect(await service.checkRemoteOnOpen()).toMatchObject({
      outcome: 'no-change',
      reason: 'local-dirty',
    })
    expect(getGist).not.toHaveBeenCalled()
    expect(restore).not.toHaveBeenCalled()
  })

  it('allows only explicitly confirmed manual dirty overwrite at the queued apply boundary', async () => {
    backgroundMocks.readSyncMetadata.mockResolvedValue(dirtySyncMetadata)
    const applied = vi.fn().mockResolvedValue(null)
    backgroundMocks.syncService.pullLatest.mockImplementation(
      async (input: { confirmLocalOverwrite: boolean }) => {
        await readLatestSyncFactoryOptions().runRemoteRestore(applied, input)
        return syncActionResult
      },
    )
    await expect(
      sendRuntimeMessage('sync.pullLatest', { surface: 'dashboard' }),
    ).rejects.toThrow('Local data changed')
    expect(applied).not.toHaveBeenCalled()
    await sendRuntimeMessage('sync.pullLatest', {
      surface: 'dashboard',
      confirmLocalOverwrite: true,
    })
    expect(applied).toHaveBeenCalledTimes(1)
  })

  it('flushes and broadcasts problem invalidation after create writes', async () => {
    const request = binarySearchCreateRequest()
    const response = await sendRuntimeMessage('problems.createProblem', request)

    expectRuntimePolicy('problems.createProblem', 'dashboard')
    expect(backgroundMocks.createProblem).toHaveBeenCalledWith(
      backgroundMocks.db,
      request,
    )
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      problemSlug: 'binary-search',
      reason: 'problem-catalog-updated',
      source: 'dashboard',
      tags: ['problems'],
    })
    expectFlushBeforeBroadcast()
    expect(response).toEqual(problemForEditResponse)
  })

  it('schedules auto-push after a local DB mutation flushes', async () => {
    vi.useFakeTimers()

    await sendRuntimeMessage(
      'problems.createProblem',
      binarySearchCreateRequest(),
    )
    await vi.advanceTimersByTimeAsync(600)

    expect(backgroundMocks.markSyncLocalDataChanged).toHaveBeenCalledTimes(1)
    expect(
      backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
    ).toHaveBeenCalledTimes(1)
    expectAutoPushScheduledAfterFlushAndBroadcast()
    expect(backgroundMocks.syncService.pushLocal).not.toHaveBeenCalled()
    expect(backgroundMocks.syncService.pullLatest).not.toHaveBeenCalled()
  })

  it('keeps local mutations successful when dirty metadata marking fails', async () => {
    backgroundMocks.markSyncLocalDataChanged.mockRejectedValueOnce(
      new Error('storage unavailable'),
    )

    await expect(
      sendRuntimeMessage('problems.createProblem', binarySearchCreateRequest()),
    ).resolves.toEqual(problemForEditResponse)

    expect(backgroundMocks.markSyncLocalDataChanged).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      problemSlug: 'binary-search',
      reason: 'problem-catalog-updated',
      source: 'dashboard',
      tags: ['problems'],
    })

    await vi.advanceTimersByTimeAsync(500)
    expect(backgroundMocks.markSyncLocalDataChanged).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.syncService.pushLocal).not.toHaveBeenCalled()
    expect(backgroundMocks.syncService.pullLatest).not.toHaveBeenCalled()
  })

  it('keeps local mutations successful when auto-push scheduling fails', async () => {
    backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation.mockRejectedValueOnce(
      new Error('alarms unavailable'),
    )

    await expect(
      sendRuntimeMessage(
        'settings.updateSettings',
        {
          surface: 'dashboard',
          patch: {
            practice: {
              mode: 'freePractice',
            },
          },
        },
        { url: 'chrome-extension://extension-id/dashboard.html' },
      ),
    ).resolves.toEqual(defaultUserSettings)

    expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1)
    expect(
      backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
    ).toHaveBeenCalledTimes(1)
  })

  it('clears pending automatic sync after a manual push succeeds', async () => {
    backgroundMocks.syncService.pushLocal.mockResolvedValueOnce({
      ...syncActionResult,
      action: 'push-local',
      direction: 'push',
      outcome: 'success',
    })

    const response = await sendRuntimeMessage('sync.pushLocal', {
      surface: 'dashboard',
      confirmRemoteOverwrite: false,
    })

    expect(response).toMatchObject({
      action: 'push-local',
      direction: 'push',
      outcome: 'success',
    })
    expect(
      backgroundMocks.syncAutoSync.clearPendingAutomaticSync,
    ).toHaveBeenCalledTimes(1)
  })

  it('keeps manual sync results successful when automatic alarm cleanup fails', async () => {
    backgroundMocks.syncAutoSync.clearPendingAutomaticSync.mockRejectedValueOnce(
      new Error('alarms unavailable'),
    )
    backgroundMocks.syncService.pushLocal.mockResolvedValueOnce({
      ...syncActionResult,
      action: 'push-local',
      direction: 'push',
      outcome: 'success',
    })

    await expect(
      sendRuntimeMessage('sync.pushLocal', {
        surface: 'dashboard',
        confirmRemoteOverwrite: false,
      }),
    ).resolves.toMatchObject({
      action: 'push-local',
      direction: 'push',
      outcome: 'success',
    })

    expect(
      backgroundMocks.syncAutoSync.clearPendingAutomaticSync,
    ).toHaveBeenCalledTimes(1)
  })

  it('does not clear pending automatic sync after a manual push is blocked', async () => {
    backgroundMocks.syncService.pushLocal.mockResolvedValueOnce({
      ...syncActionResult,
      action: 'push-local',
      direction: 'push',
      outcome: 'confirmation-required',
      reason: 'remote-changed',
    })

    await sendRuntimeMessage('sync.pushLocal', {
      surface: 'dashboard',
    })

    expect(
      backgroundMocks.syncAutoSync.clearPendingAutomaticSync,
    ).not.toHaveBeenCalled()
  })

  it('clears pending automatic sync after successful manual sync setup and pull actions', async () => {
    await sendRuntimeMessage('sync.createGithubGist', {
      surface: 'dashboard',
    })
    await sendRuntimeMessage('sync.pullLatest', {
      surface: 'dashboard',
    })
    await sendRuntimeMessage('sync.deleteGithubToken', {
      surface: 'dashboard',
    })

    expect(
      backgroundMocks.syncAutoSync.clearPendingAutomaticSync,
    ).toHaveBeenCalledTimes(3)
  })

  it('clears pending automatic sync only after disabling sync succeeds', async () => {
    await sendRuntimeMessage('sync.setEnabled', {
      surface: 'dashboard',
      enabled: true,
    })
    expect(
      backgroundMocks.syncAutoSync.clearPendingAutomaticSync,
    ).not.toHaveBeenCalled()

    await sendRuntimeMessage('sync.setEnabled', {
      surface: 'dashboard',
      enabled: false,
    })

    expect(
      backgroundMocks.syncAutoSync.clearPendingAutomaticSync,
    ).toHaveBeenCalledTimes(1)
  })

  it('does not clear pending automatic sync after manual sync errors', async () => {
    backgroundMocks.syncService.pullLatest.mockResolvedValueOnce({
      ...syncActionResult,
      action: 'pull-latest',
      direction: 'pull',
      outcome: 'error',
      reason: 'network',
      retryable: true,
    })

    await sendRuntimeMessage('sync.pullLatest', {
      surface: 'dashboard',
    })

    expect(
      backgroundMocks.syncAutoSync.clearPendingAutomaticSync,
    ).not.toHaveBeenCalled()
  })

  it('queues manual pull so later local mutations wait behind the sync work', async () => {
    const pullLatest = createDeferred<typeof syncActionResult>()
    backgroundMocks.syncService.pullLatest.mockReturnValueOnce(
      pullLatest.promise,
    )

    const syncPromise = sendRuntimeMessage('sync.pullLatest', {
      surface: 'dashboard',
    })
    await waitUntil(() => {
      expect(backgroundMocks.syncService.pullLatest).toHaveBeenCalled()
    })

    const mutationPromise = sendRuntimeMessage(
      'problems.createProblem',
      binarySearchCreateRequest(),
    )

    await Promise.resolve()
    expect(backgroundMocks.createProblem).not.toHaveBeenCalled()

    pullLatest.resolve(syncActionResult)
    await syncPromise
    await mutationPromise

    expect(backgroundMocks.createProblem).toHaveBeenCalledTimes(1)
  })

  it('rejects invalid problem writes before mutation side effects', () => {
    expect(() =>
      sendRuntimeMessage('problems.bulkUpdateProblems', {
        surface: 'dashboard',
        problemSlugs: ['two-sum'],
        set: {},
      }),
    ).toThrow()
    expect(backgroundMocks.bulkUpdateProblems).not.toHaveBeenCalled()
    expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
    expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
  })

  it('includes problem invalidation for practice state that changes Library rows', async () => {
    const response = await sendRuntimeMessage('practice.setSuspended', {
      surface: 'dashboard',
      problemSlug: 'two-sum',
      suspended: true,
    })

    expectRuntimePolicy('practice.setSuspended', 'dashboard')
    expect(backgroundMocks.setPracticeSuspended).toHaveBeenCalledWith(
      backgroundMocks.db,
      {
        problemSlug: 'two-sum',
        suspended: true,
      },
    )
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      problemSlug: 'two-sum',
      reason: 'practice-updated',
      source: 'dashboard',
      tags: ['practice'],
    })
    expectFlushBeforeBroadcast()
    expect(response).toMatchObject({
      problemSlug: 'two-sum',
      isSuspended: false,
    })
  })

  it('returns the original acknowledgement separately from fresh current after durable flush', async () => {
    const response = await sendRuntimeMessage(
      'practice.saveReviewResult',
      saveCommandRequest,
    )
    expectRuntimePolicy('practice.saveReviewResult', 'dashboard')
    const { surface, ...command } = saveCommandRequest
    expect(surface).toBe('dashboard')
    expect(backgroundMocks.executePracticeReviewCommand).toHaveBeenCalledWith(
      backgroundMocks.db,
      { ...command, operation: 'save' },
    )
    expect(backgroundMocks.getSettings).not.toHaveBeenCalled()
    expect(
      backgroundMocks.saveReviewResultWithTrackProgress,
    ).not.toHaveBeenCalled()
    expect(response).toEqual(commandResult)
    expectFlushBeforeBroadcast()
    expect(
      backgroundMocks.markSyncLocalDataChanged.mock.invocationCallOrder[0],
    ).toBeLessThan(backgroundMocks.flushDbSnapshot.mock.invocationCallOrder[0]!)
  })

  it('validates a preview sender and serializes its read before a review save without publication', async () => {
    const previewRequest = {
      surface: 'content-script' as const,
      mode: 'submit' as const,
      problemSlug: 'two-sum',
      generation: saveCommandRequest.generation,
      previewedAt: '2026-01-01T00:00:00.000Z',
    }
    const { surface: _surface, ...identity } = previewRequest
    void _surface
    const estimate = {
      dueAt: '2026-01-02T00:00:00.000Z',
      eligibleOn: '2026-01-02',
      studyDays: 1,
      scheduledDays: 1,
    }
    const response = {
      status: 'ready' as const,
      identity,
      evidence: 'active' as const,
      ratings: {
        again: estimate,
        hard: estimate,
        good: estimate,
        easy: estimate,
      },
    }
    const gate = createDeferred<typeof response>()
    backgroundMocks.previewPracticeReview.mockReturnValueOnce(gate.promise)
    const preview = sendRuntimeMessage('practice.previewReview', previewRequest)
    await waitUntil(() =>
      expect(backgroundMocks.previewPracticeReview).toHaveBeenCalledTimes(1),
    )
    expectRuntimePolicy('practice.previewReview', 'content-script')
    const save = sendRuntimeMessage(
      'practice.saveReviewResult',
      saveCommandRequest,
    )
    expect(backgroundMocks.executePracticeReviewCommand).not.toHaveBeenCalled()
    gate.resolve(response)
    await expect(preview).resolves.toEqual(response)
    await expect(save).resolves.toEqual(commandResult)
    expect(backgroundMocks.previewPracticeReview).toHaveBeenCalledWith(
      backgroundMocks.db,
      identity,
    )
    expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.markSyncLocalDataChanged).toHaveBeenCalledTimes(1)
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledTimes(1)

    backgroundMocks.assertCanSenderCallExtensionMethod.mockImplementationOnce(
      () => {
        throw new Error('forged sender')
      },
    )
    expect(() =>
      sendRuntimeMessage('practice.previewReview', previewRequest, {}),
    ).toThrow('forged sender')
    expect(backgroundMocks.previewPracticeReview).toHaveBeenCalledTimes(1)
  })

  it('returns persistence pending and acknowledges the same review without applying it twice', async () => {
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('disk failed'),
    )
    const pending = await sendRuntimeMessage(
      'practice.saveReviewResult',
      saveCommandRequest,
    )
    expect(pending).toEqual({ ...commandResult, status: 'persistence-pending' })
    expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
    expect(backgroundMocks.markSyncLocalDataChanged).toHaveBeenCalledTimes(1)
    expect(
      backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
    ).not.toHaveBeenCalled()
    expect(
      await sendRuntimeMessage('practice.saveReviewResult', saveCommandRequest),
    ).toEqual(commandResult)
    expect(backgroundMocks.executePracticeReviewCommand).toHaveBeenCalledTimes(
      1,
    )
    expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(2)
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledTimes(1)
    expect(
      backgroundMocks.saveReviewResultWithTrackProgress,
    ).not.toHaveBeenCalled()
  })

  it('publishes a pending review once when an unrelated export recovers its snapshot', async () => {
    backgroundMocks.flushDbSnapshot.mockRejectedValueOnce(
      new Error('IDB unavailable'),
    )
    await expect(
      sendRuntimeMessage('practice.saveReviewResult', saveCommandRequest),
    ).resolves.toMatchObject({
      status: 'persistence-pending',
    })
    expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
    expect(
      backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
    ).not.toHaveBeenCalled()

    await exportTransferFixture()
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
      problemSlug: 'two-sum',
      reason: 'practice-updated',
      source: 'dashboard',
      tags: ['practice'],
    })
    expect(
      backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
    ).toHaveBeenCalledTimes(1)
    expect(
      backgroundMocks.broadcastCacheInvalidation.mock.invocationCallOrder[0],
    ).toBeLessThan(
      backgroundMocks.backupExportFullBackup.mock.invocationCallOrder[0]!,
    )
    expect(backgroundMocks.executePracticeReviewCommand).toHaveBeenCalledTimes(
      1,
    )
    await expect(
      sendRuntimeMessage('practice.saveReviewResult', saveCommandRequest),
    ).resolves.toEqual(commandResult)
    expect(backgroundMocks.executePracticeReviewCommand).toHaveBeenCalledTimes(
      1,
    )
    expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledTimes(1)
  })

  it('protects a pending review from automatic remote replacement and recovers publication before sync admission', async () => {
    vi.stubGlobal('indexedDB', undefined)
    const { createTestDb } = await import('@/platform/db/test-db')
    const { preparePracticeStorage } =
      await import('@/features/practice/server/practice-storage-service')
    const practice = await vi.importActual<
      typeof import('@/features/practice/server/practice-service')
    >('@/features/practice/server/practice-service')
    const backup = await vi.importActual<
      typeof import('@/features/backup/server/backup-service')
    >('@/features/backup/server/backup-service')
    const { createSyncService, createSyncOperationCoordinator } =
      await vi.importActual<
        typeof import('@/features/sync/server/sync-service')
      >('@/features/sync/server/sync-service')
    const { buildSyncEnvelope } =
      await import('@/features/sync/domain/sync-envelope')
    const { readPracticeStorageData } =
      await import('@/features/practice/data/practice-storage-repository')
    const syncMetadata = await vi.importActual<
      typeof import('@/features/sync/data/sync-metadata-store')
    >('@/features/sync/data/sync-metadata-store')
    const handle = await createTestDb()
    await preparePracticeStorage(handle.db)
    const remoteBackup = await backup.exportFullBackup(handle.db)
    const request = {
      ...saveCommandRequest,
      generation: (await practice.getPracticeDetails(handle.db, 'two-sum'))
        .generation!,
    }
    await syncMetadata.writeSyncMetadata({
      ...cleanSyncMetadata,
      lastSyncDirection: 'pull',
    })
    const order: string[] = []
    const getGist = vi.fn().mockResolvedValue({
      id: cleanSyncMetadata.gistId,
      htmlUrl: 'https://gist.github.com/gist_1',
      updatedAt: '2026-05-26T12:20:00.000Z',
      remoteVersion: 'changed-remote',
      content: JSON.stringify(
        buildSyncEnvelope({
          backup: remoteBackup,
          dataUpdatedAt: '2026-05-26T12:20:00.000Z',
        }),
      ),
      contentTruncated: false,
      rawUrl: null,
    })
    const restoreBackup = vi.fn((input: unknown) =>
      backup.restoreFullBackup(handle.db, input),
    )
    backgroundMocks.getAppDb.mockResolvedValue(handle)
    backgroundMocks.getSettings.mockResolvedValue({
      ...defaultUserSettings,
      practice: { ...defaultUserSettings.practice, mode: 'freePractice' },
    })
    backgroundMocks.executePracticeReviewCommand.mockImplementation(
      practice.executePracticeReviewCommand,
    )
    backgroundMocks.readSyncMetadata.mockImplementation(
      syncMetadata.readSyncMetadata,
    )
    backgroundMocks.markSyncLocalDataChanged.mockImplementation(() => {
      order.push('dirty')
      return syncMetadata.markLocalDataChanged()
    })
    backgroundMocks.flushDbSnapshot.mockRejectedValue(new Error('disk failed'))
    backgroundMocks.createBackgroundSyncService.mockImplementation(() => {
      order.push('sync')
      return createSyncService({
        readToken: () => Promise.resolve('configured-token'),
        saveToken: () => Promise.resolve(),
        deleteToken: () => Promise.resolve(),
        getTokenStatus: () => Promise.resolve(syncStatus.tokenStatus),
        createGitHubClient: () => ({
          getGist,
          validateToken: vi.fn(),
          createSyncGist: vi.fn(),
          updateSyncGist: vi.fn(),
        }),
        readMetadata: syncMetadata.readSyncMetadata,
        writeMetadata: syncMetadata.writeSyncMetadata,
        exportFullBackup: () => backup.exportFullBackup(handle.db),
        flushDbSnapshot: backgroundMocks.flushDbSnapshot,
        broadcastInvalidation: () => Promise.resolve(),
        runRemoteRestore: readLatestSyncFactoryOptions().runRemoteRestore,
        runReplacement: readLatestSyncFactoryOptions().runReplacement,
        runFullBackupReplacement:
          readLatestSyncFactoryOptions().runFullBackupReplacement,
        syncCoordinator: createSyncOperationCoordinator(),
        now: () => new Date(),
      })
    })
    try {
      const pending = practiceReviewCommandResultSchema.parse(
        await sendRuntimeMessage('practice.saveReviewResult', request),
      )
      expect(pending).toMatchObject({ status: 'persistence-pending' })
      const retainedDetails = await practice.getPracticeDetails(
        handle.db,
        'two-sum',
      )
      const retainedStorage = await readPracticeStorageData(handle.db)
      expect(retainedStorage.commandReceipts).toHaveLength(1)
      expect(backgroundMocks.markSyncLocalDataChanged).toHaveBeenCalledTimes(1)
      expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
      await expect(
        sendRuntimeMessage('sync.checkRemoteOnOpen', { surface: 'dashboard' }),
      ).rejects.toThrow('Local data still needs saving')
      expect(backgroundMocks.createBackgroundSyncService).not.toHaveBeenCalled()
      expect(getGist).not.toHaveBeenCalled()
      expect(restoreBackup).not.toHaveBeenCalled()
      expect(backgroundMocks.markSyncLocalDataChanged).toHaveBeenCalledTimes(1)
      expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
      expect(
        backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
      ).not.toHaveBeenCalled()

      order.length = 0
      backgroundMocks.flushDbSnapshot.mockImplementation(() => {
        order.push('flush')
        return Promise.resolve()
      })
      expect(
        await readLatestSyncAutoSyncDeps().runCleanPullCheck(),
      ).toMatchObject({ outcome: 'no-change', reason: 'local-dirty' })
      expect(order).toEqual(['flush', 'flush', 'dirty', 'sync'])
      expect(getGist).not.toHaveBeenCalled()
      expect(restoreBackup).not.toHaveBeenCalled()
      expect(await practice.getPracticeDetails(handle.db, 'two-sum')).toEqual(
        retainedDetails,
      )
      expect(await readPracticeStorageData(handle.db)).toEqual(retainedStorage)
      expect(
        await sendRuntimeMessage('practice.saveReviewResult', request),
      ).toEqual({ ...pending, status: 'saved' })
      expect(await readPracticeStorageData(handle.db)).toEqual(retainedStorage)
    } finally {
      backgroundMocks.flushDbSnapshot.mockResolvedValue(undefined)
      await sendRuntimeMessage('backup.retryPendingReplacement', {
        surface: 'dashboard',
      })
      handle.rawDb.close()
    }
  })

  it('persists review dirty intent before publication so a fresh sync worker protects a saved review while invalidation stalls', async () => {
    vi.stubGlobal('indexedDB', undefined)
    const metadata = await vi.importActual<
      typeof import('@/features/sync/data/sync-metadata-store')
    >('@/features/sync/data/sync-metadata-store')
    const { createSyncService, createSyncOperationCoordinator } =
      await vi.importActual<
        typeof import('@/features/sync/server/sync-service')
      >('@/features/sync/server/sync-service')
    const { createBackupReplacementCoordinator } =
      await import('./backup-replacement')
    await metadata.writeSyncMetadata({
      ...cleanSyncMetadata,
      lastSyncDirection: 'pull',
    })
    backgroundMocks.markSyncLocalDataChanged.mockImplementation(
      metadata.markLocalDataChanged,
    )
    const invalidation = createDeferred<null>()
    backgroundMocks.broadcastCacheInvalidation.mockReturnValueOnce(
      invalidation.promise,
    )
    const saved = sendRuntimeMessage(
      'practice.saveReviewResult',
      saveCommandRequest,
    )
    try {
      await waitUntil(() =>
        expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalled(),
      )
      expect(backgroundMocks.flushDbSnapshot).toHaveResolvedTimes(1)
      expect((await metadata.readSyncMetadata()).dirtySinceLastSync).toBe(true)
      expect(
        backgroundMocks.markSyncLocalDataChanged.mock.invocationCallOrder[0],
      ).toBeLessThan(
        backgroundMocks.flushDbSnapshot.mock.invocationCallOrder[0]!,
      )
      const getGist = vi.fn()
      const restoreBackup = vi.fn()
      const freshSyncWorker = createSyncService({
        readToken: () => Promise.resolve('configured-token'),
        saveToken: () => Promise.resolve(),
        deleteToken: () => Promise.resolve(),
        getTokenStatus: () => Promise.resolve(syncStatus.tokenStatus),
        createGitHubClient: () => ({
          getGist,
          validateToken: vi.fn(),
          createSyncGist: vi.fn(),
          updateSyncGist: vi.fn(),
        }),
        readMetadata: metadata.readSyncMetadata,
        writeMetadata: metadata.writeSyncMetadata,
        exportFullBackup: () => Promise.resolve(validBackup),
        flushDbSnapshot: () => Promise.resolve(),
        broadcastInvalidation: () => Promise.resolve(),
        runReplacement: createBackupReplacementCoordinator().run,
        syncCoordinator: createSyncOperationCoordinator(),
        now: () => new Date(),
      })
      expect(await freshSyncWorker.checkRemoteOnOpen()).toMatchObject({
        outcome: 'no-change',
        reason: 'local-dirty',
      })
      expect(getGist).not.toHaveBeenCalled()
      expect(restoreBackup).not.toHaveBeenCalled()
      expect(
        backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
      ).not.toHaveBeenCalled()
    } finally {
      invalidation.resolve(null)
      await saved
    }
  })

  it.each([
    'stale-review',
    'backdated',
    'unsupported-legacy',
    'stale-generation',
    'command-conflict',
  ])('returns %s conflicts without flushing or publication', async (reason) => {
    const conflict = {
      status: 'conflict',
      reason,
      message: 'Refresh context',
      current: practiceDisplaySummary,
    }
    backgroundMocks.executePracticeReviewCommand.mockResolvedValueOnce(conflict)
    expect(
      await sendRuntimeMessage('practice.saveReviewResult', saveCommandRequest),
    ).toEqual(conflict)
    expect(backgroundMocks.flushDbSnapshot).not.toHaveBeenCalled()
    expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
    expect(backgroundMocks.markSyncLocalDataChanged).not.toHaveBeenCalled()
    expect(
      backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation,
    ).not.toHaveBeenCalled()
  })

  it('passes an exact update target and revision to the command executor', async () => {
    const { reviewMode, ...request } = saveCommandRequest
    expect(reviewMode).toBe('leetcode')
    await sendRuntimeMessage('practice.overrideLastReviewResult', {
      ...request,
      targetAttemptId: 'original-event',
      expectedRevision: 2,
    })
    const { surface, ...command } = request
    expect(surface).toBe('dashboard')
    expect(backgroundMocks.executePracticeReviewCommand).toHaveBeenCalledWith(
      backgroundMocks.db,
      {
        ...command,
        operation: 'update',
        targetAttemptId: 'original-event',
        expectedRevision: 2,
      },
    )
  })

  it('serializes concurrent review commands through snapshot publication', async () => {
    let release!: () => void
    backgroundMocks.flushDbSnapshot.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          release = resolve
        }),
    )
    const first = sendRuntimeMessage(
      'practice.saveReviewResult',
      saveCommandRequest,
    )
    await vi.waitFor(() =>
      expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1),
    )
    const second = sendRuntimeMessage('practice.saveReviewResult', {
      ...saveCommandRequest,
      commandId: 'second',
    })
    await Promise.resolve()
    expect(backgroundMocks.executePracticeReviewCommand).toHaveBeenCalledTimes(
      1,
    )
    release()
    await Promise.all([first, second])
    expect(backgroundMocks.executePracticeReviewCommand).toHaveBeenCalledTimes(
      2,
    )
  })

  it('rejects old clients and forged command fields before execution', () => {
    for (const request of [
      { surface: 'dashboard', problemSlug: 'two-sum', rating: 'good' },
      { ...saveCommandRequest, notes: 'old field' },
      { ...saveCommandRequest, reviewedAt: '2026-01-01T00:00:00Z' },
      { ...saveCommandRequest, reviewAttemptId: 'forged' },
    ]) {
      expect(() =>
        sendRuntimeMessage('practice.saveReviewResult', request),
      ).toThrow()
    }
    expect(backgroundMocks.executePracticeReviewCommand).not.toHaveBeenCalled()
  })

  it('rejects unauthorized commands before execution', () => {
    backgroundMocks.assertCanSenderCallExtensionMethod.mockImplementationOnce(
      () => {
        throw new Error('unauthorized')
      },
    )
    expect(() =>
      sendRuntimeMessage('practice.saveReviewResult', saveCommandRequest),
    ).toThrow('unauthorized')
    expect(backgroundMocks.executePracticeReviewCommand).not.toHaveBeenCalled()
  })

  it('keeps unexpected storage and invalid response errors as transport failures', async () => {
    backgroundMocks.executePracticeReviewCommand.mockRejectedValueOnce(
      new Error('storage unavailable'),
    )
    await expect(
      sendRuntimeMessage('practice.saveReviewResult', saveCommandRequest),
    ).rejects.toThrow('storage unavailable')
    backgroundMocks.executePracticeReviewCommand.mockResolvedValueOnce({
      status: 'saved',
      current: practiceDisplaySummary,
    })
    await expect(
      sendRuntimeMessage('practice.saveReviewResult', saveCommandRequest),
    ).rejects.toThrow()
    expect(backgroundMocks.broadcastCacheInvalidation).not.toHaveBeenCalled()
  })

  it('forwards pinned identity and refresh through the authorized capture handlers', async () => {
    registerBackgroundHandlers()
    const location = {
      slug: 'two-sum',
      host: 'leetcode.com',
      url: 'https://leetcode.com/problems/two-sum/',
    }
    const contentRequest = {
      surface: 'content-script',
      location,
      refresh: true,
    }
    const submissionRequest = {
      ...contentRequest,
      attemptId: 'attempt-pinned',
      submissionId: '1234567890',
      click: { location, clickedAt: 5000, buttonText: 'Submit' },
      submittedCodeSnapshot: {
        code: 'fragment',
        language: 'Python3',
        source: 'monaco',
        completeness: 'partial',
        capturedAt: 5000,
      },
    }
    const sender = { tab: { id: 1 }, frameId: 0, url: location.url }
    await backgroundMocks.handlers.get('leetcode.readProblemContent')!({
      data: contentRequest,
      sender,
    })
    await backgroundMocks.handlers.get('leetcode.readSubmissionResult')!({
      data: submissionRequest,
      sender,
    })
    expect(
      backgroundMocks.readLeetCodeProblemContentInBackground,
    ).toHaveBeenCalledWith(contentRequest)
    expect(
      backgroundMocks.readLeetCodeSubmissionResultInBackground,
    ).toHaveBeenCalledWith(submissionRequest)
  })

  it.each(['saved', 'unsaved'] as const)(
    'releases an attempt cache alias only after %s archive acknowledgement',
    async (status) => {
      const notesOwner = await import('./notes-handlers')
      const archivePoll = vi.fn().mockResolvedValue({
        archive:
          status === 'saved'
            ? { status, submissionId: 'archived-submission' }
            : { status },
      })
      const register = vi
        .spyOn(notesOwner, 'registerNotesHandlers')
        .mockReturnValue({
          archivePoll,
          drainPendingForContentScript: () => Promise.resolve(),
        })
      try {
        registerBackgroundHandlers()
        const location = {
          slug: 'two-sum',
          host: 'leetcode.com',
          url: 'https://leetcode.com/problems/two-sum/',
        }
        const request = {
          surface: 'content-script',
          location,
          attemptId: 'attempt-for-cache-release',
          captureLeaseId: crypto.randomUUID(),
          click: { location, clickedAt: 5000, buttonText: 'Submit' },
          submittedCodeSnapshot: {
            code: 'synthetic code',
            language: 'Python3',
            source: 'monaco',
            completeness: 'complete',
            capturedAt: 5000,
          },
        }
        const response: unknown = await backgroundMocks.handlers.get(
          'leetcode.readSubmissionResult',
        )!({
          data: request,
          sender: {
            documentId: 'test-capture-document',
            tab: { id: 1 },
            frameId: 0,
            url: location.url,
          },
        })
        expect(response).toEqual({
          archive:
            status === 'saved'
              ? { status, submissionId: 'archived-submission' }
              : { status },
        })
        if (status === 'saved')
          expect(
            backgroundMocks.releaseLeetCodeSubmissionAttemptCache,
          ).toHaveBeenCalledExactlyOnceWith(request)
        else
          expect(
            backgroundMocks.releaseLeetCodeSubmissionAttemptCache,
          ).not.toHaveBeenCalled()
      } finally {
        register.mockRestore()
      }
    },
  )
  it.each([
    ['popup', 'automatic', 3],
    ['dashboard', 'automatic', 5],
    ['popup', 'extra-practice', 1],
    ['dashboard', 'extra-practice', 1],
  ] as const)(
    'projects %s %s queue replies to %i displayed rows without practice logs',
    async (surface, intent, limit) => {
      const marker = 'private-queued-history-marker'
      const rows = Array.from({ length: 8 }, (_, index) => {
        const problemSlug = `queued-${index}`
        const attempt = {
          id: `attempt-${index}`,
          problemSlug,
          cardId: `${problemSlug}:default`,
          rating: 'good',
          reviewMode: 'manual',
          reviewedAt: new Date('2026-01-01T00:00:00Z'),
          elapsedSeconds: 10,
          isCorrect: true,
          log: {
            interviewPattern: null,
            timeComplexity: null,
            spaceComplexity: null,
            languages: null,
            notes: marker,
          },
          createdAt: new Date('2026-01-01T00:00:00Z'),
          updatedAt: new Date('2026-01-01T00:00:00Z'),
        }
        return {
          category: 'due',
          problemSlug,
          title: `Queued ${index}`,
          difficulty: 'easy',
          isPremium: false,
          reason: 'due-today',
          state: {
            ...practiceDetails,
            problemSlug,
            reviewHistory: [attempt],
            recentAttempts: [attempt],
            latestAttempt: attempt,
          },
        }
      })
      backgroundMocks.getTodayQueue.mockResolvedValueOnce({
        ...todayQueue,
        generatedAt: new Date(todayQueue.generatedAt),
        items: rows,
        topRecommendation: rows[0],
      })
      const response = todayQueueSchema.parse(
        await sendRuntimeMessage('queue.getTodayQueue', { surface, intent }),
      )
      expect(response.items).toHaveLength(limit)
      expect(response.items[0]?.problemSlug).toBe('queued-0')
      expect(JSON.stringify(response)).not.toContain(marker)
      expect(JSON.stringify(response)).not.toContain('reviewHistory')
      expect(response.items[0]).not.toHaveProperty('state')
    },
  )

  it('authorizes and forwards explicit extra practice with its projected response contract', async () => {
    backgroundMocks.getTodayQueue.mockResolvedValueOnce({
      ...todayQueue,
      generatedAt: new Date(todayQueue.generatedAt),
    })
    const response = await sendRuntimeMessage('queue.getTodayQueue', {
      surface: 'popup',
      intent: 'extra-practice',
    })

    expectRuntimePolicy('queue.getTodayQueue', 'popup')
    expect(backgroundMocks.getTodayQueue).toHaveBeenCalledWith(
      backgroundMocks.db,
      undefined,
      'extra-practice',
    )
    expect(todayQueueSchema.parse(response)).toEqual(response)
  })
})

describe('background handler serializers', () => {
  it('defaults queue intent to automatic and rejects unknown intents', () => {
    expect(queueRequestSchema.parse({ surface: 'popup' }).intent).toBe(
      'automatic',
    )
    expect(
      queueRequestSchema.parse({
        surface: 'dashboard',
        intent: 'extra-practice',
      }).intent,
    ).toBe('extra-practice')
    expect(() =>
      queueRequestSchema.parse({ surface: 'popup', intent: 'all' }),
    ).toThrow()
  })

  it('validates queue request timestamps at the runtime boundary', () => {
    expect(() =>
      queueRequestSchema.parse({
        surface: 'popup',
        at: 'not-a-date',
      }),
    ).toThrow()
    expect(() =>
      queueRequestSchema.parse({
        surface: 'popup',
        at: '2026-01-01T10:00:00.000Z',
      }),
    ).not.toThrow()
  })

  it('validates queue response timestamps and track progress consistency', () => {
    expect(() =>
      todayQueueSchema.parse({
        generatedAt: 'not-a-date',
        dueCount: 0,
        dueToday: 0,
        newCount: 0,
        newAvailable: 0,
        queueLoad: 0,
        reinforcementCount: 0,
        excludedCount: 0,
        recommendationReason: null,
        items: [],
        topRecommendation: null,
      }),
    ).toThrow()
    expect(() =>
      activeTrackSchema.parse({
        ...serializeActiveTrack(createActiveTrack(null)),
        progress: {
          completedCount: 2,
          totalCount: 1,
          percent: 100,
        },
      }),
    ).toThrow()
  })
})

type TransferInvoke = (method: string, data: unknown) => unknown
async function enableTransferStore() {
  vi.useRealTimers()
  if (!transferLocalOverride) {
    const actual = await vi.importActual<
      typeof import('@/platform/db/local-idb')
    >('@/platform/db/local-idb')
    transferLocalOverride = actual.createLocalIdbStore(
      new IDBFactory(),
      'handler-transfer',
    )
  }
}
async function transferInvoker(): Promise<TransferInvoke> {
  await enableTransferStore()
  registerBackgroundHandlers()
  const handlers = new Map(backgroundMocks.handlers)
  return (method, data) =>
    handlers.get(method)!({ data, sender: extensionSender })
}
async function previewTransferFixture(
  backup: unknown,
  invoke?: TransferInvoke,
) {
  const message = invoke ?? (await transferInvoker())
  const session = (await message('backup.beginTransfer', {
    surface: 'dashboard',
    direction: 'import',
    requestId: crypto.randomUUID(),
  })) as TransferSession
  const text = JSON.stringify(backup)
  let chunks = 0
  for (const part of splitUtf8Text(text))
    await message('backup.appendTransferChunk', {
      surface: 'dashboard',
      sessionId: session.sessionId,
      ownerToken: session.ownerToken,
      sequence: chunks++,
      text: part,
    })
  const finish = {
    sessionId: session.sessionId,
    ownerToken: session.ownerToken,
    chunks,
    digest: await transferDigest(text),
  }
  const preview = backupRestorePreviewSchema.parse(
    await message('backup.finishTransfer', { surface: 'dashboard', ...finish }),
  )
  return { finish, preview, message }
}
async function restoreTransferFixture(
  backup: unknown,
  invoke?: TransferInvoke,
) {
  const selected = await previewTransferFixture(backup, invoke)
  return selected.message('backup.finishTransfer', {
    surface: 'dashboard',
    ...selected.finish,
    confirmationToken: selected.preview.confirmationToken,
  })
}
async function exportTransferFixture() {
  const message = await transferInvoker()
  const session = (await message('backup.beginTransfer', {
    surface: 'dashboard',
    direction: 'export',
    requestId: crypto.randomUUID(),
  })) as TransferSession
  let text = ''
  for (let sequence = 0; sequence < session.nextSequence; sequence++) {
    const chunk = (await message('backup.readTransferChunk', {
      surface: 'dashboard',
      sessionId: session.sessionId,
      ownerToken: session.ownerToken,
      sequence,
    })) as { text: string }
    expect(new TextEncoder().encode(chunk.text).length).toBeLessThanOrEqual(
      262144,
    )
    text += chunk.text
  }
  expect(await transferDigest(text)).toBe(session.digest)
  await message('backup.cancelTransfer', {
    surface: 'dashboard',
    sessionId: session.sessionId,
    ownerToken: session.ownerToken,
  })
  return JSON.parse(text) as unknown
}

function readRegisteredHandler(method: string) {
  registerBackgroundHandlers()

  const handler = backgroundMocks.handlers.get(method)
  expect(handler).toBeDefined()

  return (message: Parameters<NonNullable<typeof handler>>[0]) => {
    if (
      [
        'backup.resetLocalData',
        'problems.resetProblemData',
        'problems.deleteProblem',
        'problems.bulkDelete',
        'practice.resetSchedule',
      ].includes(method)
    ) {
      const data = message.data as Record<string, unknown>
      return handler!({
        ...message,
        data: { commandId: crypto.randomUUID(), ...data },
      })
    }
    return handler!(message)
  }
}

function sendRuntimeMessage(
  method: string,
  data: unknown,
  sender: unknown = extensionSender,
) {
  return readRegisteredHandler(method)({ data, sender })
}

function expectRuntimePolicy(
  method: string,
  surface: 'popup' | 'dashboard' | 'content-script',
  sender: unknown = extensionSender,
) {
  expect(
    backgroundMocks.assertCanSenderCallExtensionMethod,
  ).toHaveBeenCalledWith(method, surface, sender)
}

function expectSyncFactoryForDb() {
  const call = readLatestSyncFactoryCall()

  expect(call[0]).toBe(backgroundMocks.db)
  expect(typeof call[1]).toBe('function')
  expect(isSyncFactoryOptions(call[2])).toBe(true)
}

type SyncAutoSyncDeps = {
  runCleanPullCheck: () => Promise<unknown>
  writeMetadata: (
    patch: Partial<
      import('@/features/sync/data/sync-metadata-store').SyncMetadata
    >,
  ) => Promise<unknown>
}

function readLatestSyncAutoSyncDeps(): SyncAutoSyncDeps {
  const deps = backgroundMocks.readLatestSyncAutoSyncDeps()

  if (!isSyncAutoSyncDeps(deps)) {
    throw new Error('Expected sync auto-sync dependencies to be captured.')
  }

  return deps
}

function isSyncAutoSyncDeps(value: unknown): value is SyncAutoSyncDeps {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { runCleanPullCheck?: unknown }).runCleanPullCheck ===
      'function'
  )
}

type SyncFactoryOptions = {
  previewRemoteRestore: NonNullable<
    import('@/features/sync/server/sync-service').SyncServiceDependencies['previewRemoteRestore']
  >
  reconcileRemoteRestore: NonNullable<
    import('@/features/sync/server/sync-service').SyncServiceDependencies['reconcileRemoteRestore']
  >
  exportFullBackup: () => Promise<{ backup: BackupFile; revision: number }>
  runFullBackupReplacement: (
    prepared: import('@/features/backup/domain/backup-preflight').PreparedBackupRestore,
    continuations: Omit<
      import('@/features/backup/server/backup-replacement-work').BackupReplacementWork,
      'kind' | 'commit'
    >,
    context?: import('@/features/sync/server/sync-service').RemoteRestoreContext,
  ) => Promise<
    import('@/features/backup/api/backup-contracts').BackupReplacementResult
  >
  runRemoteRestore: <T>(
    work: () => Promise<T>,
    context?: { confirmLocalOverwrite?: boolean },
  ) => Promise<T>
  runReplacement: (
    work: import('@/features/backup/server/backup-replacement-work').BackupReplacementWork,
  ) => Promise<
    import('@/features/backup/api/backup-contracts').BackupReplacementResult
  >
}

function readLatestSyncFactoryOptions(): SyncFactoryOptions {
  const options = readLatestSyncFactoryCall()[2]

  if (!isSyncFactoryOptions(options)) {
    throw new Error('Expected sync factory runRemoteRestore option.')
  }

  return options
}

function readLatestSyncFactoryCall(): [unknown, unknown, unknown] {
  const call = backgroundMocks.createBackgroundSyncService.mock.calls.at(-1) as
    | [unknown, unknown, unknown]
    | undefined

  if (!call) {
    throw new Error('Expected sync service factory to be called.')
  }

  return call
}

function isSyncFactoryOptions(value: unknown): value is SyncFactoryOptions {
  if (typeof value !== 'object' || value === null) {
    return false
  }

  return (
    typeof (value as { runRemoteRestore?: unknown }).runRemoteRestore ===
    'function'
  )
}

async function expectTrackWrite<TRequest>(input: {
  method: string
  request: TRequest
  schema: { parse: (value: unknown) => unknown }
  service: ReturnType<typeof vi.fn>
  expectedResponse: unknown
  expectedTags: readonly string[]
}) {
  vi.clearAllMocks()
  backgroundMocks.getAppDb.mockResolvedValue({ db: backgroundMocks.db })
  backgroundMocks.broadcastCacheInvalidation.mockResolvedValue(null)
  backgroundMocks.flushDbSnapshot.mockResolvedValue(undefined)
  input.service.mockResolvedValue(input.expectedResponse ?? undefined)

  const response = await sendRuntimeMessage(input.method, input.request)

  expectRuntimePolicy(input.method, 'dashboard')
  expect(input.service).toHaveBeenCalledWith(
    backgroundMocks.db,
    input.schema.parse(input.request),
  )
  expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1)
  expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledWith({
    reason: 'tracks-updated',
    source: 'dashboard',
    tags: input.expectedTags,
  })
  expectFlushBeforeBroadcast()
  expect(response).toEqual(input.expectedResponse)
}

function binarySearchCreateRequest() {
  return {
    surface: 'dashboard',
    slugOrUrl: 'binary-search',
    title: 'Binary Search',
    difficulty: 'easy',
    isPremium: false,
    topicLabels: [],
    companyLabels: [],
  } as const
}

function createTrackRequest() {
  return {
    surface: 'dashboard',
    title: 'Interview Track',
    description: null,
    dueAt: null,
    groups: [{ title: 'Arrays', problemSlugs: ['two-sum'] }],
    setActive: true,
  } as const
}

function createDeferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: unknown) => void
  const promise = new Promise<T>((promiseResolve, promiseReject) => {
    resolve = promiseResolve
    reject = promiseReject
  })

  return { promise, reject, resolve }
}

async function waitUntil(assertion: () => void) {
  await vi.waitFor(assertion, { timeout: 1000, interval: 1 })
}

function expectFlushBeforeBroadcast() {
  expect(backgroundMocks.flushDbSnapshot).toHaveBeenCalledTimes(1)
  expect(backgroundMocks.broadcastCacheInvalidation).toHaveBeenCalledTimes(1)

  const flushOrder =
    backgroundMocks.flushDbSnapshot.mock.invocationCallOrder[0] ?? 0
  const broadcastOrder =
    backgroundMocks.broadcastCacheInvalidation.mock.invocationCallOrder[0] ?? 0

  expect(flushOrder).toBeGreaterThan(0)
  expect(flushOrder).toBeLessThan(broadcastOrder)
}

function expectAutoPushScheduledAfterFlushAndBroadcast() {
  const flushOrder =
    backgroundMocks.flushDbSnapshot.mock.invocationCallOrder[0] ?? 0
  const broadcastOrder =
    backgroundMocks.broadcastCacheInvalidation.mock.invocationCallOrder[0] ?? 0
  const autoPushScheduleOrder =
    backgroundMocks.syncAutoSync.scheduleAutoPushAfterMutation.mock
      .invocationCallOrder[0] ?? 0

  expect(autoPushScheduleOrder).toBeGreaterThan(flushOrder)
  expect(autoPushScheduleOrder).toBeGreaterThan(broadcastOrder)
}

function createPopupShellData(): PopupAppShellData {
  return {
    surface: 'popup',
    generatedAt: '2026-01-01T00:00:00.000Z',

    metrics: [
      { label: 'Reviews Due', value: '0' },
      { label: 'Streak', value: '0 days' },
    ],

    recommendation: {
      reason: 'new-problem',
      isOverdue: false,
      title: 'Two Sum',
      detail: 'Start easy.',
      category: 'new',
      problem: {
        problemSlug: 'two-sum',
        title: 'Two Sum',
        difficulty: 'easy',
        isPremium: false,
      },
      dueAt: null,
    },
    activeTrack: {
      state: 'ready',
      trackId: 'leetcode-75',
      title: 'LeetCode 75',
      description: 'Focused starter track.',
      groupTitle: 'Arrays and Hashing',
      dueAt: '2026-03-01T00:00:00.000Z',
      progress: {
        completedCount: 1,
        totalCount: 2,
        percent: 50,
      },
      detail: 'Next: Two Sum',
      nextProblem: {
        problemSlug: 'two-sum',
        title: 'Two Sum',
        difficulty: 'easy',
        isPremium: false,
      },
    },

    settings: {
      appearance: defaultUserSettings.appearance,
      practice: { mode: defaultUserSettings.practice.mode },
    },
    popup: {
      queuePreview: [],
    },
  }
}

function createActiveTrack(dueAt: Date | null): ActiveTrack {
  return {
    track: {
      id: 'leetcode-75',
      slug: 'leetcode-75',
      title: 'LeetCode 75',
      description: 'Focused starter track.',
      dueAt,
      allowExternalProgress: false,
    },
    activeGroup: {
      id: 'leetcode-75:arrays-hashing',
      trackId: 'leetcode-75',
      title: 'Arrays and Hashing',
      position: 1,
    },
    progress: {
      completedCount: 1,
      totalCount: 2,
      percent: 50,
    },
    nextProblem: {
      slug: 'two-sum',
      title: 'Two Sum',
      difficulty: 'easy',
      isPremium: false,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
  }
}

const problemForEditResponse = createProblemForEditResponse()
const problemLibraryResponse = createProblemLibraryResponse()
const practiceDetails = createSerializedPracticeDetails()
const practiceDisplaySummary = createSerializedPracticeDisplaySummary()
const trackForEditResponse = createTrackForEditResponse()
const parsedTrackForEditResponse =
  trackForEditResponseSchema.parse(trackForEditResponse)
const trackWorkspaceResponse = createTrackWorkspaceResponse()
// The background service still receives the complete internal queue. Only its
// runtime serializer projects the display response.
const todayQueue = {
  generatedAt: '2026-06-07T12:00:00.000Z',
  dueCount: 1,
  dueToday: 1,
  newCount: 2,
  newAvailable: 2,
  queueLoad: 3,
  reinforcementCount: 0,
  excludedCount: 0,
  recommendationReason: 'due-today',
  items: [],
  topRecommendation: null,
}
const backupTimestamp = '2026-05-25T12:00:00.000Z'
const syncTimestamp = '2026-05-26T12:00:00.000Z'
const syncStatus = syncStatusSchema.parse({
  enabled: true,
  configured: true,
  tokenConfigured: true,
  tokenStatus: {
    provider: 'github:gist',
    configured: true,
    updatedAt: syncTimestamp,
    fingerprint: '12345678',
  },
  gistId: 'gist_1',
  isSyncing: false,
  lastSyncAt: syncTimestamp,
  lastSyncDirection: 'pull',
  lastPullAt: syncTimestamp,
  lastPushAt: null,
  needsPush: false,
  lastBlockingReason: null,
  lastError: null,
  conflict: null,
})
const syncActionResult = syncActionResultSchema.parse({
  action: 'pull-latest',
  direction: 'pull',
  outcome: 'success',
  reason: null,
  retryable: false,
  status: syncStatus,
  message: 'Sync complete.',
  occurredAt: syncTimestamp,
})
const syncOpenCheckResult = syncActionResultSchema.parse({
  ...syncActionResult,
  action: 'check-remote-on-open',
  message: 'Remote check complete.',
})
const cleanSyncMetadata = {
  enabled: true,
  gistId: 'gist_1',
  lastSyncAt: syncTimestamp,
  lastSyncDirection: 'pull',
  lastPullAt: syncTimestamp,
  lastPushAt: null,
  lastRemoteVersion: 'remote_1',
  lastRemoteUpdatedAt: syncTimestamp,
  localDataUpdatedAt: syncTimestamp,
  dirtySinceLastSync: false,
  lastBlockingReason: null,
  lastError: null,
  conflict: null,
}
const dirtySyncMetadata = {
  ...cleanSyncMetadata,
  dirtySinceLastSync: true,
  localDataUpdatedAt: '2026-05-26T12:01:00.000Z',
}
const validBackup = backupFileSchema.parse({
  schemaVersion: backupSchemaVersion,
  notesArchive: emptyNotesArchive(),
  app: 'cognipace',
  exportedAt: backupTimestamp,
  source: { appVersion: '0.0.0' },
  data: {
    problems: [
      {
        slug: 'two-sum',
        title: 'Two Sum',
        difficulty: 'easy',
        isPremium: false,
        createdAt: backupTimestamp,
        updatedAt: backupTimestamp,
      },
    ],
    topics: [
      {
        id: 'array',
        label: 'Array',
        createdAt: backupTimestamp,
        updatedAt: backupTimestamp,
      },
    ],
    topicAliases: [],
    topicRelations: [],
    companies: [{ id: 'meta', label: 'Meta' }],
    problemTopics: [{ problemSlug: 'two-sum', topicId: 'array' }],
    problemCompanies: [{ problemSlug: 'two-sum', companyId: 'meta' }],
    practice: {
      schedulerProfiles: [],
      reviewEvidence: [],
      generations: [],
      commandReceipts: [],
      problemPractice: [
        {
          problemSlug: 'two-sum',
          status: 'review',
          firstSeenAt: backupTimestamp,
          lastSeenAt: backupTimestamp,
          lastReviewedAt: backupTimestamp,
          lastRating: 'good',
          lastElapsedSeconds: 600,
          bestElapsedSeconds: 600,
          interviewPattern: 'hash-map',
          timeComplexity: 'O(n)',
          spaceComplexity: 'O(n)',
          languages: 'TypeScript',
          notes: 'review note',
          solvedCount: 1,
          attemptCount: 1,
          isSuspended: false,
          createdAt: backupTimestamp,
          updatedAt: backupTimestamp,
        },
      ],
      fsrsCards: [
        {
          id: 'card-1',
          problemSlug: 'two-sum',
          cardKind: 'default',
          dueAt: backupTimestamp,
          stability: 2.5,
          difficulty: 4.5,
          elapsedDays: 0,
          scheduledDays: 1,
          learningSteps: 0,
          reps: 1,
          lapses: 0,
          state: 'review',
          lastReviewAt: backupTimestamp,
          createdAt: backupTimestamp,
          updatedAt: backupTimestamp,
        },
      ],
      reviewAttempts: [
        {
          id: 'attempt-1',
          problemSlug: 'two-sum',
          cardId: 'card-1',
          rating: 'good',
          reviewMode: 'manual',
          reviewedAt: backupTimestamp,
          elapsedSeconds: 600,
          isCorrect: true,
          interviewPattern: 'hash-map',
          timeComplexity: 'O(n)',
          spaceComplexity: 'O(n)',
          languages: 'TypeScript',
          notes: 'review note',
          fsrsReviewLog: null,
          createdAt: backupTimestamp,
          updatedAt: backupTimestamp,
        },
      ],
    },
    tracks: {
      tracks: [
        {
          id: 'custom-track',
          slug: 'custom-track',
          title: 'Custom Track',
          description: 'A local track',
          dueAt: null,
          allowExternalProgress: false,
          createdAt: backupTimestamp,
          updatedAt: backupTimestamp,
        },
      ],
      groups: [
        {
          id: 'custom-track:arrays',
          trackId: 'custom-track',
          title: 'Arrays',
          position: 1,
          createdAt: backupTimestamp,
          updatedAt: backupTimestamp,
        },
      ],
      memberships: [
        {
          trackGroupId: 'custom-track:arrays',
          problemSlug: 'two-sum',
          position: 1,
        },
      ],
      progress: [
        {
          trackId: 'custom-track',
          problemSlug: 'two-sum',
          reviewAttemptId: null,
          completedAt: backupTimestamp,
          completedRating: 'good',
          createdAt: backupTimestamp,
          updatedAt: backupTimestamp,
        },
      ],
      session: [
        {
          id: 'active',
          activeTrackId: 'custom-track',
          activeGroupId: 'custom-track:arrays',
          startedAt: backupTimestamp,
          updatedAt: backupTimestamp,
        },
      ],
    },
    settings: [
      {
        key: 'user-settings',
        value: JSON.stringify(defaultUserSettings),
        updatedAt: backupTimestamp,
      },
    ],
  },
})
const validBackupSummary = createBackupSummary(validBackup)

const saveCommandRequest = {
  surface: 'dashboard',
  commandId: 'review-command',
  problemSlug: 'two-sum',
  generation: {
    localGenerationToken: 'local-generation',
    problemGenerationToken: null,
  },
  rating: 'good',
  reviewMode: 'leetcode',
  reviewedAt: '2026-01-01T00:00:00.000Z',
  log: { notes: 'Accepted notes' },
} as const
const commandResult = {
  status: 'saved',
  current: practiceDisplaySummary,
  acknowledgement: {
    schemaVersion: 1,
    operation: 'save',
    problemSlug: 'two-sum',
    cardId: 'opaque-card',
    reviewAttemptId: 'original-event',
    applicationSequence: 1,
    revision: 0,
    rating: 'good',
    reviewedAt: '2026-01-01T00:00:00.000Z',
    dueAt: '2026-01-02T00:00:00.000Z',
    status: 'review',
    card: {
      dueAt: '2026-01-02T00:00:00.000Z',
      stability: 1,
      difficulty: 5,
      elapsedDays: 0,
      scheduledDays: 1,
      learningSteps: 0,
      reps: 1,
      lapses: 0,
      state: 'review',
      lastReviewAt: '2026-01-01T00:00:00.000Z',
    },
    fsrsReviewLog: null,
    schedulingEvidenceKind: 'unknown',
    schedulerProfileId: null,
  },
}
