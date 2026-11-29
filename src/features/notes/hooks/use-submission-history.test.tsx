import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { listNotesSubmissionsViaRuntime } from '../api/notes-api'
import type { NotesResult } from '../api/notes-contracts'
import { useSubmissionHistory } from './use-submission-history'

vi.mock('../api/notes-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/notes-api')>()),
  listNotesSubmissionsViaRuntime: vi.fn(),
}))

const problemSlug = 'two-sum'
const scope = { datasetToken: 'dataset', problemToken: 'one' }
type Metadata = NotesResult<'notes.listSubmissions'>['items'][number]
const first: Metadata = {
  id: 'first',
  problemSlug,
  externalSubmissionId: null,
  host: 'leetcode.com',
  submittedAt: '2026-11-28T16:00:00Z',
  status: 'accepted',
  statusText: 'Accepted',
  language: 'TypeScript',
  completeness: 'missing',
  omittedDiagnostics: [],
}
const second: Metadata = { ...first, id: 'second' }
const cursor = {
  problemSlug,
  scope,
  id: first.id,
  submittedAt: first.submittedAt,
}

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const hook = renderHook(
    (props: Parameters<typeof useSubmissionHistory>[0]) =>
      useSubmissionHistory(props),
    { wrapper, initialProps: { problemSlug, scope, enabled: true } },
  )
  return { ...hook, client }
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('submission history paging', () => {
  it('forwards the returned cursor and appends the next page within the same scope', async () => {
    vi.mocked(listNotesSubmissionsViaRuntime)
      .mockResolvedValueOnce({ items: [first], nextCursor: cursor })
      .mockResolvedValueOnce({ items: [second], nextCursor: null })
    const view = setup()
    await waitFor(() => expect(view.result.current.items).toEqual([first]))
    await act(() => view.result.current.loadMore())
    await waitFor(() =>
      expect(view.result.current.items).toEqual([first, second]),
    )
    expect(view.result.current.hasMore).toBe(false)
    const request = {
      surface: 'dashboard',
      problemSlug,
      limit: 50,
      expectedScope: scope,
    }
    expect(listNotesSubmissionsViaRuntime).toHaveBeenNthCalledWith(1, request)
    expect(listNotesSubmissionsViaRuntime).toHaveBeenNthCalledWith(2, {
      ...request,
      cursor,
    })
  })

  it('drops previous pages and cursors when the problem scope changes', async () => {
    vi.mocked(listNotesSubmissionsViaRuntime)
      .mockResolvedValueOnce({ items: [first], nextCursor: cursor })
      .mockResolvedValueOnce({ items: [], nextCursor: null })
    const view = setup()
    await waitFor(() => expect(view.result.current.items).toEqual([first]))
    view.rerender({
      problemSlug,
      scope: { ...scope, problemToken: 'new' },
      enabled: true,
    })
    expect(view.result.current.items).toEqual([])
    await waitFor(() => expect(view.result.current.status).toBe('ready'))
    expect(
      vi.mocked(listNotesSubmissionsViaRuntime).mock.calls[1]?.[0].cursor,
    ).toBeUndefined()
    expect(view.result.current.hasMore).toBe(false)
  })
})
