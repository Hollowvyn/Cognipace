import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, it, vi } from 'vitest'
import { makeNoteDocument } from '../testing/notes-fixtures'
import {
  NoteConflictPanel,
  type NoteConflictPanelProps,
} from './note-conflict-panel'

const stored = makeNoteDocument({
  markdown: 'A newer note.',
  revision: 2,
  updatedAt: '2026-11-28T16:00:00Z',
})
function conflictProps() {
  return {
    draft: 'My draft.',
    conflict: { document: stored, reviewed: false },
    copyStatus: 'idle',
    onReviewSaved: vi.fn(),
    onLoadSaved: vi.fn(),
    onReplaceSaved: vi.fn(),
    onCopyDraft: vi
      .fn<NoteConflictPanelProps['onCopyDraft']>()
      .mockResolvedValue(undefined),
  } satisfies NoteConflictPanelProps
}

function ConflictHarness({ props }: { props: NoteConflictPanelProps }) {
  const [reviewed, setReviewed] = useState(false)
  return (
    <NoteConflictPanel
      {...props}
      conflict={{ ...props.conflict, reviewed }}
      onReviewSaved={() => {
        props.onReviewSaved()
        setReviewed(true)
      }}
    />
  )
}

it('preserves the draft and gates explicit replacement on reviewing the saved version', async () => {
  const user = userEvent.setup()
  const props = conflictProps()
  render(<ConflictHarness props={props} />)

  expect(screen.getByRole('region', { name: 'Your draft' })).toHaveTextContent(
    'My draft.',
  )
  expect(
    screen.queryByRole('region', { name: 'Saved version' }),
  ).not.toBeInTheDocument()
  const replace = screen.getByRole('button', { name: 'Replace saved version' })
  expect(replace).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Copy my draft' }))
  expect(props.onCopyDraft).toHaveBeenCalledTimes(1)
  expect(props.onReplaceSaved).not.toHaveBeenCalled()

  await user.click(screen.getByRole('button', { name: 'Review saved version' }))
  expect(
    screen.getByRole('region', { name: 'Saved version' }),
  ).toHaveTextContent('A newer note.')
  expect(screen.getByRole('heading', { name: 'Saved version' })).toHaveFocus()
  expect(replace).toBeEnabled()
  await user.click(replace)
  expect(props.onReplaceSaved).toHaveBeenCalledTimes(1)
})

it('calls Load saved version only on explicit action and announces successful copy', async () => {
  const user = userEvent.setup()
  const props = conflictProps()
  render(
    <NoteConflictPanel
      {...props}
      conflict={{ ...props.conflict, reviewed: true }}
      copyStatus="copied"
    />,
  )
  expect(props.onLoadSaved).not.toHaveBeenCalled()
  expect(screen.getByText('Draft copied.')).toBeVisible()
  const load = screen.getByRole('button', { name: 'Load saved version' })
  expect(load).toHaveAccessibleDescription(
    'Loading the saved version discards your draft.',
  )
  await user.click(load)
  expect(props.onLoadSaved).toHaveBeenCalledTimes(1)
  expect(props.onReplaceSaved).not.toHaveBeenCalled()
})
