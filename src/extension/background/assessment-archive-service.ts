import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import { z } from 'zod'
import {
  assessmentArchiveArtifactSchema,
  assessmentArchiveSourceSchema,
  retryAssessmentPublicationRequestSchema,
  type ArchivePublication,
  type AssessmentArchiveArtifact,
  type AssessmentArchiveSource,
  type RetryAssessmentPublicationRequest,
} from '@/features/leetcode-review-assistant/api/assessment-archive-contracts'
import type { AnalyzeLeetCodeSubmissionRequest } from '@/features/leetcode-review-assistant/api/code-analysis-contracts'
import type { GenerateLeetCodeImplementationRequest } from '@/features/leetcode-review-assistant/api/code-implementation-contracts'
import {
  codeFeedbackSchema,
  type CodeFeedbackReport,
} from '@/features/leetcode-review-assistant/domain/code-feedback-schema'
import type {
  AssessmentAttachment,
  AssessmentAttachmentResult,
  AssessmentPublicationIdentity,
  AssessmentPublicationResult,
  ImplementationAttachment,
} from '@/features/notes/domain/assessment-publication'
import {
  notesScopeSchema,
  type AssessmentRecord,
  type NotesScope,
  type SubmissionRecord,
} from '@/features/notes/domain/notes-records'
import type { LocalIdbStore } from '@/platform/db/local-store-types'
import type { NotesEditOwner } from './notes-edit-scopes'

const id = z.string().min(1).max(160).regex(/\S/)
const digestSchema = z.string().regex(/^[a-f0-9]{64}$/)
const kindSchema = z.enum(['assessment', 'implementation'])
const ownerSchema = z.strictObject({
  tabId: z.number().int().nonnegative(),
  documentId: z.string().min(1),
  host: z.enum(['leetcode.com', 'www.leetcode.com']),
})
const storedReceiptSchema = z.strictObject({
  kind: kindSchema,
  operationId: id,
  assessmentId: id,
  receiptToken: z.uuid(),
  owner: ownerSchema,
  source: assessmentArchiveSourceSchema,
  problemSlug: z.string().min(1),
  scope: notesScopeSchema,
  requestDigest: digestSchema,
  // An opaque comparison stamp supplied from trusted, non-secret configuration.
  configStamp: z.string().min(1).max(1024),
  feedbackPayloadId: id.nullable(),
  proof: z
    .strictObject({ digest: digestSchema, generatedAt: utcIsoDatetimeSchema })
    .nullable(),
})
type StoredReceipt = z.infer<typeof storedReceiptSchema>

export type AssessmentArchiveOperation = Pick<
  StoredReceipt,
  'kind' | 'operationId' | 'assessmentId' | 'receiptToken'
>

type Input = { owner: NotesEditOwner; source: AssessmentArchiveSource }
export type AssessmentArchiveIssueInput =
  | (Input & { kind: 'assessment'; request: AnalyzeLeetCodeSubmissionRequest })
  | (Input & {
      kind: 'implementation'
      assessmentId: string
      request: GenerateLeetCodeImplementationRequest
    })
type Replay =
  | {
      status: 'replayed'
      artifact: AssessmentArchiveArtifact
      archive: Extract<ArchivePublication, { status: 'saved' }>
    }
  | {
      status: 'blocked'
      archive: Exclude<ArchivePublication, { status: 'saved' }>
    }

export type AssessmentArchiveIssueResult =
  | { status: 'issued'; operation: AssessmentArchiveOperation }
  | { status: 'unavailable'; archive: ArchivePublication }
  | Replay

type ReceiptStore = Pick<LocalIdbStore, 'readRecord' | 'writeTechnicalRecord'>
export interface AssessmentArchiveDependencies {
  getLocal(): ReceiptStore | Promise<ReceiptStore>
  runMutation<T>(work: () => Promise<T>): Promise<T>
  readLease(
    owner: NotesEditOwner,
    captureLeaseId: string,
  ): Promise<{
    attemptId: string
    problemSlug: string
    scope: NotesScope
    verifiedExternalSubmissionId: string | null
  }>
  readScope(problemSlug: string): Promise<NotesScope | null>
  readSubmission(
    problemSlug: string,
    submissionId: string,
  ): Promise<{
    code: string | null
    submission: Pick<
      SubmissionRecord,
      | 'id'
      | 'problemSlug'
      | 'observedAttemptIds'
      | 'externalSubmissionId'
      | 'status'
      | 'language'
      | 'completeness'
    >
  } | null>
  readAssessment(
    problemSlug: string,
    assessmentId: string,
  ): Promise<{
    assessment: Pick<
      AssessmentRecord,
      'id' | 'problemSlug' | 'submissionId' | 'requestId' | 'feedbackPayloadId'
    >
    feedback: CodeFeedbackReport
  } | null>
  readConfigStamp(): Promise<string | null>
  attachAssessment(
    input: AssessmentAttachment,
  ): Promise<AssessmentAttachmentResult>
  attachImplementation(
    input: ImplementationAttachment,
  ): Promise<AssessmentAttachmentResult>
  readAssessmentPublication(
    input: AssessmentPublicationIdentity,
  ): Promise<AssessmentPublicationResult>
  afterSaved?(problemSlug: string): Promise<unknown>
  now?: () => Date
}

const receiptKey = (kind: StoredReceipt['kind'], id: string) => [
  'notes-assessment-operation',
  kind,
  id,
]
const unsaved = { status: 'unsaved' } as const

function sameOwner(left: NotesEditOwner, right: NotesEditOwner) {
  return (
    left.tabId === right.tabId &&
    left.documentId === right.documentId &&
    left.host === right.host
  )
}

function sameScope(left: NotesScope | null, right: NotesScope) {
  return (
    left?.datasetToken === right.datasetToken &&
    left.problemToken === right.problemToken
  )
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value))
    return '[' + value.map(canonicalJson).join(',') + ']'
  if (value !== null && typeof value === 'object') {
    const record = value as Record<string, unknown>
    return (
      '{' +
      Object.keys(record)
        .sort()
        .filter((key) => record[key] !== undefined)
        .map((key) => JSON.stringify(key) + ':' + canonicalJson(record[key]))
        .join(',') +
      '}'
    )
  }
  return JSON.stringify(value) ?? 'null'
}

async function digest(value: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalJson(value))
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('')
}

export function assessmentArchiveRequestDigest(
  request:
    | AnalyzeLeetCodeSubmissionRequest
    | GenerateLeetCodeImplementationRequest,
) {
  return digest(request)
}

function attachmentSource(
  receipt: StoredReceipt,
): Omit<AssessmentPublicationIdentity, 'kind'> {
  return {
    operationId: receipt.operationId,
    assessmentId: receipt.assessmentId,
    problemSlug: receipt.problemSlug,
    scope: receipt.scope,
    submissionId: receipt.source.archiveSubmissionId,
  }
}

function savedPublication(receipt: StoredReceipt) {
  return { status: 'saved', assessmentId: receipt.assessmentId } as const
}

function stalePublication(receipt: StoredReceipt) {
  return { status: 'stale-scope', assessmentId: receipt.assessmentId } as const
}

function unsavedPublication(
  receipt: AssessmentArchiveOperation,
  canRetry = false,
) {
  return {
    ...unsaved,
    assessmentId: receipt.assessmentId,
    ...(canRetry && {
      retry: {
        operationId: receipt.operationId,
        receiptToken: receipt.receiptToken,
      },
    }),
  }
}

function publicOperation(receipt: StoredReceipt): AssessmentArchiveOperation {
  const { kind, operationId, assessmentId, receiptToken } = receipt
  return { kind, operationId, assessmentId, receiptToken }
}

function isReadyArtifact(artifact: AssessmentArchiveArtifact) {
  return artifact.kind === 'assessment' || artifact.report.status === 'ready'
}

async function readReceipt(
  local: ReceiptStore,
  kind: StoredReceipt['kind'],
  operationId: string,
) {
  const raw = await local.readRecord(receiptKey(kind, operationId))
  return raw === undefined ? null : storedReceiptSchema.parse(raw)
}

async function saveReceipt(local: ReceiptStore, receipt: StoredReceipt) {
  const key = receiptKey(receipt.kind, receipt.operationId)
  // A lost reply can follow a durable write. Verify the exact technical receipt
  // in both cases before exposing a retry or starting a provider operation.
  await local.writeTechnicalRecord(key, receipt).catch(() => {})
  const stored = await readReceipt(local, receipt.kind, receipt.operationId)
  return stored !== null && canonicalJson(stored) === canonicalJson(receipt)
}

export function createAssessmentArchiveService(
  deps: AssessmentArchiveDependencies,
) {
  async function replay(receipt: StoredReceipt): Promise<Replay> {
    if (!sameScope(await deps.readScope(receipt.problemSlug), receipt.scope))
      return { status: 'blocked', archive: stalePublication(receipt) }
    const saved = await deps.readAssessmentPublication({
      kind: receipt.kind,
      ...attachmentSource(receipt),
    })
    if (saved?.status === 'stale-scope')
      return { status: 'blocked', archive: stalePublication(receipt) }
    if (
      saved?.status !== 'saved' ||
      saved.assessmentId !== receipt.assessmentId ||
      saved.kind !== receipt.kind ||
      !receipt.proof ||
      saved.generatedAt !== receipt.proof.generatedAt
    )
      return { status: 'blocked', archive: unsavedPublication(receipt) }
    const artifact = assessmentArchiveArtifactSchema.parse({
      kind: saved.kind,
      report: saved.report,
      providerMetadata: saved.providerMetadata,
    })
    if (
      !isReadyArtifact(artifact) ||
      (await digest(artifact)) !== receipt.proof.digest
    )
      return { status: 'blocked', archive: unsavedPublication(receipt) }
    return { status: 'replayed', artifact, archive: savedPublication(receipt) }
  }

  async function issue(
    input: AssessmentArchiveIssueInput,
    signal?: AbortSignal,
  ): Promise<AssessmentArchiveIssueResult> {
    const { owner, kind, source, request } = input
    const analysis =
      input.kind === 'assessment' ? input.request : input.request.assessment
    const operationId = request.requestId
    const requestDigest = await assessmentArchiveRequestDigest(request)
    const problemSlug = analysis.problemSlug
    // A failed read of the operation registry cannot establish a fresh ID.
    // Existing operations never re-enter provider generation on uncertainty.
    try {
      return await deps.runMutation(async () => {
        signal?.throwIfAborted()
        const local = await deps.getLocal()
        const existing = await readReceipt(local, kind, operationId)
        if (existing) {
          if (
            !sameOwner(existing.owner, owner) ||
            existing.problemSlug !== problemSlug ||
            existing.requestDigest !== requestDigest ||
            existing.source.captureLeaseId !== source.captureLeaseId ||
            existing.source.archiveSubmissionId !==
              source.archiveSubmissionId ||
            (input.kind === 'implementation' &&
              existing.assessmentId !== input.assessmentId)
          )
            return { status: 'blocked', archive: unsaved }
          return replay(existing)
        }

        try {
          const lease = await deps.readLease(owner, source.captureLeaseId)
          const pinned = await deps.readSubmission(
            problemSlug,
            source.archiveSubmissionId,
          )
          if (
            lease.problemSlug !== problemSlug ||
            lease.attemptId !== analysis.attemptId ||
            lease.verifiedExternalSubmissionId !== analysis.submissionId ||
            !sameScope(await deps.readScope(problemSlug), lease.scope) ||
            !pinned ||
            pinned.submission.problemSlug !== problemSlug ||
            !pinned.submission.observedAttemptIds.includes(
              analysis.attemptId,
            ) ||
            pinned.submission.externalSubmissionId !== analysis.submissionId ||
            pinned.submission.status !== analysis.submission.status ||
            pinned.submission.language !== analysis.submission.language ||
            pinned.submission.completeness !== 'complete' ||
            pinned.code !== analysis.submission.code
          )
            return { status: 'unavailable', archive: unsaved }

          let feedbackPayloadId: string | null = null
          if (input.kind === 'implementation') {
            const retained = await deps.readAssessment(
              problemSlug,
              input.assessmentId,
            )
            if (
              !retained ||
              retained.assessment.id !== input.assessmentId ||
              retained.assessment.problemSlug !== problemSlug ||
              retained.assessment.submissionId !== pinned.submission.id ||
              retained.assessment.requestId !==
                input.request.assessmentRequestId ||
              input.request.assessment.requestId !==
                input.request.assessmentRequestId ||
              canonicalJson(codeFeedbackSchema.parse(retained.feedback)) !==
                canonicalJson(codeFeedbackSchema.parse(input.request.feedback))
            )
              return { status: 'unavailable', archive: unsaved }
            feedbackPayloadId = retained.assessment.feedbackPayloadId
          }
          const configStamp = await deps.readConfigStamp()
          signal?.throwIfAborted()
          if (!configStamp) return { status: 'unavailable', archive: unsaved }
          const receipt = storedReceiptSchema.parse({
            kind,
            operationId,
            assessmentId:
              input.kind === 'implementation'
                ? input.assessmentId
                : crypto.randomUUID(),
            receiptToken: crypto.randomUUID(),
            owner,
            source,
            problemSlug,
            scope: lease.scope,
            configStamp,
            requestDigest,
            feedbackPayloadId,
            proof: null,
          })
          if (!(await saveReceipt(local, receipt)))
            return { status: 'unavailable', archive: unsaved }
          return { status: 'issued', operation: publicOperation(receipt) }
        } catch {
          return {
            status: signal?.aborted ? 'blocked' : 'unavailable',
            archive: unsaved,
          }
        }
      })
    } catch {
      return { status: 'blocked', archive: unsaved }
    }
  }

  async function attach(
    receipt: StoredReceipt,
    artifact: AssessmentArchiveArtifact,
    signal?: AbortSignal,
  ): Promise<ArchivePublication> {
    if (!receipt.proof || artifact.kind !== receipt.kind)
      return unsavedPublication(receipt)
    const input = {
      ...attachmentSource(receipt),
      generatedAt: receipt.proof.generatedAt,
      providerMetadata: artifact.providerMetadata,
    }
    try {
      if (!sameScope(await deps.readScope(receipt.problemSlug), receipt.scope))
        return stalePublication(receipt)
      if (
        (await deps.readConfigStamp()) !== receipt.configStamp ||
        signal?.aborted
      )
        return unsavedPublication(receipt)
      const result =
        artifact.kind === 'assessment'
          ? await deps.attachAssessment({ ...input, report: artifact.report })
          : receipt.feedbackPayloadId
            ? await deps.attachImplementation({
                ...input,
                feedbackPayloadId: receipt.feedbackPayloadId,
                report: artifact.report,
              })
            : { status: 'identity-conflict' as const }
      if (result.status === 'stale-scope') return stalePublication(receipt)
      if (
        result.status !== 'saved' ||
        result.assessmentId !== receipt.assessmentId
      )
        return unsavedPublication(receipt)
      await deps.afterSaved?.(receipt.problemSlug).catch(() => {})
      return savedPublication(receipt)
    } catch {
      const existing = await replay(receipt).catch(() => null)
      if (
        existing?.status === 'replayed' ||
        existing?.archive.status === 'stale-scope'
      )
        return existing.archive
      return unsavedPublication(receipt, !signal?.aborted)
    }
  }

  return {
    issue,
    async publish(
      operation: AssessmentArchiveOperation,
      input: AssessmentArchiveArtifact,
      signal?: AbortSignal,
    ): Promise<ArchivePublication> {
      const invalid = unsavedPublication(operation)
      const result = assessmentArchiveArtifactSchema.safeParse(input)
      if (
        !result.success ||
        result.data.kind !== operation.kind ||
        !isReadyArtifact(result.data)
      )
        return invalid
      const artifact = result.data
      const artifactDigest = await digest(artifact)
      try {
        return await deps.runMutation(async () => {
          if (signal?.aborted) return invalid
          const local = await deps.getLocal()
          const receipt = await readReceipt(
            local,
            operation.kind,
            operation.operationId,
          )
          if (
            !receipt ||
            receipt.receiptToken !== operation.receiptToken ||
            receipt.assessmentId !== operation.assessmentId
          )
            return invalid
          if (
            !sameScope(await deps.readScope(receipt.problemSlug), receipt.scope)
          )
            return stalePublication(receipt)
          if (
            (await deps.readConfigStamp()) !== receipt.configStamp ||
            signal?.aborted
          )
            return invalid
          if (receipt.proof && receipt.proof.digest !== artifactDigest)
            return invalid
          const accepted = {
            ...receipt,
            proof: receipt.proof ?? {
              digest: artifactDigest,
              generatedAt: (deps.now?.() ?? new Date()).toISOString(),
            },
          }
          if (!receipt.proof && !(await saveReceipt(local, accepted)))
            return invalid
          return attach(accepted, artifact, signal)
        })
      } catch {
        return invalid
      }
    },
    async retry(
      owner: NotesEditOwner,
      input: RetryAssessmentPublicationRequest,
    ): Promise<ArchivePublication> {
      const result = retryAssessmentPublicationRequestSchema.safeParse(input)
      if (!result.success || !isReadyArtifact(result.data.artifact))
        return unsaved
      const { artifact, operationId, receiptToken, problemSlug } = result.data
      const artifactDigest = await digest(artifact)
      // Rejection before reading the receipt leaves no decision about the
      // proof. The client keeps its retry when a temporary gate rejects it.
      return deps.runMutation(async () => {
        const receipt = await readReceipt(
          await deps.getLocal(),
          artifact.kind,
          operationId,
        )
        if (
          !receipt?.proof ||
          !sameOwner(receipt.owner, owner) ||
          receipt.receiptToken !== receiptToken ||
          receipt.problemSlug !== problemSlug ||
          receipt.proof.digest !== artifactDigest
        )
          return unsaved
        const existing = await replay(receipt).catch(() => null)
        if (!existing) return unsavedPublication(receipt, true)
        if (
          existing.status === 'replayed' ||
          existing.archive.status === 'stale-scope'
        )
          return existing.archive
        return attach(receipt, artifact)
      })
    },
  }
}
