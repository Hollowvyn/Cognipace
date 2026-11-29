import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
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
  const user = userEvent.setup()
  const feedback = makeNotesFeedback()
  read.mockResolvedValue({ feedback, implementation: null })
  const change = vi.fn()
  const scope = { datasetToken: 'dataset', problemToken: 'problem' }
  const controller: Omit<SavedAiNotesController, 'opened' | 'setDisclosure'> = {
    status: 'ready',
    mutation: { status: 'idle' },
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
    retry: vi.fn(),
    reload: vi.fn(),
  }
  const queryClient = new QueryClient()
  function View() {
    const [opened, setOpened] = useState<string[]>([])
    return (
      <QueryClientProvider client={queryClient}>
        <SavedAiNotes
          surface="content-script"
          problemSlug="two-sum"
          scope={scope}
          controller={{
            ...controller,
            opened,
            setDisclosure: (id, open) => setOpened(open ? [id] : []),
          }}
        />
      </QueryClientProvider>
    )
  }
  render(<View />)
  expect(screen.getByText(/Accepted · Kotlin/)).toBeVisible()
  expect(read).not.toHaveBeenCalled()
  await user.click(screen.getByText('AI notes · Saved'))
  expect(await screen.findByText(feedback.summary)).toBeVisible()
  expect(read).toHaveBeenCalledExactlyOnceWith({
    surface: 'content-script',
    problemSlug: 'two-sum',
    assessmentId: 'assessment',
    expectedScope: scope,
  })
  await user.click(screen.getByRole('button', { name: 'Remove from notes' }))
  expect(change).toHaveBeenCalledExactlyOnceWith('assessment', false)
  expect(
    screen.queryByRole('button', { name: /generate/i }),
  ).not.toBeInTheDocument()
})
