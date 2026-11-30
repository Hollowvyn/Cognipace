import { message as uiMessage } from '@/lib/i18n'
import {
  msgActiveGroup,
  msgActiveTrackd01ad9,
  msgCompanyId,
  msgCompanyLabel,
  msgFSRSCardId,
  msgFSRSCardProblemKind,
  msgInvalidBackupDuplicate,
  msgInvalidBackupExpectedAtMostOneActiveTrackSession,
  msgInvalidBackupProgressReferencesReviewAttemptForProblem,
  msgInvalidBackupReferencesMissing,
  msgInvalidBackupReviewAttemptReferencesCardBelongsToProblemNot,
  msgInvalidBackupSessionActiveGroupDoesNotBelongTo,
  msgInvalidBackupSessionCannotHaveAnActiveGroupWithout,
  msgInvalidBackupUnsupportedTrackSessionId,
  msgProblemCompanyIdentity,
  msgProblemPracticeIdentity,
  msgProblemSlug,
  msgProblemTopicIdentity,
  msgReviewAttempt,
  msgReviewAttemptId,
  msgSettingsKey,
  msgTopicId,
  msgTrackGroupId,
  msgTrackId,
  msgTrackMembershipIdentity,
  msgTrackProblemIdentity,
  msgTrackProgressIdentity,
  msgTrackSessionIdentity,
  msgTrackSlug,
} from '@/lib/i18n/messages'
import { assertArchiveReferences } from '@/features/notes/domain/archive-validation'
import type { NotesArchive } from '@/features/notes/domain/notes-records'
import { legacyArchiveDisposition } from './backup-normalization'
import {
  validatePracticeStorageData,
  type PracticeStorageReferences,
} from '@/features/practice/domain'
import { buildTopicGraph } from '@/features/problems/domain/topic-graph'
import { reconcileTopicRows } from '@/features/problems/domain/topic-reconciliation'
import { buildTopicLookup } from '@/features/problems/domain/topic-taxonomy'
import { parseFsrsCardSnapshot } from '@/lib/fsrs'
import { digestJsonSha256 } from '@/lib/json-sha256'
import {
  seedTopics,
  seedTopicAliases,
  seedTopicRelations,
} from '@/platform/db/topic-taxonomy-seed'

import {
  backupDataSchema,
  createBackupSummary,
  parseBackupFileForCurrentApp,
  type BackupData,
  type BackupSummary,
} from '../api/backup-contracts'

export type PreparedBackupRestore = Readonly<{
  sourceInput: unknown
  data: BackupData
  summary: BackupSummary
  notesArchive: NotesArchive
  sourceSchemaVersion: number
  archiveAbsent: boolean
  removesCurrentArchive: boolean
  inputDigest: string
}>

/** Every caller, including typed Sync payloads, crosses the same pure boundary. */
export async function prepareFullBackupRestore(
  input: unknown,
  options: { currentArchiveHasData?: boolean } = {},
): Promise<PreparedBackupRestore> {
  const snapshot = structuredClone(input)
  const inputDigest = digestJsonSha256(snapshot)
  const backup = parseBackupFileForCurrentApp(snapshot)
  const data = prepareCurrentBackupData(backup.data, backup.exportedAt)
  await assertArchiveReferences(
    backup.notesArchive,
    data.problems.map((row) => row.slug),
  )
  return {
    sourceInput: snapshot,
    data,
    notesArchive: backup.notesArchive,
    summary: createBackupSummary({ ...backup, data }),
    inputDigest,
    ...legacyArchiveDisposition(
      (snapshot as { schemaVersion: number }).schemaVersion,
      options.currentArchiveHasData ?? false,
    ),
  }
}

/** Reconcile the complete current payload before any destructive transaction. */
export function prepareCurrentBackupData(
  input: unknown,
  exportedAt: string,
): BackupData {
  const data = validateCurrentBackupData(input)
  const taxonomy = reconcileTopicRows(
    {
      topics: data.topics,
      topicAliases: data.topicAliases,
      problemTopics: data.problemTopics,
      topicRelations: data.topicRelations,
    },
    {
      legacy: false,
      now: exportedAt,
      catalogue: {
        topics: seedTopics,
        aliases: seedTopicAliases,
        relations: seedTopicRelations,
      },
    },
  )
  return validateCurrentBackupData({ ...data, ...taxonomy })
}

/** Detached full validation used by export and both sides of reconciliation. */
export function validateCurrentBackupData(
  input: unknown,
  options: { requireActiveGenerations?: boolean } = {},
): BackupData {
  const data = backupDataSchema.parse(input)
  validateBackupReferences(data)
  const references: PracticeStorageReferences = {
    problemSlugs: data.problems.map((row) => row.slug),
    practiceProblemSlugs: data.practice.problemPractice.map(
      (row) => row.problemSlug,
    ),
    cards: data.practice.fsrsCards.map((row) => ({
      id: row.id,
      problemSlug: row.problemSlug,
      card: parseFsrsCardSnapshot({
        dueAt: new Date(row.dueAt).toISOString(),
        stability: row.stability,
        difficulty: row.difficulty,
        elapsedDays: row.elapsedDays,
        scheduledDays: row.scheduledDays,
        learningSteps: row.learningSteps,
        reps: row.reps,
        lapses: row.lapses,
        state: row.state,
        lastReviewAt:
          row.lastReviewAt === null
            ? null
            : new Date(row.lastReviewAt).toISOString(),
      }),
    })),
    attempts: data.practice.reviewAttempts.map((row) => ({
      id: row.id,
      cardId: row.cardId,
      problemSlug: row.problemSlug,
      rating: row.rating,
      reviewedAt: new Date(row.reviewedAt).toISOString(),
      fsrsReviewLog: row.fsrsReviewLog,
    })),
  }
  validatePracticeStorageData(
    {
      schedulerProfiles: data.practice.schedulerProfiles,
      reviewEvidence: data.practice.reviewEvidence,
      generations: data.practice.generations,
      commandReceipts: data.practice.commandReceipts,
    },
    references,
    options,
  )
  return data
}

function validateBackupReferences(data: BackupData) {
  const problemSlugs = uniqueValues(
    data.problems,
    (row) => row.slug,
    uiMessage(msgProblemSlug),
  )
  const topicIds = uniqueValues(
    data.topics,
    (row) => row.id,
    uiMessage(msgTopicId),
  )
  buildTopicLookup(data.topics, data.topicAliases)
  buildTopicGraph(data.topics, data.topicRelations)
  const companyIds = uniqueValues(
    data.companies,
    (row) => row.id,
    uiMessage(msgCompanyId),
  )
  uniqueValues(data.companies, (row) => row.label, uiMessage(msgCompanyLabel))
  const fsrsCardsById = new Map(
    data.practice.fsrsCards.map((card) => [card.id, card]),
  )
  const reviewAttemptsById = new Map(
    data.practice.reviewAttempts.map((attempt) => [attempt.id, attempt]),
  )
  const fsrsCardIds = uniqueValues(
    data.practice.fsrsCards,
    (row) => row.id,
    uiMessage(msgFSRSCardId),
  )
  uniqueValues(
    data.practice.fsrsCards,
    (row) => `${row.problemSlug}:${row.cardKind}`,
    uiMessage(msgFSRSCardProblemKind),
  )
  const reviewAttemptIds = uniqueValues(
    data.practice.reviewAttempts,
    (row) => row.id,
    uiMessage(msgReviewAttemptId),
  )
  const trackIds = uniqueValues(
    data.tracks.tracks,
    (row) => row.id,
    uiMessage(msgTrackId),
  )
  uniqueValues(data.tracks.tracks, (row) => row.slug, uiMessage(msgTrackSlug))
  const trackGroupsById = new Map(
    data.tracks.groups.map((group) => [group.id, group]),
  )
  const trackGroupIds = uniqueValues(
    data.tracks.groups,
    (row) => row.id,
    uiMessage(msgTrackGroupId),
  )
  uniqueValues(data.settings, (row) => row.key, uiMessage(msgSettingsKey))

  uniqueValues(
    data.problemTopics,
    (row) => `${row.problemSlug}\u0000${row.topicId}`,
    uiMessage(msgProblemTopicIdentity),
  )
  uniqueValues(
    data.problemCompanies,
    (row) => `${row.problemSlug}\u0000${row.companyId}`,
    uiMessage(msgProblemCompanyIdentity),
  )
  uniqueValues(
    data.practice.problemPractice,
    (row) => row.problemSlug,
    uiMessage(msgProblemPracticeIdentity),
  )
  uniqueValues(
    data.tracks.memberships,
    (row) => `${row.trackGroupId}\u0000${row.problemSlug}`,
    uiMessage(msgTrackMembershipIdentity),
  )
  uniqueValues(
    data.tracks.memberships,
    (row) => {
      const group = trackGroupsById.get(row.trackGroupId)

      return `${group?.trackId ?? 'missing'}\u0000${row.problemSlug}`
    },
    uiMessage(msgTrackProblemIdentity),
  )
  uniqueValues(
    data.tracks.progress,
    (row) => `${row.trackId}\u0000${row.problemSlug}`,
    uiMessage(msgTrackProgressIdentity),
  )
  uniqueValues(
    data.tracks.session,
    (row) => row.id,
    uiMessage(msgTrackSessionIdentity),
  )

  const memberships = new Set(
    data.tracks.memberships.map((row) => {
      const group = trackGroupsById.get(row.trackGroupId)

      return `${group?.trackId ?? 'missing'}\u0000${row.problemSlug}`
    }),
  )

  for (const row of data.problemTopics) {
    requireReference(problemSlugs, row.problemSlug, 'problemTopic', 'problem')
    requireReference(topicIds, row.topicId, 'problemTopic', 'topic')
  }

  for (const row of data.problemCompanies) {
    requireReference(problemSlugs, row.problemSlug, 'problemCompany', 'problem')
    requireReference(companyIds, row.companyId, 'problemCompany', 'company')
  }

  for (const row of data.practice.problemPractice) {
    requireReference(
      problemSlugs,
      row.problemSlug,
      'problemPractice',
      'problem',
    )
  }

  for (const row of data.practice.fsrsCards) {
    requireReference(problemSlugs, row.problemSlug, 'fsrsCard', 'problem')
  }

  for (const row of data.practice.reviewAttempts) {
    requireReference(problemSlugs, row.problemSlug, 'reviewAttempt', 'problem')
    requireReference(fsrsCardIds, row.cardId, 'reviewAttempt', 'card')

    const card = fsrsCardsById.get(row.cardId)

    if (card !== undefined && card.problemSlug !== row.problemSlug) {
      throw new Error(
        uiMessage(
          msgInvalidBackupReviewAttemptReferencesCardBelongsToProblemNot,
          {
            id: row.id,
            cardId: row.cardId,
            problemSlug: card.problemSlug,
            problemSlug2: row.problemSlug,
          },
        ),
      )
    }
  }

  for (const row of data.tracks.groups) {
    requireReference(trackIds, row.trackId, 'trackGroup', 'track')
  }

  for (const row of data.tracks.memberships) {
    requireReference(trackGroupIds, row.trackGroupId, 'membership', 'group')
    requireReference(problemSlugs, row.problemSlug, 'membership', 'problem')
  }

  for (const row of data.tracks.progress) {
    requireReference(trackIds, row.trackId, 'progress', 'track')
    requireReference(problemSlugs, row.problemSlug, 'progress', 'problem')
    requireReference(
      memberships,
      `${row.trackId}\u0000${row.problemSlug}`,
      'progress',
      'membership',
    )

    if (row.reviewAttemptId !== null) {
      requireReference(
        reviewAttemptIds,
        row.reviewAttemptId,
        'progress',
        uiMessage(msgReviewAttempt),
      )

      const attempt = reviewAttemptsById.get(row.reviewAttemptId)

      if (attempt !== undefined && attempt.problemSlug !== row.problemSlug) {
        throw new Error(
          uiMessage(msgInvalidBackupProgressReferencesReviewAttemptForProblem, {
            problemSlug: row.problemSlug,
            reviewAttemptId: row.reviewAttemptId,
            problemSlug2: attempt.problemSlug,
          }),
        )
      }
    }
  }

  if (data.tracks.session.length > 1) {
    throw new Error(
      uiMessage(msgInvalidBackupExpectedAtMostOneActiveTrackSession),
    )
  }

  for (const row of data.tracks.session) {
    if (row.id !== 'active') {
      throw new Error(
        uiMessage(msgInvalidBackupUnsupportedTrackSessionId, { id: row.id }),
      )
    }

    if (row.activeTrackId !== null) {
      requireReference(
        trackIds,
        row.activeTrackId,
        'session',
        uiMessage(msgActiveTrackd01ad9),
      )
    }

    if (row.activeTrackId === null && row.activeGroupId !== null) {
      throw new Error(
        uiMessage(msgInvalidBackupSessionCannotHaveAnActiveGroupWithout, {
          id: row.id,
        }),
      )
    }

    if (row.activeGroupId !== null) {
      requireReference(
        trackGroupIds,
        row.activeGroupId,
        'session',
        uiMessage(msgActiveGroup),
      )
    }

    if (row.activeTrackId !== null && row.activeGroupId !== null) {
      const activeGroup = trackGroupsById.get(row.activeGroupId)

      if (activeGroup?.trackId !== row.activeTrackId) {
        throw new Error(
          uiMessage(msgInvalidBackupSessionActiveGroupDoesNotBelongTo, {
            id: row.id,
            activeGroupId: row.activeGroupId,
            activeTrackId: row.activeTrackId,
          }),
        )
      }
    }
  }
}

function uniqueValues<Row>(
  rows: readonly Row[],
  getValue: (row: Row) => string,
  label: string,
) {
  const values = new Set<string>()

  for (const row of rows) {
    const value = getValue(row)

    if (values.has(value)) {
      throw new Error(
        uiMessage(msgInvalidBackupDuplicate, { label: label, value: value }),
      )
    }

    values.add(value)
  }

  return values
}

function requireReference(
  values: ReadonlySet<string>,
  value: string,
  rowLabel: string,
  referenceLabel: string,
) {
  if (!values.has(value)) {
    throw new Error(
      uiMessage(msgInvalidBackupReferencesMissing, {
        rowLabel: rowLabel,
        referenceLabel: referenceLabel,
        value: value,
      }),
    )
  }
}
