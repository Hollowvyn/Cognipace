import type { QueryClient } from '@tanstack/react-query'
import { act, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AppProviders } from './app-providers'

const owned = vi.hoisted(() => ({
  client: undefined as QueryClient | undefined,
}))
vi.mock('./query-client', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./query-client')>()
  return {
    createAppQueryClient: () => {
      owned.client = actual.createAppQueryClient()
      return owned.client
    },
  }
})
vi.mock('@/extension/runtime-client', () => ({
  onMessage: () => () => {},
  sendMessage: () => Promise.resolve(),
}))
vi.mock('@/features/sync/client', () => ({
  requestOpenCheckViaRuntime: () => Promise.resolve(),
}))
vi.mock('wxt/browser', () => ({
  browser: { runtime: { id: 'test-extension' } },
}))
afterEach(() => {
  owned.client?.clear()
  vi.restoreAllMocks()
})

it.each(['dashboard', 'popup', 'content-script'] as const)(
  'disposes the owned %s query and mutation caches on provider teardown',
  async (surface) => {
    const host = document.createElement('textarea')
    host.value = 'synthetic-host-code'
    document.body.append(host)
    localStorage.setItem('host-content', 'synthetic-host-persisted')
    sessionStorage.setItem('host-content', 'synthetic-host-session')
    const view = render(
      <AppProviders surface={surface}>
        <p>synthetic-private-render</p>
      </AppProviders>,
    )
    expect(screen.getByText('synthetic-private-render')).toBeVisible()
    const client = owned.client!
    client.setQueryData(['private-study-data'], {
      notes: 'synthetic-private-note',
    })
    client
      .getMutationCache()
      .build(client, { mutationKey: ['synthetic-private-mutation'] })
    let signal: AbortSignal | undefined
    let finish!: (value: string) => void
    const pending = client
      .fetchQuery({
        queryKey: ['private-in-flight'],
        queryFn: ({ signal: active }) => {
          signal = active
          return new Promise<string>((resolve) => {
            finish = resolve
          })
        },
      })
      .catch(() => undefined)
    await act(async () => {
      await Promise.resolve()
    })
    view.unmount()
    expect(
      screen.queryByText('synthetic-private-render'),
    ).not.toBeInTheDocument()
    expect(signal?.aborted).toBe(true)
    expect(client.getQueryCache().getAll()).toEqual([])
    expect(client.getMutationCache().getAll()).toEqual([])
    finish('synthetic-late-private-response')
    await pending
    expect(client.getQueryCache().getAll()).toEqual([])
    expect(localStorage.getItem('host-content')).toBe(
      'synthetic-host-persisted',
    )
    expect(sessionStorage.getItem('host-content')).toBe(
      'synthetic-host-session',
    )
    expect(host.value).toBe('synthetic-host-code')
    host.remove()
  },
)
