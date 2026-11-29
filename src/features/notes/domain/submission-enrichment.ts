import { z } from 'zod'
import {
  notesScopeSchema,
  submissionDiagnosticsSchema,
  submissionRecordSchema,
  type NotesPayload,
  type SubmissionRecord,
} from './notes-records'
import {
  externalSubmissionIdSchema,
  observedAttemptIdSchema,
  submissionHostSchema,
} from './submission-identity'

const fields = submissionRecordSchema.shape
const codeSnapshotSchema = z.discriminatedUnion('completeness', [
  z.strictObject({ completeness: z.literal('complete'), body: z.string() }),
  z.strictObject({ completeness: z.literal('partial') }),
  z.strictObject({
    completeness: z.literal('missing'),
    reason: z.literal('oversized').optional(),
  }),
])
const diagnosticKeys = submissionDiagnosticsSchema.keyof().options
const captureDiagnosticsSchema = z.partialRecord(
  submissionDiagnosticsSchema.keyof(),
  z.string().nullable(),
)

export const submissionUpsertSchema = z.strictObject({
  problemSlug: fields.problemSlug,
  scope: notesScopeSchema,
  host: submissionHostSchema,
  attemptId: observedAttemptIdSchema,
  externalSubmissionId: externalSubmissionIdSchema.nullable(),
  submittedAt: fields.submittedAt,
  status: fields.status,
  statusText: fields.statusText,
  language: fields.language,
  code: codeSnapshotSchema,
  diagnostics: captureDiagnosticsSchema.optional(),
})
export type SubmissionUpsert = z.infer<typeof submissionUpsertSchema>
export type SubmissionUpsertResult =
  | { status: 'saved'; submissionId: string; changed: boolean }
  | { status: 'stale-scope' }
  | { status: 'identity-conflict' }

type Completeness = SubmissionRecord['completeness']
type UnavailableReason = NonNullable<SubmissionRecord['codeUnavailableReason']>
type SubmittedCodePayload = Extract<NotesPayload, { kind: 'submitted-code' }>
type PreparedSubmissionCode =
  | {
      completeness: 'complete'
      payload: SubmittedCodePayload
      unavailableReason?: never
    }
  | {
      completeness: 'partial' | 'missing'
      payload: null
      unavailableReason: UnavailableReason
    }

const completenessRank: Record<Completeness, number> = {
  missing: 0,
  partial: 1,
  complete: 2,
}

export function preferCompleteSnapshot<
  Current extends { completeness: Completeness },
  Incoming extends { completeness: Completeness },
>(current: Current, incoming: Incoming): Current | Incoming {
  return completenessRank[incoming.completeness] >
    completenessRank[current.completeness]
    ? incoming
    : current
}

// Bound a single retained source independently of AI's smaller request limit.
export const archiveCodeByteLimit = 256 * 1024

export async function prepareSubmissionCode(
  code: SubmissionUpsert['code'],
): Promise<PreparedSubmissionCode> {
  if (code.completeness !== 'complete')
    return {
      completeness: code.completeness,
      payload: null,
      unavailableReason:
        code.completeness === 'missing'
          ? (code.reason ?? 'missing')
          : 'partial',
    }
  const missing = {
    completeness: 'missing',
    payload: null,
    unavailableReason: 'oversized',
  } as const
  if (code.body.length > archiveCodeByteLimit) return missing
  const bytes = new TextEncoder().encode(code.body)
  if (bytes.byteLength > archiveCodeByteLimit) return missing
  const sha256 = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('')
  return {
    completeness: 'complete',
    payload: {
      kind: 'submitted-code',
      id: 'submitted-code:' + sha256,
      sha256,
      byteLength: bytes.byteLength,
      body: code.body,
    },
  }
}

export function nextSubmissionCodeUnavailableReason(
  current: Pick<
    SubmissionRecord,
    'completeness' | 'codeUnavailableReason'
  > | null,
  incoming: PreparedSubmissionCode,
  nextCompleteness: Completeness,
): UnavailableReason | undefined {
  if (nextCompleteness === 'complete') return undefined
  if (
    incoming.unavailableReason === 'oversized' ||
    current?.codeUnavailableReason === 'oversized'
  )
    return 'oversized'
  // An ordinary replay of a legacy incomplete row must not create a write.
  return current?.completeness === nextCompleteness
    ? current.codeUnavailableReason
    : nextCompleteness
}

export function prepareSubmissionDiagnostics(
  capture: SubmissionUpsert['diagnostics'],
  existing?: Pick<SubmissionRecord, 'diagnostics' | 'omittedDiagnostics'>,
): Pick<SubmissionRecord, 'diagnostics' | 'omittedDiagnostics'> {
  const omitted = new Set(existing?.omittedDiagnostics)
  const diagnostics = {} as SubmissionRecord['diagnostics']
  for (const field of diagnosticKeys) {
    const current = existing?.diagnostics[field] ?? null
    const incoming = capture?.[field] ?? null
    const result = submissionDiagnosticsSchema.shape[field].safeParse(incoming)
    diagnostics[field] = current ?? (result.success ? result.data : null)
    if (diagnostics[field] !== null) omitted.delete(field)
    else if (!result.success) omitted.add(field)
  }
  return { diagnostics, omittedDiagnostics: [...omitted] }
}

type SubmissionOutcome = Pick<
  SubmissionRecord,
  'status' | 'statusText' | 'language' | 'diagnostics' | 'omittedDiagnostics'
>

export function mergeSubmissionOutcome(
  current: SubmissionRecord | null,
  incoming: SubmissionUpsert,
): SubmissionOutcome | null {
  if (!current)
    return {
      status: incoming.status,
      statusText: incoming.statusText,
      language: incoming.language,
      ...prepareSubmissionDiagnostics(incoming.diagnostics),
    }

  const incomingVerified = incoming.externalSubmissionId !== null
  const currentVerified = current.externalSubmissionId !== null
  if (currentVerified && !incomingVerified) return current

  const contradictsStatus =
    current.status !== 'unknown' &&
    incoming.status !== 'unknown' &&
    current.status !== incoming.status
  if (currentVerified && incomingVerified) {
    const contradictsLanguage =
      current.language !== null &&
      incoming.language !== null &&
      current.language !== incoming.language
    const diagnostics = prepareSubmissionDiagnostics(
      incoming.diagnostics,
    ).diagnostics
    const contradictsDiagnostics = diagnosticKeys.some((key) => {
      const oldValue = current.diagnostics[key]
      const newValue = diagnostics[key]
      return oldValue !== null && newValue !== null && oldValue !== newValue
    })
    if (contradictsStatus || contradictsLanguage || contradictsDiagnostics)
      return null
  }

  const promotion = incomingVerified && !currentVerified
  const status =
    incoming.status !== 'unknown' && (promotion || current.status === 'unknown')
      ? incoming.status
      : current.status
  const incomingStatusText =
    incoming.status === status ? incoming.statusText : ''
  const currentStatusText = current.status === status ? current.statusText : ''
  return {
    status,
    statusText: promotion
      ? incomingStatusText || currentStatusText
      : currentStatusText || incomingStatusText,
    language: promotion
      ? (incoming.language ?? current.language)
      : (current.language ?? incoming.language),
    // A verified outcome supersedes the DOM diagnostic set as a whole.
    ...prepareSubmissionDiagnostics(
      contradictsStatus && !promotion ? undefined : incoming.diagnostics,
      promotion ? undefined : current,
    ),
  }
}
