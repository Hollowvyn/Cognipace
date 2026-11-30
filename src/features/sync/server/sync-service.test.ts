import { IDBFactory, IDBKeyRange } from 'fake-indexeddb'
import { createLocalIdbStore } from '@/platform/db/local-idb'
import { createSnapshotIdbStore } from '@/platform/db/snapshot-idb'
import { createNotesRepository } from '@/features/notes/data/notes-repository'
import { createArchiveGenerationRepository } from '@/features/notes/data/archive-generation-repository'
import { makeNotesArchive } from '@/features/notes/testing/notes-fixtures'
import {
  markLocalDataChanged,
  readSyncMetadata,
} from '../data/sync-metadata-store'
import { parseBackupFileForCurrentApp } from '@/features/backup/api/backup-contracts'
import { createFrozenV6BackupFixture } from '@/features/backup/testing/backup-v6-fixture'
import { emptyNotesArchive } from '@/features/notes/domain/archive-validation'
import { describe, expect, it, vi } from 'vitest'

import {
  backupSchemaVersion,
  type BackupFile,
  type BackupSummary,
} from '@/features/backup/api/backup-contracts'
import type { GitHubGistSummary } from '@/lib/github/api/gist-contracts'
import type { SecretStatus } from '@/platform/secrets'
import { createBackupReplacementCoordinator } from '@/extension/background/backup-replacement'

import { defaultSyncMetadata } from '../data/sync-metadata-store'
import type { SyncMetadata } from '../data/sync-metadata-store'
import { buildSyncEnvelope } from '../domain/sync-envelope'
import { syncActionResultSchema, syncStatusSchema } from '../api/sync-contracts'
import {
  createSyncOperationCoordinator,
  createSyncService,
  type SyncServiceDependencies,
} from './sync-service'

const currentTime = '2026-05-26T12:30:00.000Z'
const rawGistFixture = {
  rawUrl: `https://gist.githubusercontent.com/octocat/gist_1/raw/${'a'.repeat(40)}/cognipace-sync.json`,
  rawSize: 1_100_000,
}

describe('Gist destination privacy', () => {
  it.each([true, null, undefined])(
    'blocks connecting visibility %s without exporting study data',
    async (visibility) => {
      const harness = createHarness()
      harness.githubClient.getGist.mockResolvedValue({
        ...createGistSummary({ id: 'gist_1' }),
        public: visibility,
      } as GitHubGistSummary)
      const result = await harness.service.connectGithubGist('gist_1')
      expect(result).toMatchObject({ outcome: 'blocked', reason: 'permission' })
      expect(harness.exportFullBackup).not.toHaveBeenCalled()
      expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
      expect(harness.getMetadata().gistId).toBeNull()
    },
  )

  it('connects an empty verified private Gist without uploading and asks before its first archive transfer', async () => {
    const harness = createHarness()
    const destination = {
      ...createGistSummary({ id: 'gist_1', remoteVersion: 'remote_1' }),
      public: false,
    }
    harness.githubClient.getGist.mockResolvedValue(destination)
    harness.githubClient.updateSyncGist.mockResolvedValue(destination)
    await expect(
      harness.service.connectGithubGist('gist_1'),
    ).resolves.toMatchObject({ outcome: 'success' })
    expect(harness.exportFullBackup).not.toHaveBeenCalled()
    expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
    const request = await harness.service.pushLocal()
    expect(request).toMatchObject({
      outcome: 'confirmation-required',
      reason: 'initial-upload-required',
    })
    expect(request.message).toMatch(/gist_1/)
    expect(request.message).toMatch(/submission code/)
    expect(harness.exportFullBackup).not.toHaveBeenCalled()
    await expect(
      harness.service.pushLocal({ confirmInitialUploadTo: 'gist_1' }),
    ).resolves.toMatchObject({ outcome: 'success' })
    expect(harness.githubClient.updateSyncGist).toHaveBeenCalledTimes(1)
  })

  it.each([true, null, undefined])(
    'blocks forced uploads to visibility %s before exporting',
    async (visibility) => {
      const harness = configuredPullHarness()
      harness.githubClient.getGist.mockResolvedValue({
        ...pullGist(),
        public: visibility,
      } as GitHubGistSummary)
      await expect(
        harness.service.pushLocal({
          confirmRemoteOverwrite: true,
          confirmInitialUploadTo: 'gist_1',
        }),
      ).resolves.toMatchObject({ outcome: 'blocked', reason: 'permission' })
      expect(harness.exportFullBackup).not.toHaveBeenCalled()
      expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
    },
  )

  it('does not accept first-upload confirmation for a different destination', async () => {
    const harness = configuredPullHarness()
    await expect(
      harness.service.pushLocal({
        confirmRemoteOverwrite: true,
        confirmInitialUploadTo: 'another-gist',
      }),
    ).resolves.toMatchObject({
      outcome: 'confirmation-required',
      reason: 'initial-upload-required',
    })
    expect(harness.exportFullBackup).not.toHaveBeenCalled()
    expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
  })

  it('rejects a mismatched response identity before exporting', async () => {
    const harness = configuredPullHarness()
    harness.githubClient.getGist.mockResolvedValue({
      ...pullGist(),
      id: 'another-gist',
      public: false,
    })
    await expect(
      harness.service.pushLocal({
        confirmRemoteOverwrite: true,
        confirmInitialUploadTo: 'gist_1',
      }),
    ).resolves.toMatchObject({ outcome: 'blocked', reason: 'permission' })
    expect(harness.exportFullBackup).not.toHaveBeenCalled()
    expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
  })

  it('checks privacy again after a previously private destination becomes public', async () => {
    const harness = createHarness()
    harness.githubClient.getGist.mockResolvedValueOnce({
      ...createGistSummary({ id: 'gist_1' }),
      public: false,
    })
    await harness.service.connectGithubGist('gist_1')
    harness.githubClient.getGist.mockResolvedValueOnce({
      ...createGistSummary({ id: 'gist_1' }),
      public: true,
    })
    await expect(
      harness.service.pushLocal({
        confirmRemoteOverwrite: true,
        confirmInitialUploadTo: 'gist_1',
      }),
    ).resolves.toMatchObject({ outcome: 'blocked', reason: 'permission' })
    expect(harness.exportFullBackup).not.toHaveBeenCalled()
    expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
  })

  it('does not reuse an earlier connection upload timestamp to suppress first-transfer confirmation', async () => {
    const harness = createHarness()
    harness.setMetadata({ gistId: 'old-gist', lastPushAt: currentTime })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({ id: 'gist_1', remoteVersion: 'r1' }),
    )
    await harness.service.connectGithubGist('gist_1')
    await expect(harness.service.pushLocal()).resolves.toMatchObject({
      outcome: 'confirmation-required',
      reason: 'initial-upload-required',
    })
    expect(harness.getMetadata().lastPushAt).toBeNull()
    expect(harness.exportFullBackup).not.toHaveBeenCalled()
  })

  it.each([true, null])(
    'never exports after new destination visibility %s',
    async (visibility) => {
      const harness = createHarness()
      harness.githubClient.createSyncGist.mockResolvedValue({
        ...createGistSummary({ id: 'gist_1' }),
        public: visibility,
      })
      await expect(harness.service.createGithubGist()).resolves.toMatchObject({
        outcome: 'blocked',
        reason: 'permission',
      })
      expect(harness.exportFullBackup).not.toHaveBeenCalled()
      expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
      expect(harness.getMetadata().gistId).toBeNull()
    },
  )

  it('creates only an initialization marker and never exports the local archive', async () => {
    const harness = createHarness()
    const gist = {
      ...createGistSummary({ id: 'gist_1', remoteVersion: 'remote_1' }),
      public: false,
    }
    harness.githubClient.createSyncGist.mockResolvedValue(gist)
    harness.githubClient.getGist.mockResolvedValue(gist)
    await expect(harness.service.createGithubGist()).resolves.toMatchObject({
      outcome: 'success',
      status: { needsPush: true, lastPushAt: null },
    })
    expect(
      harness.githubClient.createSyncGist,
    ).toHaveBeenCalledExactlyOnceWith()
    expect(harness.exportFullBackup).not.toHaveBeenCalled()
    expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
  })
})

const backup: BackupFile = {
  schemaVersion: backupSchemaVersion,
  notesArchive: emptyNotesArchive(),
  app: 'cognipace',
  exportedAt: '2026-05-26T12:00:00.000Z',
  source: { appVersion: '0.0.0' },
  data: {
    problems: [],
    topics: [],
    topicAliases: [],
    topicRelations: [],
    companies: [],
    problemTopics: [],
    problemCompanies: [],
    practice: {
      problemPractice: [],
      fsrsCards: [],
      reviewAttempts: [],
      schedulerProfiles: [],
      reviewEvidence: [],
      generations: [],
      commandReceipts: [],
    },
    tracks: {
      tracks: [],
      groups: [],
      memberships: [],
      progress: [],
      session: [],
    },
    settings: [],
  },
}

const legacyBackup = {
  schemaVersion: 1,
  app: 'cognipace',
  exportedAt: '2026-05-26T12:00:00.000Z',
  source: { appVersion: '0.0.0' },
  data: {
    problems: [
      {
        slug: 'two-sum',
        title: 'Two Sum',
        difficulty: 'easy',
        isPremium: false,
        createdAt: '2026-05-26T12:00:00.000Z',
        updatedAt: '2026-05-26T12:00:00.000Z',
      },
    ],
    topics: [],
    companies: [],
    problemTopics: [],
    problemCompanies: [],
    practice: {
      problemPractice: [],
      fsrsCards: [],
      reviewAttempts: [],
    },
    tracks: {
      tracks: [
        {
          id: 'leetcode-75',
          slug: 'leetcode-75',
          title: 'LeetCode 75',
          description: null,
          dueAt: null,
          createdAt: '2026-05-26T12:00:00.000Z',
          updatedAt: '2026-05-26T12:00:00.000Z',
        },
      ],
      groups: [
        {
          id: 'leetcode-75:arrays',
          trackId: 'leetcode-75',
          title: 'Arrays',
          position: 1,
          createdAt: '2026-05-26T12:00:00.000Z',
          updatedAt: '2026-05-26T12:00:00.000Z',
        },
      ],
      memberships: [
        {
          trackGroupId: 'leetcode-75:arrays',
          problemSlug: 'two-sum',
          position: 1,
        },
      ],
      progress: [
        {
          trackGroupId: 'leetcode-75:arrays',
          problemSlug: 'two-sum',
          completedAt: '2026-05-26T12:00:00.000Z',
          completedRating: 'good',
          createdAt: '2026-05-26T12:00:00.000Z',
          updatedAt: '2026-05-26T12:00:00.000Z',
        },
      ],
      session: [],
    },
    settings: [],
  },
}

const backupSummary: BackupSummary = {
  schemaVersion: backup.schemaVersion,
  exportedAt: backup.exportedAt,
  source: backup.source,
  counts: {
    problems: 0,
    topics: 0,
    topicAliases: 0,
    topicRelations: 0,
    companies: 0,
    problemTopics: 0,
    problemCompanies: 0,
    problemPractice: 0,
    fsrsCards: 0,
    reviewAttempts: 0,
    tracks: 0,
    trackGroups: 0,
    trackMemberships: 0,
    trackProgress: 0,
    trackSession: 0,
    settings: 0,
    notes: 0,
    submissions: 0,
    assessments: 0,
    savedAiInclusions: 0,
    payloadBytes: 0,
  },
}

const tokenStatus: SecretStatus = {
  provider: 'github:gist',
  configured: true,
  updatedAt: '2026-05-26T12:00:00.000Z',
  fingerprint: 'abcdef123456',
}

describe('sync service', () => {
  it('returns status and action results that satisfy sync contracts', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      lastSyncAt: '2026-05-26T12:00:00.000Z',
      lastSyncDirection: 'push',
      lastPushAt: '2026-05-26T12:00:00.000Z',
      dirtySinceLastSync: true,
      lastBlockingReason: 'local-dirty',
    })

    const status = await harness.service.getStatus()
    expect(syncStatusSchema.parse(status)).toEqual(status)

    const actionResult =
      await harness.service.validateGithubToken('github_pat_secret')
    expect(syncActionResultSchema.parse(actionResult)).toEqual(actionResult)
  })

  it('validates the configured token without exposing the token to UI payloads', async () => {
    const harness = createHarness()
    harness.setMetadata({
      lastError: {
        kind: 'auth',
        message: 'Previous token failure.',
        occurredAt: '2026-05-26T12:00:00.000Z',
        retryable: false,
      },
    })

    const result = await harness.service.validateStoredGithubToken()

    expect(harness.readToken).toHaveBeenCalledTimes(1)
    expect(harness.createGitHubClient).toHaveBeenCalledWith('ghp_secret')
    expect(harness.githubClient.validateToken).toHaveBeenCalledTimes(1)
    expect(result).toMatchObject({
      action: 'validate-token',
      direction: null,
      outcome: 'success',
      message: 'GitHub token validated.',
      status: {
        lastError: null,
      },
    })
    expect(JSON.stringify(result)).not.toContain('ghp_secret')
  })

  it('does not persist lastError when explicit token validation fails', async () => {
    const harness = createHarness()
    harness.setMetadata({
      lastError: null,
    })
    harness.githubClient.validateToken.mockRejectedValue(
      new Error('Bad credentials for ghp_secret'),
    )

    await expect(
      harness.service.validateGithubToken('ghp_secret'),
    ).rejects.toThrow(/Bad credentials/)

    expect(harness.getMetadata().lastError).toBeNull()
    expect(didWritePersistedLastError(harness)).toBe(false)
  })

  it('does not persist lastError when stored token validation fails', async () => {
    const harness = createHarness()
    harness.githubClient.validateToken.mockRejectedValue(
      new Error('Bad credentials for ghp_secret'),
    )

    await expect(harness.service.validateStoredGithubToken()).rejects.toThrow(
      /Bad credentials/,
    )

    expect(harness.getMetadata().lastError).toBeNull()
    expect(didWritePersistedLastError(harness)).toBe(false)
  })

  it('does not persist lastError when save token validation fails', async () => {
    const harness = createHarness()
    harness.githubClient.validateToken.mockRejectedValue(
      new Error('Bad credentials for ghp_secret'),
    )

    await expect(harness.service.saveGithubToken('ghp_secret')).rejects.toThrow(
      /Bad credentials/,
    )

    expect(harness.saveToken).not.toHaveBeenCalled()
    expect(harness.getMetadata().lastError).toBeNull()
    expect(didWritePersistedLastError(harness)).toBe(false)
  })

  it('returns confirmation-required when connecting a remote Gist over dirty local data', async () => {
    const harness = createHarness()
    harness.setMetadata({
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:15:00.000Z',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:20:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify(
          buildSyncEnvelope({
            backup,
            dataUpdatedAt: '2026-05-26T12:20:00.000Z',
          }),
        ),
      }),
    )

    const result = await harness.service.connectGithubGist('gist_1')
    const parsed = syncActionResultSchema.parse(result)

    expect(parsed).toMatchObject({
      action: 'connect-gist',
      direction: null,
      outcome: 'confirmation-required',
      reason: 'remote-changed',
      retryable: false,
      message: 'Choose whether to pull remote data or push local data.',
      status: {
        lastBlockingReason: 'remote-changed',
      },
    })
  })

  it('keeps dirty connected remote unsynced so a later unconfirmed push still requires confirmation', async () => {
    const harness = createHarness()
    harness.setMetadata({
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:15:00.000Z',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:20:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify(
          buildSyncEnvelope({
            backup,
            dataUpdatedAt: '2026-05-26T12:20:00.000Z',
          }),
        ),
      }),
    )

    await expect(
      harness.service.connectGithubGist('gist_1'),
    ).resolves.toMatchObject({
      action: 'connect-gist',
      outcome: 'confirmation-required',
      reason: 'remote-changed',
    })
    expect(harness.getMetadata()).toMatchObject({
      enabled: true,
      gistId: 'gist_1',
      lastRemoteVersion: null,
      lastRemoteUpdatedAt: null,
      lastBlockingReason: 'remote-changed',
    })

    await expect(
      harness.service.pushLocal({ confirmInitialUploadTo: 'gist_1' }),
    ).resolves.toMatchObject({
      action: 'push-local',
      direction: 'push',
      outcome: 'confirmation-required',
      reason: 'remote-changed',
      message: 'Remote changed since this browser last synced.',
    })
    expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
  })

  it('pullLatest restores remote data when local is clean and remote changed', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify(
          buildSyncEnvelope({
            backup,
            dataUpdatedAt: '2026-05-26T12:10:00.000Z',
          }),
        ),
      }),
    )

    await expect(
      harness.service.pullLatest({ confirmationToken: 'test-preview-token' }),
    ).resolves.toMatchObject({
      action: 'pull-latest',
      direction: 'pull',
      outcome: 'success',
      reason: null,
      retryable: false,
      message: 'Latest Gist data pulled.',
    })
    expect(harness.restoreBackup).toHaveBeenCalledWith(backup)
    expect(harness.flushDbSnapshot).toHaveBeenCalled()
    expect(harness.broadcastInvalidation).toHaveBeenCalled()
    expect(harness.getMetadata()).toMatchObject({
      dirtySinceLastSync: false,
      lastPullAt: currentTime,
      lastRemoteVersion: 'remote_2',
      lastSyncDirection: 'pull',
    })
  })

  it('pullLatest works while auto-sync is paused and keeps auto-sync paused', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: false,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify(
          buildSyncEnvelope({
            backup,
            dataUpdatedAt: '2026-05-26T12:10:00.000Z',
          }),
        ),
      }),
    )

    await expect(
      harness.service.pullLatest({ confirmationToken: 'test-preview-token' }),
    ).resolves.toMatchObject({
      action: 'pull-latest',
      direction: 'pull',
      outcome: 'success',
      message: 'Latest Gist data pulled.',
      status: {
        enabled: false,
        configured: true,
      },
    })
    expect(harness.restoreBackup).toHaveBeenCalledWith(backup)
    expect(harness.getMetadata()).toMatchObject({
      enabled: false,
      dirtySinceLastSync: false,
      lastPullAt: currentTime,
      lastRemoteVersion: 'remote_2',
      lastSyncDirection: 'pull',
    })
  })

  it('pullLatest restores normalized v1 remote backup data', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify({
          syncEnvelopeVersion: 1,
          app: 'cognipace',
          exportedAt: '2026-05-26T12:10:00.000Z',
          dataUpdatedAt: '2026-05-26T12:10:00.000Z',
          backup: legacyBackup,
        }),
      }),
    )

    await expect(
      harness.service.pullLatest({ confirmationToken: 'test-preview-token' }),
    ).resolves.toMatchObject({
      action: 'pull-latest',
      direction: 'pull',
      outcome: 'success',
    })
    expect(harness.restoreBackup).toHaveBeenCalledTimes(1)
    const restoredBackup = harness.restoreBackup.mock.calls[0]![0]

    expect(restoredBackup.schemaVersion).toBe(backupSchemaVersion)
    expect(restoredBackup.data.tracks.tracks[0]).toMatchObject({
      allowExternalProgress: false,
    })
    expect(restoredBackup.data.tracks.progress).toEqual([
      expect.objectContaining({
        trackId: 'leetcode-75',
        problemSlug: 'two-sum',
        reviewAttemptId: null,
      }),
    ])
  })

  it('requires a visible selected manual preview and rejects a boolean-only repeat without minting intent', async () => {
    const legacy = createFrozenV6BackupFixture()
    const previewRemoteRestore = vi
      .fn<NonNullable<SyncServiceDependencies['previewRemoteRestore']>>()
      .mockResolvedValue({
        ...backupSummary,
        confirmationToken: 'remote-token',
        sourceSchemaVersion: 6,
        archiveAbsent: true,
        removesCurrentArchive: true,
      })
    const runFullBackupReplacement = vi
      .fn<NonNullable<SyncServiceDependencies['runFullBackupReplacement']>>()
      .mockResolvedValue({
        status: 'durable',
        kind: 'gist-pull',
        summary: backupSummary,
        syncMetadataPending: false,
      })
    const harness = createHarness({
      previewRemoteRestore,
      runFullBackupReplacement,
    })
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        content: JSON.stringify({
          syncEnvelopeVersion: 1,
          app: 'cognipace',
          exportedAt: legacy.exportedAt,
          dataUpdatedAt: legacy.exportedAt,
          backup: legacy,
        }),
      }),
    )
    await expect(harness.service.pullLatest()).resolves.toMatchObject({
      outcome: 'confirmation-required',
      restorePreview: {
        confirmationToken: 'remote-token',
        sourceSchemaVersion: 6,
        archiveAbsent: true,
      },
    })
    expect(runFullBackupReplacement).not.toHaveBeenCalled()
    expect(previewRemoteRestore).toHaveBeenCalledTimes(1)
    await expect(
      harness.service.pullLatest({ confirmLocalOverwrite: true }),
    ).resolves.toMatchObject({ outcome: 'error' })
    expect(previewRemoteRestore).toHaveBeenCalledTimes(1)
    expect(runFullBackupReplacement).not.toHaveBeenCalled()
    await expect(
      harness.service.pullLatest({
        confirmLocalOverwrite: true,
        confirmationToken: 'remote-token',
      }),
    ).resolves.toMatchObject({ outcome: 'success' })
    expect(runFullBackupReplacement).toHaveBeenCalledWith(
      expect.objectContaining({ sourceSchemaVersion: 6 }),
      expect.anything(),
      expect.objectContaining({
        confirmationToken: 'remote-token',
        sourceIdentity: expect.any(String) as unknown,
      }),
    )
  })

  it('reconciles an already accepted manual token before a new remote fetch or preview', async () => {
    const reconcileRemoteRestore = vi
      .fn<NonNullable<SyncServiceDependencies['reconcileRemoteRestore']>>()
      .mockResolvedValue({
        status: 'durable',
        kind: 'gist-pull',
        summary: backupSummary,
        syncMetadataPending: false,
      })
    const previewRemoteRestore =
      vi.fn<NonNullable<SyncServiceDependencies['previewRemoteRestore']>>()
    const harness = createHarness({
      previewRemoteRestore,
      reconcileRemoteRestore,
    })
    harness.setMetadata({ enabled: true, gistId: 'gist_1' })
    await expect(
      harness.service.pullLatest({
        confirmLocalOverwrite: true,
        confirmationToken: 'accepted-token',
      }),
    ).resolves.toMatchObject({ outcome: 'success' })
    expect(harness.githubClient.getGist).not.toHaveBeenCalled()
    expect(previewRemoteRestore).not.toHaveBeenCalled()
    expect(harness.restoreBackup).not.toHaveBeenCalled()
  })

  it('routes legacy Gist input through the shared prepared full restore without losing its source version', async () => {
    const runFullBackupReplacement = vi
      .fn<NonNullable<SyncServiceDependencies['runFullBackupReplacement']>>()
      .mockResolvedValue({
        status: 'durable',
        kind: 'gist-pull',
        summary: backupSummary,
        syncMetadataPending: false,
      })
    const harness = createHarness({ runFullBackupReplacement })
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
    })
    const legacy = createFrozenV6BackupFixture()
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        content: JSON.stringify({
          syncEnvelopeVersion: 1,
          app: 'cognipace',
          exportedAt: legacy.exportedAt,
          dataUpdatedAt: legacy.exportedAt,
          backup: legacy,
        }),
      }),
    )
    await expect(
      harness.service.pullLatest({ confirmationToken: 'test-preview-token' }),
    ).resolves.toMatchObject({
      outcome: 'success',
      direction: 'pull',
    })
    expect(runFullBackupReplacement).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceSchemaVersion: 6,
        archiveAbsent: true,
        inputDigest: expect.stringMatching(/^[a-f0-9]{64}$/) as unknown,
      }),
      expect.objectContaining({
        syncMetadataPatch: expect.any(Object) as unknown,
      }),
      expect.objectContaining({
        sourceInput: expect.any(Object) as unknown,
        sourceIdentity: expect.any(String) as unknown,
      }),
    )
    expect(harness.restoreBackup).not.toHaveBeenCalled()
  })

  it('pullLatest normalizes a v3 remote topic graph before restore', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_1',
    })
    const v3Backup = {
      ...Object.fromEntries(
        Object.entries(backup).filter(([key]) => key !== 'notesArchive'),
      ),
      schemaVersion: 3,
      data: {
        ...backup.data,
        practice: {
          problemPractice: backup.data.practice.problemPractice,
          fsrsCards: backup.data.practice.fsrsCards,
          reviewAttempts: backup.data.practice.reviewAttempts,
        },
        topics: [
          {
            id: 'array',
            label: 'Array',
            createdAt: backup.exportedAt,
            updatedAt: backup.exportedAt,
          },
          {
            id: 'hash-table',
            label: 'Hash Table',
            createdAt: backup.exportedAt,
            updatedAt: backup.exportedAt,
          },
        ],
        topicAliases: [],
        topicRelations: [
          {
            parentTopicId: 'array',
            childTopicId: 'hash-table',
            createdAt: backup.exportedAt,
            updatedAt: backup.exportedAt,
          },
        ],
      },
    }
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify({
          syncEnvelopeVersion: 1,
          app: 'cognipace',
          exportedAt: backup.exportedAt,
          dataUpdatedAt: backup.exportedAt,
          backup: v3Backup,
        }),
      }),
    )

    await expect(
      harness.service.pullLatest({ confirmationToken: 'test-preview-token' }),
    ).resolves.toMatchObject({
      outcome: 'success',
      direction: 'pull',
    })
    expect(harness.restoreBackup).toHaveBeenCalledTimes(1)
    const restoredBackup = harness.restoreBackup.mock.calls[0]![0]
    expect(restoredBackup.schemaVersion).toBe(backupSchemaVersion)
    expect(restoredBackup.data.topicRelations).toContainEqual(
      expect.objectContaining({
        sourceTopicId: 'hash-table',
        targetTopicId: 'array',
        kind: 'broader',
      }),
    )
  })

  it('pullLatest preserves a current external-progress policy in envelope v1', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_1',
    })
    const withExternalProgress = createExternalProgressBackup()
    const envelope = buildSyncEnvelope({
      backup: withExternalProgress,
      dataUpdatedAt: '2026-05-26T12:10:00.000Z',
    })
    expect(envelope.syncEnvelopeVersion).toBe(1)
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        remoteVersion: 'remote_2',
        content: JSON.stringify(envelope),
      }),
    )

    await expect(
      harness.service.pullLatest({ confirmationToken: 'test-preview-token' }),
    ).resolves.toMatchObject({
      outcome: 'success',
      direction: 'pull',
    })
    expect(harness.restoreBackup).toHaveBeenCalledWith(withExternalProgress)
  })

  it('pullLatest normalizes a v4 external-progress policy to false', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_1',
    })
    const current = createExternalProgressBackup()
    const legacy = {
      ...Object.fromEntries(
        Object.entries(current).filter(([key]) => key !== 'notesArchive'),
      ),
      schemaVersion: 4,
      data: {
        ...current.data,
        practice: {
          problemPractice: current.data.practice.problemPractice,
          fsrsCards: current.data.practice.fsrsCards,
          reviewAttempts: current.data.practice.reviewAttempts,
        },
        tracks: {
          ...current.data.tracks,
          tracks: current.data.tracks.tracks.map((track) =>
            Object.fromEntries(
              Object.entries(track).filter(
                ([key]) => key !== 'allowExternalProgress',
              ),
            ),
          ),
        },
      },
    }
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        remoteVersion: 'remote_2',
        content: JSON.stringify({
          syncEnvelopeVersion: 1,
          app: 'cognipace',
          exportedAt: backup.exportedAt,
          dataUpdatedAt: backup.exportedAt,
          backup: legacy,
        }),
      }),
    )

    await expect(
      harness.service.pullLatest({ confirmationToken: 'test-preview-token' }),
    ).resolves.toMatchObject({
      outcome: 'success',
      direction: 'pull',
    })
    expect(harness.restoreBackup).toHaveBeenCalledWith({
      ...current,
      data: {
        ...current.data,
        tracks: {
          ...current.data.tracks,
          tracks: current.data.tracks.tracks.map((track) => ({
            ...track,
            allowExternalProgress: false,
          })),
        },
      },
    })
  })

  it('pushLocal carries v5 external progress without changing the sync envelope', async () => {
    const harness = createHarness()
    const withExternalProgress = createExternalProgressBackup()
    harness.exportFullBackup.mockResolvedValue(withExternalProgress)
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({ id: 'gist_1', remoteVersion: 'remote_1' }),
    )
    harness.githubClient.updateSyncGist.mockResolvedValue(
      createGistSummary({ id: 'gist_1', remoteVersion: 'remote_2' }),
    )

    await expect(
      harness.service.pushLocal({ confirmInitialUploadTo: 'gist_1' }),
    ).resolves.toMatchObject({
      outcome: 'success',
      direction: 'push',
    })
    const content = harness.githubClient.updateSyncGist.mock.calls[0]![1]
    expect(JSON.parse(content)).toMatchObject({
      syncEnvelopeVersion: 1,
      backup: withExternalProgress,
    })
  })

  it('pullLatest rejects a future remote backup before restore', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify({
          syncEnvelopeVersion: 1,
          app: 'cognipace',
          exportedAt: backup.exportedAt,
          dataUpdatedAt: backup.exportedAt,
          backup: { ...backup, schemaVersion: backupSchemaVersion + 1 },
        }),
      }),
    )

    await expect(
      harness.service.pullLatest({ confirmationToken: 'test-preview-token' }),
    ).resolves.toMatchObject({
      outcome: 'error',
    })
    expect(harness.restoreBackup).not.toHaveBeenCalled()
  })

  it('pullLatest blocks dirty local data without restoring remote data', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:05:00.000Z',
      lastRemoteVersion: 'remote_1',
      lastError: {
        kind: 'network',
        message: 'Previous network failure.',
        occurredAt: '2026-05-26T12:00:00.000Z',
        retryable: true,
      },
    })

    await expect(
      harness.service.pullLatest({ confirmationToken: 'test-preview-token' }),
    ).resolves.toMatchObject({
      action: 'pull-latest',
      direction: 'pull',
      outcome: 'blocked',
      reason: 'local-dirty',
      retryable: false,
      message: 'Pull blocked: local changes have not been pushed.',
    })
    expect(harness.githubClient.getGist).not.toHaveBeenCalled()
    expect(harness.restoreBackup).not.toHaveBeenCalled()
    expect(harness.getMetadata()).toMatchObject({
      dirtySinceLastSync: true,
      lastBlockingReason: 'local-dirty',
      lastError: null,
    })
  })

  it('pullLatest overwrites dirty local data after explicit confirmation', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:05:00.000Z',
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify(
          buildSyncEnvelope({
            backup,
            dataUpdatedAt: '2026-05-26T12:10:00.000Z',
          }),
        ),
      }),
    )

    const pullLatest = harness.service.pullLatest

    await expect(
      pullLatest({
        confirmLocalOverwrite: true,
        confirmationToken: 'test-preview-token',
      }),
    ).resolves.toMatchObject({
      action: 'pull-latest',
      direction: 'pull',
      outcome: 'success',
      reason: null,
      retryable: false,
      message: 'Latest Gist data pulled. Local changes were overwritten.',
    })
    expect(harness.restoreBackup).toHaveBeenCalledWith(backup)
    expect(harness.flushDbSnapshot).toHaveBeenCalled()
    expect(harness.broadcastInvalidation).toHaveBeenCalled()
    expect(harness.getMetadata()).toMatchObject({
      dirtySinceLastSync: false,
      lastBlockingReason: null,
      lastPullAt: currentTime,
      lastRemoteVersion: 'remote_2',
      lastSyncDirection: 'pull',
    })
  })

  it('pullLatest returns no-change when remote is unchanged', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:00:00.000Z',
        remoteVersion: 'remote_1',
      }),
    )

    await expect(harness.service.pullLatest()).resolves.toMatchObject({
      action: 'pull-latest',
      direction: 'pull',
      outcome: 'no-change',
      reason: 'remote-unchanged',
      retryable: false,
      message: 'No remote changes.',
    })
    expect(harness.restoreBackup).not.toHaveBeenCalled()
    expect(harness.getMetadata()).toMatchObject({
      lastSyncAt: currentTime,
      lastSyncDirection: 'no-change',
      lastBlockingReason: null,
    })
  })

  it('checkRemoteOnOpen skips when sync is not configured without fetching remote data', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: false,
      gistId: null,
      dirtySinceLastSync: false,
    })

    await expect(harness.service.checkRemoteOnOpen()).resolves.toMatchObject({
      action: 'check-remote-on-open',
      direction: null,
      outcome: 'no-change',
      reason: 'not-configured',
      retryable: false,
      message: 'Remote check skipped: GitHub Gist sync is not configured.',
    })
    expect(harness.githubClient.getGist).not.toHaveBeenCalled()
    expect(harness.restoreBackup).not.toHaveBeenCalled()
  })

  it('checkRemoteOnOpen skips dirty local data without fetching remote data', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:05:00.000Z',
    })

    await expect(harness.service.checkRemoteOnOpen()).resolves.toMatchObject({
      action: 'check-remote-on-open',
      direction: null,
      outcome: 'no-change',
      reason: 'local-dirty',
      retryable: false,
      message: 'Remote check skipped: local changes remain pending backup.',
    })
    expect(harness.githubClient.getGist).not.toHaveBeenCalled()
    expect(harness.restoreBackup).not.toHaveBeenCalled()
  })

  it('checkRemoteOnOpen updates metadata when remote is unchanged', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_1',
      lastBlockingReason: 'remote-changed',
      lastError: {
        kind: 'network',
        message: 'Previous network failure.',
        occurredAt: '2026-05-26T12:00:00.000Z',
        retryable: true,
      },
      conflict: {
        detectedAt: '2026-05-26T12:00:00.000Z',
        localDataUpdatedAt: null,
        remoteUpdatedAt: '2026-05-26T12:00:00.000Z',
        remoteVersion: 'remote_1',
      },
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_1',
      }),
    )

    await expect(harness.service.checkRemoteOnOpen()).resolves.toMatchObject({
      action: 'check-remote-on-open',
      direction: null,
      outcome: 'no-change',
      reason: 'remote-unchanged',
      retryable: false,
      message: 'Remote check found no changes.',
    })
    expect(harness.restoreBackup).not.toHaveBeenCalled()
    expect(harness.getMetadata()).toMatchObject({
      lastSyncAt: currentTime,
      lastSyncDirection: 'no-change',
      lastRemoteVersion: 'remote_1',
      lastRemoteUpdatedAt: '2026-05-26T12:10:00.000Z',
      lastAutoSyncAt: currentTime,
      lastBlockingReason: null,
      lastError: null,
      conflict: null,
    })
  })

  it('checkRemoteOnOpen pulls changed remote data and resets retry state', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_1',
      autoSyncRetryAttempt: 2,
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify(
          buildSyncEnvelope({
            backup,
            dataUpdatedAt: '2026-05-26T12:10:00.000Z',
          }),
        ),
      }),
    )

    await expect(harness.service.checkRemoteOnOpen()).resolves.toMatchObject({
      action: 'check-remote-on-open',
      direction: 'pull',
      outcome: 'success',
      reason: null,
      retryable: false,
      message: 'Latest Gist data pulled.',
    })
    expect(harness.restoreBackup).toHaveBeenCalledWith(backup)
    expect(harness.flushDbSnapshot).toHaveBeenCalled()
    expect(harness.broadcastInvalidation).toHaveBeenCalled()
    expect(harness.getMetadata()).toMatchObject({
      dirtySinceLastSync: false,
      lastPullAt: currentTime,
      lastRemoteVersion: 'remote_2',
      lastSyncDirection: 'pull',
      autoSyncRetryAttempt: 0,
      lastAutoSyncAt: currentTime,
    })
  })

  it('pushLocal writes local backup when remote is unchanged', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:05:00.000Z',
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:00:00.000Z',
        remoteVersion: 'remote_1',
      }),
    )
    harness.githubClient.updateSyncGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: currentTime,
        remoteVersion: 'remote_2',
      }),
    )

    await expect(
      harness.service.pushLocal({ confirmInitialUploadTo: 'gist_1' }),
    ).resolves.toMatchObject({
      action: 'push-local',
      direction: 'push',
      outcome: 'success',
      reason: null,
      retryable: false,
      message: 'Local data pushed to Gist.',
    })
    expect(harness.githubClient.updateSyncGist).toHaveBeenCalledTimes(1)
    expect(harness.getMetadata()).toMatchObject({
      dirtySinceLastSync: false,
      lastPushAt: currentTime,
      lastRemoteVersion: 'remote_2',
      lastSyncDirection: 'push',
    })
  })

  it('pushLocal works while auto-sync is paused and keeps auto-sync paused', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: false,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:05:00.000Z',
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:00:00.000Z',
        remoteVersion: 'remote_1',
      }),
    )
    harness.githubClient.updateSyncGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: currentTime,
        remoteVersion: 'remote_2',
      }),
    )

    await expect(
      harness.service.pushLocal({ confirmInitialUploadTo: 'gist_1' }),
    ).resolves.toMatchObject({
      action: 'push-local',
      direction: 'push',
      outcome: 'success',
      message: 'Local data pushed to Gist.',
      status: {
        enabled: false,
        configured: true,
      },
    })
    expect(harness.githubClient.updateSyncGist).toHaveBeenCalledTimes(1)
    expect(harness.getMetadata()).toMatchObject({
      enabled: false,
      dirtySinceLastSync: false,
      lastPushAt: currentTime,
      lastRemoteVersion: 'remote_2',
      lastSyncDirection: 'push',
    })
  })

  it('pushLocal requires confirmation when remote changed elsewhere', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:05:00.000Z',
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_2',
      }),
    )

    await expect(
      harness.service.pushLocal({ confirmInitialUploadTo: 'gist_1' }),
    ).resolves.toMatchObject({
      action: 'push-local',
      direction: 'push',
      outcome: 'confirmation-required',
      reason: 'remote-changed',
      retryable: false,
      message: 'Remote changed since this browser last synced.',
    })
    expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
    expect(harness.getMetadata()).toMatchObject({
      conflict: {
        localDataUpdatedAt: '2026-05-26T12:05:00.000Z',
        remoteUpdatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_2',
      },
      lastBlockingReason: 'remote-changed',
    })
  })

  it('pushLocal overwrites changed remote data after confirmation', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:05:00.000Z',
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_2',
      }),
    )
    harness.githubClient.updateSyncGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: currentTime,
        remoteVersion: 'remote_3',
      }),
    )

    await expect(
      harness.service.pushLocal({
        confirmRemoteOverwrite: true,
        confirmInitialUploadTo: 'gist_1',
      }),
    ).resolves.toMatchObject({
      action: 'push-local',
      direction: 'push',
      outcome: 'success',
      reason: null,
      retryable: false,
    })
    expect(harness.githubClient.updateSyncGist).toHaveBeenCalledTimes(1)
    expect(harness.getMetadata()).toMatchObject({
      conflict: null,
      dirtySinceLastSync: false,
      lastBlockingReason: null,
      lastPushAt: currentTime,
    })
  })

  it('pushLocal returns a redacted retryable error result for network failures', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:05:00.000Z',
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockRejectedValue(
      new Error('Failed to fetch with Bearer ghp_secret'),
    )

    await expect(
      harness.service.pushLocal({ confirmInitialUploadTo: 'gist_1' }),
    ).resolves.toMatchObject({
      action: 'push-local',
      direction: 'push',
      outcome: 'error',
      reason: 'network',
      retryable: true,
    })
    expect(JSON.stringify(harness.getMetadata().lastError)).not.toContain(
      'ghp_secret',
    )
    expect(harness.getMetadata().dirtySinceLastSync).toBe(true)
  })

  it('creates a verified private destination without transferring the current backup', async () => {
    const harness = createHarness()
    const gist = createGistSummary({ id: 'gist_1', remoteVersion: 'remote_1' })
    harness.githubClient.createSyncGist.mockResolvedValue(gist)
    harness.githubClient.getGist.mockResolvedValue(gist)
    await expect(harness.service.createGithubGist()).resolves.toMatchObject({
      outcome: 'success',
      status: { configured: true, lastPushAt: null, needsPush: true },
    })
    expect(
      harness.githubClient.createSyncGist,
    ).toHaveBeenCalledExactlyOnceWith()
    expect(harness.exportFullBackup).not.toHaveBeenCalled()
    expect(harness.getMetadata()).toMatchObject({
      enabled: false,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      lastSyncDirection: null,
    })
  })

  it('pullLatest manually restores clean local data when remote changed', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify(
          buildSyncEnvelope({
            backup,
            dataUpdatedAt: '2026-05-26T12:10:00.000Z',
          }),
        ),
      }),
    )

    await harness.service.pullLatest({
      confirmationToken: 'test-preview-token',
    })

    expect(harness.restoreBackup).toHaveBeenCalledWith(backup)
    expect(harness.flushDbSnapshot).toHaveBeenCalled()
    expect(harness.broadcastInvalidation).toHaveBeenCalled()
    expect(harness.getMetadata()).toMatchObject({
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_2',
      lastRemoteUpdatedAt: '2026-05-26T12:10:00.000Z',
      lastSyncDirection: 'pull',
    })
  })

  it('asks for explicit raw permission without overwriting a truncated Gist when connecting', async () => {
    const harness = createHarness()
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        remoteVersion: 'remote_1',
        content: null,
        contentTruncated: true,
        ...rawGistFixture,
      }),
    )

    await expect(
      harness.service.connectGithubGist('gist_1'),
    ).resolves.toMatchObject({
      outcome: 'blocked',
      reason: 'raw-gist-permission-required',
    })
    expect(harness.githubClient.readRawSyncContent).not.toHaveBeenCalled()
    expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
    expect(harness.getMetadata().gistId).toBeNull()
  })

  it('connects and previews an explicitly authorized raw Gist without publishing until confirmed', async () => {
    const preview = vi
      .fn<NonNullable<SyncServiceDependencies['previewRemoteRestore']>>()
      .mockResolvedValue({
        ...backupSummary,
        confirmationToken: 'test-preview-token',
        sourceSchemaVersion: 7,
        archiveAbsent: false,
        removesCurrentArchive: false,
      })
    const harness = createHarness({
      canReadRawGist: () => Promise.resolve(true),
      previewRemoteRestore: preview,
    })
    const raw = createGistSummary({
      ...rawGistFixture,
      id: 'gist_1',
      remoteVersion: 'remote_2',
      content: null,
      contentTruncated: true,
    })
    harness.githubClient.getGist.mockResolvedValue(raw)
    harness.githubClient.readRawSyncContent.mockResolvedValue(
      JSON.stringify(buildSyncEnvelope({ backup, dataUpdatedAt: currentTime })),
    )

    await expect(
      harness.service.connectGithubGist('gist_1'),
    ).resolves.toMatchObject({ outcome: 'success' })
    expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
    await expect(harness.service.pullLatest()).resolves.toMatchObject({
      outcome: 'confirmation-required',
      restorePreview: { confirmationToken: 'test-preview-token' },
    })
    expect(preview).toHaveBeenCalledWith(backup, expect.any(String))
    expect(harness.restoreBackup).not.toHaveBeenCalled()

    await expect(
      harness.service.pullLatest({ confirmationToken: 'test-preview-token' }),
    ).resolves.toMatchObject({ outcome: 'success' })
    expect(harness.githubClient.readRawSyncContent).toHaveBeenCalledTimes(3)
    expect(harness.restoreBackup).toHaveBeenCalledWith(backup)
  })

  it('blocks an explicit raw Gist confirmation after the permission is revoked', async () => {
    const harness = createHarness({
      canReadRawGist: () => Promise.resolve(false),
    })
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        ...rawGistFixture,
        id: 'gist_1',
        remoteVersion: 'remote_2',
        content: null,
        contentTruncated: true,
      }),
    )
    await expect(
      harness.service.pullLatest({ confirmationToken: 'manual-preview' }),
    ).resolves.toMatchObject({
      outcome: 'blocked',
      reason: 'raw-gist-permission-required',
    })
    expect(harness.githubClient.readRawSyncContent).not.toHaveBeenCalled()
    expect(harness.restoreBackup).not.toHaveBeenCalled()
  })

  it('never reads raw Gist content automatically, even after manual permission was granted', async () => {
    const harness = createHarness({
      canReadRawGist: () => Promise.resolve(true),
    })
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        ...rawGistFixture,
        id: 'gist_1',
        remoteVersion: 'remote_2',
        content: null,
        contentTruncated: true,
      }),
    )
    harness.githubClient.readRawSyncContent.mockResolvedValue(
      JSON.stringify(buildSyncEnvelope({ backup, dataUpdatedAt: currentTime })),
    )
    await expect(harness.service.checkRemoteOnOpen()).resolves.toMatchObject({
      outcome: 'error',
      reason: 'invalid-remote',
    })
    expect(harness.githubClient.readRawSyncContent).not.toHaveBeenCalled()
    expect(harness.restoreBackup).not.toHaveBeenCalled()
  })

  it('stops automatic Gist network actions after Drive verification and keeps manual restore available', async () => {
    const harness = createHarness({
      hasVerifiedDriveBackup: () => Promise.resolve(true),
    })
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        remoteVersion: 'remote_2',
        content: JSON.stringify(
          buildSyncEnvelope({ backup, dataUpdatedAt: currentTime }),
        ),
      }),
    )
    await expect(harness.service.checkRemoteOnOpen()).resolves.toMatchObject({
      outcome: 'no-change',
    })
    await expect(
      harness.service.pushLocal({ automatic: true }),
    ).resolves.toMatchObject({ outcome: 'blocked' })
    expect(harness.githubClient.getGist).not.toHaveBeenCalled()
    await expect(harness.service.setEnabled(true)).resolves.toMatchObject({
      outcome: 'no-change',
    })
    await expect(
      harness.service.pullLatest({ confirmationToken: 'manual-preview' }),
    ).resolves.toMatchObject({ outcome: 'success' })
    expect(harness.restoreBackup).toHaveBeenCalledWith(backup)
  })

  it('blocks an already-fetched automatic Gist pull when Drive verifies before restore admission', async () => {
    let verified = false
    const harness = createHarness({
      hasVerifiedDriveBackup: () => Promise.resolve(verified),
      runRemoteRestore: (work) => {
        verified = true
        return work()
      },
    })
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        remoteVersion: 'remote_2',
        content: JSON.stringify(
          buildSyncEnvelope({ backup, dataUpdatedAt: currentTime }),
        ),
      }),
    )
    await expect(harness.service.checkRemoteOnOpen()).resolves.toMatchObject({
      outcome: 'no-change',
    })
    expect(harness.githubClient.getGist).toHaveBeenCalledTimes(1)
    expect(harness.restoreBackup).not.toHaveBeenCalled()
    expect(harness.writeMetadata).not.toHaveBeenCalled()
  })

  it('does not overwrite an empty remote sync file when connecting a Gist', async () => {
    const harness = createHarness()
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        remoteVersion: 'remote_1',
        content: '',
      }),
    )

    await expect(harness.service.connectGithubGist('gist_1')).rejects.toThrow(
      /empty/i,
    )
    expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
    expect(harness.getMetadata().lastError).toMatchObject({
      kind: 'remote-invalid',
    })
  })

  it('rejects an invalid existing remote Gist without configuring clean local data', async () => {
    const harness = createHarness()
    harness.setMetadata({
      dirtySinceLastSync: false,
      localDataUpdatedAt: '2026-05-26T12:00:00.000Z',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:20:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify({
          syncEnvelopeVersion: 1,
          app: 'not-cognipace',
          exportedAt: '2026-05-26T12:20:00.000Z',
          dataUpdatedAt: '2026-05-26T12:20:00.000Z',
          backup,
          problems: [],
        }),
      }),
    )

    await expect(harness.service.connectGithubGist('gist_1')).rejects.toThrow(
      /CogniPace sync file/i,
    )
    expect(harness.restoreBackup).not.toHaveBeenCalled()
    expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
    expect(harness.getMetadata()).toMatchObject({
      enabled: false,
      gistId: null,
      lastRemoteVersion: null,
      lastRemoteUpdatedAt: null,
    })
    expect(harness.getMetadata().lastError).toMatchObject({
      kind: 'remote-invalid',
    })
  })

  it('validates an existing remote Gist without restoring or recording clean local data as synced', async () => {
    const harness = createHarness()
    harness.setMetadata({
      dirtySinceLastSync: false,
      localDataUpdatedAt: '2026-05-26T12:00:00.000Z',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:20:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify(
          buildSyncEnvelope({
            backup,
            dataUpdatedAt: '2026-05-26T12:20:00.000Z',
          }),
        ),
      }),
    )

    await expect(harness.service.connectGithubGist('gist_1')).resolves.toEqual(
      expect.objectContaining({
        action: 'connect-gist',
        direction: null,
        outcome: 'success',
        message:
          'GitHub Gist connected. Use Pull latest to update this browser.',
      }),
    )
    expect(harness.restoreBackup).not.toHaveBeenCalled()
    expect(harness.getMetadata()).toMatchObject({
      enabled: true,
      gistId: 'gist_1',
      lastRemoteVersion: null,
      lastRemoteUpdatedAt: null,
      lastSyncDirection: null,
    })
    expect(harness.getMetadata().conflict).toBeNull()

    await expect(
      harness.service.pullLatest({ confirmationToken: 'test-preview-token' }),
    ).resolves.toMatchObject({
      action: 'pull-latest',
      direction: 'pull',
      outcome: 'success',
      message: 'Latest Gist data pulled.',
    })
    expect(harness.restoreBackup).toHaveBeenCalledWith(backup)
  })

  it('falls back to updatedAt when remote versions become available later', async () => {
    const harness = createHarness()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:05:00.000Z',
      lastRemoteVersion: null,
      lastRemoteUpdatedAt: '2026-05-26T12:00:00.000Z',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:00:00.000Z',
        remoteVersion: 'remote_1',
        content: JSON.stringify(
          buildSyncEnvelope({
            backup,
            dataUpdatedAt: '2026-05-26T12:00:00.000Z',
          }),
        ),
      }),
    )
    harness.githubClient.updateSyncGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: currentTime,
        remoteVersion: 'remote_2',
      }),
    )

    await expect(
      harness.service.pushLocal({ confirmInitialUploadTo: 'gist_1' }),
    ).resolves.toMatchObject({
      message: 'Local data pushed to Gist.',
    })
    expect(harness.githubClient.updateSyncGist).toHaveBeenCalled()
    expect(harness.getMetadata().conflict).toBeNull()
  })

  it('serializes disable behind an in-flight push', async () => {
    const harness = createHarness()
    const push = createDeferred<GitHubGistSummary>()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:05:00.000Z',
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:00:00.000Z',
        remoteVersion: 'remote_1',
      }),
    )
    harness.githubClient.updateSyncGist.mockReturnValue(push.promise)

    const syncPromise = harness.service.pushLocal({
      confirmInitialUploadTo: 'gist_1',
    })
    await waitUntil(() => {
      expect(harness.githubClient.updateSyncGist).toHaveBeenCalled()
    })
    const disablePromise = harness.service.setEnabled(false)

    push.resolve(
      createGistSummary({
        id: 'gist_1',
        updatedAt: currentTime,
        remoteVersion: 'remote_2',
      }),
    )

    await syncPromise
    await disablePromise
    expect(harness.getMetadata().enabled).toBe(false)
  })

  it('setEnabled returns auto-sync pause and resume messages', async () => {
    const harness = createHarness()

    await expect(harness.service.setEnabled(false)).resolves.toMatchObject({
      action: 'set-enabled',
      direction: null,
      outcome: 'success',
      message: 'Auto-sync paused.',
      status: {
        enabled: false,
      },
    })
    await expect(harness.service.setEnabled(true)).resolves.toMatchObject({
      action: 'set-enabled',
      direction: null,
      outcome: 'success',
      message: 'Auto-sync resumed.',
      status: {
        enabled: true,
      },
    })
  })

  it('keeps data dirty when local data changes during an in-flight push', async () => {
    const harness = createHarness()
    const push = createDeferred<GitHubGistSummary>()
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:05:00.000Z',
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:00:00.000Z',
        remoteVersion: 'remote_1',
      }),
    )
    harness.githubClient.updateSyncGist.mockReturnValue(push.promise)

    const syncPromise = harness.service.pushLocal({
      confirmInitialUploadTo: 'gist_1',
    })
    await waitUntil(() => {
      expect(harness.githubClient.updateSyncGist).toHaveBeenCalled()
    })
    harness.setMetadata({
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:06:00.000Z',
    })

    push.resolve(
      createGistSummary({
        id: 'gist_1',
        updatedAt: currentTime,
        remoteVersion: 'remote_2',
      }),
    )

    await syncPromise
    expect(harness.getMetadata()).toMatchObject({
      dirtySinceLastSync: true,
      localDataUpdatedAt: '2026-05-26T12:06:00.000Z',
      lastRemoteVersion: 'remote_2',
    })
  })

  it('runs remote pulls through the injected restore coordinator', async () => {
    const runRemoteRestoreCalls: Array<() => Promise<unknown>> = []
    let metadataCleanedBeforeRestoreCoordinatorSettled = false
    let readMetadata: () => SyncMetadata = () => {
      throw new Error('Harness metadata is not available.')
    }
    const runRemoteRestore: NonNullable<
      SyncServiceDependencies['runRemoteRestore']
    > = async (work) => {
      runRemoteRestoreCalls.push(work)
      const result = await work()
      metadataCleanedBeforeRestoreCoordinatorSettled =
        readMetadata().dirtySinceLastSync === false &&
        readMetadata().lastSyncDirection === 'pull'

      return result
    }
    const harness = createHarness({ runRemoteRestore })
    readMetadata = harness.getMetadata
    harness.setMetadata({
      enabled: true,
      gistId: 'gist_1',
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_1',
    })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        id: 'gist_1',
        updatedAt: '2026-05-26T12:10:00.000Z',
        remoteVersion: 'remote_2',
        content: JSON.stringify(
          buildSyncEnvelope({
            backup,
            dataUpdatedAt: '2026-05-26T12:10:00.000Z',
          }),
        ),
      }),
    )

    await harness.service.pullLatest({
      confirmationToken: 'test-preview-token',
    })

    expect(runRemoteRestoreCalls).toHaveLength(1)
    expect(metadataCleanedBeforeRestoreCoordinatorSettled).toBe(true)
    expect(harness.restoreBackup).toHaveBeenCalledWith(backup)
    expect(harness.flushDbSnapshot).toHaveBeenCalled()
    expect(harness.broadcastInvalidation).toHaveBeenCalled()
  })

  it('uses the shared replacement coordinator to recover a failed snapshot without fetching or restoring again', async () => {
    const harness = configuredPullHarness()
    harness.flushDbSnapshot.mockRejectedValueOnce(new Error('disk unavailable'))
    harness.broadcastInvalidation.mockRejectedValueOnce(new Error('transport'))
    const result = await harness.service.pullLatest({
      confirmationToken: 'test-preview-token',
    })
    expect(result).toMatchObject({
      outcome: 'error',
      reason: 'unknown',
      retryable: true,
      message:
        'Gist data was applied in memory but still needs saving. Open Settings > Data Management and choose Retry saving.',
    })
    expect(harness.replacement.getState()).toMatchObject({
      status: 'persistence-pending',
      kind: 'gist-pull',
    })
    expect(harness.broadcastInvalidation).not.toHaveBeenCalled()
    expect(await harness.replacement.retry()).toMatchObject({
      status: 'durable',
      syncMetadataPending: false,
    })
    expect(harness.githubClient.getGist).toHaveBeenCalledTimes(1)
    expect(harness.restoreBackup).toHaveBeenCalledTimes(1)
    expect(harness.flushDbSnapshot).toHaveBeenCalledTimes(2)
    expect(harness.broadcastInvalidation).toHaveBeenCalledTimes(1)
    expect(harness.getMetadata()).toMatchObject({
      dirtySinceLastSync: false,
      lastRemoteVersion: 'remote_2',
      localDataUpdatedAt: '2026-05-26T12:10:00.000Z',
    })
  })

  it('freezes the complete automatic pull patch for metadata-only retry', async () => {
    const harness = configuredPullHarness()
    harness.setMetadata({
      autoSyncRetryAttempt: 4,
      lastAutoSyncAt: '2026-05-26T11:00:00.000Z',
    })
    harness.writeMetadata.mockRejectedValueOnce(
      new Error('storage unavailable'),
    )
    expect(await harness.service.checkRemoteOnOpen()).toMatchObject({
      outcome: 'error',
      retryable: true,
      message:
        'Gist data is saved locally, but sync status still needs saving. Open Settings > Data Management and choose Retry saving.',
    })
    const frozenPatch = { ...harness.writeMetadata.mock.calls[0]![0] }
    expect(frozenPatch).toEqual({
      enabled: true,
      gistId: 'gist_1',
      lastSyncAt: currentTime,
      lastSyncDirection: 'pull',
      lastPullAt: currentTime,
      lastRemoteVersion: 'remote_2',
      lastRemoteUpdatedAt: '2026-05-26T12:10:00.000Z',
      localDataUpdatedAt: '2026-05-26T12:10:00.000Z',
      dirtySinceLastSync: false,
      lastBlockingReason: null,
      conflict: null,
      lastError: null,
      autoSyncRetryAttempt: 0,
      lastAutoSyncAt: currentTime,
    })
    harness.now.mockReturnValue(new Date('2026-05-27T10:00:00.000Z'))
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({ id: 'other', remoteVersion: 'newer' }),
    )
    expect(await harness.replacement.retry()).toMatchObject({
      status: 'durable',
      syncMetadataPending: false,
    })
    expect(harness.writeMetadata.mock.calls.at(-1)![0]).toEqual(frozenPatch)
    expect(harness.restoreBackup).toHaveBeenCalledTimes(1)
    expect(harness.flushDbSnapshot).toHaveBeenCalledTimes(1)
    expect(harness.broadcastInvalidation).toHaveBeenCalledTimes(1)
    expect(harness.githubClient.getGist).toHaveBeenCalledTimes(1)
  })

  it.each(['persistence', 'metadata', 'completed'] as const)(
    'returns redacted last-known status when reads and error recording fail after %s application',
    async (stage) => {
      const harness = configuredPullHarness()
      harness.restoreBackup.mockImplementationOnce(() => {
        harness.readMetadata.mockRejectedValue(
          new Error('status unavailable ghp_secret'),
        )
        harness.getTokenStatus.mockRejectedValue(
          new Error('token status unavailable github_pat_secret'),
        )
        if (stage !== 'completed')
          harness.writeMetadata.mockRejectedValue(
            new Error('metadata unavailable'),
          )
        return Promise.resolve(backupSummary)
      })
      if (stage === 'persistence')
        harness.flushDbSnapshot.mockRejectedValueOnce(new Error('disk'))
      const result = await harness.service.pullLatest({
        confirmationToken: 'test-preview-token',
      })
      expect(syncActionResultSchema.parse(result)).toEqual(result)
      expect(result.outcome).toBe(stage === 'completed' ? 'success' : 'error')
      expect(result.status.tokenStatus).toEqual(tokenStatus)
      expect(JSON.stringify(result)).not.toContain('ghp_secret')
      expect(JSON.stringify(result)).not.toContain('github_pat_secret')
      expect(harness.restoreBackup).toHaveBeenCalledTimes(1)
      if (stage !== 'completed') {
        harness.writeMetadata.mockImplementation((patch) =>
          Promise.resolve({ ...defaultSyncMetadata, ...patch }),
        )
        expect(await harness.replacement.retry()).toMatchObject({
          status: 'durable',
          syncMetadataPending: false,
        })
        expect(harness.restoreBackup).toHaveBeenCalledTimes(1)
        expect(harness.githubClient.getGist).toHaveBeenCalledTimes(1)
      }
    },
  )

  it.each([{ updatedAt: 'invalid' }, { id: 12 }, { remoteVersion: 12 }])(
    'preflights complete remote metadata before destructive application: %j',
    async (invalid) => {
      const harness = configuredPullHarness()
      harness.githubClient.getGist.mockResolvedValue({
        ...pullGist(),
        ...invalid,
      } as unknown as GitHubGistSummary)
      expect(
        await harness.service.pullLatest({
          confirmationToken: 'test-preview-token',
        }),
      ).toMatchObject({
        outcome: 'error',
        reason: 'invalid-remote',
      })
      expect(harness.restoreBackup).not.toHaveBeenCalled()
      expect(harness.flushDbSnapshot).not.toHaveBeenCalled()
      expect(harness.replacement.getState()).toEqual({ status: 'idle' })
    },
  )

  it('preflights complete backup identities before runner commit', async () => {
    const harness = configuredPullHarness()
    const invalid = {
      ...backup,
      data: {
        ...backup.data,
        companies: [
          { id: 'same', label: 'One' },
          { id: 'same', label: 'Two' },
        ],
      },
    }
    harness.githubClient.getGist.mockResolvedValue({
      ...pullGist(),
      content: JSON.stringify(
        buildSyncEnvelope({ backup: invalid, dataUpdatedAt: currentTime }),
      ),
    })
    expect(
      await harness.service.pullLatest({
        confirmationToken: 'test-preview-token',
      }),
    ).toMatchObject({
      outcome: 'error',
      reason: 'invalid-remote',
    })
    expect(harness.restoreBackup).not.toHaveBeenCalled()
    expect(harness.flushDbSnapshot).not.toHaveBeenCalled()
  })

  it('propagates explicit manual overwrite confirmation to the runtime apply guard', async () => {
    const guard = vi.fn()
    const runRemoteRestore: NonNullable<
      SyncServiceDependencies['runRemoteRestore']
    > = (apply, context) => {
      guard(apply, context)
      return apply()
    }
    const harness = configuredPullHarness({ runRemoteRestore })
    harness.setMetadata({ dirtySinceLastSync: true })
    await harness.service.pullLatest({
      confirmLocalOverwrite: true,
      confirmationToken: 'test-preview-token',
    })
    expect(guard).toHaveBeenCalledWith(expect.any(Function), {
      confirmLocalOverwrite: true,
    })
    const automatic = configuredPullHarness({ runRemoteRestore })
    await automatic.service.checkRemoteOnOpen()
    expect(guard).toHaveBeenLastCalledWith(expect.any(Function), {
      confirmLocalOverwrite: false,
    })
  })

  it('protects an unsynced replacement after a worker restart loses pending callbacks', async () => {
    // A strict local pre-marker survives independently of worker-owned recovery callbacks.
    const harness = configuredPullHarness()
    harness.setMetadata({
      dirtySinceLastSync: true,
      localDataUpdatedAt: currentTime,
    })
    const reopenedCoordinator = createBackupReplacementCoordinator()
    expect(reopenedCoordinator.getState()).toEqual({ status: 'idle' })
    expect(await harness.service.checkRemoteOnOpen()).toMatchObject({
      outcome: 'no-change',
      reason: 'local-dirty',
    })
    expect(harness.githubClient.getGist).not.toHaveBeenCalled()
    expect(harness.restoreBackup).not.toHaveBeenCalled()
  })
})

function pullGist() {
  return createGistSummary({
    id: 'gist_1',
    updatedAt: '2026-05-26T12:10:00.000Z',
    remoteVersion: 'remote_2',
    content: JSON.stringify(
      buildSyncEnvelope({ backup, dataUpdatedAt: '2026-05-26T12:10:00.000Z' }),
    ),
  })
}

function configuredPullHarness(
  overrides: Parameters<typeof createHarness>[0] = {},
) {
  const harness = createHarness(overrides)
  harness.setMetadata({
    enabled: true,
    gistId: 'gist_1',
    lastRemoteVersion: 'remote_1',
  })
  harness.githubClient.getGist.mockResolvedValue(pullGist())
  return harness
}

function createHarness(
  overrides: Partial<
    Pick<
      SyncServiceDependencies,
      | 'backupCapabilities'
      | 'acknowledgeVerifiedRevision'
      | 'runRemoteRestore'
      | 'syncCoordinator'
      | 'runFullBackupReplacement'
      | 'previewRemoteRestore'
      | 'reconcileRemoteRestore'
      | 'canReadRawGist'
      | 'hasVerifiedDriveBackup'
    >
  > = {},
) {
  let metadata: SyncMetadata = { ...defaultSyncMetadata }
  const restoreBackup = vi
    .fn<(backup: BackupFile) => Promise<BackupSummary>>()
    .mockResolvedValue(backupSummary)
  const exportFullBackup = vi
    .fn<SyncServiceDependencies['exportFullBackup']>()
    .mockResolvedValue(backup)
  const flushDbSnapshot = vi
    .fn<() => Promise<void>>()
    .mockResolvedValue(undefined)
  const broadcastInvalidation = vi
    .fn<() => Promise<void>>()
    .mockResolvedValue(undefined)
  const githubClient = {
    verifyCompleteBackup: vi
      .fn<(gistId: string, content: string) => Promise<void>>()
      .mockResolvedValue(undefined),
    validateToken: vi
      .fn<() => Promise<{ ok: true; login: string }>>()
      .mockResolvedValue({ ok: true, login: 'octocat' }),
    getGist: vi.fn<(gistId: string) => Promise<GitHubGistSummary>>(),
    readRawSyncContent: vi.fn<(gist: GitHubGistSummary) => Promise<string>>(),
    createSyncGist: vi.fn<() => Promise<GitHubGistSummary>>(),
    updateSyncGist:
      vi.fn<(gistId: string, content: string) => Promise<GitHubGistSummary>>(),
  }

  const readToken = vi.fn().mockResolvedValue('ghp_secret')
  const saveToken = vi.fn().mockResolvedValue(undefined)
  const writeMetadata = vi.fn((patch: Partial<SyncMetadata>) => {
    metadata = { ...metadata, ...patch }
    return Promise.resolve(metadata)
  })
  const createGitHubClient = vi.fn(() => githubClient)
  const readMetadata = vi.fn(() => Promise.resolve(metadata))
  const getTokenStatus = vi.fn().mockResolvedValue(tokenStatus)
  const replacement = createBackupReplacementCoordinator()
  const now = vi.fn(() => new Date(currentTime))

  const service = createSyncService({
    backupCapabilities: overrides.backupCapabilities ?? {
      verifiedFullBackup: true,
    },
    acknowledgeVerifiedRevision:
      overrides.acknowledgeVerifiedRevision ?? vi.fn(async () => {}),
    readToken,
    saveToken,
    deleteToken: vi.fn().mockResolvedValue(undefined),
    getTokenStatus,
    createGitHubClient,
    readMetadata,
    writeMetadata,
    exportFullBackup,
    flushDbSnapshot,
    broadcastInvalidation,
    runReplacement: replacement.run,
    ...(overrides.canReadRawGist
      ? { canReadRawGist: overrides.canReadRawGist }
      : {}),
    ...(overrides.hasVerifiedDriveBackup
      ? { hasVerifiedDriveBackup: overrides.hasVerifiedDriveBackup }
      : {}),
    ...(overrides.previewRemoteRestore
      ? { previewRemoteRestore: overrides.previewRemoteRestore }
      : {}),
    ...(overrides.reconcileRemoteRestore
      ? { reconcileRemoteRestore: overrides.reconcileRemoteRestore }
      : {}),
    runFullBackupReplacement:
      overrides.runFullBackupReplacement ??
      ((_prepared, continuations, context) =>
        replacement.run({
          kind: 'gist-pull',
          commit: () => {
            if (!context) throw new Error('Missing selected source fixture')
            return restoreBackup(
              parseBackupFileForCurrentApp(context.sourceInput),
            )
          },
          ...continuations,
        })),
    now,
    syncCoordinator:
      overrides.syncCoordinator ?? createSyncOperationCoordinator(),
    ...(overrides.runRemoteRestore
      ? { runRemoteRestore: overrides.runRemoteRestore }
      : {}),
  })

  return {
    service,
    githubClient,
    getMetadata: () => metadata,
    setMetadata: (patch: Partial<SyncMetadata>) => {
      metadata = { ...metadata, ...patch }
    },
    restoreBackup,
    exportFullBackup,
    flushDbSnapshot,
    broadcastInvalidation,
    readToken,
    saveToken,
    writeMetadata,
    createGitHubClient,
    replacement,
    readMetadata,
    getTokenStatus,
    now,
  }
}

function createExternalProgressBackup(): BackupFile {
  return {
    ...backup,
    data: {
      ...backup.data,
      tracks: {
        ...backup.data.tracks,
        tracks: [
          {
            id: 'custom-track',
            slug: 'custom-track',
            title: 'Custom Track',
            description: null,
            dueAt: null,
            allowExternalProgress: true,
            createdAt: backup.exportedAt,
            updatedAt: backup.exportedAt,
          },
        ],
      },
    },
  }
}

function didWritePersistedLastError(harness: ReturnType<typeof createHarness>) {
  return harness.writeMetadata.mock.calls.some(
    ([patch]) => patch.lastError !== undefined && patch.lastError !== null,
  )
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
  let lastError: unknown

  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      assertion()
      return
    } catch (error) {
      lastError = error
      await new Promise((resolve) => setTimeout(resolve, 0))
    }
  }

  throw lastError
}

function createGistSummary(
  input: Partial<GitHubGistSummary> & Pick<GitHubGistSummary, 'id'>,
): GitHubGistSummary {
  return {
    id: input.id,
    public: input.public === undefined ? false : input.public,
    htmlUrl: input.htmlUrl ?? `https://gist.github.com/${input.id}`,
    updatedAt: input.updatedAt ?? currentTime,
    remoteVersion: input.remoteVersion ?? null,
    content: input.content ?? null,
    contentTruncated: input.contentTruncated ?? false,
    rawUrl: input.rawUrl ?? null,
    ...(input.rawSize === undefined ? {} : { rawSize: input.rawSize }),
  }
}

it('queued background sync export resolves the adopted database after remote I/O', async () => {
  const secret = await import('@/platform/secrets')
  const github = await import('@/lib/github')
  const backupOwner = await import('@/features/backup/server/backup-service')
  const metadataOwner = await import('../data/sync-metadata-store')
  const { createBackgroundSyncService } = await import('./sync-service')
  const oldDb = { id: 'old' } as unknown as import('@/platform/db').Db
  const newDb = { id: 'adopted' } as unknown as import('@/platform/db').Db
  let current = oldDb
  let release!: () => void
  let entered!: () => void
  const waiting = new Promise<void>((resolve) => {
    entered = resolve
  })
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const readToken = vi.spyOn(secret, 'readSecret').mockResolvedValue('token')
  const tokenStatus = vi
    .spyOn(secret, 'getSecretStatus')
    .mockResolvedValue({ configured: true } as SecretStatus)
  const read = vi.spyOn(metadataOwner, 'readSyncMetadata').mockResolvedValue({
    ...defaultSyncMetadata,
    enabled: true,
    gistId: 'gist',
  })
  const write = vi.spyOn(metadataOwner, 'writeSyncMetadata').mockResolvedValue({
    ...defaultSyncMetadata,
    enabled: true,
    gistId: 'gist',
  })
  const client = vi.spyOn(github, 'createGitHubGistClient').mockReturnValue({
    getGist: async () => {
      entered()
      await gate
      return {
        id: 'gist',
        public: false,
        updatedAt: currentTime,
        remoteVersion: 'v1',
        content: null,
      }
    },
    updateSyncGist: vi.fn().mockResolvedValue({
      id: 'gist',
      updatedAt: currentTime,
      remoteVersion: 'v2',
    }),
  } as unknown as import('@/lib/github').GitHubGistClient)
  const exportBackup = vi
    .spyOn(backupOwner, 'exportFullBackup')
    .mockResolvedValue(backup)
  try {
    const service = createBackgroundSyncService(oldDb, () => {}, {
      runReplacement: vi.fn(),
      syncCoordinator: createSyncOperationCoordinator(),
      withDb: (work) => work(current),
    })
    const pending = service.pushLocal({
      confirmRemoteOverwrite: true,
      confirmInitialUploadTo: 'gist',
    })
    await waiting
    current = newDb
    release()
    expect(await pending).toMatchObject({ outcome: 'success' })
    expect(exportBackup).toHaveBeenCalledExactlyOnceWith(newDb)
  } finally {
    readToken.mockRestore()
    tokenStatus.mockRestore()
    read.mockRestore()
    write.mockRestore()
    client.mockRestore()
    exportBackup.mockRestore()
  }
})

describe('complete archive backup policy', () => {
  it('blocks automatic legacy replacement before calling restore when the current archive is populated', async () => {
    const harness = configuredPullHarness()
    const current = parseBackupFileForCurrentApp(createFrozenV6BackupFixture())
    current.notesArchive.notes.push({
      problemSlug: 'two-sum',
      savedAiCollectionRevision: 0,
      document: {
        formatVersion: 1,
        revision: 1,
        markdown: 'Keep this note',
        updatedAt: currentTime,
      },
    })
    harness.exportFullBackup.mockResolvedValue({ backup: current, revision: 7 })
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({
        ...pullGist(),
        content: JSON.stringify({
          ...JSON.parse(pullGist().content!),
          backup: createFrozenV6BackupFixture(),
        }),
      }),
    )
    expect(await harness.service.checkRemoteOnOpen()).toMatchObject({
      outcome: 'blocked',
      reason: 'archive-review-required',
      retryable: false,
    })
    expect(harness.restoreBackup).not.toHaveBeenCalled()
  })

  it('preserves pending data and never acknowledges an HTTP-only manual upload', async () => {
    const archive = await makeNotesArchive()
    archive.notes[0]!.document.markdown = 'Exact note with café.  \n'
    const current = {
      ...parseBackupFileForCurrentApp(createFrozenV6BackupFixture()),
      notesArchive: archive,
    }
    const acknowledgeVerifiedRevision = vi.fn()
    const harness = configuredPullHarness({
      backupCapabilities: { verifiedFullBackup: false },
      acknowledgeVerifiedRevision,
    })
    harness.setMetadata({ dirtySinceLastSync: true })
    harness.exportFullBackup.mockResolvedValue({ backup: current, revision: 7 })
    harness.githubClient.updateSyncGist.mockResolvedValue(pullGist())
    const result = await harness.service.pushLocal({
      confirmRemoteOverwrite: true,
      confirmInitialUploadTo: 'gist_1',
    })
    expect(result).toMatchObject({
      outcome: 'success',
      reason: 'backup-verification-unavailable',
      status: {
        needsPush: true,
        lastBlockingReason: 'backup-verification-unavailable',
      },
    })
    expect(result.message).toMatch(/unverified/i)
    expect(acknowledgeVerifiedRevision).not.toHaveBeenCalled()
    expect(harness.githubClient.verifyCompleteBackup).not.toHaveBeenCalled()
    const content = JSON.parse(
      harness.githubClient.updateSyncGist.mock.calls[0]![1],
    ) as { backup: BackupFile }
    expect(content.backup.schemaVersion).toBe(7)
    expect(content.backup.notesArchive).toEqual(archive)
  })

  it('acknowledges only the captured export revision after complete verification while a newer edit remains pending', async () => {
    const head = { revision: 7, lastVerifiedRevision: 6 }
    const acknowledgeVerifiedRevision = vi.fn((revision: number) => {
      head.lastVerifiedRevision = revision
      return Promise.resolve()
    })
    const harness = configuredPullHarness({ acknowledgeVerifiedRevision })
    harness.setMetadata({
      dirtySinceLastSync: true,
      localDataUpdatedAt: currentTime,
    })
    harness.exportFullBackup.mockResolvedValue({ backup, revision: 7 })
    harness.githubClient.updateSyncGist.mockImplementation(() => {
      head.revision = 8
      harness.setMetadata({
        dirtySinceLastSync: true,
        localDataUpdatedAt: '2026-05-26T13:00:00.000Z',
      })
      return Promise.resolve(pullGist())
    })
    harness.githubClient.verifyCompleteBackup.mockImplementation(() => {
      expect(acknowledgeVerifiedRevision).not.toHaveBeenCalled()
      return Promise.resolve()
    })
    const result = await harness.service.pushLocal({
      confirmRemoteOverwrite: true,
      confirmInitialUploadTo: 'gist_1',
    })
    expect(harness.githubClient.verifyCompleteBackup).toHaveBeenCalledWith(
      'gist_1',
      harness.githubClient.updateSyncGist.mock.calls[0]![1],
    )
    expect(acknowledgeVerifiedRevision).toHaveBeenCalledExactlyOnceWith(7)
    expect(head).toEqual({ revision: 8, lastVerifiedRevision: 7 })
    expect(result.status.needsPush).toBe(true)
  })

  it('does not acknowledge when complete readback verification fails', async () => {
    const acknowledgeVerifiedRevision = vi.fn()
    const harness = configuredPullHarness({ acknowledgeVerifiedRevision })
    harness.exportFullBackup.mockResolvedValue({ backup, revision: 7 })
    harness.githubClient.updateSyncGist.mockResolvedValue(pullGist())
    harness.githubClient.verifyCompleteBackup.mockRejectedValue(
      new Error('Backup readback mismatch'),
    )
    expect(
      await harness.service.pushLocal({
        confirmRemoteOverwrite: true,
        confirmInitialUploadTo: 'gist_1',
      }),
    ).toMatchObject({ outcome: 'error' })
    expect(acknowledgeVerifiedRevision).not.toHaveBeenCalled()
  })
})

it('blocks direct automatic upload from the unsupported adapter without network or metadata writes', async () => {
  const harness = configuredPullHarness({
    backupCapabilities: { verifiedFullBackup: false },
  })
  harness.writeMetadata.mockRejectedValue(new Error('metadata unavailable'))
  expect(await harness.service.pushLocal({ automatic: true })).toMatchObject({
    outcome: 'blocked',
    reason: 'backup-verification-unavailable',
    retryable: false,
  })
  expect(harness.githubClient.getGist).not.toHaveBeenCalled()
  expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
  expect(harness.writeMetadata).not.toHaveBeenCalled()
})

it('derives unsupported backup status after a mutation clears the stored blocker', async () => {
  const harness = configuredPullHarness({
    backupCapabilities: { verifiedFullBackup: false },
  })
  harness.setMetadata({ dirtySinceLastSync: true, lastBlockingReason: null })
  expect(await harness.service.getStatus()).toMatchObject({
    needsPush: true,
    lastBlockingReason: 'backup-verification-unavailable',
  })
})

it('keeps a note-only save durable and blocks automatic pull after failed dirty metadata and alarm writes plus restart', async () => {
  const factory = new IDBFactory()
  vi.stubGlobal('indexedDB', factory)
  vi.stubGlobal('IDBKeyRange', IDBKeyRange)
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: () =>
          Promise.resolve({
            cognipace_sync_metadata_v1: {
              ...defaultSyncMetadata,
              enabled: true,
              gistId: 'gist_1',
            },
          }),
        set: () => Promise.reject(new Error('Chrome write failed')),
      },
    },
  })
  try {
    const snapshots = createSnapshotIdbStore(factory)
    const local = createLocalIdbStore(factory)
    await snapshots.commitSnapshot(
      new Uint8Array([1]),
      'test',
      new Date(currentTime),
    )
    await snapshots.acknowledgeVerifiedRevision(1)
    const repository = createNotesRepository(local)
    const scope = await repository.acquireScope('two-sum')
    await repository.saveDocument({
      commandId: 'note-only',
      problemSlug: 'two-sum',
      scope,
      target: { kind: 'problem' },
      expectedRevision: 0,
      markdown: 'durable note',
    })
    await expect(markLocalDataChanged()).rejects.toThrow('Chrome write failed')
    const { createSyncAutoSync } =
      await import('@/extension/background/sync-auto-sync')
    const schedule = vi.fn(() =>
      Promise.reject(new Error('alarm write failed')),
    )
    const runSafePush = vi.fn()
    const runCleanPullCheck = vi.fn()
    const sync = createSyncAutoSync({
      now: () => new Date(currentTime),
      readMetadata: readSyncMetadata,
      writeMetadata: () => Promise.reject(new Error('Chrome write failed')),
      runSafePush,
      runCleanPullCheck,
      scheduler: {
        schedule,
        clear: vi.fn(() => Promise.reject(new Error('alarm clear failed'))),
        repairStartupAlarms: vi.fn(async () => {}),
        register: vi.fn(),
      },
    })
    await sync.scheduleAutoPushAfterMutation()
    await sync.repairStartupAlarms()
    await sync.runAutoPush()
    await sync.runCleanPullCheck()
    expect(runSafePush).not.toHaveBeenCalled()
    expect(runCleanPullCheck).not.toHaveBeenCalled()
    const harness = configuredPullHarness({
      backupCapabilities: { verifiedFullBackup: false },
    })
    harness.readMetadata.mockImplementation(readSyncMetadata)
    expect(await harness.service.checkRemoteOnOpen()).toMatchObject({
      reason: 'local-dirty',
    })
    expect(harness.githubClient.getGist).not.toHaveBeenCalled()
    const head = (await local.readHead())!
    expect(head).toMatchObject({ revision: 2, lastVerifiedRevision: 1 })
    const archive = await createArchiveGenerationRepository(
      local,
    ).readArchiveGeneration(head.archiveGeneration)
    expect(archive.notes[0]!.document.markdown).toBe('durable note')
    const full = parseBackupFileForCurrentApp(createFrozenV6BackupFixture())
    full.notesArchive = archive
    harness.exportFullBackup.mockResolvedValue({
      backup: full,
      revision: head.revision,
    })
    harness.githubClient.getGist.mockResolvedValue(pullGist())
    harness.githubClient.updateSyncGist.mockResolvedValue(pullGist())
    harness.githubClient.updateSyncGist.mockRejectedValueOnce(
      new Error('network offline'),
    )
    expect(
      await harness.service.pushLocal({
        confirmRemoteOverwrite: true,
        confirmInitialUploadTo: 'gist_1',
      }),
    ).toMatchObject({ outcome: 'error', retryable: true })
    expect(
      await repository.readDocument('two-sum', { kind: 'problem' }),
    ).toMatchObject({ markdown: 'durable note' })
    expect(await local.readHead()).toMatchObject({
      revision: 2,
      lastVerifiedRevision: 1,
    })
    // A manual upload cannot acknowledge or undo the already committed local note.
    expect(
      await harness.service.pushLocal({
        confirmRemoteOverwrite: true,
        confirmInitialUploadTo: 'gist_1',
      }),
    ).toMatchObject({ status: { needsPush: true } })
    const uploaded = JSON.parse(
      harness.githubClient.updateSyncGist.mock.calls[0]![1],
    ) as { backup: BackupFile }
    expect(uploaded.backup).toMatchObject({
      schemaVersion: 7,
      notesArchive: { notes: [{ document: { markdown: 'durable note' } }] },
    })
    expect(await local.readHead()).toMatchObject({
      revision: 2,
      lastVerifiedRevision: 1,
    })
  } finally {
    vi.unstubAllGlobals()
  }
})

it.each(['create', 'connect-empty'] as const)(
  'keeps %s Gist initialization unverified and pending',
  async (action) => {
    const acknowledgeVerifiedRevision = vi.fn()
    const harness = configuredPullHarness({
      backupCapabilities: { verifiedFullBackup: false },
      acknowledgeVerifiedRevision,
    })
    harness.exportFullBackup.mockResolvedValue({ backup, revision: 7 })
    harness.githubClient.createSyncGist.mockResolvedValue(pullGist())
    harness.githubClient.getGist.mockResolvedValue(
      createGistSummary({ ...pullGist(), content: null }),
    )
    harness.githubClient.updateSyncGist.mockResolvedValue(pullGist())
    const result =
      action === 'create'
        ? await harness.service.createGithubGist()
        : await harness.service.connectGithubGist('gist_1')
    expect(syncActionResultSchema.parse(result)).toMatchObject({
      outcome: 'success',
      reason: null,
      status: { needsPush: true },
    })
    expect(result.message).toMatch(/No study data was uploaded/i)
    expect(harness.exportFullBackup).not.toHaveBeenCalled()
    expect(harness.githubClient.updateSyncGist).not.toHaveBeenCalled()
    expect(acknowledgeVerifiedRevision).not.toHaveBeenCalled()
  },
)
