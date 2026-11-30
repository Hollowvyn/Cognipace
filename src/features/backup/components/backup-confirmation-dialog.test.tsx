import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { BackupConfirmationDialog } from './backup-restore-panel'

describe('BackupConfirmationDialog', () => {
  it('contains all clear actions and restores the launcher on Escape', async () => {
    const user = userEvent.setup()
    function Example() {
      const [open, setOpen] = useState(false)
      return (
        <>
          <button onClick={() => setOpen(true)} type="button">
            Clear local data
          </button>
          {open ? (
            <BackupConfirmationDialog
              confirmLabel="Clear local data"
              description="This replaces local study data."
              isPending={false}
              onCancel={() => setOpen(false)}
              onConfirm={vi.fn()}
              onSecondaryAction={vi.fn()}
              secondaryActionLabel="Export backup first"
              title="Clear local data?"
            />
          ) : null}
        </>
      )
    }
    render(<Example />)
    const launcher = screen.getByRole('button', { name: 'Clear local data' })
    await user.click(launcher)
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await user.tab()
    expect(
      within(dialog).getByRole('button', { name: 'Export backup first' }),
    ).toHaveFocus()
    await user.tab()
    expect(
      within(dialog).getByRole('button', { name: 'Clear local data' }),
    ).toHaveFocus()
    await user.tab()
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(launcher).toHaveFocus()
  })

  it('retains a focus target and pending dismissal guard during export', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    render(
      <BackupConfirmationDialog
        confirmLabel="Clear local data"
        description="This replaces local study data."
        isPending={false}
        onCancel={onCancel}
        onConfirm={vi.fn()}
        secondaryActionPending
        title="Clear local data?"
      />,
    )
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveFocus()
    await user.tab()
    expect(dialog).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(onCancel).not.toHaveBeenCalled()
  })
})
