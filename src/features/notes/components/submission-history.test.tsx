import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  listNotesSubmissionsViaRuntime,
  listSubmissionIdentityConflictsViaRuntime,
} from '../api/notes-api'
import type { NotesResult } from '../api/notes-contracts'
import { SubmissionHistory } from './submission-history'

vi.mock('../api/notes-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/notes-api')>()),
  listNotesSubmissionsViaRuntime: vi.fn(),
  listSubmissionIdentityConflictsViaRuntime: vi.fn(),
}))
vi.mock('./submission-detail', () => ({
  SubmissionDetail: ({ submissionId }: { submissionId: string | null }) =>
    submissionId ? <p>Selected archive ID {submissionId}</p> : null,
}))

const scope = { datasetToken: 'dataset', problemToken: 'current' }
const submittedAt = '2026-11-28T22:05:00.000Z'
const row: NotesResult<'notes.listSubmissions'>['items'][number] = {
  id: 'first',
  problemSlug: 'two-sum',
  externalSubmissionId: null,
  host: 'leetcode.com',
  submittedAt,
  status: 'wrong-answer',
  statusText: 'Wrong Answer',
  language: 'TypeScript',
  completeness: 'missing',
  omittedDiagnostics: [],
}
const selected = vi.fn()

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(listSubmissionIdentityConflictsViaRuntime).mockResolvedValue({
    scope,
    conflicts: [],
  })
})

function setup(enabled = true) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={client}>
      <SubmissionHistory
        problemSlug="two-sum"
        scope={scope}
        submissionId="first"
        enabled={enabled}
        onSelect={selected}
      />
    </QueryClientProvider>,
  )
}

describe('submission history timeline', () => {
  it('shows a locally archived outcome and preserves a selection through a retryable next-page failure', async () => {
    vi.mocked(listNotesSubmissionsViaRuntime)
      .mockResolvedValueOnce({
        items: [row],
        nextCursor: {
          id: row.id,
          problemSlug: row.problemSlug,
          scope,
          submittedAt,
        },
      })
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({
        items: [
          {
            ...row,
            id: 'second',
            statusText: 'Accepted',
            status: 'accepted',
            completeness: 'complete',
          },
        ],
        nextCursor: null,
      })
    setup()
    const timeline = screen.getByRole('region', {
      name: 'Archived submissions',
    })
    const chosen = await within(timeline).findByRole('button', {
      name: /wrong answer.*typescript.*unavailable/i,
    })
    expect(chosen).toHaveAttribute('aria-current', 'true')
    fireEvent.click(
      screen.getByRole('button', { name: 'Load more submissions' }),
    )
    fireEvent.click(
      await screen.findByRole('button', { name: 'Retry loading more' }),
    )
    fireEvent.click(
      await within(timeline).findByRole('button', { name: /Accepted/ }),
    )
    expect(selected).toHaveBeenCalledWith('second')
    expect(chosen).toHaveAttribute('aria-current', 'true')
    expect(screen.getByText('Selected archive ID first')).toBeInTheDocument()
  })

  it('waits for the history view and shows the empty state without an external history read', async () => {
    setup(false)
    await waitFor(() =>
      expect(listNotesSubmissionsViaRuntime).not.toHaveBeenCalled(),
    )
    expect(listSubmissionIdentityConflictsViaRuntime).not.toHaveBeenCalled()
    vi.mocked(listNotesSubmissionsViaRuntime).mockResolvedValue({
      items: [],
      nextCursor: null,
    })
    setup()
    expect(
      await screen.findByText(/no submissions have been archived/i),
    ).toBeInTheDocument()
    expect(listNotesSubmissionsViaRuntime).toHaveBeenCalledTimes(1)
  })
})
