import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import { expect, it, vi } from 'vitest'
import { DeferredExpandedOverlay } from './deferred-expanded-overlay'

const gate = vi.hoisted(() => {
  let release!: () => void
  const ready = new Promise<void>((resolve) => {
    release = resolve
  })
  return { ready, release: () => release() }
})
vi.mock('./expanded-overlay-entry', async () => {
  await gate.ready
  return {
    ExpandedOverlayEntry: ({ view }: { view: { problemTitle: string } }) => (
      <p role="status">Loaded {view.problemTitle}</p>
    ),
  }
})

it('keeps collapse available while loading and forwards the existing study state when ready', async () => {
  const collapse = vi.fn()
  const props = {
    themeMode: 'light',
    commands: { onCollapse: collapse },
    view: { problemTitle: 'Retained problem' },
  } as unknown as ComponentProps<typeof DeferredExpandedOverlay>
  render(<DeferredExpandedOverlay {...props} />)
  expect(screen.getByRole('status')).toHaveTextContent(
    'Opening the study panel',
  )
  await userEvent
    .setup()
    .click(screen.getByRole('button', { name: 'Collapse Overlay' }))
  expect(collapse).toHaveBeenCalledOnce()
  await act(async () => {
    gate.release()
    await gate.ready
  })
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Loaded Retained problem',
  )
})
