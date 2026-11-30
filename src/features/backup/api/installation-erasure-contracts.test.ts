import { expect, it } from 'vitest'
import { eraseInstallationRequestSchema } from './installation-erasure-contracts'

it('requires a dashboard request and explicit installation-erasure confirmation', () => {
  const request = {
    surface: 'dashboard',
    commandId: 'c4a12a71-3ed7-4d59-b1f8-3f0589b61ee0',
    confirmation: 'erase-installation',
  }
  expect(eraseInstallationRequestSchema.parse(request)).toEqual(request)
  for (const invalid of [
    { ...request, surface: 'popup' },
    { ...request, surface: 'content-script' },
    { ...request, confirmation: false },
    { ...request, confirmation: undefined },
    { ...request, commandId: '' },
    { ...request, bypassRecovery: true },
  ])
    expect(() => eraseInstallationRequestSchema.parse(invalid)).toThrow()
})
