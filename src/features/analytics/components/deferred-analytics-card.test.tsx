import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DeferredAnalyticsCard } from './deferred-analytics-card'

afterEach(() => vi.unstubAllGlobals())
describe('Deferred Analytics card', () => {
  it('reserves its shell before visibility and retains state after first activation', async () => {
    let notify!: (visible: boolean) => void
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: IntersectionObserverCallback) {
          notify = (visible) =>
            callback(
              [{ isIntersecting: visible } as IntersectionObserverEntry],
              this as unknown as IntersectionObserver,
            )
        }
        observe() {}
        disconnect() {}
        unobserve() {}
      },
    )
    const mounted = vi.fn()
    function Card() {
      const [count, setCount] = useState(0)
      mounted()
      return (
        <button onClick={() => setCount((n) => n + 1)}>Inspect {count}</button>
      )
    }
    const user = userEvent.setup()
    render(
      <DeferredAnalyticsCard
        label="Memory"
        placeholder={<p>Reserved Memory shell</p>}
      >
        <Card />
      </DeferredAnalyticsCard>,
    )
    expect(screen.getByText('Reserved Memory shell')).toBeVisible()
    expect(mounted).not.toHaveBeenCalled()
    act(() => notify(true))
    await user.click(screen.getByRole('button', { name: 'Inspect 0' }))
    act(() => notify(false))
    expect(screen.getByRole('button', { name: 'Inspect 1' })).toBeVisible()
  })
  it('keeps a controlled card recovery state after a module/render failure', () => {
    function Broken(): never {
      throw new Error('Synthetic chunk error')
    }
    render(
      <DeferredAnalyticsCard label="Memory" placeholder={<p>Reserved</p>}>
        <Broken />
      </DeferredAnalyticsCard>,
      { onCaughtError: () => {} },
    )
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Memory could not be loaded',
    )
    expect(
      screen.getByRole('button', { name: 'Reload Analytics' }),
    ).toBeVisible()
    expect(screen.queryByText('Synthetic chunk error')).not.toBeInTheDocument()
  })
})
