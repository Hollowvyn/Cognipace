import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AssessmentArchiveArtifact } from '@/features/leetcode-review-assistant/api/assessment-archive-contracts'
import {
  makeAnalysisRequest,
  makeValidFeedback,
} from '@/features/leetcode-review-assistant/testing/code-analysis-fixtures'
import { makeNotesImplementation } from '@/features/notes/testing/notes-fixtures'
import { createNotesTestContext } from '@/features/notes/testing/notes-test-context'
import {
  createAssessmentArchiveService,
  type AssessmentArchiveDependencies,
  type AssessmentArchiveIssueInput,
} from './assessment-archive-service'

const request = makeAnalysisRequest()
const scope = { datasetToken: 'data-1', problemToken: 'problem-1' }
const owner = { documentId: 'chrome-doc-1', tabId: 5, host: 'leetcode.com' }
const source = {
  captureLeaseId: 'a9ce28b3-7d2c-4ca0-93f1-9d601517368e',
  archiveSubmissionId: 'internal-1',
}
const artifact = {
  kind: 'assessment',
  report: makeValidFeedback(),
  providerMetadata: { provider: 'openai', model: 'test-model', durationMs: 10 },
} satisfies AssessmentArchiveArtifact
const initialInput = {
  kind: 'assessment',
  owner,
  source,
  request,
} satisfies AssessmentArchiveIssueInput
const generatedAt = '2026-11-28T16:00:00.123Z'

describe('assessment archive publication', () => {
  let context: Awaited<ReturnType<typeof createNotesTestContext>>
  let deps: AssessmentArchiveDependencies
  let attach: ReturnType<
    typeof vi.fn<AssessmentArchiveDependencies['attachAssessment']>
  >
  let attachImplementation: ReturnType<
    typeof vi.fn<AssessmentArchiveDependencies['attachImplementation']>
  >
  let acknowledge: ReturnType<
    typeof vi.fn<AssessmentArchiveDependencies['readAssessmentPublication']>
  >
  let getStamp: ReturnType<
    typeof vi.fn<AssessmentArchiveDependencies['readConfigStamp']>
  >
  let getScope: ReturnType<
    typeof vi.fn<AssessmentArchiveDependencies['readScope']>
  >
  let readAssessment: ReturnType<
    typeof vi.fn<AssessmentArchiveDependencies['readAssessment']>
  >
  let readSubmission: ReturnType<
    typeof vi.fn<AssessmentArchiveDependencies['readSubmission']>
  >
  const create = () => createAssessmentArchiveService(deps)
  async function issue(
    service = create(),
    input: AssessmentArchiveIssueInput = initialInput,
  ) {
    const result = await service.issue(input)
    if (result.status !== 'issued')
      throw new Error('Expected archive issuance.')
    return result.operation
  }
  async function prepareRetry(service = create()) {
    const operation = await issue(service)
    attach.mockRejectedValueOnce(new Error('archive write aborted'))
    const publication = await service.publish(operation, artifact)
    if (publication.status !== 'unsaved' || !publication.retry)
      throw new Error('Expected a verified retry descriptor.')
    return {
      operation,
      retry: {
        ...publication.retry,
        surface: 'content-script' as const,
        problemSlug: request.problemSlug,
        artifact,
      },
    }
  }

  beforeEach(async () => {
    context = await createNotesTestContext()
    attach = vi
      .fn<AssessmentArchiveDependencies['attachAssessment']>()
      .mockImplementation(({ assessmentId }) =>
        Promise.resolve({ status: 'saved', assessmentId, changed: true }),
      )
    attachImplementation = vi.fn()
    acknowledge = vi.fn().mockResolvedValue(null)
    getStamp = vi.fn().mockResolvedValue('effective-config-1')
    getScope = vi.fn().mockResolvedValue(scope)
    readAssessment = vi.fn().mockResolvedValue(null)
    readSubmission = vi.fn().mockResolvedValue({
      code: request.submission.code,
      submission: {
        id: source.archiveSubmissionId,
        problemSlug: request.problemSlug,
        observedAttemptIds: [request.attemptId],
        externalSubmissionId: request.submissionId,
        status: request.submission.status,
        language: request.submission.language,
        completeness: 'complete',
      },
    })
    deps = {
      getLocal: () => context.localStore,
      runMutation: (work) => work(),
      readLease: () =>
        Promise.resolve({
          attemptId: request.attemptId,
          problemSlug: request.problemSlug,
          scope,
          verifiedExternalSubmissionId: request.submissionId,
        }),
      readScope: getScope,
      readSubmission,
      readAssessment,
      readConfigStamp: getStamp,
      attachAssessment: attach,
      attachImplementation,
      readAssessmentPublication: acknowledge,
      now: () => new Date(generatedAt),
    }
  })
  afterEach(async () => context.close())

  it('retains analysis through an owning canonical redirect while binding the original request identity', async () => {
    readSubmission.mockResolvedValueOnce({
      code: request.submission.code,
      submission: {
        id: 'canonical-submission',
        problemSlug: request.problemSlug,
        observedAttemptIds: [request.attemptId],
        externalSubmissionId: request.submissionId,
        status: request.submission.status,
        language: request.submission.language,
        completeness: 'complete',
      },
    })
    const service = create()
    const operation = await issue(service)
    expect(await service.publish(operation, artifact)).toEqual({
      status: 'saved',
      assessmentId: operation.assessmentId,
    })
    expect(attach).toHaveBeenCalledWith(
      expect.objectContaining({ submissionId: source.archiveSubmissionId }),
    )
  })

  it('binds exact archived source and excludes the submitted prompt and report from technical receipts', async () => {
    const service = create()
    const operation = await issue(service)
    const stored = await context.localStore.readRecord([
      'notes-assessment-operation',
      'assessment',
      request.requestId,
    ])
    expect(stored).not.toBeUndefined()
    expect(JSON.stringify(stored)).not.toContain(request.submission.code)
    expect(JSON.stringify(stored)).not.toContain(request.problem.statement)
    expect(await service.publish(operation, artifact)).toEqual({
      status: 'saved',
      assessmentId: operation.assessmentId,
    })
    expect(attach).toHaveBeenCalledWith({
      assessmentId: operation.assessmentId,
      operationId: request.requestId,
      problemSlug: request.problemSlug,
      scope,
      submissionId: source.archiveSubmissionId,
      generatedAt,
      report: artifact.report,
      providerMetadata: artifact.providerMetadata,
    })
    const after = await context.localStore.readRecord([
      'notes-assessment-operation',
      'assessment',
      request.requestId,
    ])
    expect(JSON.stringify(after)).not.toContain(artifact.report.summary)
  })

  it('blocks a duplicate provider operation and replays durable results even after key removal', async () => {
    const operation = await issue()
    expect(await create().issue(initialInput)).toMatchObject({
      status: 'blocked',
    })
    expect(
      await create().issue({
        ...initialInput,
        request: {
          ...request,
          problem: { ...request.problem, title: 'A different title' },
        },
      }),
    ).toMatchObject({ status: 'blocked' })
    expect(await create().publish(operation, artifact)).toMatchObject({
      status: 'saved',
    })
    attach.mockClear()
    acknowledge.mockResolvedValue({
      status: 'saved',
      ...artifact,
      generatedAt,
      assessmentId: operation.assessmentId,
    })
    getStamp.mockResolvedValue(null)
    const restarted = create()
    expect(await restarted.issue(initialInput)).toEqual({
      status: 'replayed',
      artifact,
      archive: { status: 'saved', assessmentId: operation.assessmentId },
    })
    expect(
      await restarted.issue({
        ...initialInput,
        owner: { ...owner, documentId: 'other' },
      }),
    ).toMatchObject({ status: 'blocked' })
    expect(attach).not.toHaveBeenCalled()
  })

  it('does not replay an acknowledgment whose retained artifact disagrees with its receipt', async () => {
    const operation = await issue()
    await create().publish(operation, artifact)
    acknowledge.mockResolvedValue({
      status: 'saved',
      ...artifact,
      providerMetadata: { ...artifact.providerMetadata, model: 'wrong-ack' },
      generatedAt,
      assessmentId: operation.assessmentId,
    })
    expect(await create().issue(initialInput)).toMatchObject({
      status: 'blocked',
    })
  })

  it('retries the exact artifact after worker replacement and refuses altered metadata or document', async () => {
    const { retry, operation } = await prepareRetry()
    const restarted = create()
    await expect(
      restarted.retry(owner, {
        ...retry,
        artifact: {
          ...artifact,
          providerMetadata: { ...artifact.providerMetadata, model: 'another' },
        },
      }),
    ).resolves.toEqual({ status: 'unsaved' })
    await expect(
      restarted.retry({ ...owner, documentId: 'other' }, retry),
    ).resolves.toEqual({ status: 'unsaved' })
    expect(attach).toHaveBeenCalledTimes(1)
    expect(await restarted.retry(owner, retry)).toEqual({
      status: 'saved',
      assessmentId: operation.assessmentId,
    })
    expect(attach).toHaveBeenLastCalledWith(
      expect.objectContaining({ generatedAt }),
    )
    expect(attach).toHaveBeenCalledTimes(2)
  })

  it('checks reset, configuration, and cancellation again before publication', async () => {
    const operation = await issue()
    const controller = new AbortController()
    controller.abort()
    expect(
      await create().publish(operation, artifact, controller.signal),
    ).toMatchObject({ status: 'unsaved' })
    getStamp.mockResolvedValue('different-configuration')
    expect(await create().publish(operation, artifact)).toMatchObject({
      status: 'unsaved',
    })
    getScope.mockResolvedValue({ ...scope, problemToken: 'reset' })
    expect(await create().publish(operation, artifact)).toEqual({
      status: 'stale-scope',
      assessmentId: operation.assessmentId,
    })
    expect(attach).not.toHaveBeenCalled()
  })

  it('rejects a validated retry after config or scope changes without reattaching', async () => {
    const { retry, operation } = await prepareRetry()
    getStamp.mockResolvedValue('replacement-config')
    expect(await create().retry(owner, retry)).toEqual({
      status: 'unsaved',
      assessmentId: operation.assessmentId,
    })
    expect(attach).toHaveBeenCalledTimes(1)
    getScope.mockResolvedValue(null)
    expect(await create().retry(owner, retry)).toEqual({
      status: 'stale-scope',
      assessmentId: operation.assessmentId,
    })
    expect(attach).toHaveBeenCalledTimes(1)
  })

  it('keeps a verified retry usable when the mutation queue is temporarily gated', async () => {
    const { retry, operation } = await prepareRetry()
    const runMutation = deps.runMutation.bind(deps)
    deps.runMutation = () =>
      Promise.reject(new Error('replacement in progress'))
    await expect(create().retry(owner, retry)).rejects.toThrow(
      'replacement in progress',
    )
    deps.runMutation = runMutation
    expect(await create().retry(owner, retry)).toEqual({
      status: 'saved',
      assessmentId: operation.assessmentId,
    })
    expect(attach).toHaveBeenCalledTimes(2)
  })

  it('retains explicit retry after a transient failure following proof verification', async () => {
    const operation = await issue()
    getStamp
      .mockResolvedValueOnce('effective-config-1')
      .mockRejectedValueOnce(
        new Error('trusted configuration temporarily unavailable'),
      )
    const publication = await create().publish(operation, artifact)
    expect(publication).toEqual({
      status: 'unsaved',
      assessmentId: operation.assessmentId,
      retry: {
        operationId: operation.operationId,
        receiptToken: operation.receiptToken,
      },
    })
    expect(attach).not.toHaveBeenCalled()
  })

  it('provides no retry token when the generated proof cannot be persisted', async () => {
    const operation = await issue()
    deps.getLocal = () => ({
      ...context.localStore,
      writeTechnicalRecord: () =>
        Promise.reject(new Error('proof write aborted')),
    })
    expect(await create().publish(operation, artifact)).toEqual({
      status: 'unsaved',
      assessmentId: operation.assessmentId,
    })
    expect(attach).not.toHaveBeenCalled()
  })

  it('leaves a fresh mismatched source eligible only for the existing session flow', async () => {
    readSubmission.mockResolvedValueOnce(null)
    expect(await create().issue(initialInput)).toEqual({
      status: 'unavailable',
      archive: { status: 'unsaved' },
    })
    expect(attach).not.toHaveBeenCalled()
  })

  it('attaches only a ready implementation and binds its original stored feedback', async () => {
    const implementationRequest = {
      surface: 'content-script',
      requestId: 'implementation-operation',
      assessmentRequestId: request.requestId,
      host: 'leetcode.com',
      assessment: request,
      feedback: artifact.report,
    } as const
    const input = {
      kind: 'implementation',
      owner,
      source,
      assessmentId: 'assessment-from-history',
      request: implementationRequest,
    } satisfies AssessmentArchiveIssueInput
    readAssessment.mockResolvedValue({
      assessment: {
        id: input.assessmentId,
        problemSlug: request.problemSlug,
        submissionId: source.archiveSubmissionId,
        requestId: request.requestId,
        feedbackPayloadId: 'retained-feedback-v1',
      },
      feedback: artifact.report,
    })
    const operation = await issue(create(), input)
    expect(
      await create().publish(operation, {
        kind: 'implementation',
        providerMetadata: artifact.providerMetadata,
        report: {
          version: 'leetcode-code-implementation-v1',
          status: 'unavailable',
          reason: 'Insufficient information.',
        },
      }),
    ).toMatchObject({ status: 'unsaved' })
    expect(attachImplementation).not.toHaveBeenCalled()
    attachImplementation.mockResolvedValue({
      status: 'saved',
      assessmentId: operation.assessmentId,
      changed: true,
    })
    expect(
      await create().publish(operation, {
        kind: 'implementation',
        report: makeNotesImplementation(),
        providerMetadata: artifact.providerMetadata,
      }),
    ).toMatchObject({ status: 'saved' })
    expect(attachImplementation).toHaveBeenCalledWith(
      expect.objectContaining({
        feedbackPayloadId: 'retained-feedback-v1',
        assessmentId: input.assessmentId,
        submissionId: source.archiveSubmissionId,
      }),
    )
  })
})
