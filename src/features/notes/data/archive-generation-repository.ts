import { message as uiMessage } from '@/lib/i18n'
import {
  msgArchiveGenerationIsAlreadyOwnedByAnotherCandidate,
  msgArchiveGenerationIsRequired,
  msgArchivePayloadIdentityDoesNotMatchItsReference,
  msgArchivePayloadIdentityOrKindDoesNotMatchIts,
  msgArchiveStagingRequiresANewGeneration,
  msgImmutableArchivePayloadChangedDuringStagingRetryImporting,
  msgImmutableArchivePayloadIdentityCollision,
  msgInvalidArchiveMetadataKey,
  msgInvalidArchiveStagingProgress,
  msgInvalidImportedArchiveProgress,
  msgInvalidProblemScopeKey,
} from '@/lib/i18n/messages'
import { z } from 'zod'
import { digestStableJsonSha256 } from '@/lib/json-sha256'
import { readReadyArchive } from '@/platform/db/local-root-validation'
import type {
  LocalIdbStore,
  LocalStores,
} from '@/platform/db/local-store-types'
import {
  assertArchivePayloadIntegrity,
  assertParsedArchiveReferences,
  collectArchivePayloadReferences,
} from '../domain/archive-validation'
import {
  notesArchiveSchema,
  notesScopeSchema,
  problemNoteRecordSchema,
  submissionRecordSchema,
  assessmentRecordSchema,
  savedAiNoteRecordSchema,
  notesPayloadSchema,
  type NotesArchive,
  type NotesPayload,
} from '../domain/notes-records'
import {
  attemptAliasRowSchema,
  putArchivedSubmission,
  putSubmissionAttemptAlias,
  submissionAliasProgressSchema,
  submissionAliasesVersion,
} from './notes-repository-submission-index'

const archiveMetadataStores = [
  'problemNotes',
  'submissions',
  'analysisReports',
  'savedAiNotes',
] as const
const metadataStores = [...archiveMetadataStores, 'problemScopes'] as const
const batchSize = 500
const payloadReadBatchSize = 50
type Progress = z.infer<typeof submissionAliasProgressSchema>
type ArchiveMetadata = Omit<NotesArchive, 'payloads'>
type PayloadExpectation = Pick<NotesPayload, 'byteLength' | 'sha256'>
const rowSchema = z.object({ problemSlug: z.string().optional() }).passthrough()

function readArchiveMetadata(
  stores: LocalStores<'records' | (typeof archiveMetadataStores)[number]>,
  generation: string,
  done: (archive: ArchiveMetadata) => void,
  fail: (error: unknown) => void,
) {
  const rows: unknown[] = []
  let remaining = archiveMetadataStores.length
  readReadyArchive(
    stores.records,
    generation,
    () => {
      archiveMetadataStores.forEach((name, index) => {
        const request = stores[name].getAll(
          IDBKeyRange.bound([generation], [generation, []]),
        )
        request.onsuccess = () => {
          try {
            rows[index] = request.result as unknown
            if (--remaining) return
            done({
              formatVersion: 1,
              notes: z.array(problemNoteRecordSchema.strip()).parse(rows[0]),
              submissions: z.array(submissionRecordSchema.strip()).parse(
                z
                  .array(z.record(z.string(), z.unknown()))
                  .parse(rows[1])
                  .filter(
                    (row) =>
                      !(
                        typeof row.attemptAlias === 'string' &&
                        row.id === undefined
                      ),
                  ),
              ),
              assessments: z
                .array(assessmentRecordSchema.strip())
                .parse(rows[2]),
              savedAiNotes: z
                .array(savedAiNoteRecordSchema.strip())
                .parse(rows[3]),
            })
          } catch (error) {
            fail(error)
          }
        }
      })
    },
    fail,
  )
}

function parseRawPayload(raw: unknown): NotesPayload {
  notesPayloadSchema.parse(raw)
  return raw as NotesPayload
}

export function createArchiveGenerationRepository(local: LocalIdbStore) {
  async function start(nextGeneration: string, identity: string) {
    if (!nextGeneration)
      throw new Error(uiMessage(msgArchiveGenerationIsRequired))
    return local.transact<Progress, 'records'>(
      ['records'],
      'readwrite',
      (s, done, fail) => {
        const request = s.records.get(['archive-generation', nextGeneration])
        request.onsuccess = () => {
          try {
            const progress: Progress =
              request.result === undefined
                ? {
                    identity,
                    status: 'staging' as const,
                    storeIndex: 0,
                    submissionAliasesVersion,
                  }
                : submissionAliasProgressSchema.parse(request.result)
            if (progress.identity !== identity)
              throw new Error(
                uiMessage(msgArchiveGenerationIsAlreadyOwnedByAnotherCandidate),
              )
            s.records.put(progress, ['archive-generation', nextGeneration])
            done(progress)
          } catch (error) {
            fail(error)
          }
        }
      },
    )
  }
  function readPayloadBatch(ids: ReadonlyArray<string>) {
    return local.transact<Map<string, unknown>, 'payloads'>(
      ['payloads'],
      'readonly',
      (s, done) => {
        const rows = new Map<string, unknown>()
        let remaining = ids.length
        for (const id of ids) {
          const request = s.payloads.get(id)
          request.onsuccess = () => {
            rows.set(id, request.result)
            if (--remaining === 0) done(rows)
          }
        }
      },
    )
  }
  async function validateImportedPayloads(archive: NotesArchive) {
    const existingPayloads = new Map<string, PayloadExpectation>()
    for (
      let offset = 0;
      offset < archive.payloads.length;
      offset += payloadReadBatchSize
    ) {
      const incoming = archive.payloads.slice(
        offset,
        offset + payloadReadBatchSize,
      )
      const existing = await readPayloadBatch(incoming.map((row) => row.id))
      for (const expected of incoming) {
        const raw = existing.get(expected.id)
        if (raw === undefined) continue
        const payload = parseRawPayload(raw)
        await assertArchivePayloadIntegrity(payload)
        if (!samePayloadBody(payload, expected))
          throw new Error(
            uiMessage(msgImmutableArchivePayloadIdentityCollision),
          )
        existingPayloads.set(expected.id, {
          byteLength: payload.byteLength,
          sha256: payload.sha256,
        })
      }
    }
    return existingPayloads
  }
  return {
    validateImportedArchive: validateImportedPayloads,
    readProblemScopes(generation: string) {
      return local.transact<
        Array<{
          problemSlug: string
          datasetToken: string
          problemToken: string
        }>,
        'problemScopes'
      >(['problemScopes'], 'readonly', (s, done, fail) => {
        const result: Array<{
          problemSlug: string
          datasetToken: string
          problemToken: string
        }> = []
        const request = s.problemScopes.openCursor(
          IDBKeyRange.bound([generation], [generation, []]),
        )
        request.onsuccess = () => {
          try {
            const cursor = request.result
            if (!cursor) {
              done(result)
              return
            }
            if (!Array.isArray(cursor.key) || typeof cursor.key[1] !== 'string')
              throw new Error(uiMessage(msgInvalidProblemScopeKey))
            result.push({
              problemSlug: cursor.key[1],
              ...notesScopeSchema.parse(cursor.value),
            })
            cursor.continue()
          } catch (error) {
            fail(error)
          }
        }
      })
    },
    async stageProblemScopes(input: {
      nextGeneration: string
      datasetToken: string
      rotated: ReadonlyArray<{ problemSlug: string; problemToken: string }>
      initialized: ReadonlyArray<{ problemSlug: string; problemToken: string }>
    }) {
      const rows = [
        ...input.rotated.map((scope) => ({ ...scope, replace: true })),
        ...input.initialized.map((scope) => ({ ...scope, replace: false })),
      ]
      for (let offset = 0; offset < rows.length; offset += batchSize)
        await local.transact(
          ['problemScopes'],
          'readwrite',
          (s, done, fail) => {
            for (const row of rows.slice(offset, offset + batchSize)) {
              const key = [input.nextGeneration, row.problemSlug]
              const request = s.problemScopes.get(key)
              request.onsuccess = () => {
                try {
                  const existing =
                    request.result === undefined
                      ? null
                      : notesScopeSchema.parse(request.result)
                  if (
                    row.replace ||
                    existing?.datasetToken !== input.datasetToken
                  )
                    s.problemScopes.put(
                      {
                        datasetToken: input.datasetToken,
                        problemToken: row.problemToken,
                      },
                      key,
                    )
                } catch (error) {
                  fail(error)
                }
              }
            }
            done(undefined)
          },
        )
    },
    hasArchiveData(generation: string) {
      return local.transact<
        boolean,
        'records' | (typeof archiveMetadataStores)[number]
      >(['records', ...archiveMetadataStores], 'readonly', (s, done, fail) => {
        readReadyArchive(
          s.records,
          generation,
          () => {
            const range = IDBKeyRange.bound([generation], [generation, []])
            let remaining = archiveMetadataStores.length
            let hasData = false
            for (const name of archiveMetadataStores) {
              const request = s[name].getKey(range)
              request.onsuccess = () => {
                hasData ||= request.result !== undefined
                if (--remaining === 0) done(hasData)
              }
            }
          },
          fail,
        )
      })
    },
    async verifyImportedArchive(
      generation: string,
      problemSlugs: Iterable<string>,
    ) {
      const metadata = await local.transact<
        ArchiveMetadata,
        'records' | (typeof archiveMetadataStores)[number]
      >(['records', ...archiveMetadataStores], 'readonly', (s, done, fail) =>
        readArchiveMetadata(s, generation, done, fail),
      )
      const references = [
        ...collectArchivePayloadReferences(metadata, problemSlugs),
      ]
      for (
        let offset = 0;
        offset < references.length;
        offset += payloadReadBatchSize
      ) {
        const batch = references.slice(offset, offset + payloadReadBatchSize)
        const bodies = await readPayloadBatch(batch.map(([id]) => id))
        for (const [id, kind] of batch) {
          const payload = parseRawPayload(bodies.get(id))
          if (payload.id !== id || payload.kind !== kind)
            throw new Error(
              uiMessage(msgArchivePayloadIdentityOrKindDoesNotMatchIts),
            )
          await assertArchivePayloadIntegrity(payload)
        }
      }
    },
    readArchiveGeneration(generation: string): Promise<NotesArchive> {
      if (!generation)
        return Promise.reject(
          new Error(uiMessage(msgArchiveGenerationIsRequired)),
        )
      return local.transact(
        ['records', ...archiveMetadataStores, 'payloads'],
        'readonly',
        (s, done, fail) => {
          readArchiveMetadata(
            s,
            generation,
            (metadata) => {
              // Payloads are global immutable objects. Enumerating this store would
              // leak recovery-only/orphan bodies into an active-generation export.
              const archive: NotesArchive = { ...metadata, payloads: [] }
              const ids = new Set<string>()
              for (const row of archive.submissions)
                if (row.codePayloadId) ids.add(row.codePayloadId)
              for (const row of archive.assessments) {
                ids.add(row.feedbackPayloadId)
                if (row.implementationPayloadId)
                  ids.add(row.implementationPayloadId)
              }
              if (!ids.size) {
                done(archive)
                return
              }
              let pending = ids.size
              for (const id of ids) {
                const body = s.payloads.get(id)
                body.onsuccess = () => {
                  try {
                    const payload = parseRawPayload(body.result)
                    if (payload.id !== id)
                      throw new Error(
                        uiMessage(
                          msgArchivePayloadIdentityDoesNotMatchItsReference,
                        ),
                      )
                    archive.payloads.push(payload)
                    if (--pending === 0) done(archive)
                  } catch (error) {
                    fail(error)
                  }
                }
              }
            },
            fail,
          )
        },
      )
    },
    async stageArchiveGeneration(input: {
      sourceGeneration: string
      nextGeneration: string
      excludedProblemSlugs: readonly string[]
    }) {
      const { sourceGeneration, nextGeneration } = input
      if (sourceGeneration === nextGeneration)
        throw new Error(uiMessage(msgArchiveStagingRequiresANewGeneration))
      const excluded = new Set(input.excludedProblemSlugs)
      const identity = JSON.stringify({
        sourceGeneration,
        excluded: [...excluded].sort(),
      })
      let progress = await start(nextGeneration, identity)
      while (progress.status !== 'ready') {
        const storeName = metadataStores[progress.storeIndex]
        if (!storeName)
          throw new Error(uiMessage(msgInvalidArchiveStagingProgress))
        progress = await local.transact<Progress, 'records' | typeof storeName>(
          ['records', storeName],
          'readwrite',
          (s, done, fail) => {
            const range =
              progress.lastKey === undefined
                ? IDBKeyRange.bound([sourceGeneration], [sourceGeneration, []])
                : IDBKeyRange.bound(
                    progress.lastKey,
                    [sourceGeneration, []],
                    true,
                  )
            const request = s[storeName].openCursor(range)
            let count = 0
            request.onsuccess = () => {
              try {
                const cursor = request.result
                if (!cursor) {
                  const storeIndex = progress.storeIndex + 1
                  const next = {
                    ...progress,
                    status:
                      storeIndex === metadataStores.length
                        ? ('ready' as const)
                        : ('staging' as const),
                    storeIndex,
                  }
                  delete next.lastKey
                  s.records.put(next, ['archive-generation', nextGeneration])
                  done(next)
                  return
                }
                const key = cursor.key
                if (!Array.isArray(key))
                  throw new Error(uiMessage(msgInvalidArchiveMetadataKey))
                const row = rowSchema.parse(cursor.value)
                // Scope rows are keyed by slug and intentionally have no slug field.
                const slug =
                  storeName === 'problemScopes' ? key[1] : row.problemSlug
                if (typeof slug !== 'string' || !excluded.has(slug)) {
                  if (storeName === 'submissions') {
                    // Rebuild from the record, which also supplies slug ownership
                    // for legacy aliases and excludes aliases of removed problems.
                    if (row.id === undefined) attemptAliasRowSchema.parse(row)
                    else {
                      const submission = submissionRecordSchema
                        .strip()
                        .parse(row)
                      putArchivedSubmission(
                        s.submissions,
                        nextGeneration,
                        submission,
                      )
                      for (const alias of submission.observedAttemptIds)
                        putSubmissionAttemptAlias(
                          s.submissions,
                          nextGeneration,
                          submission,
                          alias,
                        )
                    }
                  } else {
                    const value =
                      storeName === 'problemScopes' ||
                      storeName === 'problemNotes'
                        ? row
                        : { ...row, archiveGeneration: nextGeneration }
                    s[storeName].put(value, [nextGeneration, ...key.slice(1)])
                  }
                }
                count++
                if (count === batchSize) {
                  const next = { ...progress, lastKey: key }
                  s.records.put(next, ['archive-generation', nextGeneration])
                  done(next)
                  return
                }
                cursor.continue()
              } catch (error) {
                fail(error)
              }
            }
          },
        )
      }
    },
    async stageImportedArchive(input: {
      nextGeneration: string
      archive: NotesArchive
    }) {
      // Schema parsing snapshots the metadata and preserves the original
      // digest-bearing bodies. Strings are immutable.
      const archive = notesArchiveSchema.parse(input.archive)
      // The backup owner separately checks these slugs against the candidate core.
      const problemSlugs = [
        archive.notes,
        archive.submissions,
        archive.assessments,
        archive.savedAiNotes,
      ].flatMap((rows) => rows.map((row) => row.problemSlug))
      await assertParsedArchiveReferences(archive, problemSlugs)
      // Validate every existing immutable object before any staging write. Crypto
      // stays outside live IDB callbacks; final batch callbacks recheck the values
      // have not changed since this preflight.
      const existingPayloads = await validateImportedPayloads(archive)
      const { nextGeneration } = input
      // Archive validation and hashing finish before opening staging writes.
      const identity = `import:${digestStableJsonSha256(archive)}`
      let progress = await start(nextGeneration, identity)
      const groups = [
        archive.notes,
        archive.submissions,
        archive.assessments,
        archive.savedAiNotes,
        archive.payloads,
      ] as const
      const names = [
        'problemNotes',
        'submissions',
        'analysisReports',
        'savedAiNotes',
        'payloads',
      ] as const
      while (progress.status !== 'ready') {
        const index = progress.storeIndex
        const rows = groups[index]
        const name = names[index]
        if (!rows || !name)
          throw new Error(uiMessage(msgInvalidImportedArchiveProgress))
        const offset =
          typeof progress.lastKey === 'number' ? progress.lastKey : 0
        const limit = name === 'payloads' ? payloadReadBatchSize : batchSize
        progress = await local.transact<Progress, 'records' | typeof name>(
          ['records', name],
          'readwrite',
          (s, done, fail) => {
            for (const row of rows.slice(offset, offset + limit)) {
              if (name === 'payloads') {
                const payload = row as NotesArchive['payloads'][number]
                const request = s.payloads.get(payload.id)
                request.onsuccess = () => {
                  try {
                    const current: unknown = request.result
                    if (current === undefined)
                      s.payloads.add(payload, payload.id)
                    else {
                      const retained = parseRawPayload(current)
                      const expected = existingPayloads.get(payload.id)
                      if (
                        !expected ||
                        retained.sha256 !== expected.sha256 ||
                        retained.byteLength !== expected.byteLength ||
                        !samePayloadBody(retained, payload)
                      )
                        throw new Error(
                          uiMessage(
                            msgImmutableArchivePayloadChangedDuringStagingRetryImporting,
                          ),
                        )
                    }
                  } catch (error) {
                    fail(error)
                  }
                }
              } else {
                const value = row as unknown as Record<string, unknown>
                if (name === 'submissions') {
                  const submission = submissionRecordSchema.parse(value)
                  putArchivedSubmission(
                    s.submissions,
                    nextGeneration,
                    submission,
                  )
                  for (const alias of submission.observedAttemptIds)
                    putSubmissionAttemptAlias(
                      s.submissions,
                      nextGeneration,
                      submission,
                      alias,
                    )
                  continue
                }
                const key =
                  name === 'problemNotes'
                    ? [nextGeneration, String(value.problemSlug)]
                    : name === 'savedAiNotes'
                      ? [
                          nextGeneration,
                          String(value.problemSlug),
                          String(value.assessmentId),
                        ]
                      : [nextGeneration, String(value.id)]
                const stored =
                  name === 'problemNotes'
                    ? value
                    : { ...value, archiveGeneration: nextGeneration }
                s[name].put(stored, key)
              }
            }
            const complete = offset + limit >= rows.length
            const storeIndex = index + (complete ? 1 : 0)
            const next = {
              ...progress,
              status:
                storeIndex === groups.length
                  ? ('ready' as const)
                  : ('staging' as const),
              storeIndex,
              ...(complete ? {} : { lastKey: offset + limit }),
            }
            if (complete) delete next.lastKey
            s.records.put(next, ['archive-generation', nextGeneration])
            done(next)
          },
        )
      }
    },
  }
}

// Property order is a serialization detail. Integrity is verified separately on
// each original body; semantically equal valid reports can reuse an immutable ID.
function samePayloadBody(left: NotesPayload, right: NotesPayload): boolean {
  if (left.id !== right.id || left.kind !== right.kind) return false
  return left.kind === 'submitted-code'
    ? left.body === right.body
    : stableJson(left.body) === stableJson(right.body)
}
function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  if (value !== null && typeof value === 'object') {
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, entry]) => `${JSON.stringify(key)}:${stableJson(entry)}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}
