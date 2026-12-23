import { message as uiMessage } from '@/lib/i18n'
import {
  msgAnotherAttemptAlreadyOwnsThisVerifiedSubmission,
  msgOverlappingAttemptsCouldNotBeMatchedToDistinctSubmissions,
  msgTheDOMResultDiffersFromTheVerifiedSubmission,
  msgThePollLocationDiffersFromTheOriginalClick,
  msgThePollSubmissionIDIsNotVerifiedForThis,
  msgTheResultFallsOutsideTheSubmissionCaptureWindow,
  msgTheSubmissionCaptureAttemptWasReusedWithDifferentContent,
  msgTheSubmissionCaptureLeaseExpired,
  msgTheSubmissionCaptureScopeIsStale,
  msgTheSubmissionClickIsInTheFuture,
  msgTheSubmissionObservationBelongsToADifferentProblem,
  msgTheSubmittedObservationDiffersFromTheOriginalCapture,
  msgThisAttemptIsAlreadyPinnedToADifferentSubmission,
} from '@/lib/i18n/messages'
import { z } from 'zod'
import {
  beginSubmissionCaptureInputSchema,
  captureLeaseIdSchema,
  captureTimestampSchema,
  domSubmissionCaptureResultSchema,
  normalizeSubmissionCaptureSnapshot,
  submissionCaptureAttemptSchema,
  submissionCaptureLocationSchema,
  type BeginSubmissionCaptureResult,
  type SubmissionCaptureAttempt,
  type SubmissionCaptureSnapshot,
} from '@/features/notes/api/submission-capture-contracts'
import {
  externalSubmissionIdSchema,
  observedAttemptIdSchema,
  submissionHostSchema,
} from '@/features/notes/domain/submission-identity'
import {
  notesScopeSchema,
  type NotesScope,
} from '@/features/notes/domain/notes-records'
import { parseLeetCodeProblemLocation } from '@/lib/leetcode'
import type {
  LeetCodeProblemLocation,
  LeetCodeSubmissionAttempt,
  LeetCodeSubmissionResult,
} from '@/lib/leetcode'
import type { LocalIdbStore } from '@/platform/db/local-store-types'
import { assertNotesEditOwner, type NotesEditOwner } from './notes-edit-scopes'

export const captureLeaseDurationMs = 15 * 60 * 1000
const futureClockToleranceMs = 5_000
// Match the existing fallback reader's inclusive candidate window.
const submissionOverlapSeconds = 5
const recentLeaseReadLimit = 32
const expiredBatchSize = 16

const leaseSchema = z.strictObject({
  captureLeaseId: captureLeaseIdSchema,
  owner: z.strictObject({
    tabId: z.number().int().nonnegative(),
    documentId: z.string().min(1),
    host: submissionHostSchema,
  }),
  problemSlug: z.string().min(1),
  scope: notesScopeSchema,
  attemptId: observedAttemptIdSchema,
  clickedAt: captureTimestampSchema,
  expiresAt: captureTimestampSchema,
  observationDigest: z.string().regex(/^[a-f0-9]{64}$/),
  verifiedExternalSubmissionId: externalSubmissionIdSchema.nullable(),
})
type CaptureLease = z.infer<typeof leaseSchema>
type PollObservation = {
  location: LeetCodeProblemLocation
  click: {
    location: LeetCodeProblemLocation
    clickedAt: number
    buttonText: string
  }
  attemptId: string
  submittedCodeSnapshot: SubmissionCaptureSnapshot
  submissionId?: string | undefined
}
type ApiObservation = Pick<
  LeetCodeSubmissionResult,
  'location' | 'source' | 'submissionId' | 'checkedAt'
>
const verifiedApiObservationSchema = z.strictObject({
  location: submissionCaptureLocationSchema,
  source: z.literal('api'),
  submissionId: externalSubmissionIdSchema,
  checkedAt: captureTimestampSchema,
})
const recentLeaseSchema = leaseSchema.pick({
  captureLeaseId: true,
  verifiedExternalSubmissionId: true,
})

export class SubmissionCaptureLeaseError extends Error {
  constructor(
    readonly reason:
      | 'expired'
      | 'stale-scope'
      | 'identity-conflict'
      | 'invalid-observation',
    message: string,
  ) {
    super(message)
  }
}

const leaseKey = (id: string) => ['notes-capture-lease', id]
const attemptKey = (id: string) => ['notes-capture-attempt', id]
const expiryKey = (lease: CaptureLease) => [
  'notes-capture-expiry',
  lease.expiresAt,
  lease.captureLeaseId,
]
const recentPrefix = (lease: CaptureLease) => [
  // Candidate discovery is problem-wide. Individual leases still require
  // their original Chrome document at every use.
  'notes-capture-recent',
  lease.scope.datasetToken,
  lease.scope.problemToken,
  lease.problemSlug,
]
const clickedAtSecond = (lease: CaptureLease) =>
  Math.floor(lease.clickedAt / 1000)
const recentKey = (lease: CaptureLease) => [
  ...recentPrefix(lease),
  clickedAtSecond(lease),
  lease.captureLeaseId,
]
const claimKey = (lease: CaptureLease, externalId: string) => [
  'notes-capture-external',
  lease.scope.datasetToken,
  lease.scope.problemToken,
  'leetcode.com',
  externalId,
]

function sameScope(actual: NotesScope | null, expected: NotesScope) {
  return (
    actual?.datasetToken === expected.datasetToken &&
    actual.problemToken === expected.problemToken
  )
}

function sameLocation(a: LeetCodeProblemLocation, b: LeetCodeProblemLocation) {
  return a.host === b.host && a.slug === b.slug && a.url === b.url
}

function assertProblemLocation(
  location: LeetCodeProblemLocation,
  host: string,
  slug: string,
) {
  const url = new URL(location.url)
  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    location.host !== host ||
    location.slug !== slug ||
    parseLeetCodeProblemLocation(url)?.slug !== slug
  ) {
    throw new SubmissionCaptureLeaseError(
      'invalid-observation',
      uiMessage(msgTheSubmissionObservationBelongsToADifferentProblem),
    )
  }
}

async function observationDigest(attempt: SubmissionCaptureAttempt) {
  const snapshot = normalizeSubmissionCaptureSnapshot(
    attempt.submittedCodeSnapshot,
  )
  const bytes = new TextEncoder().encode(
    JSON.stringify([
      attempt.attemptId,
      attempt.location.host,
      attempt.location.slug,
      attempt.location.url,
      attempt.clickedAt,
      attempt.submitButtonText,
      snapshot.code,
      snapshot.language,
      snapshot.source,
      snapshot.completeness,
      snapshot.capturedAt,
      snapshot.codeUnavailableReason ?? null,
    ]),
  )
  return Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('')
}

function consume<T>(
  request: IDBRequest<T>,
  fail: (error: unknown) => void,
  handle: (value: T) => void,
) {
  request.onsuccess = () => {
    try {
      handle(request.result)
    } catch (error) {
      fail(error)
    }
  }
}

function assertUnambiguous(
  records: IDBObjectStore,
  lease: CaptureLease,
  fail: (error: unknown) => void,
  done: () => void,
) {
  if (lease.verifiedExternalSubmissionId !== null) {
    done()
    return
  }
  const prefix = recentPrefix(lease)
  const second = clickedAtSecond(lease)
  const range = IDBKeyRange.bound(
    [...prefix, second - submissionOverlapSeconds],
    [...prefix, second + submissionOverlapSeconds, []],
  )
  consume(records.getAll(range, recentLeaseReadLimit), fail, (value) => {
    const recent = z.array(recentLeaseSchema).parse(value)
    if (
      recent.length === recentLeaseReadLimit ||
      recent.some(
        (other) =>
          other.captureLeaseId !== lease.captureLeaseId &&
          other.verifiedExternalSubmissionId === null,
      )
    ) {
      throw new SubmissionCaptureLeaseError(
        'identity-conflict',
        uiMessage(msgOverlappingAttemptsCouldNotBeMatchedToDistinctSubmissions),
      )
    }
    done()
  })
}

function saveRecent(records: IDBObjectStore, lease: CaptureLease) {
  records.put(
    {
      captureLeaseId: lease.captureLeaseId,
      verifiedExternalSubmissionId: lease.verifiedExternalSubmissionId,
    },
    recentKey(lease),
  )
}

/** Lease records contain only technical identity and digests, never source text. */
export function createSubmissionCaptureLeases(
  local: LocalIdbStore,
  readScope: (slug: string) => Promise<NotesScope | null>,
  now = Date.now,
) {
  function assertLive(lease: CaptureLease) {
    if (lease.expiresAt <= now())
      throw new SubmissionCaptureLeaseError(
        'expired',
        uiMessage(msgTheSubmissionCaptureLeaseExpired),
      )
  }

  async function read(owner: NotesEditOwner, id: string) {
    const raw = await local.readRecord(leaseKey(captureLeaseIdSchema.parse(id)))
    if (raw === undefined)
      throw new SubmissionCaptureLeaseError(
        'expired',
        uiMessage(msgTheSubmissionCaptureLeaseExpired),
      )
    const lease = leaseSchema.parse(raw)
    assertNotesEditOwner(lease.owner, owner)
    assertLive(lease)
    if (!sameScope(await readScope(lease.problemSlug), lease.scope))
      throw new SubmissionCaptureLeaseError(
        'stale-scope',
        uiMessage(msgTheSubmissionCaptureScopeIsStale),
      )
    return lease
  }

  async function validateAttempt(
    owner: NotesEditOwner,
    id: string,
    input: LeetCodeSubmissionAttempt,
  ) {
    const attempt = submissionCaptureAttemptSchema.parse({
      ...input,
      submittedCodeSnapshot: normalizeSubmissionCaptureSnapshot(
        input.submittedCodeSnapshot,
      ),
    })
    const lease = await read(owner, id)
    if ((await observationDigest(attempt)) !== lease.observationDigest)
      throw new SubmissionCaptureLeaseError(
        'invalid-observation',
        uiMessage(msgTheSubmittedObservationDiffersFromTheOriginalCapture),
      )
    return lease
  }

  function assertResultTime(lease: CaptureLease, checkedAt: number) {
    if (
      checkedAt < lease.clickedAt ||
      checkedAt > now() + futureClockToleranceMs
    )
      throw new SubmissionCaptureLeaseError(
        'invalid-observation',
        uiMessage(msgTheResultFallsOutsideTheSubmissionCaptureWindow),
      )
  }

  function collectExpired() {
    return local.transact<void, 'records'>(
      ['records'],
      'readwrite',
      ({ records }, done, fail) => {
        const range = IDBKeyRange.bound(
          ['notes-capture-expiry'],
          ['notes-capture-expiry', now(), []],
        )
        let processed = 0
        consume(records.openCursor(range), fail, (cursor) => {
          if (!cursor || processed >= expiredBatchSize) {
            done(undefined)
            return
          }
          const id = captureLeaseIdSchema.parse(cursor.value)
          consume(records.get(leaseKey(id)), fail, (raw) => {
            const lease = leaseSchema.parse(raw)
            if (lease.expiresAt <= now()) {
              const externalId = lease.verifiedExternalSubmissionId
              if (externalId !== null)
                records.delete(claimKey(lease, externalId))
              records.delete(recentKey(lease))
              records.delete(attemptKey(lease.attemptId))
              records.delete(leaseKey(id))
              cursor.delete()
            }
            processed++
            cursor.continue()
          })
        })
      },
    )
  }

  return {
    read,
    async begin(
      owner: NotesEditOwner,
      input: { expectedScope: NotesScope; attempt: LeetCodeSubmissionAttempt },
    ): Promise<BeginSubmissionCaptureResult> {
      const { attempt, expectedScope } =
        beginSubmissionCaptureInputSchema.parse({
          expectedScope: input.expectedScope,
          attempt: {
            ...input.attempt,
            submittedCodeSnapshot: normalizeSubmissionCaptureSnapshot(
              input.attempt.submittedCodeSnapshot,
            ),
          },
        })
      const slug = attempt.location.slug
      assertProblemLocation(attempt.location, owner.host, slug)
      if (attempt.clickedAt > now() + futureClockToleranceMs)
        throw new SubmissionCaptureLeaseError(
          'invalid-observation',
          uiMessage(msgTheSubmissionClickIsInTheFuture),
        )
      const lease = leaseSchema.parse({
        captureLeaseId: crypto.randomUUID(),
        owner,
        problemSlug: slug,
        scope: expectedScope,
        attemptId: attempt.attemptId,
        clickedAt: attempt.clickedAt,
        expiresAt: attempt.clickedAt + captureLeaseDurationMs,
        observationDigest: await observationDigest(attempt),
        verifiedExternalSubmissionId: null,
      })
      if (lease.expiresAt <= now()) return { status: 'expired' }
      if (!sameScope(await readScope(slug), expectedScope))
        return { status: 'stale-scope' }
      await collectExpired().catch(() => {})
      return local.transact(
        ['records'],
        'readwrite',
        ({ records }, done, fail) => {
          consume(
            records.get(attemptKey(lease.attemptId)),
            fail,
            (existingId) => {
              if (lease.expiresAt <= now()) {
                done({ status: 'expired' })
                return
              }
              if (existingId === undefined) {
                records.add(lease, leaseKey(lease.captureLeaseId))
                records.add(lease.captureLeaseId, attemptKey(lease.attemptId))
                records.add(lease.captureLeaseId, expiryKey(lease))
                saveRecent(records, lease)
                done({ status: 'ready', captureLeaseId: lease.captureLeaseId })
                return
              }
              consume(
                records.get(leaseKey(captureLeaseIdSchema.parse(existingId))),
                fail,
                (value) => {
                  const existing = leaseSchema.parse(value)
                  assertNotesEditOwner(existing.owner, owner)
                  if (existing.expiresAt <= now()) {
                    done({ status: 'expired' })
                    return
                  }
                  if (!sameScope(existing.scope, expectedScope)) {
                    done({ status: 'stale-scope' })
                    return
                  }
                  if (existing.observationDigest !== lease.observationDigest)
                    throw new SubmissionCaptureLeaseError(
                      'invalid-observation',
                      uiMessage(
                        msgTheSubmissionCaptureAttemptWasReusedWithDifferentContent,
                      ),
                    )
                  done({
                    status: 'ready',
                    captureLeaseId: existing.captureLeaseId,
                  })
                },
              )
            },
          )
        },
      )
    },
    async validatePoll(
      owner: NotesEditOwner,
      id: string,
      request: PollObservation,
    ) {
      if (!sameLocation(request.location, request.click.location))
        throw new SubmissionCaptureLeaseError(
          'invalid-observation',
          uiMessage(msgThePollLocationDiffersFromTheOriginalClick),
        )
      const lease = await validateAttempt(owner, id, {
        attemptId: request.attemptId,
        location: request.location,
        clickedAt: request.click.clickedAt,
        submitButtonText: request.click.buttonText,
        submittedCodeSnapshot: request.submittedCodeSnapshot,
      })
      if (
        request.submissionId !== undefined &&
        request.submissionId !== lease.verifiedExternalSubmissionId
      )
        throw new SubmissionCaptureLeaseError(
          'identity-conflict',
          uiMessage(msgThePollSubmissionIDIsNotVerifiedForThis),
        )
      return lease
    },
    async validateDom(
      owner: NotesEditOwner,
      id: string,
      attempt: LeetCodeSubmissionAttempt,
      input: LeetCodeSubmissionResult,
    ) {
      const result = domSubmissionCaptureResultSchema.parse({
        ...input,
        resultCodeSnapshot: normalizeSubmissionCaptureSnapshot(
          input.resultCodeSnapshot,
        ),
      })
      const lease = await validateAttempt(owner, id, attempt)
      assertProblemLocation(result.location, owner.host, lease.problemSlug)
      assertResultTime(lease, result.checkedAt)
      if (
        lease.verifiedExternalSubmissionId !== null &&
        result.submissionId !== lease.verifiedExternalSubmissionId
      )
        throw new SubmissionCaptureLeaseError(
          'identity-conflict',
          uiMessage(msgTheDOMResultDiffersFromTheVerifiedSubmission),
        )
      return local.transact<CaptureLease, 'records'>(
        ['records'],
        'readonly',
        ({ records }, done, fail) => {
          assertUnambiguous(records, lease, fail, () => done(lease))
        },
      )
    },
    // Call only with a response from the trusted LeetCode reader. The runtime
    // never forwards a caller-provided external ID to this method.
    async pinVerifiedExternalSubmission(
      owner: NotesEditOwner,
      id: string,
      input: ApiObservation,
    ) {
      const result = verifiedApiObservationSchema.parse({
        location: input.location,
        source: input.source,
        submissionId: input.submissionId,
        checkedAt: input.checkedAt,
      })
      const lease = await read(owner, id)
      assertProblemLocation(result.location, owner.host, lease.problemSlug)
      assertResultTime(lease, result.checkedAt)
      return local.transact<CaptureLease, 'records'>(
        ['records'],
        'readwrite',
        ({ records }, done, fail) => {
          consume(records.get(leaseKey(id)), fail, (current) => {
            const latest = leaseSchema.parse(current)
            assertLive(latest)
            if (latest.verifiedExternalSubmissionId === result.submissionId) {
              done(latest)
              return
            }
            if (latest.verifiedExternalSubmissionId !== null)
              throw new SubmissionCaptureLeaseError(
                'identity-conflict',
                uiMessage(msgThisAttemptIsAlreadyPinnedToADifferentSubmission),
              )
            assertUnambiguous(records, latest, fail, () => {
              const key = claimKey(latest, result.submissionId)
              consume(records.get(key), fail, (claim) => {
                if (claim !== undefined)
                  throw new SubmissionCaptureLeaseError(
                    'identity-conflict',
                    uiMessage(
                      msgAnotherAttemptAlreadyOwnsThisVerifiedSubmission,
                    ),
                  )
                const pinned = {
                  ...latest,
                  verifiedExternalSubmissionId: result.submissionId,
                }
                records.put(pinned, leaseKey(id))
                records.add(id, key)
                saveRecent(records, pinned)
                done(pinned)
              })
            })
          })
        },
      )
    },
  }
}
