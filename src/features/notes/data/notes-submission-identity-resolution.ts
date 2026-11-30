import { message as uiMessage } from '@/lib/i18n'
import {
  msgDocumentRevisionLimitReached,
  msgTheProvisionalAttemptAliasChanged,
  msgTheProvisionalAttemptAliasNoLongerExists,
} from '@/lib/i18n/messages'
import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import { z } from 'zod'
import { readReadyArchive } from '@/platform/db/local-root-validation'
import {
  localHeadSchema,
  type LocalHead,
  type LocalIdbStore,
  type LocalStores,
} from '@/platform/db/local-store-types'
import { nextDataHead } from '@/platform/db/snapshot-idb'
import {
  assessmentRecordSchema,
  noteDocumentSchema,
  notesPayloadSchema,
  submissionDiagnosticsSchema,
  submissionRecordSchema,
  type NotesPayload,
  type NotesScope,
  type SubmissionRecord,
} from '../domain/notes-records'
import {
  externalSubmissionIdSchema,
  observedAttemptIdSchema,
} from '../domain/submission-identity'
import {
  resolveSubmissionIdentityCommandSchema,
  type ListSubmissionIdentityConflictsResult,
  type ResolveSubmissionIdentityCommand,
  type ResolveSubmissionIdentityResult,
} from '../domain/submission-identity-resolution'
import {
  mergeSubmissionOutcome,
  preferCompleteSnapshot,
  type prepareSubmissionCode,
  type SubmissionUpsert,
  type SubmissionUpsertResult,
} from '../domain/submission-enrichment'
import {
  attemptAliasRowSchema,
  putArchivedSubmission,
  putSubmissionAttemptAlias,
} from './notes-repository-submission-index'
import {
  readActiveSubmissionScope,
  readIdb,
  resolveStoredSubmissionId,
  submissionRedirectKey,
} from './notes-submission-redirects'

const stores = [
  'records',
  'problemScopes',
  'submissions',
  'payloads',
  'analysisReports',
] as const
type Stores = LocalStores<(typeof stores)[number]>
type Fail = (error: unknown) => void
type Key = Pick<
  ResolveSubmissionIdentityCommand,
  'scope' | 'problemSlug' | 'provisionalSubmissionId' | 'canonicalSubmissionId'
>
const proofSchema = z.strictObject({
  provisionalSubmissionId: submissionRecordSchema.shape.id,
  canonicalSubmissionId: submissionRecordSchema.shape.id,
  externalSubmissionId: externalSubmissionIdSchema,
  attemptId: observedAttemptIdSchema,
})
type Proof = z.infer<typeof proofSchema>
const receiptSchema = z.strictObject({
  commandDigest: z.string().regex(/^[a-f0-9]{64}$/),
  documentRevision: noteDocumentSchema.shape.revision,
  updatedAt: utcIsoDatetimeSchema,
})
type Pair = { provisional: SubmissionRecord; canonical: SubmissionRecord }
type Code = Extract<NotesPayload, { kind: 'submitted-code' }>
type CodePair = { provisionalCode: Code | null; canonicalCode: Code | null }
type PreparedCode = Awaited<ReturnType<typeof prepareSubmissionCode>>
type Candidate = Pair & CodePair & { proof: Proof }
type VerifiedDelivery = {
  key: Key
  proof: Proof
  input: SubmissionUpsert
  code: PreparedCode
}
type Work =
  | { type: 'verified'; delivery: VerifiedDelivery }
  | {
      type: 'reviewed'
      command: ResolveSubmissionIdentityCommand
      commandDigest: string
    }
const identityConflict = { status: 'identity-conflict' } as const
const staleScope = { status: 'stale-scope' } as const

function proofPrefix(scope: NotesScope, problemSlug: string) {
  return [
    'notes-submission-identity-proof',
    scope.datasetToken,
    scope.problemToken,
    problemSlug,
  ]
}

function proofKey(key: Key) {
  return [
    ...proofPrefix(key.scope, key.problemSlug),
    key.canonicalSubmissionId,
    key.provisionalSubmissionId,
  ]
}

function receiptKey(command: ResolveSubmissionIdentityCommand) {
  const { scope, problemSlug, commandId } = command
  return [
    'notes-submission-identity-command',
    scope.datasetToken,
    scope.problemToken,
    problemSlug,
    commandId,
  ]
}

function scoped(scope: NotesScope | null, expected: NotesScope) {
  return (
    scope?.datasetToken === expected.datasetToken &&
    scope.problemToken === expected.problemToken
  )
}

async function hash(bytes: Uint8Array<ArrayBuffer>) {
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('')
}

function readPair(
  s: Stores,
  generation: string,
  problemSlug: string,
  proof: Proof,
  read: (pair: Pair | null) => void,
  fail: Fail,
) {
  const { canonicalSubmissionId, provisionalSubmissionId } = proof
  if (canonicalSubmissionId === provisionalSubmissionId) {
    read(null)
    return
  }
  readIdb(
    s.submissions.get([generation, canonicalSubmissionId]),
    fail,
    (value) => {
      const canonical = submissionRecordSchema.strip().safeParse(value)
      if (
        !canonical.success ||
        canonical.data.id !== canonicalSubmissionId ||
        canonical.data.problemSlug !== problemSlug ||
        canonical.data.externalSubmissionId !== proof.externalSubmissionId
      ) {
        read(null)
        return
      }
      readIdb(
        s.submissions.get([generation, provisionalSubmissionId]),
        fail,
        (value) => {
          const provisional = submissionRecordSchema.strip().safeParse(value)
          if (
            !provisional.success ||
            provisional.data.id !== provisionalSubmissionId ||
            provisional.data.problemSlug !== problemSlug ||
            provisional.data.externalSubmissionId !== null ||
            !provisional.data.observedAttemptIds.includes(proof.attemptId)
          ) {
            read(null)
            return
          }
          readIdb(
            s.submissions
              .index('byExternalSubmission')
              .getKey([
                generation,
                canonical.data.host,
                proof.externalSubmissionId,
              ]),
            fail,
            (key) => {
              if (
                !Array.isArray(key) ||
                key.length !== 2 ||
                key[0] !== generation ||
                key[1] !== canonicalSubmissionId
              ) {
                read(null)
                return
              }
              readIdb(
                s.submissions
                  .index('byAttemptAlias')
                  .get([generation, proof.attemptId]),
                fail,
                (value) => {
                  const alias = attemptAliasRowSchema.safeParse(value)
                  if (
                    !alias.success ||
                    alias.data.submissionId !== provisionalSubmissionId ||
                    (alias.data.problemSlug !== undefined &&
                      alias.data.problemSlug !== problemSlug)
                  )
                    read(null)
                  else
                    read({
                      canonical: canonical.data,
                      provisional: provisional.data,
                    })
                },
              )
            },
          )
        },
      )
    },
  )
}

function readCandidate(
  s: Stores,
  head: LocalHead,
  problemSlug: string,
  proof: Proof,
  read: (candidate: Candidate | null) => void,
  fail: Fail,
) {
  function readCode(
    row: SubmissionRecord,
    read: (code: Code | null | false) => void,
  ) {
    if (row.completeness !== 'complete' || row.codePayloadId === null) {
      // v7 allowed a complete marker with no pointer. Treat it as missing
      // when considering a different verified complete body for retention.
      read(null)
      return
    }
    readIdb(s.payloads.get(row.codePayloadId), fail, (value) => {
      const parsed = notesPayloadSchema.safeParse(value)
      read(
        parsed.success &&
          parsed.data.kind === 'submitted-code' &&
          parsed.data.id === row.codePayloadId
          ? parsed.data
          : false,
      )
    })
  }
  readPair(
    s,
    head.archiveGeneration,
    problemSlug,
    proof,
    (pair) => {
      if (!pair) {
        read(null)
        return
      }
      readCode(pair.canonical, (canonicalCode) => {
        if (canonicalCode === false) {
          read(null)
          return
        }
        readCode(pair.provisional, (provisionalCode) => {
          read(
            provisionalCode === false
              ? null
              : { ...pair, proof, canonicalCode, provisionalCode },
          )
        })
      })
    },
    fail,
  )
}

async function agreeOnExactCode(codes: Array<Code | null>) {
  const complete = codes.filter((code): code is Code => code !== null)
  for (const code of complete) {
    const bytes = new TextEncoder().encode(code.body)
    if (
      bytes.byteLength !== code.byteLength ||
      (await hash(bytes)) !== code.sha256
    )
      return false
    if (code.body !== complete[0]!.body || code.sha256 !== complete[0]!.sha256)
      return false
  }
  return true
}

function snapshotCode(row: SubmissionRecord) {
  if (row.completeness === 'complete' && row.codePayloadId === null)
    return {
      completeness: 'missing' as const,
      codePayloadId: null,
      codeUnavailableReason: 'missing' as const,
    }
  return {
    completeness: row.completeness,
    codePayloadId: row.codePayloadId,
    ...(row.codeUnavailableReason !== undefined && {
      codeUnavailableReason: row.codeUnavailableReason,
    }),
  }
}

function mergeCode(candidate: Candidate, incoming: PreparedCode | null) {
  const complete =
    candidate.canonicalCode ?? candidate.provisionalCode ?? incoming?.payload
  if (complete)
    return { completeness: 'complete' as const, codePayloadId: complete.id }
  const canonical = snapshotCode(candidate.canonical)
  const provisional = snapshotCode(candidate.provisional)
  const stored = preferCompleteSnapshot(canonical, provisional)
  if (!incoming) return stored
  const next = preferCompleteSnapshot(stored, {
    completeness: incoming.completeness,
    codePayloadId: null,
    codeUnavailableReason: incoming.unavailableReason,
  })
  const oversized = [
    canonical.codeUnavailableReason,
    provisional.codeUnavailableReason,
    incoming.unavailableReason,
  ].includes('oversized')
  return oversized
    ? { ...next, codeUnavailableReason: 'oversized' as const }
    : next
}

function moveAttemptAliases(
  s: Stores,
  generation: string,
  pair: Pair,
  next: SubmissionRecord,
  done: () => void,
  fail: Fail,
) {
  const index = s.submissions.index('byAttemptAlias')
  let remaining = pair.provisional.observedAttemptIds.length
  for (const attemptId of pair.provisional.observedAttemptIds) {
    readIdb(
      index.openCursor(IDBKeyRange.only([generation, attemptId])),
      fail,
      (value) => {
        const cursor = value as IDBCursorWithValue | null
        if (!cursor)
          throw new Error(
            uiMessage(msgTheProvisionalAttemptAliasNoLongerExists),
          )
        const alias = attemptAliasRowSchema.parse(cursor.value)
        if (
          alias.submissionId !== pair.provisional.id ||
          (alias.problemSlug !== undefined &&
            alias.problemSlug !== pair.provisional.problemSlug)
        )
          throw new Error(uiMessage(msgTheProvisionalAttemptAliasChanged))
        cursor.delete()
        putSubmissionAttemptAlias(s.submissions, generation, next, attemptId)
        if (--remaining === 0) done()
      },
    )
  }
}

function moveAssessmentReferences(
  s: Stores,
  generation: string,
  pair: Pair,
  done: () => void,
  fail: Fail,
) {
  const prefix = [generation, pair.canonical.problemSlug]
  const request = s.analysisReports
    .index('byProblem')
    .openCursor(IDBKeyRange.bound(prefix, [...prefix, []]))
  readIdb(request, fail, (value) => {
    const cursor = value as IDBCursorWithValue | null
    if (!cursor) {
      done()
      return
    }
    const row = assessmentRecordSchema.strip().parse(cursor.value)
    if (row.submissionId === pair.provisional.id)
      cursor.update({
        ...row,
        submissionId: pair.canonical.id,
        archiveGeneration: generation,
      })
    cursor.continue()
  })
}

function metadata(row: SubmissionRecord) {
  return {
    submittedAt: row.submittedAt,
    status: row.status,
    statusText: row.statusText,
    language: row.language,
    completeness: row.completeness,
    reflectionRevision: row.reflection.revision,
  }
}

export function createNotesSubmissionIdentityResolution(
  local: LocalIdbStore,
  now: () => Date,
) {
  type Outcome = ResolveSubmissionIdentityResult
  type Finish<T> = (result: T) => void
  type Handler<T> = (
    s: Stores,
    head: LocalHead,
    finish: Finish<T>,
    fail: Fail,
  ) => void

  function transaction<T>(mode: 'readonly' | 'readwrite', handle: Handler<T>) {
    return local.transact<T, (typeof stores)[number]>(
      stores,
      mode,
      (s, finish, fail) => {
        readIdb(s.records.get('active'), fail, (value) => {
          const head = localHeadSchema.parse(value)
          readReadyArchive(
            s.records,
            head.archiveGeneration,
            () => handle(s, head, finish, fail),
            fail,
          )
        })
      },
    )
  }

  function currentCandidate(
    s: Stores,
    head: LocalHead,
    key: Key,
    work: Work,
    finish: Finish<Outcome>,
    read: (candidate: Candidate) => void,
    fail: Fail,
  ) {
    readActiveSubmissionScope(
      s.problemScopes,
      head,
      key.problemSlug,
      (scope) => {
        if (!scoped(scope, key.scope)) {
          finish(staleScope)
          return
        }
        const useProof = (proof: Proof) => {
          if (
            proof.canonicalSubmissionId !== key.canonicalSubmissionId ||
            proof.provisionalSubmissionId !== key.provisionalSubmissionId
          ) {
            finish(identityConflict)
            return
          }
          readCandidate(
            s,
            head,
            key.problemSlug,
            proof,
            (candidate) => {
              if (candidate) read(candidate)
              else finish(identityConflict)
            },
            fail,
          )
        }
        if (work.type === 'verified') {
          useProof(work.delivery.proof)
          return
        }
        readIdb(s.records.get(receiptKey(work.command)), fail, (value) => {
          if (value !== undefined) {
            const ack = receiptSchema.parse(value)
            if (ack.commandDigest !== work.commandDigest) {
              finish(identityConflict)
              return
            }
            resolveStoredSubmissionId(
              s.records,
              key.scope,
              key.problemSlug,
              key.provisionalSubmissionId,
              (id) => {
                if (id !== key.canonicalSubmissionId) {
                  finish(identityConflict)
                  return
                }
                readIdb(
                  s.submissions.get([head.archiveGeneration, id]),
                  fail,
                  (value) => {
                    const row = submissionRecordSchema.strip().safeParse(value)
                    if (
                      !row.success ||
                      row.data.id !== id ||
                      row.data.problemSlug !== key.problemSlug ||
                      row.data.externalSubmissionId === null
                    ) {
                      finish(identityConflict)
                      return
                    }
                    finish({
                      status: 'resolved',
                      canonicalSubmissionId: id,
                      document: {
                        formatVersion: 1,
                        revision: ack.documentRevision,
                        markdown: work.command.markdown,
                        updatedAt: ack.updatedAt,
                      },
                    })
                  },
                )
              },
              fail,
            )
            return
          }
          readIdb(s.records.get(proofKey(key)), fail, (value) => {
            if (value === undefined) finish(identityConflict)
            else useProof(proofSchema.parse(value))
          })
        })
      },
      fail,
    )
  }

  function advanceHead(s: Stores, head: LocalHead, key: Key, timestamp: Date) {
    const next = nextDataHead(head, timestamp)
    s.records.put(next, 'active')
    s.records.add(
      { problemSlug: key.problemSlug, tags: ['notes', 'submissions', 'sync'] },
      [
        'notes-outbox',
        key.scope.datasetToken,
        key.scope.problemToken,
        'submission-identity',
        String(next.revision),
      ],
    )
  }

  async function reconcile(work: Work): Promise<Outcome> {
    const key = work.type === 'verified' ? work.delivery.key : work.command
    const prepared = await transaction<Candidate | Outcome>(
      'readonly',
      (s, head, finish, fail) => {
        currentCandidate(s, head, key, work, finish, finish, fail)
      },
    )
    if ('status' in prepared) return prepared
    const incomingCode =
      work.type === 'verified' ? work.delivery.code.payload : null
    if (
      !(await agreeOnExactCode([
        prepared.canonicalCode,
        prepared.provisionalCode,
        incomingCode,
      ]))
    )
      return identityConflict

    return transaction<Outcome>('readwrite', (s, head, finish, fail) => {
      currentCandidate(
        s,
        head,
        key,
        work,
        finish,
        (candidate) => {
          const { canonical, provisional, proof } = candidate
          if (
            JSON.stringify([
              candidate.canonicalCode,
              candidate.provisionalCode,
              proof,
            ]) !==
            JSON.stringify([
              prepared.canonicalCode,
              prepared.provisionalCode,
              prepared.proof,
            ])
          ) {
            finish(identityConflict)
            return
          }
          const canonicalRef = canonical.reflection
          const provisionalRef = provisional.reflection
          if (
            work.type === 'reviewed' &&
            (canonicalRef.revision !==
              work.command.expectedCanonicalReflectionRevision ||
              provisionalRef.revision !==
                work.command.expectedProvisionalReflectionRevision)
          ) {
            finish({
              status: 'reflection-conflict',
              canonicalReflectionRevision: canonicalRef.revision,
              provisionalReflectionRevision: provisionalRef.revision,
            })
            return
          }
          const outcome =
            work.type === 'verified'
              ? mergeSubmissionOutcome(canonical, work.delivery.input)
              : canonical
          if (!outcome) {
            finish(identityConflict)
            return
          }
          const {
            status,
            statusText,
            language,
            diagnostics,
            omittedDiagnostics,
          } = outcome
          const outcomeFields = {
            status,
            statusText,
            language,
            diagnostics,
            omittedDiagnostics,
          }
          const base = { ...canonical }
          delete base.codeUnavailableReason
          const snapshot = mergeCode(
            candidate,
            work.type === 'verified' ? work.delivery.code : null,
          )
          const generation = head.archiveGeneration
          const timestamp = now()
          const pendingReview =
            work.type === 'verified' &&
            canonicalRef.markdown.length > 0 &&
            provisionalRef.markdown.length > 0 &&
            canonicalRef.markdown !== provisionalRef.markdown
          const needsPayload =
            incomingCode !== null &&
            !candidate.canonicalCode &&
            !candidate.provisionalCode
          const write = () => {
            if (pendingReview) {
              const changed =
                needsPayload ||
                status !== canonical.status ||
                statusText !== canonical.statusText ||
                language !== canonical.language ||
                submissionDiagnosticsSchema
                  .keyof()
                  .options.some(
                    (field) =>
                      diagnostics[field] !== canonical.diagnostics[field],
                  ) ||
                omittedDiagnostics.length !==
                  canonical.omittedDiagnostics.length ||
                omittedDiagnostics.some(
                  (field, index) =>
                    field !== canonical.omittedDiagnostics[index],
                )
              const pendingKey = proofKey(key)
              readIdb(s.records.get(pendingKey), fail, (value) => {
                // Preserve verified enrichment in exports while keeping both
                // original identities and reflections available for review.
                if (changed) {
                  putArchivedSubmission(s.submissions, generation, {
                    ...(needsPayload ? { ...base, ...snapshot } : canonical),
                    ...outcomeFields,
                  })
                  advanceHead(s, head, key, timestamp)
                }
                const previous =
                  value === undefined ? null : proofSchema.parse(value)
                if (
                  !previous ||
                  previous.attemptId !== proof.attemptId ||
                  previous.externalSubmissionId !==
                    proof.externalSubmissionId ||
                  previous.canonicalSubmissionId !==
                    proof.canonicalSubmissionId ||
                  previous.provisionalSubmissionId !==
                    proof.provisionalSubmissionId
                ) {
                  s.records.put(proof, pendingKey)
                  if (!changed)
                    s.records.put(
                      {
                        problemSlug: key.problemSlug,
                        tags: ['notes', 'submissions'],
                      },
                      [
                        'notes-outbox',
                        key.scope.datasetToken,
                        key.scope.problemToken,
                        'submission-identity-review',
                        proof.canonicalSubmissionId,
                        proof.provisionalSubmissionId,
                        proof.attemptId,
                      ],
                    )
                }
                finish(identityConflict)
              })
              return
            }
            const oldReflectionRevision = Math.max(
              canonicalRef.revision,
              provisionalRef.revision,
            )
            if (oldReflectionRevision >= Number.MAX_SAFE_INTEGER)
              throw new Error(uiMessage(msgDocumentRevisionLimitReached))
            const document = {
              formatVersion: 1 as const,
              revision: oldReflectionRevision + 1,
              markdown:
                work.type === 'reviewed'
                  ? work.command.markdown
                  : canonicalRef.markdown || provisionalRef.markdown,
              updatedAt: timestamp.toISOString(),
            }
            const next: SubmissionRecord = {
              ...base,
              ...snapshot,
              ...outcomeFields,
              reflection: document,
              observedAttemptIds: [
                ...new Set([
                  ...canonical.observedAttemptIds,
                  ...provisional.observedAttemptIds,
                ]),
              ],
            }
            moveAttemptAliases(
              s,
              generation,
              candidate,
              next,
              () => {
                moveAssessmentReferences(
                  s,
                  generation,
                  candidate,
                  () => {
                    s.submissions.delete([generation, provisional.id])
                    putArchivedSubmission(s.submissions, generation, next)
                    s.records.add(
                      {
                        canonicalSubmissionId: canonical.id,
                        mergedAt: document.updatedAt,
                        reflectionRevision: document.revision,
                      },
                      submissionRedirectKey(
                        key.scope,
                        key.problemSlug,
                        provisional.id,
                      ),
                    )
                    s.records.delete(proofKey(key))
                    if (work.type === 'reviewed')
                      s.records.add(
                        {
                          commandDigest: work.commandDigest,
                          documentRevision: document.revision,
                          updatedAt: document.updatedAt,
                        },
                        receiptKey(work.command),
                      )
                    advanceHead(s, head, key, timestamp)
                    finish({
                      status: 'resolved',
                      canonicalSubmissionId: canonical.id,
                      document,
                    })
                  },
                  fail,
                )
              },
              fail,
            )
          }
          if (!needsPayload) write()
          else
            readIdb(s.payloads.get(incomingCode.id), fail, (value) => {
              if (value === undefined)
                s.payloads.add(incomingCode, incomingCode.id)
              else {
                const stored = notesPayloadSchema.safeParse(value)
                if (
                  !stored.success ||
                  stored.data.kind !== 'submitted-code' ||
                  stored.data.id !== incomingCode.id ||
                  stored.data.body !== incomingCode.body ||
                  stored.data.byteLength !== incomingCode.byteLength ||
                  stored.data.sha256 !== incomingCode.sha256
                ) {
                  finish(identityConflict)
                  return
                }
              }
              write()
            })
        },
        fail,
      )
    })
  }

  return {
    async reconcileVerifiedSubmission(
      input: SubmissionUpsert,
      code: PreparedCode,
      ids: Pick<Key, 'provisionalSubmissionId' | 'canonicalSubmissionId'>,
    ): Promise<SubmissionUpsertResult> {
      if (input.externalSubmissionId === null) return identityConflict
      const result = await reconcile({
        type: 'verified',
        delivery: {
          key: { ...ids, scope: input.scope, problemSlug: input.problemSlug },
          proof: {
            ...ids,
            attemptId: input.attemptId,
            externalSubmissionId: input.externalSubmissionId,
          },
          input,
          code,
        },
      })
      if (result.status === 'resolved')
        return {
          status: 'saved',
          changed: true,
          submissionId: result.canonicalSubmissionId,
        }
      return result.status === 'stale-scope' ? staleScope : identityConflict
    },
    async resolveSubmissionIdentity(raw: ResolveSubmissionIdentityCommand) {
      const command = resolveSubmissionIdentityCommandSchema.parse(raw)
      const commandDigest = await hash(
        new TextEncoder().encode(JSON.stringify(command)),
      )
      return reconcile({ type: 'reviewed', command, commandDigest })
    },
    listSubmissionIdentityConflicts(problemSlug: string) {
      submissionRecordSchema.shape.problemSlug.parse(problemSlug)
      return transaction<ListSubmissionIdentityConflictsResult>(
        'readonly',
        (s, head, finish, fail) => {
          readActiveSubmissionScope(
            s.problemScopes,
            head,
            problemSlug,
            (scope) => {
              const result: ListSubmissionIdentityConflictsResult = {
                scope,
                conflicts: [],
              }
              if (!scope) {
                finish(result)
                return
              }
              const prefix = proofPrefix(scope, problemSlug)
              const request = s.records.openCursor(
                IDBKeyRange.bound(prefix, [...prefix, []]),
              )
              readIdb(request, fail, (value) => {
                const cursor = value as IDBCursorWithValue | null
                if (!cursor) {
                  finish(result)
                  return
                }
                const proof = proofSchema.parse(cursor.value)
                readPair(
                  s,
                  head.archiveGeneration,
                  problemSlug,
                  proof,
                  (pair) => {
                    if (pair)
                      result.conflicts.push({
                        canonicalSubmissionId: proof.canonicalSubmissionId,
                        provisionalSubmissionId: proof.provisionalSubmissionId,
                        externalSubmissionId: proof.externalSubmissionId,
                        canonical: metadata(pair.canonical),
                        provisional: metadata(pair.provisional),
                      })
                    cursor.continue()
                  },
                  fail,
                )
              })
            },
            fail,
          )
        },
      )
    },
  }
}
