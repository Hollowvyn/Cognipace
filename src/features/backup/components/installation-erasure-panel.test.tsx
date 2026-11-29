import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { sendMessage } from '@/extension/runtime-client'
import { createQueryTestHarness } from '@/testing/query-test-harness'
import { InstallationErasurePanel } from './installation-erasure-panel'

vi.mock('@/extension/runtime-client', () => ({ sendMessage: vi.fn() }))
beforeEach(() => {
  vi.mocked(sendMessage).mockReset()
})
it('requires an explicit local-only confirmation and cancellation performs no erasure', async () => {
  vi.mocked(sendMessage).mockResolvedValue({ pending: false })
  const user = userEvent.setup()
  const { wrapper } = createQueryTestHarness()
  render(<InstallationErasurePanel />, { wrapper })
  await user.click(
    screen.getByRole('button', { name: 'Erase installation data' }),
  )
  const dialog = screen.getByRole('dialog', {
    name: 'Erase installation data?',
  })
  expect(dialog).toHaveTextContent(/recovery copies/)
  expect(dialog).toHaveTextContent(/credentials/)
  expect(dialog).toHaveTextContent(/remote.*unaffected/i)
  await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(
    vi
      .mocked(sendMessage)
      .mock.calls.some(([method]) => method === 'backup.eraseInstallation'),
  ).toBe(false)
})

it('keeps accepted erasure retry available when generic replacement recovery is pending', async () => {
  vi.mocked(sendMessage).mockResolvedValue({ pending: true })
  const { wrapper } = createQueryTestHarness()
  render(<InstallationErasurePanel disabled />, { wrapper })
  expect(
    await screen.findByRole('button', { name: 'Retry installation erasure' }),
  ).toBeEnabled()
})

it('retries with the same accepted command after a lost worker response', async () => {
  let fail = true
  vi.mocked(sendMessage).mockImplementation((method) => {
    if (method === 'backup.getInstallationErasureState')
      return Promise.resolve({ pending: false })
    if (method === 'backup.eraseInstallation') {
      if (fail) {
        fail = false
        return Promise.reject(new Error('synthetic response loss'))
      }
      return Promise.resolve({ status: 'erased' })
    }
    return Promise.reject(new Error(`Unexpected method ${method}`))
  })
  const user = userEvent.setup()
  const { wrapper } = createQueryTestHarness()
  render(<InstallationErasurePanel />, { wrapper })
  await user.click(
    screen.getByRole('button', { name: 'Erase installation data' }),
  )
  const dialog = screen.getByRole('dialog', {
    name: 'Erase installation data?',
  })
  await user.click(
    within(dialog).getByRole('button', { name: 'Erase installation data' }),
  )
  await screen.findByText(/Erasure could not finish/)
  await user.click(
    within(dialog).getByRole('button', { name: 'Retry erasure' }),
  )
  await screen.findByText(/Local installation data erased/)
  const calls = vi
    .mocked(sendMessage)
    .mock.calls.filter(([method]) => method === 'backup.eraseInstallation')
  expect(calls).toHaveLength(2)
  expect(calls[0]?.[1]).toEqual(calls[1]?.[1])
  expect(calls[0]?.[1]).toMatchObject({
    surface: 'dashboard',
    confirmation: 'erase-installation',
  })
})
