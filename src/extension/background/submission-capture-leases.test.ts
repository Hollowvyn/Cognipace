import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createNotesTestContext } from '@/features/notes/testing/notes-test-context'
import type { NotesScope } from '@/features/notes/domain/notes-records'
import {
  normalizeSubmissionCaptureSnapshot,
  type SubmissionCaptureSnapshot,
} from '@/features/notes/api/submission-capture-contracts'
import type {
  LeetCodeSubmissionAttempt,
  LeetCodeSubmissionResult,
} from '@/lib/leetcode'
import { notesEditOwner } from './notes-edit-scopes'
import {
  captureLeaseDurationMs,
  createSubmissionCaptureLeases,
} from './submission-capture-leases'

const clickedAt = Date.parse('2026-11-28T12:00:00Z')
const slug = 'two-sum'
const url = `https://leetcode.com/problems/${slug}/`
const owner = notesEditOwner('content-script', {
  tab: { id: 7 },
  documentId: 'document-a',
  url,
})
const attempt: LeetCodeSubmissionAttempt = {
  attemptId: 'attempt-1',
  location: { host: 'leetcode.com', slug, url },
  clickedAt,
  submitButtonText: 'Submit',
  submittedCodeSnapshot: {
    code: '  solution()\n',
    language: 'JavaScript',
    source: 'monaco',
    completeness: 'partial',
    capturedAt: clickedAt,
  },
}
const result: LeetCodeSubmissionResult = {
  location: attempt.location,
  submissionId: '123',
  source: 'api',
  status: 'accepted',
  statusText: 'Accepted',
  checkedAt: clickedAt + 50,
  runtime: null,
  memory: null,
  passedTestCount: 6,
  totalTestCount: 6,
  failingTestcase: null,
  errorMessage: null,
  compileError: null,
  runtimeError: null,
  lastTestcase: null,
  codeOutput: null,
  expectedOutput: null,
  stdOutput: null,
  resultCodeSnapshot: {
    ...attempt.submittedCodeSnapshot,
    source: 'api',
    completeness: 'complete',
  },
}

function poll(source = attempt, submissionId?: string) {
  return {
    attemptId: source.attemptId,
    location: source.location,
    click: {
      location: source.location,
      clickedAt: source.clickedAt,
      buttonText: source.submitButtonText,
    },
    submittedCodeSnapshot: source.submittedCodeSnapshot,
    submissionId,
  }
}

describe('submission capture leases', () => {
  let context: Awaited<ReturnType<typeof createNotesTestContext>>
  let scope: NotesScope
  let currentScope: NotesScope
  let now: number
  const leases = () =>
    createSubmissionCaptureLeases(
      context.localStore,
      () => Promise.resolve(currentScope),
      () => now,
    )
  async function begin(source = attempt, captureOwner = owner) {
    const result = await leases().begin(captureOwner, {
      expectedScope: scope,
      attempt: source,
    })
    if (result.status !== 'ready') throw new Error('Capture did not begin.')
    return result.captureLeaseId
  }

  beforeEach(async () => {
    context = await createNotesTestContext()
    scope = await context.repository.acquireScope(slug)
    currentScope = scope
    now = clickedAt + 100
  })
  afterEach(async () => context.close())

  it('persists an opaque retry identity and a digest without original code', async () => {
    const first = await begin()
    expect(await begin()).toBe(first)
    expect(await leases().validatePoll(owner, first, poll())).toMatchObject({
      scope,
      attemptId: attempt.attemptId,
      verifiedExternalSubmissionId: null,
    })
    const stored = await context.localStore.readRecord([
      'notes-capture-lease',
      first,
    ])
    if (
      typeof stored !== 'object' ||
      !stored ||
      !('observationDigest' in stored)
    )
      throw new Error('Capture receipt has no source digest.')
    expect(stored.observationDigest).toMatch(/^[a-f0-9]{64}$/)
    expect(JSON.stringify(stored)).not.toContain('solution()')
  })

  it('binds the oversized marker as part of the bounded observation', async () => {
    const oversized: SubmissionCaptureSnapshot =
      normalizeSubmissionCaptureSnapshot({
        ...attempt.submittedCodeSnapshot,
        completeness: 'complete',
        code: 'é'.repeat(140_000),
      })
    expect(oversized).toMatchObject({
      code: null,
      completeness: 'missing',
      codeUnavailableReason: 'oversized',
    })
    const source = { ...attempt, submittedCodeSnapshot: oversized }
    const id = await begin(source)
    await expect(
      leases().validatePoll(owner, id, poll(source)),
    ).resolves.toMatchObject({
      attemptId: source.attemptId,
    })
    const plainMissing = { ...source, submittedCodeSnapshot: { ...oversized } }
    delete plainMissing.submittedCodeSnapshot.codeUnavailableReason
    await expect(
      leases().validatePoll(owner, id, poll(plainMissing)),
    ).rejects.toThrow()
  })

  it('rejects altered code, click, problem, or document after the begin', async () => {
    const id = await begin()
    const changed = {
      ...attempt,
      submittedCodeSnapshot: {
        ...attempt.submittedCodeSnapshot,
        code: 'solution()',
      },
    }
    await expect(
      leases().validatePoll(owner, id, poll(changed)),
    ).rejects.toThrow()
    await expect(
      leases().validatePoll(
        owner,
        id,
        poll({ ...attempt, clickedAt: clickedAt + 1 }),
      ),
    ).rejects.toThrow()
    await expect(
      leases().validatePoll({ ...owner, documentId: 'document-b' }, id, poll()),
    ).rejects.toThrow()
    await expect(
      leases().validateDom(owner, id, changed, { ...result, source: 'dom' }),
    ).rejects.toThrow()
    await expect(
      leases().validateDom(owner, id, attempt, {
        ...result,
        source: 'dom',
        location: { ...result.location, slug: 'other-problem' },
      }),
    ).rejects.toThrow()
  })

  it('uses a DOM ID provisionally and allows only the verified API pin on polls', async () => {
    const id = await begin()
    const dom = { ...result, source: 'dom' as const }
    expect(
      (await leases().validateDom(owner, id, attempt, dom))
        .verifiedExternalSubmissionId,
    ).toBeNull()
    await expect(
      leases().validatePoll(owner, id, poll(attempt, '123')),
    ).rejects.toThrow()
    await expect(
      leases().pinVerifiedExternalSubmission(owner, id, dom),
    ).rejects.toThrow()
    expect(
      (await leases().pinVerifiedExternalSubmission(owner, id, result))
        .verifiedExternalSubmissionId,
    ).toBe('123')
    expect(
      (await leases().validatePoll(owner, id, poll(attempt, '123')))
        .verifiedExternalSubmissionId,
    ).toBe('123')
    await expect(
      leases().validatePoll(owner, id, poll(attempt, '456')),
    ).rejects.toThrow()
    await expect(
      leases().validateDom(owner, id, attempt, { ...dom, submissionId: '456' }),
    ).rejects.toThrow()
    await expect(
      leases().pinVerifiedExternalSubmission(owner, id, {
        ...result,
        submissionId: '456',
      }),
    ).rejects.toThrow()
  })

  it('keeps the first verified external claim across restart and competing host aliases', async () => {
    const first = await begin()
    await leases().pinVerifiedExternalSubmission(owner, first, result)
    const otherOwner = {
      ...owner,
      tabId: 8,
      documentId: 'document-b',
      host: 'www.leetcode.com',
    }
    const other = {
      ...attempt,
      attemptId: 'attempt-2',
      location: { ...attempt.location, host: otherOwner.host },
    }
    const second = await begin(other, otherOwner)
    const outcomes = await Promise.allSettled([
      leases().pinVerifiedExternalSubmission(owner, first, result),
      leases().pinVerifiedExternalSubmission(otherOwner, second, {
        ...result,
        location: other.location,
      }),
    ])
    expect(outcomes.map(({ status }) => status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ])
    const persisted = await Promise.all([
      leases().read(owner, first),
      leases().read(otherOwner, second),
    ])
    expect(
      persisted.map((row) => row.verifiedExternalSubmissionId).filter(Boolean),
    ).toEqual(['123'])
  })

  it.each([false, true])(
    'refuses first attribution for overlapping unpinned attempts (another tab: %s)',
    async (otherTab) => {
      const first = await begin()
      const secondOwner = otherTab
        ? { ...owner, tabId: 27, documentId: 'document-other-tab' }
        : owner
      const secondAttempt = { ...attempt, attemptId: 'attempt-2' }
      const second = await begin(secondAttempt, secondOwner)
      await expect(
        leases().pinVerifiedExternalSubmission(owner, first, result),
      ).rejects.toMatchObject({
        reason: 'identity-conflict',
      })
      await expect(
        leases().validateDom(secondOwner, second, secondAttempt, {
          ...result,
          source: 'dom',
        }),
      ).rejects.toMatchObject({
        reason: 'identity-conflict',
      })
    },
  )

  it('accepts a distinct result if the earlier overlapping attempt was already pinned', async () => {
    const first = await begin()
    await leases().pinVerifiedExternalSubmission(owner, first, result)
    const second = await begin({ ...attempt, attemptId: 'attempt-2' })
    await expect(
      leases().pinVerifiedExternalSubmission(owner, second, {
        ...result,
        submissionId: '456',
      }),
    ).resolves.toMatchObject({ verifiedExternalSubmissionId: '456' })
  })

  it('fences expiry, changed scope, and a mismatched begin replay', async () => {
    const id = await begin()
    await expect(
      begin({
        ...attempt,
        submittedCodeSnapshot: {
          ...attempt.submittedCodeSnapshot,
          code: 'different',
        },
      }),
    ).rejects.toThrow()
    currentScope = { ...scope, problemToken: 'after-reset' }
    await expect(
      leases().begin(owner, { expectedScope: scope, attempt }),
    ).resolves.toEqual({ status: 'stale-scope' })
    await expect(
      leases().begin(owner, { expectedScope: currentScope, attempt }),
    ).resolves.toEqual({ status: 'stale-scope' })
    await expect(leases().read(owner, id)).rejects.toThrow('stale')
    currentScope = scope
    now = clickedAt + captureLeaseDurationMs
    await expect(leases().read(owner, id)).rejects.toThrow('expired')
    await expect(
      leases().begin(owner, { expectedScope: scope, attempt }),
    ).resolves.toEqual({ status: 'expired' })
  })
})
