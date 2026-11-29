import type {
  LeetCodeSubmissionResultRemoteRuntimeRequest,
  LeetCodeSubmissionResultRemoteRuntimeResponse,
} from '@/extension/messaging'
import type { NotesRequest } from '@/features/notes/api/notes-contracts'
import {
  type ArchiveCaptureResult,
  type SubmissionCaptureAttempt,
} from '@/features/notes/api/submission-capture-contracts'
import type {
  SubmissionUpsert,
  SubmissionUpsertResult,
} from '@/features/notes/domain/submission-enrichment'
import type { LeetCodeSubmissionResult } from '@/lib/leetcode'
import type { NotesEditOwner } from './notes-edit-scopes'
import {
  SubmissionCaptureLeaseError,
  type createSubmissionCaptureLeases,
} from './submission-capture-leases'

type Leases = Pick<
  ReturnType<typeof createSubmissionCaptureLeases>,
  'validatePoll' | 'pinVerifiedExternalSubmission' | 'validateDom'
>
type Lease = Awaited<ReturnType<Leases['validatePoll']>>
type PollRequest = Omit<
  LeetCodeSubmissionResultRemoteRuntimeRequest,
  'captureLeaseId'
>
type PollRead = (
  request: PollRequest,
) => Promise<Omit<LeetCodeSubmissionResultRemoteRuntimeResponse, 'archive'>>

interface Dependencies {
  getLeases(): Leases | Promise<Leases>
  runMutation<T>(work: () => Promise<T>): Promise<T>
  upsert(input: SubmissionUpsert): Promise<SubmissionUpsertResult>
  flush(): Promise<unknown>
}

function exactCode(
  original: SubmissionCaptureAttempt['submittedCodeSnapshot'],
  result: LeetCodeSubmissionResult,
): SubmissionUpsert['code'] {
  const terminal = result.resultCodeSnapshot
  if (original.completeness === 'complete' && original.code !== null) {
    return { completeness: 'complete', body: original.code }
  }
  if (
    result.source === 'api' &&
    terminal.source === 'api' &&
    terminal.completeness === 'complete' &&
    terminal.code !== null
  ) {
    return { completeness: 'complete', body: terminal.code }
  }
  if (original.codeUnavailableReason === 'oversized') {
    return { completeness: 'missing', reason: 'oversized' }
  }
  const isPartial =
    original.completeness === 'partial' || terminal.code !== null
  return { completeness: isPartial ? 'partial' : 'missing' }
}

function mapLeaseFailure(error: unknown): ArchiveCaptureResult {
  if (error instanceof SubmissionCaptureLeaseError) {
    if (error.reason === 'expired') return { status: 'expired' }
    if (error.reason === 'stale-scope') return { status: 'stale-scope' }
    if (error.reason === 'identity-conflict')
      return { status: 'identity-conflict' }
  }
  return { status: 'unsaved' }
}

function pinsDifferentCode(
  original: SubmissionCaptureAttempt['submittedCodeSnapshot'],
  result: LeetCodeSubmissionResult,
) {
  return (
    original.completeness === 'complete' &&
    result.resultCodeSnapshot.source === 'api' &&
    result.resultCodeSnapshot.completeness === 'complete' &&
    original.code !== result.resultCodeSnapshot.code
  )
}

export function createSubmissionArchiveService(deps: Dependencies) {
  async function publish(
    lease: Lease,
    original: SubmissionCaptureAttempt['submittedCodeSnapshot'],
    result: LeetCodeSubmissionResult,
  ): Promise<ArchiveCaptureResult> {
    const saved = await deps.upsert({
      problemSlug: lease.problemSlug,
      scope: lease.scope,
      host: lease.owner.host,
      attemptId: lease.attemptId,
      externalSubmissionId:
        result.source === 'api' ? lease.verifiedExternalSubmissionId : null,
      submittedAt: new Date(lease.clickedAt).toISOString(),
      status: result.status,
      statusText: result.statusText.slice(0, 160),
      language:
        (result.resultCodeSnapshot.language ?? original.language)?.slice(
          0,
          120,
        ) ?? null,
      code: exactCode(original, result),
      diagnostics: {
        errorMessage: result.errorMessage,
        compileError: result.compileError,
        runtimeError: result.runtimeError,
        failingTestcase: result.failingTestcase,
        lastTestcase: result.lastTestcase,
        codeOutput: result.codeOutput,
        expectedOutput: result.expectedOutput,
        stdOutput: result.stdOutput,
      },
    })
    // An outbox failure is recoverable independently of the durable capture.
    await deps.flush().catch(() => {})
    if (saved.status !== 'saved') return saved
    return { status: 'saved', submissionId: saved.submissionId }
  }

  return {
    async poll(
      owner: NotesEditOwner,
      {
        captureLeaseId,
        ...request
      }: LeetCodeSubmissionResultRemoteRuntimeRequest,
      read: PollRead,
    ): Promise<LeetCodeSubmissionResultRemoteRuntimeResponse> {
      if (!captureLeaseId) return read(request)
      let lease: Lease
      let leases: Leases
      try {
        // The legacy watcher can send a provisional ID it saw in polling
        // diagnostics. Only the lease is authoritative for the archive path.
        leases = await deps.getLeases()
        lease = await leases.validatePoll(owner, captureLeaseId, {
          ...request,
          submissionId: undefined,
        })
      } catch (error) {
        return { ...(await read(request)), archive: mapLeaseFailure(error) }
      }
      const response = await read({
        ...request,
        submissionId: lease.verifiedExternalSubmissionId ?? undefined,
      })
      const { result } = response
      const discoveredId =
        result?.submissionId ??
        response.debugEvents.find((event) => event.phase === 'submission-found')
          ?.submissionId
      if (request.submissionId && request.submissionId !== discoveredId) {
        // Preserve review's existing candidate across an ambiguous discovery.
        // This second response is never eligible for archive publication.
        const legacy = await read(request)
        return legacy.result
          ? {
              ...legacy,
              archive: {
                status: discoveredId ? 'identity-conflict' : 'unsaved',
              },
            }
          : legacy
      }
      if (!result || result.source !== 'api' || result.submissionId === null) {
        return response
      }
      // A disagreeing complete body cannot establish a verified external pin.
      if (pinsDifferentCode(request.submittedCodeSnapshot, result)) {
        return { ...response, archive: { status: 'identity-conflict' } }
      }
      try {
        const archive = await deps.runMutation(async () => {
          const current = await leases.pinVerifiedExternalSubmission(
            owner,
            captureLeaseId,
            result,
          )
          return publish(current, request.submittedCodeSnapshot, result)
        })
        return { ...response, archive }
      } catch (error) {
        return { ...response, archive: mapLeaseFailure(error) }
      }
    },
    async dom(
      owner: NotesEditOwner,
      request: NotesRequest<'notes.archiveSubmission'>,
    ): Promise<ArchiveCaptureResult> {
      const { captureLeaseId, attempt, result } = request
      try {
        return await deps.runMutation(async () => {
          const leases = await deps.getLeases()
          const lease = await leases.validateDom(
            owner,
            captureLeaseId,
            attempt,
            result,
          )
          return publish(lease, attempt.submittedCodeSnapshot, result)
        })
      } catch (error) {
        return mapLeaseFailure(error)
      }
    },
  }
}
