import { act, render, screen } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import { createQueryTestHarness } from '@/testing/query-test-harness'
import { InstallationErasureBoundary } from './installation-erasure-boundary'

const messages = vi.hoisted(() => ({
  handlers: new Map<
    string,
    (message: { data: unknown; sender: unknown }) => unknown
  >(),
}))
vi.mock('@/extension/runtime-client', async () => {
  const contracts =
    await import('@/features/backup/api/installation-erasure-contracts')
  return {
    installationErasedEventSchema: contracts.installationErasedEventSchema,
    onMessage: (
      type: string,
      handler: (message: { data: unknown; sender: unknown }) => unknown,
    ) => {
      messages.handlers.set(type, handler)
      return () => messages.handlers.delete(type)
    },
  }
})
vi.mock('wxt/browser', () => ({
  browser: { runtime: { id: 'test-extension' } },
}))
beforeEach(() => {
  messages.handlers.clear()
  sessionStorage.clear()
})

it.each(['dashboard', 'popup', 'content-script'] as const)(
  'disposes private %s state and query payloads after the trusted completion event',
  (surface) => {
    const { wrapper, queryClient } = createQueryTestHarness()
    queryClient.setQueryData(['private-study-data'], 'synthetic-private-value')
    sessionStorage.setItem('host-owned-editor', 'host data must remain')
    render(
      <InstallationErasureBoundary surface={surface}>
        <p>synthetic-private-value</p>
      </InstallationErasureBoundary>,
      { wrapper },
    )
    act(() => {
      messages.handlers.get('installation.erased')!({
        data: { epoch: 'fresh-epoch' },
        sender: { id: 'test-extension' },
      })
    })
    expect(
      screen.queryByText('synthetic-private-value'),
    ).not.toBeInTheDocument()
    expect(queryClient.getQueryData(['private-study-data'])).toBeUndefined()
    expect(screen.getByText(/Local installation data erased/)).toBeVisible()
    // jsdom uses an HTTP page; its Web Storage is host-owned, including for the
    // content-script case. Extension-origin deletion is tested by the client helper.
    expect(sessionStorage.getItem('host-owned-editor')).toBe(
      'host data must remain',
    )
  },
)

it('ignores a completion message from an untrusted sender', () => {
  const { wrapper } = createQueryTestHarness()
  render(
    <InstallationErasureBoundary surface="content-script">
      <p>retained until trusted erasure</p>
    </InstallationErasureBoundary>,
    { wrapper },
  )
  act(() => {
    messages.handlers.get('installation.erased')!({
      data: { epoch: 'fake' },
      sender: { id: 'another-extension', tab: { id: 1 } },
    })
  })
  expect(screen.getByText('retained until trusted erasure')).toBeVisible()
})
