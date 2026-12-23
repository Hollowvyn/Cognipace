import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'

import { ErrorBoundary } from './error-boundary'

afterEach(() => vi.restoreAllMocks())

it.each(['dashboard', 'popup', 'overlay'] as const)(
  'uses a controlled %s fallback and retries without showing private exception text',
  async (surface) => {
    const secret = 'synthetic-private-render-note'
    vi.spyOn(console, 'error').mockImplementation(() => {})
    let shouldFail = true
    function View() {
      if (shouldFail) throw new Error(secret)
      return <p>Recovered view</p>
    }
    render(
      <ErrorBoundary surface={surface}>
        <View />
      </ErrorBoundary>,
    )
    expect(screen.queryByText(secret)).not.toBeInTheDocument()
    const fallback = screen.getByRole('alert')
    expect(fallback).toHaveAttribute('data-cp-surface', surface)
    expect(fallback).toHaveAttribute('lang', 'en')
    expect(
      screen.getByRole('heading', {
        name: 'CogniPace could not render.',
        level: surface === 'overlay' ? 2 : 1,
      }),
    ).toBeVisible()
    shouldFail = false
    await userEvent.setup().click(screen.getByRole('button', { name: 'Retry' }))
    expect(screen.getByText('Recovered view')).toBeVisible()
  },
)
