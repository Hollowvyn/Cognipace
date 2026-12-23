import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { DockedOverlay } from './docked-overlay'

describe('DockedOverlay', () => {
  it('moves with keyboard or single clicks and announces the resulting position', async () => {
    const user = userEvent.setup()
    const onRestore = vi.fn()
    render(<DockedOverlay onRestore={onRestore} themeMode="system" />)
    const up = screen.getByRole('button', { name: 'Move dock up' })
    const down = screen.getByRole('button', { name: 'Move dock down' })
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Dock position: bottom.')
    expect(down).toBeDisabled()
    await user.click(up)
    await waitFor(() => expect(status).not.toHaveTextContent('bottom'))
    expect(up).toHaveFocus()
    expect(onRestore).not.toHaveBeenCalled()
    await user.click(down)
    await waitFor(() =>
      expect(status).toHaveTextContent('Dock position: bottom.'),
    )
    up.focus()
    await user.keyboard('{Enter}')
    await waitFor(() => expect(status).not.toHaveTextContent('bottom'))
    const previousPosition = status.textContent
    await user.keyboard(' ')
    await waitFor(() => expect(status.textContent).not.toBe(previousPosition))
    expect(onRestore).not.toHaveBeenCalled()
  })

  it('restores the collapsed overlay from the recoverable handle', async () => {
    const user = userEvent.setup()
    const onRestore = vi.fn()

    render(<DockedOverlay onRestore={onRestore} themeMode="system" />)

    await user.click(screen.getByRole('button', { name: 'Show Overlay' }))

    expect(onRestore).toHaveBeenCalledOnce()
  })
})
