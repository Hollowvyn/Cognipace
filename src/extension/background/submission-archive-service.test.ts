import { describe, expect, it, vi } from 'vitest'
import type { LeetCodeSubmissionResultRemoteRuntimeRequest } from '@/extension/messaging'
import type {
  LeetCodeSubmissionResult,
  LeetCodeSubmissionResultRemoteResponse,
} from '@/lib/leetcode'
import { createSubmissionArchiveService } from './submission-archive-service'
import { SubmissionCaptureLeaseError } from './submission-capture-leases'

const location = {
  url: 'https://leetcode.com/problems/two-sum/',
  slug: 'two-sum',
  host: 'leetcode.com',
} as const
const owner = { tabId: 1, documentId: 'document', host: location.host }
const clickedAt = 1_797_000_000_000
const scope = { datasetToken: 'dataset', problemToken: 'problem' }
const source = {
  code: '\n  def solution(): pass\n',
  language: 'Python3',
  source: 'api',
  completeness: 'complete',
  capturedAt: clickedAt,
} as const
const result: LeetCodeSubmissionResult = {
  location,
  submissionId: '42',
  source: 'api',
  status: 'wrong-answer',
  statusText: 'Wrong Answer',
  checkedAt: clickedAt + 500,
  runtime: null,
  memory: null,
  passedTestCount: null,
  totalTestCount: null,
  failingTestcase: null,
  errorMessage: null,
  compileError: null,
  runtimeError: null,
  lastTestcase: null,
  codeOutput: null,
  expectedOutput: null,
  stdOutput: null,
  resultCodeSnapshot: source,
}
const request = {
  surface: 'content-script',
  attemptId: 'observed-attempt',
  captureLeaseId: '230cc7ce-9f9d-492e-90bc-66d637d702f1',
  submissionId: '42',
  location,
  click: { location, clickedAt, buttonText: 'Submit' },
  submittedCodeSnapshot: { ...source, code: null, completeness: 'missing' },
} satisfies LeetCodeSubmissionResultRemoteRuntimeRequest

function fixture() {
  const response = { result, debugEvents: [] }
  const lease = {
    captureLeaseId: request.captureLeaseId,
    owner,
    problemSlug: location.slug,
    scope,
    attemptId: request.attemptId,
    clickedAt,
    expiresAt: clickedAt + 60_000,
    observationDigest: 'digest',
    verifiedExternalSubmissionId: null,
  }
  const leases = {
    validatePoll: vi.fn().mockResolvedValue(lease),
    pinVerifiedExternalSubmission: vi.fn().mockResolvedValue({
      ...lease,
      verifiedExternalSubmissionId: result.submissionId,
    }),
    validateDom: vi.fn().mockResolvedValue(lease),
  }
  const upsert = vi.fn().mockResolvedValue({
    status: 'saved',
    submissionId: 'internal-submission-id',
    changed: true,
  })
  const flush = vi.fn().mockResolvedValue(undefined)
  let insideMutation = false
  const archive = createSubmissionArchiveService({
    getLeases: () => leases,
    async runMutation(work) {
      insideMutation = true
      try {
        return await work()
      } finally {
        insideMutation = false
      }
    },
    upsert,
    flush,
  })
  const read = vi.fn((): Promise<LeetCodeSubmissionResultRemoteResponse> => {
    expect(insideMutation).toBe(false)
    return Promise.resolve(response)
  })
  return { archive, read, upsert, leases, flush, response }
}

describe('submission archive publication', () => {
  it('reports lease expiry while preserving the ordinary submission result', async () => {
    const { archive, read, upsert, leases, response } = fixture()
    const expired = new SubmissionCaptureLeaseError(
      'expired',
      'Internal diagnostic',
    )
    leases.validatePoll.mockRejectedValueOnce(expired)
    leases.validateDom.mockRejectedValueOnce(expired)
    await expect(archive.poll(owner, request, read)).resolves.toEqual({
      ...response,
      archive: { status: 'expired' },
    })
    await expect(
      archive.dom(owner, {
        surface: 'content-script',
        captureLeaseId: request.captureLeaseId,
        attempt: {
          attemptId: request.attemptId,
          location,
          clickedAt,
          submitButtonText: 'Submit',
          submittedCodeSnapshot: source,
        },
        result: { ...result, location, source: 'dom', submissionId: null },
      }),
    ).resolves.toEqual({ status: 'expired' })
    expect(upsert).not.toHaveBeenCalled()
  })

  it('discovers the external ID in the background and retains verbatim API code with the issued source', async () => {
    const { archive, read, upsert, flush } = fixture()
    expect(await archive.poll(owner, request, read)).toMatchObject({
      result,
      archive: { status: 'saved', submissionId: 'internal-submission-id' },
    })
    expect(read).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ submissionId: undefined }),
    )
    expect(upsert).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        scope,
        attemptId: request.attemptId,
        externalSubmissionId: '42',
        submittedAt: new Date(clickedAt).toISOString(),
        code: { completeness: 'complete', body: source.code },
      }),
    )
    expect(flush).toHaveBeenCalledOnce()
  })

  it('returns the untouched review result when archiving fails', async () => {
    const { archive, read, upsert, response } = fixture()
    upsert.mockRejectedValueOnce(new Error('storage unavailable'))
    expect(await archive.poll(owner, request, read)).toEqual({
      ...response,
      archive: { status: 'unsaved' },
    })
  })

  it('keeps a legacy candidate poll available when archive discovery can no longer match it', async () => {
    const { archive, read, upsert, response } = fixture()
    read.mockResolvedValueOnce({ result: null, debugEvents: [] })
    expect(await archive.poll(owner, request, read)).toEqual({
      ...response,
      archive: { status: 'unsaved' },
    })
    expect(read).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ submissionId: request.submissionId }),
    )
    expect(upsert).not.toHaveBeenCalled()
  })

  it('acknowledges a durable result when invalidation has to retry', async () => {
    const { archive, read, flush } = fixture()
    flush.mockRejectedValueOnce(
      new Error('background notification unavailable'),
    )
    expect(await archive.poll(owner, request, read)).toMatchObject({
      archive: { status: 'saved', submissionId: 'internal-submission-id' },
    })
  })

  it('retains a DOM terminal with its original source and without promoting the DOM ID', async () => {
    const { archive, upsert } = fixture()
    await archive.dom(owner, {
      surface: 'content-script',
      captureLeaseId: request.captureLeaseId,
      attempt: {
        attemptId: request.attemptId,
        location,
        clickedAt,
        submitButtonText: 'Submit',
        submittedCodeSnapshot: request.submittedCodeSnapshot,
      },
      result: { ...result, location, source: 'dom' },
    })
    expect(upsert).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        externalSubmissionId: null,
        code: { completeness: 'partial' },
      }),
    )
  })

  it('keeps a complete-source disagreement out of the external pin and archive', async () => {
    const { archive, read, leases, upsert } = fixture()
    expect(
      await archive.poll(
        owner,
        {
          ...request,
          submittedCodeSnapshot: { ...source, code: 'original attempt code' },
        },
        read,
      ),
    ).toMatchObject({ result, archive: { status: 'identity-conflict' } })
    expect(leases.pinVerifiedExternalSubmission).not.toHaveBeenCalled()
    expect(upsert).not.toHaveBeenCalled()
  })
})
