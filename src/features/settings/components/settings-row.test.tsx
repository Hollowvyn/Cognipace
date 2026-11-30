import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { TOOLTIP_EXIT_ANIMATION_MS } from '@/components/ui/tooltip'

import { SettingsRow } from './settings-row'

afterEach(() => {
  vi.useRealTimers()
})

function renderHelp() {
  render(
    <SettingsRow
      hint="Long reading guidance with a final recovery instruction."
      id="retention-help"
      label="Target retention"
    >
      <input aria-label="Target value" />
    </SettingsRow>,
  )
  return screen.getByRole('button', { name: 'Target retention details' })
}

it('lets a keyboard reader enter help and dismiss it with Escape or Close, returning to its launcher', async () => {
  const user = userEvent.setup()
  const launcher = renderHelp()

  await user.click(launcher)
  const help = await screen.findByRole('dialog', {
    name: 'Target retention details',
  })
  expect(launcher).toHaveAttribute('aria-controls', help.id)
  expect(help).toHaveAttribute('aria-modal', 'false')
  expect(help).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(launcher).toHaveFocus()
  expect(launcher).toHaveAttribute('aria-expanded', 'false')
  expect(help).toHaveAttribute('inert')
  await user.tab()
  expect(screen.getByRole('textbox', { name: 'Target value' })).toHaveFocus()

  await user.click(launcher)
  const reopened = await screen.findByRole('dialog', {
    name: 'Target retention details',
  })
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(reopened).toHaveAttribute('aria-hidden', 'true')
  expect(launcher).toHaveFocus()
})

it('keeps pointer-opened help beyond its idle deadline while either dialog or launcher owns focus, including reopen', () => {
  const launcher = renderHelp()
  vi.useFakeTimers()
  fireEvent.click(launcher)
  act(() => {
    vi.advanceTimersByTime(0)
  })
  const help = screen.getByRole('dialog', { name: 'Target retention details' })

  act(() => help.focus())
  act(() => {
    vi.advanceTimersByTime(10_000)
  })
  expect(help).toHaveAttribute('aria-hidden', 'false')
  act(() => launcher.focus())
  act(() => {
    vi.advanceTimersByTime(10_000)
  })
  expect(help).toHaveAttribute('aria-hidden', 'false')

  fireEvent.click(screen.getByRole('button', { name: 'Close' }))
  expect(launcher).toHaveFocus()
  fireEvent.click(launcher)
  act(() => {
    vi.advanceTimersByTime(10_000)
  })
  expect(screen.getByRole('dialog')).toHaveFocus()
})

it('keeps keyboard-opened help available while its reader remains focused', async () => {
  const user = userEvent.setup()
  const launcher = renderHelp()
  await user.tab()
  expect(launcher).toHaveFocus()
  await user.keyboard('{Enter}')
  const help = await screen.findByRole('dialog', {
    name: 'Target retention details',
  })
  vi.useFakeTimers()
  act(() => {
    vi.advanceTimersByTime(10_000)
  })
  expect(help).toHaveFocus()
  expect(help).toHaveAttribute('aria-hidden', 'false')
})

it('pauses the deadline for a hovered help owner after keyboard focus leaves the window', () => {
  const launcher = renderHelp()
  vi.useFakeTimers()
  fireEvent.click(launcher)
  act(() => {
    vi.advanceTimersByTime(0)
  })
  const help = screen.getByRole('dialog')
  const owner = launcher.parentElement!
  fireEvent.pointerEnter(owner)
  act(() => help.blur())
  act(() => {
    vi.advanceTimersByTime(10_000)
  })
  expect(help).toHaveAttribute('aria-hidden', 'false')
  fireEvent.pointerLeave(owner)
  act(() => {
    vi.advanceTimersByTime(6000 + TOOLTIP_EXIT_ANIMATION_MS)
  })
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('dismisses nonmodal help when focus moves to the next setting', async () => {
  const user = userEvent.setup()
  const launcher = renderHelp()
  await user.click(launcher)
  await user.tab()
  await user.tab()
  expect(screen.getByRole('textbox', { name: 'Target value' })).toHaveFocus()
  expect(launcher).toHaveAttribute('aria-expanded', 'false')
})
