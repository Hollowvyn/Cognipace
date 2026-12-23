import { beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  LeetCodeProblemContent,
  LeetCodeProblemContentResult,
  LeetCodeProblemLocation,
  LeetCodeSubmissionResultRemoteResponse,
} from '@/lib/leetcode'
import { createLeetCodeFetchRemoteClient } from '@/lib/leetcode/remote/leetcode-fetch-remote-client'
import {
  createLeetCodeSubmissionApiFixtureFetcher,
  leetcodeAcceptedSubmissionApiFixture,
} from '@/lib/leetcode/testing/submission-result-fixtures'

import { makeCompleteCapture } from '../testing/code-analysis-capture-fixtures'

const remote = vi.hoisted(() => ({
  readProblemMetadata: vi.fn(),
  readProblemContent: vi.fn(),
  readSubmissionResult: vi.fn(),
}))
vi.mock('@/lib/leetcode', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/leetcode')>()),
  createLeetCodeFetchRemoteClient: () => remote,
}))

let service: typeof import('./leetcode-capture-service')
const location = createLocation('two-sum')
const request = {
  attemptId: 'attempt-1',
  location,
  click: { location, clickedAt: 5000, buttonText: 'Submit' },
  submittedCodeSnapshot: {
    code: 'fragment',
    language: 'Python3',
    source: 'monaco',
    completeness: 'partial',
    capturedAt: 5000,
  },
} as const

beforeEach(async () => {
  vi.resetModules()
  remote.readProblemMetadata.mockReset()
  remote.readProblemContent.mockReset()
  remote.readSubmissionResult.mockReset()
  service = await import('./leetcode-capture-service')
})

function readResult(
  overrides: Partial<
    Parameters<typeof service.readLeetCodeSubmissionResultInBackground>[0]
  > = {},
) {
  return service.readLeetCodeSubmissionResultInBackground({
    ...request,
    ...overrides,
  })
}

function readContent(
  overrides: Partial<
    Parameters<typeof service.readLeetCodeProblemContentInBackground>[0]
  > = {},
) {
  return service.readLeetCodeProblemContentInBackground({
    location,
    ...overrides,
  })
}

function readMetadata(
  overrides: Partial<
    Parameters<typeof service.readLeetCodeProblemMetadataInBackground>[0]
  > = {},
) {
  return service.readLeetCodeProblemMetadataInBackground({
    location,
    ...overrides,
  })
}

function mockSubmissionFixture(
  fixture: typeof leetcodeAcceptedSubmissionApiFixture,
) {
  const fetcher = createLeetCodeSubmissionApiFixtureFetcher(fixture)
  remote.readSubmissionResult.mockImplementation(
    createLeetCodeFetchRemoteClient({ fetch: fetcher, now: () => 7000 })
      .readSubmissionResult,
  )
  return fetcher
}

describe('recoverable submission caches', () => {
  it('releases a consumed attempt alias while keeping bounded pinned-ID recovery', async () => {
    const response = await completeResponse()
    remote.readSubmissionResult.mockResolvedValue(response)
    await readResult()
    service.releaseLeetCodeSubmissionAttemptCache(request)
    await readResult({ submissionId: '1234567890' })
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(1)
    service.releaseLeetCodeSubmissionAttemptCache(request)
    await readResult()
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(2)
  })

  it('bounds both submission-ID and attempt aliases over one worker lifetime', async () => {
    const response = await completeResponse()
    remote.readSubmissionResult.mockImplementation(
      (input: typeof request & { submissionId?: string }) =>
        Promise.resolve({
          ...response,
          result: {
            ...response.result!,
            submissionId: input.submissionId ?? '1234567890',
          },
        }),
    )
    for (let index = 0; index < 34; index += 1) {
      await readResult({
        attemptId: `bounded-${index}`,
        submissionId: String(1000000 + index),
      })
    }
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(34)
    await readResult({
      attemptId: 'new-pinned-consumer',
      submissionId: '1000033',
    })
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(34)
    await readResult({
      attemptId: 'old-pinned-consumer',
      submissionId: '1000000',
    })
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(35)
    await readResult({ attemptId: 'bounded-1' })
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(36)
  })

  it('does not retain an oversized submitted body', async () => {
    const response = await completeResponse()
    remote.readSubmissionResult.mockResolvedValue({
      ...response,
      result: {
        ...response.result!,
        resultCodeSnapshot: {
          ...response.result!.resultCodeSnapshot,
          code: 'x'.repeat(3_000_000),
        },
      },
    })
    await readResult({ submissionId: '1234567890' })
    await readResult({ submissionId: '1234567890' })
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(2)
  })

  it('reaches transport after partial details, then reuses the complete result', async () => {
    const fixture = {
      ...leetcodeAcceptedSubmissionApiFixture,
      graphQlPayload: null,
    } as typeof leetcodeAcceptedSubmissionApiFixture
    const fetcher = mockSubmissionFixture(fixture)
    const first = await readResult()
    expect(first.result?.resultCodeSnapshot.completeness).toBe('partial')
    fixture.graphQlPayload = leetcodeAcceptedSubmissionApiFixture.graphQlPayload
    const second = await readResult({ submissionId: '1234567890' })
    const third = await readResult({ submissionId: '1234567890' })
    expect(second.result?.resultCodeSnapshot).toMatchObject({
      completeness: 'complete',
      source: 'api',
    })
    expect(third).toEqual(second)
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(2)
    expect(fetcher).toHaveBeenCalledTimes(5)
  })

  it('refreshes a complete pinned result and retains fresh details in both caches', async () => {
    const fixture = structuredClone(leetcodeAcceptedSubmissionApiFixture)
    const fetcher = mockSubmissionFixture(fixture)
    await readResult()
    fixture.submissionListPayload = {
      submission_list: [{ id: '9999999999', timestamp: 6 }],
    }
    fixture.graphQlPayload = {
      data: {
        submissionDetails: {
          id: '1234567890',
          code: '  fresh full code\n',
          lang: { name: 'python3' },
        },
      },
    }
    const refreshed = await readResult({
      submissionId: '1234567890',
      refresh: true,
    })
    const cached = await readResult({ submissionId: '1234567890' })
    const cachedAttempt = await readResult()
    expect(refreshed.result?.resultCodeSnapshot.code).toBe(
      '  fresh full code\n',
    )
    expect(cached).toEqual(refreshed)
    expect(cachedAttempt).toEqual(refreshed)
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(2)
    expect(fetcher).toHaveBeenCalledTimes(5)
  })

  it('reuses the ID cache before transport for another attempt pinned to that ID', async () => {
    const response = await completeResponse()
    remote.readSubmissionResult.mockResolvedValue(response)
    await readResult()
    const cached = await readResult({
      attemptId: 'attempt-2',
      submissionId: '1234567890',
    })
    expect(cached).toEqual(response)
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(1)
  })

  it('does not redirect a new pinned ID to an old attempt cache', async () => {
    const response = await completeResponse()
    remote.readSubmissionResult
      .mockResolvedValueOnce(response)
      .mockResolvedValueOnce({
        ...response,
        result: { ...response.result!, submissionId: '9999999999' },
      })
    await readResult()
    const next = await readResult({ submissionId: '9999999999' })
    expect(next.result?.submissionId).toBe('9999999999')
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(2)
  })

  it('keeps different attempts with the same click time separate', async () => {
    const response = await completeResponse()
    remote.readSubmissionResult
      .mockResolvedValueOnce(response)
      .mockResolvedValueOnce({ result: null, debugEvents: [] })
    await readResult()
    const next = await readResult({ attemptId: 'attempt-2' })
    expect(next.result).toBeNull()
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(2)
  })

  it.each(['slug', 'host', 'submissionId'] as const)(
    'does not store a response with the wrong %s',
    async (field) => {
      const response = await completeResponse()
      const wrong = {
        ...response,
        result: {
          ...response.result!,
          ...(field === 'submissionId'
            ? { submissionId: '9999999999' }
            : {
                location: {
                  ...location,
                  [field]: field === 'host' ? 'www.leetcode.com' : 'three-sum',
                },
              }),
        },
      }
      remote.readSubmissionResult
        .mockResolvedValueOnce(wrong)
        .mockResolvedValueOnce(response)
      const pinned = { submissionId: '1234567890' }
      await readResult(pinned)
      const next = await readResult(pinned)
      expect(next).toEqual(response)
      expect(remote.readSubmissionResult).toHaveBeenCalledTimes(2)
    },
  )

  it.each(['slug', 'host'] as const)(
    'does not reuse an ID cache for another %s',
    async (field) => {
      const response = await completeResponse()
      remote.readSubmissionResult
        .mockResolvedValueOnce(response)
        .mockResolvedValueOnce({ result: null, debugEvents: [] })
      await readResult()
      const changedLocation =
        field === 'host'
          ? createLocation('two-sum', 'www.leetcode.com')
          : createLocation('three-sum')
      const next = await readResult({
        location: changedLocation,
        attemptId: 'attempt-2',
        submissionId: '1234567890',
      })
      expect(next.result).toBeNull()
      expect(remote.readSubmissionResult).toHaveBeenCalledTimes(2)
    },
  )

  it.each(['partial', 'missing', 'empty-code', 'empty-language'] as const)(
    'does not cache %s submission context',
    async (kind) => {
      const response = await completeResponse()
      const snapshot = {
        ...response.result!.resultCodeSnapshot,
        ...(kind === 'empty-code'
          ? { code: '  ' }
          : kind === 'empty-language'
            ? { language: '  ' }
            : { completeness: kind }),
      }
      remote.readSubmissionResult
        .mockResolvedValueOnce({
          ...response,
          result: { ...response.result!, resultCodeSnapshot: snapshot },
        })
        .mockResolvedValueOnce(response)
      const pinned = { submissionId: '1234567890' }
      await readResult(pinned)
      expect(await readResult(pinned)).toEqual(response)
      expect(remote.readSubmissionResult).toHaveBeenCalledTimes(2)
    },
  )

  it('returns an incomplete refresh instead of an older complete cached response', async () => {
    const response = await completeResponse()
    const partial = {
      ...response,
      result: {
        ...response.result!,
        resultCodeSnapshot: { ...request.submittedCodeSnapshot },
      },
    }
    remote.readSubmissionResult
      .mockResolvedValueOnce(response)
      .mockResolvedValueOnce(partial)
    const pinned = { submissionId: '1234567890' }
    await readResult(pinned)
    expect(
      await readResult({
        ...pinned,
        refresh: true,
      }),
    ).toEqual(partial)
    expect(remote.readSubmissionResult).toHaveBeenCalledTimes(2)
  })
})

describe('problem caches', () => {
  it('bounds metadata and content entries while retaining recently used problems', async () => {
    const { metadata } = makeCompleteCapture()
    remote.readProblemMetadata.mockImplementation(
      (input: { location: LeetCodeProblemLocation }) =>
        Promise.resolve({
          ok: true,
          metadata: { ...metadata, location: input.location },
        }),
    )
    remote.readProblemContent.mockImplementation(
      (input: { location: LeetCodeProblemLocation }) =>
        Promise.resolve(completeContent(input.location)),
    )
    for (let index = 0; index < 66; index += 1)
      await readMetadata({ location: createLocation(`metadata-${index}`) })
    await readMetadata({ location: createLocation('metadata-65') })
    expect(remote.readProblemMetadata).toHaveBeenCalledTimes(66)
    await readMetadata({ location: createLocation('metadata-0') })
    expect(remote.readProblemMetadata).toHaveBeenCalledTimes(67)
    for (let index = 0; index < 18; index += 1)
      await readContent({ location: createLocation(`content-${index}`) })
    await readContent({ location: createLocation('content-17') })
    expect(remote.readProblemContent).toHaveBeenCalledTimes(18)
    await readContent({ location: createLocation('content-0') })
    expect(remote.readProblemContent).toHaveBeenCalledTimes(19)
  })

  it('does not cache an oversized problem body', async () => {
    const complete = completeContent(location)
    remote.readProblemContent.mockResolvedValue({
      ok: true,
      content: { ...complete.content, statement: 'x'.repeat(3_000_000) },
    })
    await readContent()
    await readContent()
    expect(remote.readProblemContent).toHaveBeenCalledTimes(2)
  })

  it('evicts older bodies when their combined size reaches the byte bound', async () => {
    remote.readProblemContent.mockImplementation(
      (input: { location: LeetCodeProblemLocation }) =>
        Promise.resolve({
          ok: true,
          content: {
            ...completeContent(input.location).content,
            statement: 'x'.repeat(700_000),
          },
        }),
    )
    for (let index = 0; index < 4; index += 1)
      await readContent({ location: createLocation(`large-${index}`) })
    await readContent({ location: createLocation('large-3') })
    expect(remote.readProblemContent).toHaveBeenCalledTimes(4)
    await readContent({ location: createLocation('large-0') })
    expect(remote.readProblemContent).toHaveBeenCalledTimes(5)
  })

  it('bypasses cached metadata on explicit refresh', async () => {
    const { location, metadata } = makeCompleteCapture()
    remote.readProblemMetadata.mockResolvedValue({ ok: true, metadata })

    await service.readLeetCodeProblemMetadataInBackground({ location })
    await service.readLeetCodeProblemMetadataInBackground({ location })
    await service.readLeetCodeProblemMetadataInBackground({
      location,
      refresh: true,
    })

    expect(remote.readProblemMetadata).toHaveBeenCalledTimes(2)
  })

  it.each(['failed', 'partial', 'missing', 'empty-statement'] as const)(
    'retries %s content until complete and then reuses it',
    async (kind) => {
      const complete = completeContent(location)
      const unusable: LeetCodeProblemContentResult =
        kind === 'failed'
          ? { ok: false, error: new Error('temporarily unavailable') }
          : {
              ok: true,
              content: {
                ...complete.content,
                ...(kind === 'empty-statement'
                  ? { statement: '  ' }
                  : { completeness: kind }),
              },
            }
      remote.readProblemContent
        .mockResolvedValueOnce(unusable)
        .mockResolvedValueOnce(complete)
      await readContent()
      const second = await readContent()
      expect(second).toEqual(complete)
      expect(await readContent()).toEqual(second)
      expect(remote.readProblemContent).toHaveBeenCalledTimes(2)
    },
  )

  it('refreshes complete content and deletes its cache after an unusable refresh', async () => {
    const original = completeContent(location)
    const fresh = {
      ok: true,
      content: {
        ...original.content,
        statement: 'Fresh context',
        followUps: ['Use linear time.'],
      },
    } as const
    remote.readProblemContent
      .mockResolvedValueOnce(original)
      .mockResolvedValueOnce(fresh)
      .mockResolvedValueOnce({ ok: false, error: new Error('temporary') })
      .mockResolvedValueOnce(original)
    await readContent()
    expect(await readContent({ refresh: true })).toEqual(fresh)
    expect(await readContent()).toEqual(fresh)
    await readContent({ refresh: true })
    expect(await readContent()).toEqual(original)
    expect(remote.readProblemContent).toHaveBeenCalledTimes(4)
  })

  it('isolates content by supported host alias', async () => {
    const wwwLocation = createLocation('two-sum', 'www.leetcode.com')
    remote.readProblemContent
      .mockResolvedValueOnce(completeContent(location))
      .mockResolvedValueOnce(completeContent(wwwLocation))
    await readContent()
    const wwwResult = await readContent({ location: wwwLocation })
    expect(wwwResult.ok && wwwResult.content.location.host).toBe(
      'www.leetcode.com',
    )
    expect(remote.readProblemContent).toHaveBeenCalledTimes(2)
  })

  it('isolates metadata by supported host alias without changing metadata reuse', async () => {
    const wwwLocation = createLocation('two-sum', 'www.leetcode.com')
    const metadata = {
      location,
      title: 'Two Sum',
      frontendId: '1',
      difficulty: 'Easy',
      isPremium: false,
      topics: [],
      source: 'graphql',
      confidence: 'high',
      capturedAt: 7000,
    }
    remote.readProblemMetadata
      .mockResolvedValueOnce({ ok: true, metadata })
      .mockResolvedValueOnce({
        ok: true,
        metadata: { ...metadata, location: wwwLocation },
      })
    await readMetadata()
    const wwwResult = await readMetadata({ location: wwwLocation })
    expect(wwwResult.ok && wwwResult.metadata.location.host).toBe(
      'www.leetcode.com',
    )
    expect(await readMetadata({ location: wwwLocation })).toEqual(wwwResult)
    expect(remote.readProblemMetadata).toHaveBeenCalledTimes(2)
  })
})

function completeResponse(): Promise<LeetCodeSubmissionResultRemoteResponse> {
  return createLeetCodeFetchRemoteClient({
    fetch: createLeetCodeSubmissionApiFixtureFetcher(
      leetcodeAcceptedSubmissionApiFixture,
    ),
    now: () => 7000,
  }).readSubmissionResult(request)
}

function completeContent(location: LeetCodeProblemLocation) {
  const content: LeetCodeProblemContent = {
    location,
    statement: 'Return indices.',
    examples: [],
    constraints: [],
    followUps: [],
    completeness: 'complete',
    hints: [],
    source: 'graphql',
    confidence: 'high',
    capturedAt: 7000,
    contentFingerprint: 'complete-context',
  }
  return { ok: true, content } as const
}

function createLocation(
  slug: string,
  host = 'leetcode.com',
): LeetCodeProblemLocation {
  return { slug, host, url: `https://${host}/problems/${slug}/` }
}
