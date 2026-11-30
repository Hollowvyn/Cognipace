import { expect, it } from 'vitest'
import { utcIsoDatetimeSchema } from './utc-iso-datetime'

it.each([
  '2024-02-29T23:59Z',
  '2026-10-31T12:00:00Z',
  '2026-10-31T12:00:00.000000001Z',
])('preserves the exact supported UTC timestamp %s', (value) => {
  expect(utcIsoDatetimeSchema.parse(value)).toBe(value)
})

it.each([
  '2023-02-29T12:00Z',
  '2026-10-31T24:00Z',
  '2026-10-31T12:00:60Z',
  '2026-10-31T12:00',
  '2026-10-31T12:00:00+00:00',
])('rejects invalid or non-UTC input %s', (value) => {
  expect(utcIsoDatetimeSchema.safeParse(value).success).toBe(false)
})
