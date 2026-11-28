import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { makeNotesFeedback } from '../testing/notes-fixtures'
import { SavedAiNotes } from './saved-ai-notes'
import type { SavedAiNotesController } from '../hooks/use-saved-ai-notes'

const read = vi.hoisted(() => vi.fn())
vi.mock('../api/notes-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/notes-api')>()),
  getNotesAssessmentViaRuntime: read,
}))

it('keeps saved disclosures closed and loads only the opened report', async () => {
  const feedback = makeNotesFeedback()
  read.mockResolvedValue({ feedback, implementation: null })
  const change = vi.fn()
  const controller: SavedAiNotesController = {
    status: 'ready',
    mutation: { status: 'idle' },
    opened: [],
    canModify: true,
    items: [
      {
        problemSlug: 'two-sum',
        assessmentId: 'assessment',
        savedAt: '2026-10-31T12:00:00Z',
        source: {
          submissionId: 'submission',
          submittedAt: '2026-10-30T12:00:00Z',
          status: 'accepted',
          language: 'Kotlin',
        },
      },
    ],
    setSaved: change,
    setDisclosure: vi.fn(),
    retry: vi.fn(),
    reload: vi.fn(),
  }
  const queryClient = new QueryClient()
  const view = (opened: string[]) => (
    <QueryClientProvider client={queryClient}>
      <SavedAiNotes
        surface="content-script"
        problemSlug="two-sum"
        controller={{ ...controller, opened }}
      />
    </QueryClientProvider>
  )
  const rendered = render(view([]))
  expect(screen.getByText(/Accepted · Kotlin/)).toBeVisible()
  expect(read).not.toHaveBeenCalled()
  rendered.rerender(view(['assessment']))
  await waitFor(() => expect(screen.getByText(feedback.summary)).toBeVisible())
  expect(read).toHaveBeenCalledExactlyOnceWith({
    surface: 'content-script',
    problemSlug: 'two-sum',
    assessmentId: 'assessment',
  })
  fireEvent.click(screen.getByRole('button', { name: 'Remove from notes' }))
  expect(change).toHaveBeenCalledExactlyOnceWith('assessment', false)
  expect(
    screen.queryByRole('button', { name: /generate/i }),
  ).not.toBeInTheDocument()
})
