import { message as uiMessage } from '@/lib/i18n'
import {
  msgArchivedSubmittedCodeIsAbsent,
  msgAssessmentDoesNotBelongToThisProblem,
  msgCollectionRevisionLimitReached,
  msgCommandIdentityReusedWithDifferentContent,
  msgCommittedNoteReceiptCouldNotBeVerifiedRetrySaving,
  msgConflictingObservedSubmissionIdentity,
  msgDocumentRevisionLimitReached,
  msgDuplicateObservedSubmissionIdentity,
  msgInvalidObservedSubmissionIdentity,
  msgNotesScopeIsUnavailableUntilSavingFinishes,
  msgSubmissionDoesNotBelongToThisProblem,
} from '@/lib/i18n/messages'
import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import { utcIsoSortKey } from '@/lib/utc-iso-sort-key'
import { readReadyArchive } from '@/platform/db/local-root-validation'
import { z } from 'zod'
import { problemSlugSchema } from '@/features/problems/api/problems-contracts'
import {
  localHeadSchema,
  type LocalIdbStore,
  type LocalHead,
} from '@/platform/db/local-store-types'
import { nextDataHead } from '@/platform/db/snapshot-idb'
import {
  assessmentRecordSchema,
  notesPayloadSchema,
  savedAiNoteRecordSchema,
  savedAiCommandSchema,
  type SavedAiCommand,
  type SavedAiResult,
  noteTargetSchema,
  notesScopeSchema,
  problemNoteRecordSchema,
  saveNoteCommandSchema,
  submissionRecordSchema,
  type NoteDocument,
  type AssessmentRecord,
  type NoteTarget,
  type NotesScope,
  type SaveNoteCommand,
  type SaveNoteResult,
  type SubmissionRecord,
} from '../domain/notes-records'
import { verifyArchivePayload } from '../domain/archive-payload-integrity'
import {
  mergeSubmissionOutcome,
  nextSubmissionCodeUnavailableReason,
  preferCompleteSnapshot,
  prepareSubmissionCode,
  submissionUpsertSchema,
  type SubmissionUpsert,
  type SubmissionUpsertResult,
} from '../domain/submission-enrichment'
import {
  externalSubmissionKey,
  observedAttemptKey,
} from '../domain/submission-identity'
import {
  attemptAliasRowSchema,
  putArchivedSubmission,
  putSubmissionAttemptAlias,
  submissionAliasProgressSchema,
  submissionAliasesVersion,
} from './notes-repository-submission-index'
import { createNotesAssessmentRepository } from './notes-assessment-repository'
import { createNotesSubmissionIdentityResolution } from './notes-submission-identity-resolution'
import {
  readActiveSubmissionScope,
  resolveActiveSubmissionId,
  resolveStoredSubmissionId,
} from './notes-submission-redirects'

const receiptSchema = z.strictObject({
  status: z.literal('saved'),
  commandDigest: z.string().regex(/^[a-f0-9]{64}$/),
  target: noteTargetSchema,
  documentRevision: z.number().int().nonnegative(),
  documentUpdatedAt: utcIsoDatetimeSchema.nullable(),
  globalRevision: z.number().int().positive(),
})
export type NoteCommandReceipt = z.infer<typeof receiptSchema>
const pendingInvalidationSchema = z.strictObject({
  problemSlug: problemSlugSchema,
  tags: z.union([
    z.tuple([z.literal('notes'), z.literal('sync')]),
    z.tuple([z.literal('notes'), z.literal('submissions')]),
    z.tuple([z.literal('notes'), z.literal('submissions'), z.literal('sync')]),
  ]),
})
export type NotesInvalidation = z.infer<typeof pendingInvalidationSchema>
const savedAiNoteRowsSchema = z.array(savedAiNoteRecordSchema.strip())

function orderSavedAiNotes(value: unknown) {
  return savedAiNoteRowsSchema
    .parse(value)
    .map((note) => ({ note, instant: utcIsoSortKey(note.savedAt) }))
    .sort((left, right) => {
      if (left.instant !== right.instant)
        return left.instant > right.instant ? -1 : 1
      const leftId = left.note.assessmentId
      const rightId = right.note.assessmentId
      if (leftId === rightId) return 0
      return leftId < rightId ? -1 : 1
    })
    .map(({ note }) => note)
}

export type SubmissionMetadata = Omit<
  SubmissionRecord,
  'reflection' | 'diagnostics' | 'observedAttemptIds' | 'codePayloadId'
>
export interface SubmissionCursor {
  submittedAt: string
  id: string
}
const emptyDocument = (): NoteDocument => ({
  formatVersion: 1,
  revision: 0,
  markdown: '',
  updatedAt: null,
})
const receiptKey = (c: SaveNoteCommand): IDBValidKey => [
  'notes-command',
  c.scope.datasetToken,
  c.scope.problemToken,
  c.commandId,
]
function sameScope(a: NotesScope, b: NotesScope) {
  return a.datasetToken === b.datasetToken && a.problemToken === b.problemToken
}
function onRead(
  request: IDBRequest,
  fail: (error: unknown) => void,
  consume: (value: unknown) => void,
) {
  request.onsuccess = () => {
    try {
      consume(request.result)
    } catch (error) {
      fail(error)
    }
  }
}
function onHead(
  records: IDBObjectStore,
  fail: (error: unknown) => void,
  consume: (value: unknown) => void,
) {
  onRead(records.get('active'), fail, (value) => {
    const head = requireHead(value)
    readReadyArchive(records, head.archiveGeneration, () => consume(head), fail)
  })
}
function requireHead(value: unknown): LocalHead {
  return localHeadSchema.parse(value)
}
function submission(value: unknown): SubmissionRecord | null {
  if (value === undefined) return null
  // Storage index fields are infrastructure, outside the archive schema.
  return submissionRecordSchema.strip().parse(value)
}
function ensureSubmissionAliases(
  records: IDBObjectStore,
  store: IDBObjectStore,
  generation: string,
  ready: () => void,
  fail: (error: unknown) => void,
) {
  const markerKey = ['archive-generation', generation]
  onRead(records.get(markerKey), fail, (value) => {
    const marker = submissionAliasProgressSchema.parse(value)
    if (marker.submissionAliasesVersion === submissionAliasesVersion) {
      ready()
      return
    }
    // Existing Phase 1 restores may have records with no native attempt index.
    // Rebuild once for the generation, including records from other problems
    // because attempt IDs are globally unique within the archive.
    const cursorRequest = store.openCursor(
      IDBKeyRange.bound([generation], [generation, []]),
    )
    const index = store.index('byAttemptAlias')
    onRead(cursorRequest, fail, (value) => {
      const cursor = value as IDBCursorWithValue | null
      if (!cursor) {
        records.put({ ...marker, submissionAliasesVersion }, markerKey)
        ready()
        return
      }
      if (attemptAliasRowSchema.safeParse(cursor.value).success) {
        cursor.continue()
        return
      }
      const row = submission(cursor.value)!
      let remaining = row.observedAttemptIds.length
      if (remaining === 0) {
        cursor.continue()
        return
      }
      if (new Set(row.observedAttemptIds).size !== remaining)
        throw new Error(uiMessage(msgDuplicateObservedSubmissionIdentity))
      for (const attemptId of row.observedAttemptIds) {
        onRead(index.get([generation, attemptId]), fail, (value) => {
          if (value === undefined)
            putSubmissionAttemptAlias(store, generation, row, attemptId)
          else {
            const alias = attemptAliasRowSchema.parse(value)
            if (
              alias.submissionId !== row.id ||
              (alias.problemSlug !== undefined &&
                alias.problemSlug !== row.problemSlug)
            )
              throw new Error(
                uiMessage(msgConflictingObservedSubmissionIdentity),
              )
          }
          if (--remaining === 0) cursor.continue()
        })
      }
    })
  })
}

function findCapturedSubmission(
  store: IDBObjectStore,
  generation: string,
  input: SubmissionUpsert,
  found: (row: SubmissionRecord | null, hasAttemptAlias: boolean) => void,
  conflict: (ids: {
    provisionalSubmissionId: string
    canonicalSubmissionId: string
  }) => void,
  fail: (error: unknown) => void,
) {
  const attemptId = observedAttemptKey(input.attemptId)
  onRead(
    store.index('byAttemptAlias').get([generation, attemptId]),
    fail,
    (value) => {
      const alias =
        value === undefined ? null : attemptAliasRowSchema.parse(value)
      const check = (external: SubmissionRecord | null) => {
        if (!alias) {
          found(external, false)
          return
        }
        if (external && external.id !== alias.submissionId) {
          conflict({
            provisionalSubmissionId: alias.submissionId,
            canonicalSubmissionId: external.id,
          })
          return
        }
        onRead(store.get([generation, alias.submissionId]), fail, (value) => {
          const row = submission(value)
          if (
            !row?.observedAttemptIds.includes(attemptId) ||
            (alias.problemSlug !== undefined &&
              alias.problemSlug !== row.problemSlug)
          )
            throw new Error(uiMessage(msgInvalidObservedSubmissionIdentity))
          found(row, true)
        })
      }
      if (input.externalSubmissionId === null) check(null)
      else {
        const key = [
          generation,
          ...externalSubmissionKey(input.host, input.externalSubmissionId),
        ]
        onRead(store.index('byExternalSubmission').get(key), fail, (value) =>
          check(submission(value)),
        )
      }
    },
  )
}
async function digest(command: SaveNoteCommand | SavedAiCommand) {
  const bytes = new TextEncoder().encode(JSON.stringify(command))
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('')
}

export function createNotesRepository(
  local: LocalIdbStore,
  now: () => Date = () => new Date(),
) {
  const identity = createNotesSubmissionIdentityResolution(local, now)
  const outboxKey = (
    scope: NotesScope,
    kind: 'document' | 'saved-ai' | 'submission',
    commandId: string,
  ): IDBValidKey => [
    'notes-outbox',
    scope.datasetToken,
    scope.problemToken,
    kind,
    commandId,
  ]
  const repository = {
    ...createNotesAssessmentRepository(local, now),
    listSubmissionIdentityConflicts: (problemSlug: string) =>
      identity.listSubmissionIdentityConflicts(problemSlug),
    resolveSubmissionIdentity: (
      command: Parameters<typeof identity.resolveSubmissionIdentity>[0],
    ) => identity.resolveSubmissionIdentity(command),
    async listPendingInvalidations(): Promise<
      Array<NotesInvalidation & { key: IDBValidKey }>
    > {
      return local.transact(['records'], 'readonly', (s, done, fail) => {
        onHead(s.records, fail, (value) => {
          const head = requireHead(value)
          const request = s.records.openCursor(
            IDBKeyRange.bound(
              ['notes-outbox', head.datasetToken],
              ['notes-outbox', head.datasetToken, []],
            ),
          )
          const rows: Array<NotesInvalidation & { key: IDBValidKey }> = []
          onRead(request, fail, (value) => {
            const cursor = value as IDBCursorWithValue | null
            if (!cursor) {
              done(rows)
              return
            }
            const row = pendingInvalidationSchema.parse(cursor.value)
            rows.push({ key: cursor.key, ...row })
            cursor.continue()
          })
        })
      })
    },
    acknowledgeInvalidation(key: IDBValidKey): Promise<void> {
      return local.transact(['records'], 'readwrite', (s, done) => {
        s.records.delete(key)
        done(undefined)
      })
    },
    async getProblemNotes(
      problemSlug: string,
      options: { readOnly?: boolean } = {},
    ) {
      const scope = options.readOnly
        ? await repository.readScope(problemSlug)
        : await repository.acquireScope(problemSlug)
      if (!scope)
        throw new Error(
          uiMessage(msgNotesScopeIsUnavailableUntilSavingFinishes),
        )
      return local.transact<
        {
          document: NoteDocument
          scope: NotesScope
          collectionRevision: number
          savedAiNotes: Array<z.infer<typeof savedAiNoteRecordSchema>>
        },
        'records' | 'problemNotes' | 'savedAiNotes'
      >(
        ['records', 'problemNotes', 'savedAiNotes'],
        'readonly',
        (s, done, fail) => {
          onHead(s.records, fail, (value) => {
            const h = requireHead(value)
            onRead(
              s.problemNotes.get([h.archiveGeneration, problemSlug]),
              fail,
              (value) => {
                const note =
                  value === undefined
                    ? null
                    : problemNoteRecordSchema.parse(value)
                const prefix = [h.archiveGeneration, problemSlug]
                onRead(
                  s.savedAiNotes
                    .index('byProblem')
                    .getAll(IDBKeyRange.bound(prefix, [...prefix, []])),
                  fail,
                  (value) => {
                    done({
                      document: note?.document ?? emptyDocument(),
                      scope,
                      collectionRevision: note?.savedAiCollectionRevision ?? 0,
                      savedAiNotes: orderSavedAiNotes(value),
                    })
                  },
                )
              },
            )
          })
        },
      )
    },
    async readAssessment(problemSlug: string, assessmentId: string) {
      problemSlugSchema.parse(problemSlug)
      assessmentRecordSchema.shape.id.parse(assessmentId)
      const selected = await local.transact<
        {
          assessment: AssessmentRecord
          feedback: unknown
          implementation: unknown
        } | null,
        'records' | 'analysisReports' | 'payloads'
      >(
        ['records', 'analysisReports', 'payloads'],
        'readonly',
        (s, done, fail) => {
          onHead(s.records, fail, (value) => {
            const h = requireHead(value)
            onRead(
              s.analysisReports.get([h.archiveGeneration, assessmentId]),
              fail,
              (value) => {
                if (value === undefined) {
                  done(null)
                  return
                }
                const assessment = assessmentRecordSchema.strip().parse(value)
                if (
                  assessment.id !== assessmentId ||
                  assessment.problemSlug !== problemSlug
                ) {
                  done(null)
                  return
                }
                onRead(
                  s.payloads.get(assessment.feedbackPayloadId),
                  fail,
                  (feedback) => {
                    if (!assessment.implementationPayloadId) {
                      done({ assessment, feedback, implementation: null })
                      return
                    }
                    onRead(
                      s.payloads.get(assessment.implementationPayloadId),
                      fail,
                      (implementation) =>
                        done({ assessment, feedback, implementation }),
                    )
                  },
                )
              },
            )
          })
        },
      )
      if (!selected) return null
      const { assessment } = selected
      const [feedback, implementation] = await Promise.all([
        verifyArchivePayload(
          selected.feedback,
          assessment.feedbackPayloadId,
          'feedback-v1',
        ),
        assessment.implementationPayloadId
          ? verifyArchivePayload(
              selected.implementation,
              assessment.implementationPayloadId,
              'implementation-v1',
            )
          : null,
      ])
      return {
        assessment,
        feedback: feedback.body,
        implementation: implementation?.body ?? null,
      }
    },
    async readSubmissionEntry(problemSlug: string, submissionId: string) {
      problemSlugSchema.parse(problemSlug)
      submissionRecordSchema.shape.id.parse(submissionId)
      const selected = await local.transact<
        { submission: SubmissionRecord; rawCode: unknown } | null,
        'records' | 'problemScopes' | 'submissions' | 'payloads'
      >(
        ['records', 'problemScopes', 'submissions', 'payloads'],
        'readonly',
        (s, done, fail) => {
          onHead(s.records, fail, (value) => {
            const h = requireHead(value)
            resolveActiveSubmissionId(
              s,
              h,
              problemSlug,
              submissionId,
              (id) => {
                onRead(
                  s.submissions.get([h.archiveGeneration, id]),
                  fail,
                  (value) => {
                    const row = submission(value)
                    if (
                      !row ||
                      row.id !== id ||
                      row.problemSlug !== problemSlug
                    ) {
                      done(null)
                      return
                    }
                    if (!row.codePayloadId) {
                      done({ submission: row, rawCode: null })
                      return
                    }
                    onRead(
                      s.payloads.get(row.codePayloadId),
                      fail,
                      (rawCode) => {
                        done({ submission: row, rawCode })
                      },
                    )
                  },
                )
              },
              fail,
            )
          })
        },
      )
      if (!selected) return null
      const { submission: row, rawCode } = selected
      const payload = row.codePayloadId
        ? await verifyArchivePayload(
            rawCode,
            row.codePayloadId,
            'submitted-code',
          )
        : null
      return { submission: row, code: payload?.body ?? null }
    },
    async setSavedAiNote(input: SavedAiCommand): Promise<SavedAiResult> {
      const command = savedAiCommandSchema.parse(input)
      const commandDigest = await digest(command)
      const key: IDBValidKey = [
        'notes-ai-command',
        command.scope.datasetToken,
        command.scope.problemToken,
        command.commandId,
      ]
      return local.transact<
        SavedAiResult,
        | 'records'
        | 'problemScopes'
        | 'problemNotes'
        | 'analysisReports'
        | 'savedAiNotes'
      >(
        [
          'records',
          'problemScopes',
          'problemNotes',
          'analysisReports',
          'savedAiNotes',
        ],
        'readwrite',
        (s, done, fail) => {
          onHead(s.records, fail, (value) => {
            const h = requireHead(value)
            const noteKey = [h.archiveGeneration, command.problemSlug]
            onRead(s.problemScopes.get(noteKey), fail, (value) => {
              if (
                value === undefined ||
                h.datasetToken !== command.scope.datasetToken ||
                !sameScope(notesScopeSchema.parse(value), command.scope)
              ) {
                done({ status: 'stale-scope' })
                return
              }
              onRead(s.problemNotes.get(noteKey), fail, (value) => {
                const note =
                  value === undefined
                    ? null
                    : problemNoteRecordSchema.parse(value)
                const collectionRevision = note?.savedAiCollectionRevision ?? 0
                const memberKey = [
                  h.archiveGeneration,
                  command.problemSlug,
                  command.assessmentId,
                ]
                onRead(s.savedAiNotes.get(memberKey), fail, (member) => {
                  onRead(s.records.get(key), fail, (value) => {
                    if (value !== undefined) {
                      const receipt = z
                        .strictObject({
                          commandDigest: z.string(),
                          appliedRevision: z.number().int().nonnegative(),
                        })
                        .parse(value)
                      if (receipt.commandDigest !== commandDigest)
                        throw new Error(
                          uiMessage(
                            msgCommandIdentityReusedWithDifferentContent,
                          ),
                        )
                      done({
                        status: 'saved',
                        commandId: command.commandId,
                        appliedRevision: receipt.appliedRevision,
                        collectionRevision,
                        saved: member !== undefined,
                      })
                      return
                    }
                    if (
                      command.expectedCollectionRevision !== collectionRevision
                    ) {
                      done({ status: 'conflict', collectionRevision })
                      return
                    }
                    onRead(
                      s.analysisReports.get([
                        h.archiveGeneration,
                        command.assessmentId,
                      ]),
                      fail,
                      (value) => {
                        if (
                          value === undefined ||
                          assessmentRecordSchema.strip().parse(value)
                            .problemSlug !== command.problemSlug
                        )
                          throw new Error(
                            uiMessage(msgAssessmentDoesNotBelongToThisProblem),
                          )
                        const changed = (member !== undefined) !== command.saved
                        if (
                          changed &&
                          collectionRevision >= Number.MAX_SAFE_INTEGER
                        )
                          throw new Error(
                            uiMessage(msgCollectionRevisionLimitReached),
                          )
                        const appliedRevision =
                          collectionRevision + (changed ? 1 : 0)
                        if (changed) {
                          const time = now()
                          if (command.saved)
                            s.savedAiNotes.put(
                              {
                                problemSlug: command.problemSlug,
                                assessmentId: command.assessmentId,
                                savedAt: time.toISOString(),
                                archiveGeneration: h.archiveGeneration,
                              },
                              memberKey,
                            )
                          else s.savedAiNotes.delete(memberKey)
                          s.problemNotes.put(
                            {
                              problemSlug: command.problemSlug,
                              document: note?.document ?? emptyDocument(),
                              savedAiCollectionRevision: appliedRevision,
                            },
                            noteKey,
                          )
                          s.records.put(nextDataHead(h, time), 'active')
                          s.records.put(
                            {
                              problemSlug: command.problemSlug,
                              tags: ['notes', 'sync'],
                            },
                            outboxKey(
                              command.scope,
                              'saved-ai',
                              command.commandId,
                            ),
                          )
                        }
                        s.records.add({ commandDigest, appliedRevision }, key)
                        done({
                          status: 'saved',
                          commandId: command.commandId,
                          appliedRevision,
                          collectionRevision: appliedRevision,
                          saved: command.saved,
                        })
                      },
                    )
                  })
                })
              })
            })
          })
        },
      )
    },
    readScope(problemSlug: string): Promise<NotesScope | null> {
      problemSlugSchema.parse(problemSlug)
      return local.transact(
        ['records', 'problemScopes'],
        'readonly',
        (s, done, fail) => {
          onHead(s.records, fail, (value) => {
            const head = requireHead(value)
            onRead(
              s.problemScopes.get([head.archiveGeneration, problemSlug]),
              fail,
              (value) => {
                const scope =
                  value === undefined ? null : notesScopeSchema.parse(value)
                done(scope?.datasetToken === head.datasetToken ? scope : null)
              },
            )
          })
        },
      )
    },
    acquireScope(problemSlug: string): Promise<NotesScope> {
      problemSlugSchema.parse(problemSlug)
      return local.transact(
        ['records', 'problemScopes'],
        'readwrite',
        (s, done, fail) => {
          onHead(s.records, fail, (value) => {
            const head = requireHead(value)
            const key = [head.archiveGeneration, problemSlug]
            onRead(s.problemScopes.get(key), fail, (value) => {
              const previous =
                value === undefined ? null : notesScopeSchema.parse(value)
              const scope =
                previous?.datasetToken === head.datasetToken
                  ? previous
                  : {
                      datasetToken: head.datasetToken,
                      problemToken: crypto.randomUUID(),
                    }
              if (scope !== previous) s.problemScopes.put(scope, key)
              done(scope)
            })
          })
        },
      )
    },
    readDocument(
      problemSlug: string,
      target: NoteTarget,
    ): Promise<NoteDocument> {
      problemSlugSchema.parse(problemSlug)
      target = noteTargetSchema.parse(target)
      return local.transact(
        ['records', 'problemScopes', 'problemNotes', 'submissions'],
        'readonly',
        (s, done, fail) => {
          onHead(s.records, fail, (value) => {
            const head = requireHead(value)
            if (target.kind === 'problem') {
              onRead(
                s.problemNotes.get([head.archiveGeneration, problemSlug]),
                fail,
                (value) => {
                  done(
                    value === undefined
                      ? emptyDocument()
                      : problemNoteRecordSchema.parse(value).document,
                  )
                },
              )
            } else {
              resolveActiveSubmissionId(
                s,
                head,
                problemSlug,
                target.submissionId,
                (id) => {
                  onRead(
                    s.submissions.get([head.archiveGeneration, id]),
                    fail,
                    (value) => {
                      const row = submission(value)
                      if (
                        !row ||
                        row.id !== id ||
                        row.problemSlug !== problemSlug
                      )
                        throw new Error(
                          uiMessage(msgSubmissionDoesNotBelongToThisProblem),
                        )
                      done(row.reflection)
                    },
                  )
                },
                fail,
              )
            }
          })
        },
      )
    },
    readCommandReceipt(
      input: SaveNoteCommand,
    ): Promise<NoteCommandReceipt | null> {
      const command = saveNoteCommandSchema.parse(input)
      return local.transact(
        ['records', 'problemScopes'],
        'readonly',
        (s, done, fail) => {
          onRead(s.records.get(receiptKey(command)), fail, (value) => {
            if (value === undefined) {
              done(null)
              return
            }
            const receipt = receiptSchema.parse(value)
            const target = receipt.target
            if (target.kind === 'problem') {
              done(receipt)
              return
            }
            onHead(s.records, fail, (value) => {
              readActiveSubmissionScope(
                s.problemScopes,
                requireHead(value),
                command.problemSlug,
                (scope) => {
                  if (!scope || !sameScope(scope, command.scope)) {
                    done(null)
                    return
                  }
                  resolveStoredSubmissionId(
                    s.records,
                    scope,
                    command.problemSlug,
                    target.submissionId,
                    (id) => {
                      done({
                        ...receipt,
                        target: { kind: 'reflection', submissionId: id },
                      })
                    },
                    fail,
                  )
                },
                fail,
              )
            })
          })
        },
      )
    },
    async saveDocument(input: SaveNoteCommand): Promise<SaveNoteResult> {
      const command = saveNoteCommandSchema.parse(input)
      // Crypto must finish before opening a live IndexedDB transaction.
      const commandDigest = await digest(command)
      const result = await local.transact<
        SaveNoteResult,
        'records' | 'problemScopes' | 'problemNotes' | 'submissions'
      >(
        ['records', 'problemScopes', 'problemNotes', 'submissions'],
        'readwrite',
        (s, done, fail) => {
          onHead(s.records, fail, (value) => {
            const head = requireHead(value)
            onRead(
              s.problemScopes.get([
                head.archiveGeneration,
                command.problemSlug,
              ]),
              fail,
              (value) => {
                if (
                  value === undefined ||
                  head.datasetToken !== command.scope.datasetToken ||
                  !sameScope(notesScopeSchema.parse(value), command.scope)
                ) {
                  done({ status: 'stale-scope' })
                  return
                }
                onRead(s.records.get(receiptKey(command)), fail, (value) => {
                  if (value !== undefined) {
                    const receipt = receiptSchema.parse(value)
                    if (receipt.commandDigest !== commandDigest)
                      throw new Error(
                        uiMessage(msgCommandIdentityReusedWithDifferentContent),
                      )
                    done({
                      status: 'saved',
                      commandId: command.commandId,
                      document: {
                        formatVersion: 1,
                        revision: receipt.documentRevision,
                        markdown: command.markdown,
                        updatedAt: receipt.documentUpdatedAt,
                      },
                    })
                    return
                  }
                  const target = command.target
                  if (target.kind === 'problem') applyToId(command.problemSlug)
                  else
                    resolveStoredSubmissionId(
                      s.records,
                      command.scope,
                      command.problemSlug,
                      target.submissionId,
                      applyToId,
                      fail,
                    )

                  function applyToId(id: string) {
                    const key = [head.archiveGeneration, id]
                    const store =
                      target.kind === 'problem' ? s.problemNotes : s.submissions
                    onRead(store.get(key), fail, (value) => {
                      const note =
                        target.kind === 'problem' && value !== undefined
                          ? problemNoteRecordSchema.parse(value)
                          : null
                      const row =
                        target.kind === 'reflection' ? submission(value) : null
                      if (
                        target.kind === 'reflection' &&
                        (!row ||
                          row.id !== id ||
                          row.problemSlug !== command.problemSlug)
                      )
                        throw new Error(
                          uiMessage(msgSubmissionDoesNotBelongToThisProblem),
                        )
                      const current =
                        note?.document ?? row?.reflection ?? emptyDocument()
                      if (current.revision !== command.expectedRevision) {
                        done({ status: 'conflict', document: current })
                        return
                      }
                      const changed = current.markdown !== command.markdown
                      if (
                        changed &&
                        current.revision >= Number.MAX_SAFE_INTEGER
                      )
                        throw new Error(
                          uiMessage(msgDocumentRevisionLimitReached),
                        )
                      const timestamp = now()
                      const document: NoteDocument = changed
                        ? {
                            formatVersion: 1,
                            revision: current.revision + 1,
                            markdown: command.markdown,
                            updatedAt: timestamp.toISOString(),
                          }
                        : current
                      const next = changed
                        ? nextDataHead(head, timestamp)
                        : head
                      if (changed) {
                        if (target.kind === 'problem')
                          s.problemNotes.put(
                            {
                              problemSlug: command.problemSlug,
                              document,
                              savedAiCollectionRevision:
                                note?.savedAiCollectionRevision ?? 0,
                            },
                            key,
                          )
                        else
                          s.submissions.put(
                            {
                              ...row!,
                              submittedAtSortKey: utcIsoSortKey(
                                row!.submittedAt,
                              ),
                              reflection: document,
                              archiveGeneration: head.archiveGeneration,
                            },
                            key,
                          )
                        s.records.put(next, 'active')
                        s.records.put(
                          {
                            problemSlug: command.problemSlug,
                            tags:
                              target.kind === 'reflection'
                                ? ['notes', 'submissions', 'sync']
                                : ['notes', 'sync'],
                          },
                          outboxKey(
                            command.scope,
                            'document',
                            command.commandId,
                          ),
                        )
                      }
                      const receipt: NoteCommandReceipt = {
                        status: 'saved',
                        commandDigest,
                        target,
                        documentRevision: document.revision,
                        documentUpdatedAt: document.updatedAt,
                        globalRevision: next.revision,
                      }
                      s.records.add(receipt, receiptKey(command))
                      // finish schedules the result; the adapter resolves only oncomplete.
                      done({
                        status: 'saved',
                        commandId: command.commandId,
                        document,
                      })
                    })
                  }
                })
              },
            )
          })
        },
      )
      if (result.status === 'saved') {
        const receipt = await repository.readCommandReceipt(command)
        if (!receipt || receipt.commandDigest !== commandDigest)
          throw new Error(
            uiMessage(msgCommittedNoteReceiptCouldNotBeVerifiedRetrySaving),
          )
      }
      return result
    },
    readSubmission(
      problemSlug: string,
      submissionId: string,
    ): Promise<SubmissionRecord | null> {
      problemSlugSchema.parse(problemSlug)
      noteTargetSchema.parse({ kind: 'reflection', submissionId })
      return local.transact(
        ['records', 'problemScopes', 'submissions'],
        'readonly',
        (s, done, fail) => {
          onHead(s.records, fail, (value) => {
            const head = requireHead(value)
            resolveActiveSubmissionId(
              s,
              head,
              problemSlug,
              submissionId,
              (id) => {
                onRead(
                  s.submissions.get([head.archiveGeneration, id]),
                  fail,
                  (value) => {
                    const row = submission(value)
                    done(
                      row?.id === id && row.problemSlug === problemSlug
                        ? row
                        : null,
                    )
                  },
                )
              },
              fail,
            )
          })
        },
      )
    },
    async upsertSubmission(
      input: SubmissionUpsert,
    ): Promise<SubmissionUpsertResult> {
      input = submissionUpsertSchema.parse(input)
      const prepared = await prepareSubmissionCode(input.code)
      const result = await local.transact<
        | SubmissionUpsertResult
        | {
            status: 'reconcile'
            provisionalSubmissionId: string
            canonicalSubmissionId: string
          },
        'records' | 'problemScopes' | 'submissions' | 'payloads'
      >(
        ['records', 'problemScopes', 'submissions', 'payloads'],
        'readwrite',
        (s, done, fail) => {
          const conflict = () => done({ status: 'identity-conflict' })
          onHead(s.records, fail, (value) => {
            const head = requireHead(value)
            const generation = head.archiveGeneration
            onRead(
              s.problemScopes.get([generation, input.problemSlug]),
              fail,
              (value) => {
                if (
                  value === undefined ||
                  head.datasetToken !== input.scope.datasetToken ||
                  !sameScope(notesScopeSchema.parse(value), input.scope)
                ) {
                  done({ status: 'stale-scope' })
                  return
                }
                ensureSubmissionAliases(
                  s.records,
                  s.submissions,
                  generation,
                  () => {
                    findCapturedSubmission(
                      s.submissions,
                      generation,
                      input,
                      persist,
                      (ids) => done({ status: 'reconcile', ...ids }),
                      fail,
                    )
                  },
                  fail,
                )
                function persist(
                  current: SubmissionRecord | null,
                  hasAttemptAlias: boolean,
                ) {
                  if (
                    current &&
                    (current.problemSlug !== input.problemSlug ||
                      (current.externalSubmissionId !== null &&
                        input.externalSubmissionId !== null &&
                        current.externalSubmissionId !==
                          input.externalSubmissionId))
                  ) {
                    conflict()
                    return
                  }
                  const outcome = mergeSubmissionOutcome(current, input)
                  if (!outcome) {
                    conflict()
                    return
                  }
                  const {
                    status,
                    statusText,
                    language,
                    diagnostics,
                    omittedDiagnostics,
                  } = outcome
                  const payload = prepared.payload
                  const storedCode = current?.codePayloadId ?? null
                  const currentSnapshot = {
                    completeness: current?.completeness ?? 'missing',
                    codePayloadId: storedCode,
                  }
                  // A complete record from a prior archive may name no payload.
                  // An actual original body can fill that gap.
                  const nextSnapshot =
                    currentSnapshot.completeness === 'complete' &&
                    !storedCode &&
                    payload
                      ? {
                          completeness: prepared.completeness,
                          codePayloadId: payload.id,
                        }
                      : preferCompleteSnapshot(currentSnapshot, {
                          completeness: prepared.completeness,
                          codePayloadId: payload?.id ?? null,
                        })
                  const codeUnavailableReason =
                    nextSubmissionCodeUnavailableReason(
                      current,
                      prepared,
                      nextSnapshot.completeness,
                    )
                  const existingAttempts = current?.observedAttemptIds ?? []
                  const next: SubmissionRecord = {
                    id: current?.id ?? crypto.randomUUID(),
                    problemSlug: input.problemSlug,
                    observedAttemptIds: existingAttempts.includes(
                      input.attemptId,
                    )
                      ? existingAttempts
                      : [...existingAttempts, input.attemptId],
                    externalSubmissionId:
                      current?.externalSubmissionId ??
                      input.externalSubmissionId,
                    host: 'leetcode.com',
                    submittedAt: current?.submittedAt ?? input.submittedAt,
                    status,
                    statusText,
                    language,
                    ...nextSnapshot,
                    ...(codeUnavailableReason !== undefined && {
                      codeUnavailableReason,
                    }),
                    diagnostics,
                    omittedDiagnostics,
                    reflection: current?.reflection ?? emptyDocument(),
                  }
                  function writeRow() {
                    const changed =
                      JSON.stringify(next) !== JSON.stringify(current)
                    if (changed) {
                      putArchivedSubmission(s.submissions, generation, next)
                      const newHead = nextDataHead(head, now())
                      s.records.put(newHead, 'active')
                      s.records.add(
                        {
                          problemSlug: input.problemSlug,
                          tags: ['notes', 'submissions', 'sync'],
                        },
                        outboxKey(
                          input.scope,
                          'submission',
                          String(newHead.revision),
                        ),
                      )
                    }
                    if (!hasAttemptAlias)
                      putSubmissionAttemptAlias(
                        s.submissions,
                        generation,
                        next,
                        input.attemptId,
                      )
                    done({ status: 'saved', submissionId: next.id, changed })
                  }
                  if (!payload) {
                    writeRow()
                    return
                  }
                  const retainedCode =
                    current?.completeness === 'complete' ? storedCode : null
                  onRead(
                    s.payloads.get(retainedCode ?? payload.id),
                    fail,
                    (value) => {
                      if (value === undefined) {
                        if (retainedCode)
                          throw new Error(
                            uiMessage(msgArchivedSubmittedCodeIsAbsent),
                          )
                        s.payloads.add(payload, payload.id)
                      } else {
                        const stored = notesPayloadSchema.parse(value)
                        if (
                          stored.kind !== 'submitted-code' ||
                          stored.id !== (retainedCode ?? payload.id) ||
                          stored.body !== payload.body ||
                          stored.byteLength !== payload.byteLength ||
                          stored.sha256 !== payload.sha256
                        ) {
                          conflict()
                          return
                        }
                      }
                      writeRow()
                    },
                  )
                }
              },
            )
          })
        },
      )
      return result.status === 'reconcile'
        ? identity.reconcileVerifiedSubmission(input, prepared, {
            provisionalSubmissionId: result.provisionalSubmissionId,
            canonicalSubmissionId: result.canonicalSubmissionId,
          })
        : result
    },
    listSubmissionMetadata(
      problemSlug: string,
      limit = 3,
      cursor?: SubmissionCursor,
    ): Promise<{
      items: SubmissionMetadata[]
      nextCursor: SubmissionCursor | null
    }> {
      problemSlugSchema.parse(problemSlug)
      z.number().int().min(1).max(50).parse(limit)
      if (cursor)
        z.strictObject({
          submittedAt: utcIsoDatetimeSchema,
          id: z.string().min(1),
        }).parse(cursor)
      return local.transact(
        ['records', 'submissions'],
        'readonly',
        (s, done, fail) => {
          onHead(s.records, fail, (value) => {
            const head = requireHead(value)
            const lower = [head.archiveGeneration, problemSlug]
            const upper = cursor
              ? [...lower, utcIsoSortKey(cursor.submittedAt), cursor.id]
              : [...lower, []]
            const range = IDBKeyRange.bound(lower, upper, false, !!cursor)
            const request = s.submissions
              .index('byProblem')
              .openCursor(range, 'prev')
            const items: SubmissionMetadata[] = []
            onRead(request, fail, (value) => {
              const current = value as IDBCursorWithValue | null
              if (!current || items.length === limit) {
                const last = items.at(-1)
                done({
                  items,
                  nextCursor:
                    current && last
                      ? { submittedAt: last.submittedAt, id: last.id }
                      : null,
                })
                return
              }
              const row = submission(current.value)!
              const metadata = submissionRecordSchema
                .omit({
                  reflection: true,
                  diagnostics: true,
                  observedAttemptIds: true,
                  codePayloadId: true,
                })
                .strip()
                .parse(
                  row.completeness === 'complete' && row.codePayloadId === null
                    ? {
                        ...row,
                        completeness: 'missing',
                        codeUnavailableReason:
                          row.codeUnavailableReason ?? 'missing',
                      }
                    : row,
                )
              items.push(metadata)
              current.continue()
            })
          })
        },
      )
    },
  }
  return repository
}
export type NotesRepository = ReturnType<typeof createNotesRepository>
