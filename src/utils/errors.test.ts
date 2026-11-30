import { expect, it } from 'vitest'
import { readErrorMessage } from './errors'

it('uses controlled fallback text for unknown errors and their private message', () => {
  expect(
    readErrorMessage(new Error('synthetic-private-note'), 'Try again.'),
  ).toBe('Try again.')
})

it('maps a declared public code to its allowlisted text without trusting the message', () => {
  expect(
    readErrorMessage(
      Object.assign(new Error('synthetic-private-key'), {
        code: 'CP_NOTES_STALE',
      }),
      'Try again.',
    ),
  ).toBe('The problem archive changed.')
})

it('contains hostile property access in a failure object', () => {
  const error = Object.defineProperty({}, 'code', {
    get() {
      throw new Error('synthetic-secret')
    },
  })
  expect(readErrorMessage(error, 'Try again.')).toBe('Try again.')
})
