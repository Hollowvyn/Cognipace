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
const rows: Metadata[] = Array.from({ length: 125 }, (_, index) => ({
  id: String(125 - index).padStart(3, '0'),
  problemSlug,
  externalSubmissionId: null,
  host: 'leetcode.com',
  submittedAt: '2026-11-28T16:00:00Z',
  status: 'accepted',
  statusText: 'Accepted',
  language: 'TypeScript',
  completeness: 'missing',
  omittedDiagnostics: [],
}))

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
  it('uses exclusive 50-item cursors and retains all timestamp ties', async () => {
    vi.mocked(listNotesSubmissionsViaRuntime).mockImplementation((request) => {
      const offset = request.cursor
        ? rows.findIndex((row) => row.id === request.cursor?.id) + 1
        : 0
      const items = rows.slice(offset, offset + 50)
      const last = items.at(-1)!
      return Promise.resolve({
        items,
        nextCursor:
          offset + 50 < rows.length
            ? { problemSlug, scope, id: last.id, submittedAt: last.submittedAt }
            : null,
      })
    })
    const view = setup()
    await waitFor(() => expect(view.result.current.items).toHaveLength(50))
    await act(() => view.result.current.loadMore())
    await waitFor(() => expect(view.result.current.items).toHaveLength(100))
    await act(() => view.result.current.loadMore())
    await waitFor(() => expect(view.result.current.items).toEqual(rows))
    expect(view.result.current.hasMore).toBe(false)
    expect(
      vi.mocked(listNotesSubmissionsViaRuntime).mock.calls.map(([request]) => ({
        limit: request.limit,
        cursor: request.cursor?.id ?? null,
      })),
    ).toEqual([
      { limit: 50, cursor: null },
      { limit: 50, cursor: '076' },
      { limit: 50, cursor: '026' },
    ])
    expect(
      new Set(view.result.current.items.map((item) => item.id)),
    ).toHaveProperty('size', 125)
  })

  it('drops previous pages and cursors when the problem scope changes', async () => {
    vi.mocked(listNotesSubmissionsViaRuntime)
      .mockResolvedValueOnce({
        items: rows.slice(0, 50),
        nextCursor: {
          problemSlug,
          scope,
          id: '076',
          submittedAt: rows[0]!.submittedAt,
        },
      })
      .mockResolvedValueOnce({ items: [], nextCursor: null })
    const view = setup()
    await waitFor(() => expect(view.result.current.items).toHaveLength(50))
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
