import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { RouteModal } from './route-modal'

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))
vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => navigate,
  Link: ({ children, to }: { children: ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}))

describe('RouteModal focus', () => {
  it('keeps form actions in the same focus cycle as the heading and fields', async () => {
    const user = userEvent.setup()
    render(
      <RouteModal closeTo="/tracks" title="New Track" variant="form">
        <label>
          Title
          <input />
        </label>
        <button type="button">Cancel</button>
        <button type="button">Save</button>
      </RouteModal>,
    )
    const dialog = screen.getByRole('dialog', { name: 'New Track' })
    expect(within(dialog).getByRole('link', { name: 'Close' })).toHaveFocus()
    await user.tab({ shift: true })
    expect(within(dialog).getByRole('button', { name: 'Save' })).toHaveFocus()
    await user.tab()
    expect(within(dialog).getByRole('link', { name: 'Close' })).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(navigate).toHaveBeenCalledWith({ to: '/tracks', replace: true })
  })

  it('holds focus and ignores Escape while dismissal is disabled', async () => {
    const user = userEvent.setup()
    navigate.mockClear()
    render(
      <RouteModal closeTo="/tracks" dismissDisabled title="Saving track" />,
    )
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveFocus()
    await user.tab()
    expect(dialog).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(navigate).not.toHaveBeenCalled()
  })
})
