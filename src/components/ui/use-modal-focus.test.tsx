import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useRef, useState } from 'react'
import { describe, expect, it } from 'vitest'

import { useModalFocus } from './use-modal-focus'

describe('useModalFocus', () => {
  it('ignores hidden controls and redirects programmatic focus into the modal', async () => {
    const user = userEvent.setup()
    render(<Example />)
    const outside = screen.getByRole('button', { name: 'Open' })
    await user.click(outside)
    const first = screen.getByRole('button', { name: 'First' })
    const last = screen.getByRole('button', { name: 'Close' })
    expect(first).toHaveFocus()
    await user.tab({ shift: true })
    expect(last).toHaveFocus()
    await user.tab()
    expect(first).toHaveFocus()
    outside.focus()
    expect(first).toHaveFocus()
  })

  it('restores prior inert state and body scrolling after closing', async () => {
    const user = userEvent.setup()
    document.body.style.overflow = 'auto'
    render(<Example />)
    await user.click(screen.getByRole('button', { name: 'Open' }))
    expect(document.body.style.overflow).toBe('hidden')
    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(document.body.style.overflow).toBe('auto')
    expect(screen.getByTestId('already-inert')).toHaveAttribute('inert')
    document.body.style.overflow = ''
  })
})

function Example() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)} type="button">
        Open
      </button>
      <div data-testid="already-inert" inert>
        Existing inert content
      </div>
      {open ? <ExampleDialog onDismiss={() => setOpen(false)} /> : null}
    </>
  )
}

function ExampleDialog({ onDismiss }: { onDismiss: () => void }) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const onKeyDown = useModalFocus({ dialogRef, onDismiss })
  return (
    <div
      aria-label="Example"
      aria-modal="true"
      onKeyDown={onKeyDown}
      ref={dialogRef}
      role="dialog"
      tabIndex={-1}
    >
      <div hidden>
        <button type="button">Hidden</button>
      </div>
      <button type="button">First</button>
      <button onClick={onDismiss} type="button">
        Close
      </button>
      <details>
        <summary tabIndex={-1}>Optional information</summary>
        <button type="button">Hidden disclosure control</button>
      </details>
    </div>
  )
}
