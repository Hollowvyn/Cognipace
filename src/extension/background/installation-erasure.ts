import { message as uiMessage } from '@/lib/i18n'
import {
  msgAnotherLocalReplacementMustFinishBeforeErasure,
  msgCloseOtherCogniPacePagesThenRetryErasureToClear,
  msgInstallationErasureCommandIdentityDoesNotMatch,
  msgInstallationErasureFreshDataIsUnavailable,
  msgInstallationErasureStillNeedsSavingRetryErasure,
  msgLocalInstallationStorageIsUnavailable,
} from '@/lib/i18n/messages'
import { browser } from 'wxt/browser'
import { sendMessage } from '@/extension/messaging'
import { createLocalIdbStore } from '@/platform/db/local-idb'
import {
  createSnapshotIdbStore,
  replacementCommandKey,
  replacementCommandRecordSchema,
} from '@/platform/db/snapshot-idb'
import { purgePreviousInstallationData } from '@/platform/db/installation-erasure'
import {
  abortLeetCodeAnalyses,
  abortLeetCodeHints,
} from './leetcode-analysis-operations'
import { resetAiHintConnectionRevisions } from '@/features/genai/server/genai-settings-service'
import { createBackupReplacementCoordinator } from './backup-replacement'
import {
  prepareProblemDataReplacement,
  problemDataRequestFingerprint,
} from './problem-data-service'
import {
  validatePendingReplacement,
  resumePendingReplacement,
} from './replacement-resume'
import { verifyBackgroundReplacementAdoption } from './app-db'
import { runInstallationErasureQueue } from './mutation-queue'
import { createInstallationErasureService } from './installation-erasure-service'

export function createBackgroundInstallationErasure(
  preflight: () => Promise<void>,
) {
  if (typeof indexedDB === 'undefined')
    throw new Error(uiMessage(msgLocalInstallationStorageIsUnavailable))
  const local = createLocalIdbStore(indexedDB, 'cognipace-local-v1', {
    allowErasure: true,
  })
  const snapshots = createSnapshotIdbStore(indexedDB, 'cognipace-local-v1', {
    localStore: local,
  })
  const coordinator = createBackupReplacementCoordinator({
    store: snapshots,
    validatePrepared: (record) =>
      validatePendingReplacement(local, record).then(() => {}),
    resumePrepared: (record) => resumePendingReplacement(local, record),
    resumeAdoption: verifyBackgroundReplacementAdoption,
    resume: () => ({
      onDurable: () => Promise.resolve(),
      finishSyncMetadata: () => Promise.resolve(),
    }),
  })
  return createInstallationErasureService({
    storage: chrome.storage.local,
    runExclusive: runInstallationErasureQueue,
    preflight,
    cancelWork: async () => {
      abortLeetCodeAnalyses()
      abortLeetCodeHints()
      resetAiHintConnectionRevisions()
      await browser.alarms.clearAll()
      await browser.notifications.clear('due-review-reminder')
    },
    reset: async (commandId) => {
      await coordinator.ready()
      const completed = await local.readRecord(replacementCommandKey(commandId))
      if (completed !== undefined) {
        const record = replacementCommandRecordSchema.parse(completed)
        if (
          record.kind !== 'reset' ||
          record.requestFingerprint !==
            problemDataRequestFingerprint({ kind: 'reset', problemSlugs: [] })
        ) {
          throw new Error(
            uiMessage(msgInstallationErasureCommandIdentityDoesNotMatch),
          )
        }
      }
      if (coordinator.getState().status !== 'idle') {
        const continuation = await snapshots.readContinuation()
        const prepared = await snapshots.readPendingPreparation?.()
        if (
          (continuation?.replacementId ??
            prepared?.descriptor.replacementId) !== commandId
        )
          throw new Error(
            uiMessage(msgAnotherLocalReplacementMustFinishBeforeErasure),
          )
        const result = await coordinator.retry()
        if (result.status !== 'durable' || result.syncMetadataPending)
          throw new Error(
            uiMessage(msgInstallationErasureStillNeedsSavingRetryErasure),
          )
      } else if (completed === undefined) {
        const result = await coordinator.run({
          kind: 'reset',
          prepare: () =>
            prepareProblemDataReplacement(
              local,
              { kind: 'reset', commandId, problemSlugs: [] },
              { eraseDeletedContent: true },
            ),
          onDurable: () => Promise.resolve(),
          finishSyncMetadata: () => Promise.resolve(),
        })
        if (result.status !== 'durable' || result.syncMetadataPending)
          throw new Error(
            uiMessage(msgInstallationErasureStillNeedsSavingRetryErasure),
          )
      }
      const head = await local.readHead()
      if (!head || head.replacementId !== commandId)
        throw new Error(uiMessage(msgInstallationErasureFreshDataIsUnavailable))
      await verifyBackgroundReplacementAdoption({
        key: 'replacement-continuation',
        kind: 'reset',
        replacementId: commandId,
        committedRevision: head.revision,
        needsInvalidation: false,
        needsSyncMetadata: false,
      })
      return {
        coreSnapshotId: head.coreSnapshotId,
        archiveGeneration: head.archiveGeneration,
        datasetToken: head.datasetToken,
        revision: head.revision,
      }
    },
    purge: (marker) => purgePreviousInstallationData(local, marker),
    clearSessionStorage: async () => {
      if (browser.storage.session) await browser.storage.session.clear()
      // Identity is an optional permission in Drive-enabled packages. Inspect
      // its current grant without requesting access during local erasure.
      const manifest = browser.runtime.getManifest()
      const declaresIdentity =
        manifest.permissions?.includes('identity') ||
        manifest.optional_permissions?.includes('identity')
      if (
        declaresIdentity &&
        (await browser.permissions.contains({ permissions: ['identity'] }))
      )
        await browser.identity.clearAllCachedAuthTokens()
    },
    broadcastErased: broadcastInstallationErased,
    reloadSoon: () => {
      setTimeout(() => browser.runtime.reload(), 100)
    },
  })
}

async function broadcastInstallationErased(epoch: string) {
  const contexts =
    typeof browser.runtime.getContexts === 'function'
      ? await browser.runtime.getContexts({ contextTypes: ['TAB', 'POPUP'] })
      : []
  try {
    await sendMessage('installation.erased', { epoch })
  } catch {
    if (contexts.length > 0)
      throw new Error(
        uiMessage(msgCloseOtherCogniPacePagesThenRetryErasureToClear),
      )
  }
  const tabs = await browser.tabs.query({
    url: [
      'https://leetcode.com/problems/*',
      'https://www.leetcode.com/problems/*',
    ],
  })
  await Promise.all(
    tabs.map(async (tab) => {
      if (tab.id === undefined) return
      try {
        await sendMessage('installation.erased', { epoch }, tab.id)
      } catch {
        // A matching host can have no content-script listener (including a challenge
        // page). Runtime reload invalidates any old extension connection.
      }
    }),
  )
}
