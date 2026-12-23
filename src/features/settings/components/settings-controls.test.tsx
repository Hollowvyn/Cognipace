import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { NumberControl } from './settings-controls'

it('dismisses a validation tooltip with Escape while retaining focus and its error description', async () => {
  const user = userEvent.setup()
  render(
    <>
      <NumberControl
        id="goal"
        label="Daily goal"
        error="Enter a positive goal."
        onChange={vi.fn()}
        value="0"
      />
      <button type="button">Next setting</button>
    </>,
  )
  const input = screen.getByRole('spinbutton', { name: 'Daily goal' })
  await user.tab()
  expect(screen.getByRole('tooltip')).toBeInTheDocument()
  await user.keyboard('{Escape}')
  expect(input).toHaveFocus()
  expect(screen.queryByRole('tooltip')).toBeNull()
  const description = document.getElementById(
    input.getAttribute('aria-describedby')!,
  )
  expect(description).toHaveTextContent('Enter a positive goal.')
  await user.tab()
  await user.tab({ shift: true })
  expect(screen.getByRole('tooltip')).toBeInTheDocument()
})
