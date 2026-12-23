import { message as uiMessage } from '@/lib/i18n'
import {
  msgADueReviewReminderWasAlreadySentToday,
  msgAnalyticsSummary,
  msgAnalyticsSummaryIsMissingCurrentChartViews,
  msgAnalyticsSummaryLoadedWithCurrentChartViews,
  msgBackgroundDevSmokeServiceIsReachable,
  msgBackgroundHealth,
  msgDailyRemindersAreDisabled,
  msgGenAIConfig,
  msgLiveGenAI,
  msgLiveGenAIIsDisabledDuringCapacityMeasurement,
  msgLiveGenAIWasNotRequested,
  msgNoDueReviewsAreAvailableForAReminder,
  msgNotifications,
  msgProviderIsConfiguredWithModelSecretPresent,
  msgProviderIsNotConfiguredModelSecretPresentNo,
  msgQueueLoadedReviewDueNewAvailableLoadRecommendation,
  msgReadTimingIsUnavailable,
  msgStorageUsageIsUnavailable,
  msgTodayQueueeda31a,
  msgWouldSendAReminderForDueReview,
} from '@/lib/i18n/messages'

import type {
  DevSmokeCapacityStorage,
  DevSmokeReport,
} from '@/features/dev-smoke'
import { toPracticeDateKey } from '@/features/practice'
import { FINGERPRINT_KEY, SNAPSHOT_KEY } from '@/platform/db/snapshot'
import {
  FSRS_RECOVERY_KEY,
  RECOVERY_KEY,
  TRACK_RECOVERY_KEY,
} from '@/platform/db/snapshot-state'

export type SmokeStatus = DevSmokeReport['checks'][number]['status']

export interface StorageUsageReader {
  QUOTA_BYTES?: number
  getBytesInUse: (keys: string | null) => Promise<number>
}

export async function readChromeStorageCapacity(
  storage: StorageUsageReader,
): Promise<DevSmokeCapacityStorage> {
  const [
    totalBytes,
    activeSnapshotBytes,
    activeFingerprintBytes,
    recoveryTopicsBytes,
    recoveryTracksBytes,
    recoveryFsrsBytes,
  ] = await Promise.all([
    storage.getBytesInUse(null),
    storage.getBytesInUse(SNAPSHOT_KEY),
    storage.getBytesInUse(FINGERPRINT_KEY),
    storage.getBytesInUse(RECOVERY_KEY),
    storage.getBytesInUse(TRACK_RECOVERY_KEY),
    storage.getBytesInUse(FSRS_RECOVERY_KEY),
  ])
  const counts = [
    totalBytes,
    activeSnapshotBytes,
    activeFingerprintBytes,
    recoveryTopicsBytes,
    recoveryTracksBytes,
    recoveryFsrsBytes,
  ]
  if (counts.some((count) => !Number.isSafeInteger(count) || count < 0)) {
    throw new Error(uiMessage(msgStorageUsageIsUnavailable))
  }
  const quotaBytes =
    Number.isSafeInteger(storage.QUOTA_BYTES) &&
    storage.QUOTA_BYTES !== undefined &&
    storage.QUOTA_BYTES >= 0
      ? storage.QUOTA_BYTES
      : null

  return {
    totalBytes,
    quotaBytes,
    headroomBytes:
      quotaBytes === null ? null : Math.max(0, quotaBytes - totalBytes),
    activeSnapshotBytes,
    activeFingerprintBytes,
    recoveryTopicsBytes,
    recoveryTracksBytes,
    recoveryFsrsBytes,
  }
}

export interface DevSmokeDeps {
  now: () => Date
  readAnalyticsSummary: () => Promise<{ views: unknown }>
  readQueueSummary: () => Promise<{
    dueToday: number
    newAvailable: number
    queueLoad: number
    recommendationReason: string | null
  }>
  readGenAiConfig: () => Promise<{
    enabled: boolean
    provider: string
    model: string
    hasSecret: boolean
  }>
  runNotificationDryRun: () => Promise<{ status: SmokeStatus; detail: string }>
  runLiveGenAi: () => Promise<{
    status: SmokeStatus
    detail: string
    latencyMs?: number
  }>
  readCapacityStorage: () => Promise<DevSmokeCapacityStorage>
}

export type NotificationDryRunInput = {
  now: Date
  reminders: {
    daily: {
      enabled: boolean
      time: string
    }
  }
  dueToday: number
  lastNotifiedDate: string | null
}

type SmokeCheck = DevSmokeReport['checks'][number]

export function createDevSmokeService(deps: DevSmokeDeps) {
  return {
    async run(input: {
      runLiveGenAi?: boolean
      includeCapacity?: boolean
    }): Promise<DevSmokeReport> {
      const generatedAt = deps.now().toISOString()
      const checks: SmokeCheck[] = [
        createCheck({
          id: 'health',
          label: uiMessage(msgBackgroundHealth),
          status: 'pass',
          detail: uiMessage(msgBackgroundDevSmokeServiceIsReachable),
        }),
        await runAnalyticsCheck(deps),
        await runQueueCheck(deps),
        await runNotificationCheck(deps),
        await runGenAiConfigCheck(deps),
        input.runLiveGenAi && !input.includeCapacity
          ? await runLiveGenAiCheck(deps)
          : createCheck({
              id: 'genai.live',
              label: uiMessage(msgLiveGenAI),
              status: 'skip',
              detail: input.includeCapacity
                ? uiMessage(msgLiveGenAIIsDisabledDuringCapacityMeasurement)
                : uiMessage(msgLiveGenAIWasNotRequested),
            }),
      ]

      let capacity: DevSmokeReport['capacity']
      let readTimings: DevSmokeReport['readTimings']
      if (input.includeCapacity) {
        try {
          capacity = {
            status: 'available',
            storage: await deps.readCapacityStorage(),
          }
        } catch {
          capacity = { status: 'unavailable' }
        }
        try {
          readTimings = {
            status: 'available',
            method: 'sequential-background-service-reads',
            warmups: 1,
            analytics: await measureRead(deps.readAnalyticsSummary),
            queue: await measureRead(deps.readQueueSummary),
          }
        } catch {
          readTimings = { status: 'unavailable' }
        }
      }

      return {
        generatedAt,
        checks,
        ...(capacity ? { capacity } : {}),
        ...(readTimings ? { readTimings } : {}),
      }
    },
  }
}

async function measureRead(read: () => Promise<unknown>) {
  await read()
  const samplesMs: number[] = []
  for (let index = 0; index < 5; index += 1) {
    const started = performance.now()
    await read()
    const elapsed = performance.now() - started
    if (!Number.isFinite(elapsed) || elapsed < 0)
      throw new Error(uiMessage(msgReadTimingIsUnavailable))
    samplesMs.push(elapsed)
  }
  const sorted = [...samplesMs].sort((left, right) => left - right)
  return { samplesMs, p50Ms: sorted[2]!, p95Ms: sorted[4]! }
}

export function computeNotificationDryRun(input: NotificationDryRunInput): {
  status: SmokeStatus
  detail: string
} {
  if (!input.reminders.daily.enabled) {
    return {
      status: 'skip',
      detail: uiMessage(msgDailyRemindersAreDisabled),
    }
  }

  if (input.dueToday === 0) {
    return {
      status: 'skip',
      detail: uiMessage(msgNoDueReviewsAreAvailableForAReminder),
    }
  }

  if (input.lastNotifiedDate === toPracticeDateKey(input.now)) {
    return {
      status: 'skip',
      detail: uiMessage(msgADueReviewReminderWasAlreadySentToday),
    }
  }

  return {
    status: 'pass',
    detail: uiMessage(msgWouldSendAReminderForDueReview, {
      time: input.reminders.daily.time,
      dueToday: input.dueToday,
    }),
  }
}

async function runAnalyticsCheck(deps: DevSmokeDeps): Promise<SmokeCheck> {
  try {
    const summary = await deps.readAnalyticsSummary()
    if (summary.views === undefined) {
      return createCheck({
        id: 'analytics',
        label: uiMessage(msgAnalyticsSummary),
        status: 'fail',
        detail: uiMessage(msgAnalyticsSummaryIsMissingCurrentChartViews),
      })
    }

    return createCheck({
      id: 'analytics',
      label: uiMessage(msgAnalyticsSummary),
      status: 'pass',
      detail: uiMessage(msgAnalyticsSummaryLoadedWithCurrentChartViews),
    })
  } catch (error) {
    return createFailureCheck(
      'analytics',
      uiMessage(msgAnalyticsSummary),
      error,
    )
  }
}

async function runQueueCheck(deps: DevSmokeDeps): Promise<SmokeCheck> {
  try {
    const queue = await deps.readQueueSummary()
    return createCheck({
      id: 'queue',
      label: uiMessage(msgTodayQueueeda31a),
      status: 'pass',
      detail: uiMessage(msgQueueLoadedReviewDueNewAvailableLoadRecommendation, {
        dueToday: queue.dueToday,
        newAvailable: queue.newAvailable,
        queueLoad: queue.queueLoad,
        value2: queue.recommendationReason ?? 'none',
      }),
    })
  } catch (error) {
    return createFailureCheck('queue', uiMessage(msgTodayQueueeda31a), error)
  }
}

async function runNotificationCheck(deps: DevSmokeDeps): Promise<SmokeCheck> {
  try {
    const dryRun = await deps.runNotificationDryRun()
    return createCheck({
      id: 'notifications',
      label: uiMessage(msgNotifications),
      status: dryRun.status,
      detail: dryRun.detail,
    })
  } catch (error) {
    return createFailureCheck(
      'notifications',
      uiMessage(msgNotifications),
      error,
    )
  }
}

async function runGenAiConfigCheck(deps: DevSmokeDeps): Promise<SmokeCheck> {
  try {
    const config = await deps.readGenAiConfig()
    return createCheck({
      id: 'genai.config',
      label: uiMessage(msgGenAIConfig),
      status: config.enabled && config.hasSecret ? 'pass' : 'warn',
      detail: config.enabled
        ? uiMessage(msgProviderIsConfiguredWithModelSecretPresent, {
            provider: config.provider,
            model: config.model,
            value: config.hasSecret ? 'yes' : 'no',
          })
        : uiMessage(msgProviderIsNotConfiguredModelSecretPresentNo, {
            provider: config.provider,
            model: config.model,
          }),
    })
  } catch (error) {
    return createFailureCheck('genai.config', uiMessage(msgGenAIConfig), error)
  }
}

async function runLiveGenAiCheck(deps: DevSmokeDeps): Promise<SmokeCheck> {
  try {
    const result = await deps.runLiveGenAi()
    return createCheck({
      id: 'genai.live',
      label: uiMessage(msgLiveGenAI),
      status: result.status,
      detail: result.detail,
      ...(result.latencyMs !== undefined
        ? { latencyMs: result.latencyMs }
        : {}),
    })
  } catch (error) {
    return createFailureCheck('genai.live', uiMessage(msgLiveGenAI), error)
  }
}

function createFailureCheck(
  id: string,
  label: string,
  error: unknown,
): SmokeCheck {
  return createCheck({
    id,
    label,
    status: 'fail',
    detail: redactSecrets(readErrorMessage(error)),
  })
}

function createCheck(check: SmokeCheck): SmokeCheck {
  return {
    ...check,
    detail: redactSecrets(check.detail),
  }
}

function readErrorMessage(error: unknown) {
  if (error instanceof Error) {
    return error.message
  }

  return String(error)
}

function redactSecrets(value: string) {
  return value
    .replace(/\bsk-ant-[A-Za-z0-9_-]+\b/g, '[redacted-secret]')
    .replace(/\bsk-[A-Za-z0-9_-]+\b/g, '[redacted-secret]')
    .replace(/\bAIza[A-Za-z0-9_-]+\b/g, '[redacted-secret]')
}
