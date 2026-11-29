import { z } from 'zod'
import { isCodeFeedbackConsistent } from '@/features/leetcode-review-assistant/domain/code-analysis-consistency'
import { isCodeImplementationConsistent } from '@/features/leetcode-review-assistant/domain/code-implementation-schema'
import { readReadyArchive } from '@/platform/db/local-root-validation'
import {
  localHeadSchema,
  type LocalHead,
  type LocalIdbStore,
  type LocalStores,
} from '@/platform/db/local-store-types'
import { nextDataHead } from '@/platform/db/snapshot-idb'
import {
  assessmentAttachmentSchema,
  assessmentPublicationIdentitySchema,
  implementationAttachmentSchema,
  type AssessmentAttachment,
  type AssessmentAttachmentResult,
  type AssessmentPublicationIdentity,
  type AssessmentPublicationResult,
  type ImplementationAttachment,
  type ReadyImplementation,
} from '../domain/assessment-publication'
import {
  assessmentRecordSchema,
  notesPayloadSchema,
  notesScopeSchema,
  submissionRecordSchema,
  type AssessmentRecord,
  type NotesPayload,
} from '../domain/notes-records'
import { verifyArchivePayload } from '../domain/archive-payload-integrity'
import { resolveStoredSubmissionId } from './notes-submission-redirects'

const storeNames = [
  'records',
  'problemScopes',
  'submissions',
  'analysisReports',
  'payloads',
] as const
type Stores = LocalStores<(typeof storeNames)[number]>
type PublicationBody =
  | (AssessmentAttachment & { kind: 'assessment' })
  | (ImplementationAttachment & {
      kind: 'implementation'
      report: ReadyImplementation
    })
type ReportPayload = Exclude<NotesPayload, { kind: 'submitted-code' }>
const digestSchema = z.string().regex(/^[a-f0-9]{64}$/)
const receiptSchema = assessmentPublicationIdentitySchema
  .omit({ scope: true, operationId: true })
  .extend({
    generatedAt: assessmentRecordSchema.shape.generatedAt,
    providerMetadata: assessmentRecordSchema.shape.providerMetadata,
    feedbackPayloadId: assessmentRecordSchema.shape.feedbackPayloadId,
    payloadId: assessmentRecordSchema.shape.feedbackPayloadId,
    payloadSha256: digestSchema,
    byteLength: z.number().int().positive(),
    commandDigest: digestSchema,
  })
type Receipt = z.infer<typeof receiptSchema>
const staleScope = { status: 'stale-scope' } as const
const identityConflict = { status: 'identity-conflict' } as const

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

function receiptKey(input: AssessmentPublicationIdentity): IDBValidKey {
  return [
    'notes-assessment-command',
    input.scope.datasetToken,
    input.scope.problemToken,
    input.operationId,
  ]
}

function matchesIdentity(
  receipt: Receipt,
  input: AssessmentPublicationIdentity,
) {
  return (
    receipt.kind === input.kind &&
    receipt.problemSlug === input.problemSlug &&
    receipt.submissionId === input.submissionId &&
    receipt.assessmentId === input.assessmentId
  )
}

async function hash(text: string) {
  const bytes = new TextEncoder().encode(text)
  const sha256 = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('')
  return { sha256, byteLength: bytes.byteLength }
}

function commandFingerprint(
  input: AssessmentPublicationIdentity,
  receipt: Pick<
    Receipt,
    'generatedAt' | 'providerMetadata' | 'feedbackPayloadId' | 'payloadId'
  >,
) {
  // Parsed schemas fix field order. Bind the artifact by its content digest
  // rather than writing private report content into a second store.
  return hash(
    JSON.stringify([
      input.kind,
      input.problemSlug,
      input.scope.datasetToken,
      input.scope.problemToken,
      input.submissionId,
      input.assessmentId,
      input.operationId,
      receipt.generatedAt,
      receipt.providerMetadata,
      receipt.feedbackPayloadId,
      receipt.payloadId,
    ]),
  )
}

function matchesAssessment(
  row: AssessmentRecord | null,
  receipt: Receipt,
  input: AssessmentPublicationIdentity,
  resolvedSubmissionId: string,
) {
  if (
    !row ||
    row.id !== receipt.assessmentId ||
    row.submissionId !== resolvedSubmissionId ||
    row.problemSlug !== receipt.problemSlug ||
    row.feedbackPayloadId !== receipt.feedbackPayloadId
  )
    return false
  return input.kind === 'assessment'
    ? row.requestId === input.operationId &&
        row.feedbackPayloadId === receipt.payloadId &&
        row.generatedAt === receipt.generatedAt &&
        JSON.stringify(row.providerMetadata) ===
          JSON.stringify(receipt.providerMetadata)
    : row.implementationPayloadId === receipt.payloadId
}

function readReport(value: unknown, receipt: Receipt) {
  const parsed = notesPayloadSchema.safeParse(value)
  if (!parsed.success) return null
  const report = parsed.data
  if (
    report.kind !==
      (receipt.kind === 'assessment' ? 'feedback-v1' : 'implementation-v1') ||
    report.id !== receipt.payloadId ||
    report.sha256 !== receipt.payloadSha256 ||
    report.byteLength !== receipt.byteLength
  )
    return null
  // Integrity uses the raw persisted serialization, including property order.
  return { report, json: JSON.stringify((value as ReportPayload).body) }
}

function nextAssessment(
  input: PublicationBody,
  current: AssessmentRecord | null,
  payloadId: string,
  resolvedSubmissionId: string,
): AssessmentRecord | null {
  if (input.kind === 'assessment') {
    if (current) return null
    return {
      id: input.assessmentId,
      problemSlug: input.problemSlug,
      submissionId: resolvedSubmissionId,
      requestId: input.operationId,
      generatedAt: input.generatedAt,
      feedbackSchemaVersion: 1,
      feedbackPayloadId: payloadId,
      providerMetadata: input.providerMetadata,
      implementationPayloadId: null,
    }
  }
  if (
    !current ||
    current.problemSlug !== input.problemSlug ||
    current.submissionId !== resolvedSubmissionId ||
    current.feedbackPayloadId !== input.feedbackPayloadId ||
    current.implementationPayloadId !== null
  )
    return null
  return { ...current, implementationPayloadId: payloadId }
}

export function createNotesAssessmentRepository(
  local: LocalIdbStore,
  now: () => Date = () => new Date(),
) {
  function withScope<T>(
    input: AssessmentPublicationIdentity,
    mode: 'readonly' | 'readwrite',
    work: (
      stores: Stores,
      head: LocalHead,
      finish: (result: T | typeof staleScope) => void,
      fail: (error: unknown) => void,
    ) => void,
  ): Promise<T | typeof staleScope> {
    return local.transact<T | typeof staleScope, (typeof storeNames)[number]>(
      storeNames,
      mode,
      (stores, finish, fail) => {
        onRead(stores.records.get('active'), fail, (value) => {
          const head = localHeadSchema.parse(value)
          if (head.datasetToken !== input.scope.datasetToken) {
            finish(staleScope)
            return
          }
          const generation = head.archiveGeneration
          readReadyArchive(
            stores.records,
            generation,
            () => {
              onRead(
                stores.problemScopes.get([generation, input.problemSlug]),
                fail,
                (value) => {
                  if (value === undefined) {
                    finish(staleScope)
                    return
                  }
                  const scope = notesScopeSchema.parse(value)
                  if (
                    scope.datasetToken !== head.datasetToken ||
                    scope.problemToken !== input.scope.problemToken
                  )
                    finish(staleScope)
                  else work(stores, head, finish, fail)
                },
              )
            },
            fail,
          )
        })
      },
    )
  }

  async function attach(
    input: PublicationBody,
  ): Promise<AssessmentAttachmentResult> {
    let verifiedFeedbackBytes: string | null = null
    if (input.kind === 'implementation') {
      const raw = await local.transact<unknown, 'payloads'>(
        ['payloads'],
        'readonly',
        (s, done, fail) => {
          onRead(s.payloads.get(input.feedbackPayloadId), fail, done)
        },
      )
      try {
        await verifyArchivePayload(raw, input.feedbackPayloadId, 'feedback-v1')
        verifiedFeedbackBytes = JSON.stringify(raw)
      } catch {
        // Keep scope checks authoritative even when the original body is gone.
      }
    }
    const reportJson = JSON.stringify(input.report)
    const fingerprint = await hash(reportJson)
    const kind =
      input.kind === 'assessment' ? 'feedback-v1' : 'implementation-v1'
    const payloadId = kind + ':' + fingerprint.sha256
    const payload: ReportPayload =
      input.kind === 'assessment'
        ? {
            ...fingerprint,
            id: payloadId,
            kind: 'feedback-v1',
            body: input.report,
          }
        : {
            ...fingerprint,
            id: payloadId,
            kind: 'implementation-v1',
            body: input.report,
          }
    const projection = {
      generatedAt: input.generatedAt,
      providerMetadata: input.providerMetadata,
      feedbackPayloadId:
        input.kind === 'assessment' ? payloadId : input.feedbackPayloadId,
      payloadId,
    }
    const receipt: Receipt = {
      ...projection,
      problemSlug: input.problemSlug,
      submissionId: input.submissionId,
      assessmentId: input.assessmentId,
      kind: input.kind,
      payloadSha256: fingerprint.sha256,
      byteLength: fingerprint.byteLength,
      commandDigest: (await commandFingerprint(input, projection)).sha256,
    }
    return withScope<AssessmentAttachmentResult>(
      input,
      'readwrite',
      (s, head, done, fail) => {
        const generation = head.archiveGeneration
        const key = [generation, input.assessmentId]
        const ack = receiptKey(input)
        const saved = (changed: boolean) =>
          done({ status: 'saved', assessmentId: input.assessmentId, changed })
        resolveStoredSubmissionId(
          s.records,
          input.scope,
          input.problemSlug,
          input.submissionId,
          (resolvedSubmissionId) => {
            onRead(
              s.submissions.get([generation, resolvedSubmissionId]),
              fail,
              (value) => {
                const submission = submissionRecordSchema
                  .strip()
                  .safeParse(value)
                if (
                  !submission.success ||
                  submission.data.id !== resolvedSubmissionId ||
                  submission.data.problemSlug !== input.problemSlug ||
                  submission.data.completeness !== 'complete' ||
                  submission.data.codePayloadId === null ||
                  (input.kind === 'implementation' &&
                    !isCodeImplementationConsistent(
                      input.report,
                      submission.data.language ?? '',
                    ))
                ) {
                  done(identityConflict)
                  return
                }
                onRead(s.analysisReports.get(key), fail, (value) => {
                  const current =
                    value === undefined
                      ? null
                      : assessmentRecordSchema.strip().parse(value)
                  function writeOrReplay() {
                    onRead(s.records.get(ack), fail, (value) => {
                      if (value !== undefined) {
                        const previous = receiptSchema.parse(value)
                        if (
                          !matchesIdentity(previous, input) ||
                          previous.commandDigest !== receipt.commandDigest ||
                          !matchesAssessment(
                            current,
                            previous,
                            input,
                            resolvedSubmissionId,
                          )
                        ) {
                          done(identityConflict)
                          return
                        }
                        onRead(
                          s.payloads.get(previous.payloadId),
                          fail,
                          (body) => {
                            if (readReport(body, previous)?.json !== reportJson)
                              done(identityConflict)
                            else saved(false)
                          },
                        )
                        return
                      }
                      const next = nextAssessment(
                        input,
                        current,
                        payloadId,
                        resolvedSubmissionId,
                      )
                      if (!next) {
                        done(identityConflict)
                        return
                      }
                      const write = () =>
                        onRead(s.payloads.get(payloadId), fail, (value) => {
                          if (value === undefined)
                            s.payloads.add(payload, payloadId)
                          else if (
                            readReport(value, receipt)?.json !== reportJson
                          ) {
                            done(identityConflict)
                            return
                          }
                          const newHead = nextDataHead(head, now())
                          s.analysisReports.put(
                            { ...next, archiveGeneration: generation },
                            key,
                          )
                          s.records.add(receipt, ack)
                          s.records.put(newHead, 'active')
                          s.records.add(
                            {
                              problemSlug: input.problemSlug,
                              tags: ['notes', 'submissions', 'sync'],
                            },
                            [
                              'notes-outbox',
                              input.scope.datasetToken,
                              input.scope.problemToken,
                              'assessment-publication',
                              input.operationId,
                            ],
                          )
                          saved(true)
                        })
                      write()
                    })
                  }
                  if (input.kind === 'assessment') writeOrReplay()
                  else if (verifiedFeedbackBytes === null)
                    done(identityConflict)
                  else
                    onRead(
                      s.payloads.get(input.feedbackPayloadId),
                      fail,
                      (value) => {
                        if (JSON.stringify(value) === verifiedFeedbackBytes)
                          writeOrReplay()
                        else done(identityConflict)
                      },
                    )
                })
              },
            )
          },
          fail,
        )
      },
    )
  }

  return {
    attachAssessment(
      input: AssessmentAttachment,
    ): Promise<AssessmentAttachmentResult> {
      const parsed = assessmentAttachmentSchema.parse(input)
      if (!isCodeFeedbackConsistent(parsed.report))
        return Promise.resolve(identityConflict)
      return attach({ ...parsed, kind: 'assessment' })
    },
    attachImplementation(
      input: ImplementationAttachment,
    ): Promise<AssessmentAttachmentResult> {
      const parsed = implementationAttachmentSchema.parse(input)
      if (parsed.report.status === 'unavailable')
        return Promise.resolve({ status: 'unavailable' })
      return attach({
        ...parsed,
        kind: 'implementation',
        report: parsed.report,
      })
    },
    async readAssessmentPublication(
      input: AssessmentPublicationIdentity,
    ): Promise<AssessmentPublicationResult> {
      input = assessmentPublicationIdentitySchema.parse(input)
      const snapshot = await withScope<
        | null
        | typeof identityConflict
        | {
            receipt: Receipt
            artifact: unknown
            feedback: unknown
          }
      >(input, 'readonly', (s, head, done, fail) => {
        onRead(s.records.get(receiptKey(input)), fail, (value) => {
          if (value === undefined) {
            done(null)
            return
          }
          const receipt = receiptSchema.parse(value)
          if (!matchesIdentity(receipt, input)) {
            done(identityConflict)
            return
          }
          const generation = head.archiveGeneration
          resolveStoredSubmissionId(
            s.records,
            input.scope,
            input.problemSlug,
            input.submissionId,
            (resolvedSubmissionId) => {
              onRead(
                s.analysisReports.get([generation, input.assessmentId]),
                fail,
                (value) => {
                  const row =
                    value === undefined
                      ? null
                      : assessmentRecordSchema.strip().parse(value)
                  if (
                    !matchesAssessment(
                      row,
                      receipt,
                      input,
                      resolvedSubmissionId,
                    )
                  ) {
                    done(identityConflict)
                    return
                  }
                  onRead(
                    s.submissions.get([generation, resolvedSubmissionId]),
                    fail,
                    (value) => {
                      const row = submissionRecordSchema
                        .strip()
                        .safeParse(value)
                      if (
                        !row.success ||
                        row.data.id !== resolvedSubmissionId ||
                        row.data.problemSlug !== input.problemSlug ||
                        row.data.completeness !== 'complete' ||
                        row.data.codePayloadId === null
                      ) {
                        done(identityConflict)
                        return
                      }
                      onRead(
                        s.payloads.get(receipt.payloadId),
                        fail,
                        (artifact) => {
                          if (receipt.kind === 'assessment')
                            done({ receipt, artifact, feedback: null })
                          else
                            onRead(
                              s.payloads.get(receipt.feedbackPayloadId),
                              fail,
                              (feedback) => {
                                done({ receipt, artifact, feedback })
                              },
                            )
                        },
                      )
                    },
                  )
                },
              )
            },
            fail,
          )
        })
      })
      if (!snapshot || 'status' in snapshot) return snapshot
      const { receipt } = snapshot
      const kind =
        receipt.kind === 'assessment' ? 'feedback-v1' : 'implementation-v1'
      const proof = await Promise.all([
        verifyArchivePayload(snapshot.artifact, receipt.payloadId, kind),
        commandFingerprint(input, receipt),
        receipt.kind === 'implementation'
          ? verifyArchivePayload(
              snapshot.feedback,
              receipt.feedbackPayloadId,
              'feedback-v1',
            )
          : null,
      ]).catch(() => null)
      if (!proof) return identityConflict
      const [artifact, command] = proof
      if (
        artifact.sha256 !== receipt.payloadSha256 ||
        artifact.byteLength !== receipt.byteLength ||
        command.sha256 !== receipt.commandDigest
      )
        return identityConflict
      const base = {
        status: 'saved' as const,
        assessmentId: receipt.assessmentId,
        generatedAt: receipt.generatedAt,
        providerMetadata: receipt.providerMetadata,
      }
      if (artifact.kind === 'feedback-v1')
        return { ...base, kind: 'assessment', report: artifact.body }
      if (
        artifact.kind === 'implementation-v1' &&
        artifact.body.status === 'ready'
      )
        return { ...base, kind: 'implementation', report: artifact.body }
      return identityConflict
    },
  }
}
