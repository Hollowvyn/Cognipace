import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useSavedAiNotes } from './use-saved-ai-notes'

const runtime = vi.hoisted(() => ({ list: vi.fn(), set: vi.fn() }))
vi.mock('../api/notes-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/notes-api')>()),
  listSavedAiNoteSummariesViaRuntime: runtime.list,
  setSavedAiNoteViaRuntime: runtime.set,
}))

const options = {
  surface: 'content-script',
  problemSlug: 'two-sum',
  editLeaseId: 'editor-lease',
  scope: { datasetToken: 'dataset', problemToken: 'problem' },
} as const

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return renderHook(() => useSavedAiNotes(options), {
    wrapper: ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
}

describe('saved AI note membership', () => {
  beforeEach(() => {
    runtime.list
      .mockReset()
      .mockResolvedValue({ collectionRevision: 3, items: [] })
    runtime.set.mockReset()
  })

  it('retries the exact accepted command and rereads current membership after replay', async () => {
    const { result } = setup()
    await waitFor(() => expect(result.current.status).toBe('ready'))
    runtime.set.mockRejectedValueOnce(new Error('connection lost'))
    act(() => result.current.setSaved('assessment', true))
    await waitFor(() => expect(result.current.mutation.status).toBe('unsaved'))
    const first: unknown = runtime.set.mock.calls[0]?.[0]
    expect(first).toMatchObject({
      editLeaseId: 'editor-lease',
      command: {
        assessmentId: 'assessment',
        expectedCollectionRevision: 3,
        saved: true,
      },
    })
    runtime.list.mockResolvedValue({ collectionRevision: 5, items: [] })
    runtime.set.mockResolvedValueOnce({
      status: 'saved',
      collectionRevision: 5,
      appliedRevision: 4,
      saved: false,
    })
    act(() => result.current.retry())
    await waitFor(() => expect(result.current.mutation.status).toBe('idle'))
    expect(runtime.set.mock.calls[1]?.[0]).toEqual(first)
    expect(result.current.items).toEqual([])
    expect(runtime.list.mock.calls.length).toBeGreaterThan(1)
  })
})
