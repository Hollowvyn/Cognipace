import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'

import { panViewport, type RetentionViewport } from './retention-map-model'
import { RetentionMapControls } from './retention-map-controls'

const full: RetentionViewport = { duration: [1, 1000], recall: [0, 1] }

describe('Retention map controls', () => {
  it('offers named pan buttons, preserves their clamp, and announces the resulting viewport', async () => {
    const user = userEvent.setup()
    const initial: RetentionViewport = {
      duration: [10, 100],
      recall: [0.25, 0.75],
    }
    let current = initial
    function Controls() {
      const [viewport, setViewport] = useState(initial)
      current = viewport
      return (
        <RetentionMapControls
          full={full}
          viewport={viewport}
          onViewport={setViewport}
        />
      )
    }
    render(<Controls />)
    await user.click(screen.getByRole('button', { name: 'Pan map right' }))
    expect(current).toEqual(panViewport(initial, full, 0.25, 0))
    const viewportStatus = screen.getByRole('status', {
      name: 'Retention map viewport',
    })
    expect(viewportStatus).toHaveAttribute('aria-atomic', 'true')
    expect(viewportStatus).toHaveTextContent(/Durability.*estimated recall/i)
    for (let index = 0; index < 20; index++)
      await user.click(screen.getByRole('button', { name: 'Pan map up' }))
    expect(current.recall[1]).toBe(1)
    expect(screen.getByRole('button', { name: 'Pan map up' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Reset view' }))
    for (const direction of ['left', 'right', 'up', 'down'])
      expect(
        screen.getByRole('button', { name: `Pan map ${direction}` }),
      ).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(screen.getByRole('button', { name: 'Pan map left' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Pan map down' })).toBeEnabled()
  })
})
