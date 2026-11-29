import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { sendMessage } from '@/extension/runtime-client'
import { createProblemLibraryResponse } from '@/testing/problem-fixtures'
import { createQueryTestHarness } from '@/testing/query-test-harness'

import { createLibrarySelectionTrackDraft } from '../utils/library-selection-track-draft'
import { LibrarySelectionTrackForm } from './library-selection-track-form'

vi.mock('@/extension/runtime-client', () => ({ sendMessage: vi.fn() }))
vi.mock('./track-form', () => ({
  TrackForm: ({
    initialDraft,
    onSaved,
  }: {
    initialDraft: { selectedCount: number }
    onSaved: () => void
  }) => (
    <button onClick={onSaved} type="button">
      Save {initialDraft.selectedCount} selected problems
    </button>
  ),
}))

afterEach(() => vi.restoreAllMocks())

describe('LibrarySelectionTrackForm storage recovery', () => {
  it('retains selected problems with actionable storage guidance and completes saving', async () => {
    const user = userEvent.setup()
    vi.spyOn(globalThis, 'sessionStorage', 'get').mockImplementation(() => {
      throw new Error('blocked')
    })
    const draft = createLibrarySelectionTrackDraft(['binary-search'])
    vi.mocked(sendMessage).mockResolvedValue(createProblemLibraryResponse())
    const onSaved = vi.fn()
    const { wrapper } = createQueryTestHarness()
    render(
      <LibrarySelectionTrackForm
        draftId={draft.id}
        onCancel={vi.fn()}
        onSaved={onSaved}
      />,
      { wrapper },
    )
    expect(
      await screen.findByText(/Browser storage is unavailable/),
    ).toHaveTextContent('Keep this tab open until you save the track.')
    await user.click(
      screen.getByRole('button', { name: 'Save 1 selected problems' }),
    )
    expect(onSaved).toHaveBeenCalledTimes(1)
  })

  it('offers selection recovery when no copy is available', () => {
    vi.spyOn(globalThis, 'sessionStorage', 'get').mockImplementation(() => {
      throw new Error('blocked')
    })
    vi.mocked(sendMessage).mockResolvedValue(createProblemLibraryResponse())
    const { wrapper } = createQueryTestHarness()
    render(
      <LibrarySelectionTrackForm
        draftId="never-created"
        onCancel={vi.fn()}
        onSaved={vi.fn()}
      />,
      { wrapper },
    )
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Track selection draft was not found.',
    )
    expect(
      screen.getByText(/Select the problems again in Library/),
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Return to Library' }),
    ).toBeVisible()
  })
})
