import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { ProblemBulkMetadataDialog } from './problem-bulk-metadata-dialog'
import { ProblemConfirmationDialog } from './problem-confirmation-dialog'

describe('Library modal focus', () => {
  it('returns bulk success to Library when clearing the selection removes its launcher', async () => {
    const user = userEvent.setup()
    function Example() {
      const [state, setState] = useState<'closed' | 'open' | 'cleared'>(
        'closed',
      )
      return (
        <main>
          <h1>Library</h1>
          {state !== 'cleared' && (
            <button onClick={() => setState('open')}>Edit metadata</button>
          )}
          {state === 'open' && (
            <ProblemBulkMetadataDialog
              options={{ companies: [], topics: [] }}
              pending={false}
              selectedCount={2}
              onCancel={() => setState('closed')}
              onSubmit={() => setState('cleared')}
            />
          )}
        </main>
      )
    }
    render(<Example />)
    await user.click(screen.getByRole('button', { name: 'Edit metadata' }))
    await user.click(screen.getByRole('checkbox', { name: 'Set difficulty' }))
    await user.click(screen.getByRole('button', { name: 'Update Problems' }))
    expect(screen.getByRole('heading', { name: 'Library' })).toHaveFocus()
  })

  it.each(['bulk', 'delete'] as const)(
    'contains keyboard focus and restores the %s launcher on Escape',
    async (kind) => {
      const user = userEvent.setup()
      render(<DialogExample kind={kind} />)
      const launcher = screen.getByRole('button', { name: 'Open dialog' })
      await user.click(launcher)
      const dialog = screen.getByRole('dialog')
      const cancel = within(dialog).getByRole('button', { name: 'Cancel' })
      expect(cancel).toHaveFocus()

      await user.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
      await user.tab({ shift: true })
      expect(cancel).toHaveFocus()

      // Cycling well beyond the number of controls must never reach the pager.
      for (let index = 0; index < 12; index += 1) {
        await user.tab()
        expect(dialog).toContainElement(document.activeElement as HTMLElement)
      }

      await user.keyboard('{Escape}')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(launcher).toHaveFocus()
    },
  )

  it.each(['bulk', 'delete'] as const)(
    'makes the %s background inert and restores it on Cancel',
    async (kind) => {
      const user = userEvent.setup()
      render(<DialogExample kind={kind} />)
      const launcher = screen.getByRole('button', { name: 'Open dialog' })
      const background = screen.getByTestId('background')
      await user.click(launcher)
      expect(background).toHaveAttribute('inert')
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(background).not.toHaveAttribute('inert')
      expect(launcher).toHaveFocus()
    },
  )

  it('keeps a pending dialog focusable when all actions are disabled', async () => {
    const user = userEvent.setup()
    const onCancel = vi.fn()
    render(
      <ProblemConfirmationDialog
        confirmLabel="Delete Problem"
        description="Delete this problem?"
        onCancel={onCancel}
        onConfirm={vi.fn()}
        pending
        title="Delete problem?"
      />,
    )
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveFocus()
    await user.tab()
    expect(dialog).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(onCancel).not.toHaveBeenCalled()
  })

  it('focuses the Library heading when confirmation removes the launcher', async () => {
    const user = userEvent.setup()
    function DeletingExample() {
      const [state, setState] = useState<'closed' | 'open' | 'deleted'>(
        'closed',
      )
      return (
        <main>
          <h1>Library</h1>
          {state !== 'deleted' ? (
            <button onClick={() => setState('open')} type="button">
              Delete
            </button>
          ) : null}
          {state === 'open' ? (
            <ProblemConfirmationDialog
              confirmLabel="Delete Problem"
              description="Delete this problem?"
              onCancel={() => setState('closed')}
              onConfirm={() => setState('deleted')}
              pending={false}
              title="Delete problem?"
            />
          ) : null}
        </main>
      )
    }
    render(<DeletingExample />)
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Delete Problem' }))
    expect(screen.getByRole('heading', { name: 'Library' })).toHaveFocus()
  })
})

function DialogExample({ kind }: { kind: 'bulk' | 'delete' }) {
  const [open, setOpen] = useState(false)
  const dismiss = () => setOpen(false)
  return (
    <main>
      <div data-testid="background">
        <button onClick={() => setOpen(true)} type="button">
          Open dialog
        </button>
        <select aria-label="Rows per page">
          <option>20</option>
        </select>
      </div>
      {open ? (
        kind === 'bulk' ? (
          <ProblemBulkMetadataDialog
            onCancel={dismiss}
            onSubmit={dismiss}
            options={{ companies: [], topics: [] }}
            pending={false}
            selectedCount={2}
          />
        ) : (
          <ProblemConfirmationDialog
            confirmLabel="Delete Problem"
            description="Delete this problem?"
            onCancel={dismiss}
            onConfirm={dismiss}
            pending={false}
            title="Delete problem?"
          />
        )
      ) : null}
    </main>
  )
}
