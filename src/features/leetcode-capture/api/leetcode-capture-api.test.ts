import { afterEach, describe, expect, it, vi } from 'vitest'
import { sendMessage } from '@/extension/runtime-client'
import { createLeetCodeCaptureRemoteClient } from './leetcode-capture-api'
vi.mock('@/extension/runtime-client', () => ({ sendMessage: vi.fn() }))
const location = {
  slug: 'two-sum',
  url: 'https://leetcode.com/problems/two-sum/',
  host: 'leetcode.com',
}
describe('LeetCode capture remote adapter', () => {
  afterEach(() => vi.clearAllMocks())
  it('forwards identity, pinned submission and refresh fields through runtime messages', async () => {
    vi.mocked(sendMessage).mockResolvedValue({ result: null, debugEvents: [] })
    const client = createLeetCodeCaptureRemoteClient({
      getAuth: () => ({ csrfToken: null }),
    })
    const request = {
      location,
      attemptId: 'attempt-fixed',
      click: { location, clickedAt: 5000, buttonText: 'Submit' },
      submittedCodeSnapshot: {
        code: 'return []',
        language: 'Python3',
        source: 'monaco' as const,
        completeness: 'partial' as const,
        capturedAt: 5000,
      },
      submissionId: '1234567890',
      refresh: true,
    }
    await client.readSubmissionResult(request)
    expect(sendMessage).toHaveBeenCalledWith('leetcode.readSubmissionResult', {
      ...request,
      surface: 'content-script',
      auth: { csrfToken: null },
    })
  })
  it('forwards problem refresh through runtime messages', async () => {
    vi.mocked(sendMessage).mockResolvedValue({
      ok: false,
      errorMessage: 'Missing content',
    })
    const client = createLeetCodeCaptureRemoteClient({
      getAuth: () => ({ csrfToken: null }),
    })
    await client.readProblemContent({ location, refresh: true })
    expect(sendMessage).toHaveBeenCalledWith('leetcode.readProblemContent', {
      location,
      refresh: true,
      surface: 'content-script',
      auth: { csrfToken: null },
    })
  })

  it('carries a capture lease and returns archive status independently of the poll data', async () => {
    const response = {
      result: null,
      debugEvents: [],
      archive: { status: 'unsaved' as const },
    }
    vi.mocked(sendMessage).mockResolvedValue(response)
    const client = createLeetCodeCaptureRemoteClient({
      getAuth: () => ({ csrfToken: null }),
    })
    const request = {
      location,
      attemptId: 'attempt-fixed',
      captureLeaseId: '019aaa00-0000-7000-8000-000000000001',
      click: { location, clickedAt: 5000, buttonText: 'Submit' },
      submittedCodeSnapshot: {
        code: null,
        language: 'Python3',
        source: 'monaco' as const,
        completeness: 'missing' as const,
        capturedAt: 5000,
        codeUnavailableReason: 'oversized' as const,
      },
    }

    expect(await client.readSubmissionResult(request)).toEqual(response)
    expect(sendMessage).toHaveBeenCalledWith(
      'leetcode.readSubmissionResult',
      expect.objectContaining({
        captureLeaseId: request.captureLeaseId,
        submittedCodeSnapshot: request.submittedCodeSnapshot,
      }),
    )
  })
})
