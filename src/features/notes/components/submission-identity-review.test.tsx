import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  listSubmissionIdentityConflictsViaRuntime,
  readNotesEditorViaRuntime,
  resolveSubmissionIdentityViaRuntime,
} from '../api/notes-api'
import type { NotesResult } from '../api/notes-contracts'
import { SubmissionIdentityReview } from './submission-identity-review'

vi.mock('../api/notes-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/notes-api')>()),
  listSubmissionIdentityConflictsViaRuntime: vi.fn(),
  readNotesEditorViaRuntime: vi.fn(),
  resolveSubmissionIdentityViaRuntime: vi.fn(),
}))

const scope = { datasetToken: 'dataset', problemToken: 'problem' }
const metadata = {
  submittedAt: '2026-11-28T20:30:00.000Z',
  status: 'accepted' as const,
  statusText: 'Accepted',
  language: 'TypeScript',
  completeness: 'complete' as const,
}
const document = (revision: number, markdown: string) => ({
  formatVersion: 1 as const,
  revision,
  markdown,
  updatedAt: metadata.submittedAt,
})
const conflict = {
  provisionalSubmissionId: 'first',
  canonicalSubmissionId: 'second',
  externalSubmissionId: '123',
  provisional: { ...metadata, reflectionRevision: 3 },
  canonical: { ...metadata, reflectionRevision: 7 },
}
const list: NotesResult<'notes.listSubmissionIdentityConflicts'> = {
  scope,
  conflicts: [conflict],
}
let provisional = document(3, '# First reflection')
let canonical = document(7, '# Second reflection')

beforeEach(() => {
  vi.resetAllMocks()
  provisional = document(3, '# First reflection')
  canonical = document(7, '# Second reflection')
  vi.mocked(listSubmissionIdentityConflictsViaRuntime).mockResolvedValue(list)
  vi.mocked(readNotesEditorViaRuntime).mockImplementation(({ target }) =>
    Promise.resolve({
      scope,
      document:
        target.kind === 'reflection' && target.submissionId === 'first'
          ? provisional
          : canonical,
    }),
  )
})

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const onResolved = vi.fn()
  render(
    <QueryClientProvider client={client}>
      <SubmissionIdentityReview
        problemSlug="two-sum"
        scope={scope}
        enabled
        onResolved={onResolved}
      />
    </QueryClientProvider>,
  )
  return { client, onResolved }
}

async function openReview() {
  fireEvent.click(
    await screen.findByRole('button', { name: /review matching submissions/i }),
  )
  expect(await screen.findByText('# First reflection')).toBeInTheDocument()
  expect(screen.getByText('# Second reflection')).toBeInTheDocument()
  return {
    merge: screen.getByRole('button', { name: 'Combine submissions' }),
    draft: screen.getByRole('textbox', { name: 'Final reflection' }),
    reviewed: screen.getByRole('checkbox', {
      name: /reviewed both reflections/i,
    }),
  }
}

describe('submission identity review', () => {
  it('requires explicit review and retries the exact command after a lost response', async () => {
    const { onResolved, client } = setup()
    vi.mocked(resolveSubmissionIdentityViaRuntime)
      .mockRejectedValueOnce(new Error('connection lost'))
      .mockResolvedValueOnce({
        status: 'resolved',
        canonicalSubmissionId: 'second',
        document: document(8, 'My final reflection'),
      })
    expect(readNotesEditorViaRuntime).not.toHaveBeenCalled()
    const { merge, draft, reviewed } = await openReview()
    expect(merge).toBeDisabled()
    fireEvent.change(draft, { target: { value: 'My final reflection' } })
    expect(merge).toBeDisabled()
    fireEvent.click(reviewed)
    fireEvent.click(merge)
    const retry = await screen.findByRole('button', {
      name: 'Retry resolution',
    })
    expect(readNotesEditorViaRuntime).toHaveBeenCalledTimes(2)
    expect(
      vi.mocked(resolveSubmissionIdentityViaRuntime).mock.calls[0]?.[0],
    ).toMatchObject({
      surface: 'dashboard',
      command: {
        problemSlug: 'two-sum',
        scope,
        provisionalSubmissionId: 'first',
        canonicalSubmissionId: 'second',
        expectedProvisionalReflectionRevision: 3,
        expectedCanonicalReflectionRevision: 7,
        markdown: 'My final reflection',
      },
    })
    vi.mocked(listSubmissionIdentityConflictsViaRuntime).mockResolvedValue({
      scope,
      conflicts: [],
    })
    await client.invalidateQueries()
    fireEvent.click(retry)
    await waitFor(() => expect(onResolved).toHaveBeenCalledWith('second'))
    expect(
      vi.mocked(resolveSubmissionIdentityViaRuntime).mock.calls[1]?.[0],
    ).toEqual(vi.mocked(resolveSubmissionIdentityViaRuntime).mock.calls[0]?.[0])
  })

  it('retains final Markdown and requires renewed review of changed reflections', async () => {
    setup()
    vi.mocked(resolveSubmissionIdentityViaRuntime).mockImplementationOnce(
      () => {
        canonical = document(8, '# Edited by another tab')
        return Promise.resolve({
          status: 'reflection-conflict',
          provisionalReflectionRevision: 3,
          canonicalReflectionRevision: 8,
        })
      },
    )
    const { draft, reviewed, merge } = await openReview()
    fireEvent.change(draft, { target: { value: 'My unsaved merge' } })
    fireEvent.click(reviewed)
    fireEvent.click(merge)
    expect(
      await screen.findByText('# Edited by another tab'),
    ).toBeInTheDocument()
    expect(draft).toHaveValue('My unsaved merge')
    expect(reviewed).not.toBeChecked()
    expect(merge).toBeDisabled()
  })

  it('clears confirmation when the user chooses another source or edits the final text', async () => {
    setup()
    const { draft, reviewed, merge } = await openReview()
    fireEvent.click(
      screen.getByRole('button', { name: 'Use first capture reflection' }),
    )
    fireEvent.click(reviewed)
    expect(merge).toBeEnabled()

    fireEvent.click(
      screen.getByRole('button', { name: 'Use verified capture reflection' }),
    )
    expect(draft).toHaveValue('# Second reflection')
    expect(reviewed).not.toBeChecked()
    expect(merge).toBeDisabled()

    fireEvent.click(reviewed)
    fireEvent.change(draft, { target: { value: '' } })
    expect(reviewed).not.toBeChecked()
    expect(merge).toBeDisabled()
    expect(resolveSubmissionIdentityViaRuntime).not.toHaveBeenCalled()
  })
})
