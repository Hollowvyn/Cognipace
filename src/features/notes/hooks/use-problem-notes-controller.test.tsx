import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { createQueryTestHarness } from '@/testing/query-test-harness'
import {
  notesQueryKeys,
  openNotesEditorViaRuntime,
  readNotesEditorViaRuntime,
  saveNotesDocumentViaRuntime,
} from '../api/notes-api'
import type { NoteDocument, SaveNoteResult } from '../domain/notes-records'
import { useProblemNotesController } from './use-problem-notes-controller'

vi.mock('../api/notes-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/notes-api')>()),
  openNotesEditorViaRuntime: vi.fn(),
  readNotesEditorViaRuntime: vi.fn(),
  saveNotesDocumentViaRuntime: vi.fn(),
}))

const open = vi.mocked(openNotesEditorViaRuntime)
const read = vi.mocked(readNotesEditorViaRuntime)
const save = vi.mocked(saveNotesDocumentViaRuntime)
const target = { kind: 'problem' } as const
const surface = 'content-script' as const
const scope = (slug: string) => ({
  datasetToken: 'dataset',
  problemToken: 'scope:' + slug,
})
const note = (revision: number, markdown: string): NoteDocument => ({
  formatVersion: 1,
  revision,
  markdown,
  updatedAt: revision ? '2026-11-28T10:00:00Z' : null,
})

function pending<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((finish, fail) => {
    resolve = finish
    reject = fail
  })
  return { promise, resolve, reject }
}

beforeEach(() => {
  vi.useFakeTimers()
  open.mockReset().mockImplementation(({ problemSlug }) =>
    Promise.resolve({
      scope: scope(problemSlug),
      editLeaseId: 'lease:' + problemSlug,
      document: note(0, ''),
    }),
  )
  read
    .mockReset()
    .mockImplementation(({ problemSlug }) =>
      Promise.resolve({ scope: scope(problemSlug), document: note(0, '') }),
    )
  save.mockReset().mockImplementation(({ command }) =>
    Promise.resolve({
      status: 'saved',
      commandId: command.commandId,
      document: note(command.expectedRevision + 1, command.markdown),
    }),
  )
})
afterEach(() => vi.useRealTimers())

async function clock(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })
}

function renderEditor(problemSlug: string | null = 'two-sum') {
  const harness = createQueryTestHarness()
  const hook = renderHook(
    ({ problemSlug }: { problemSlug: string | null }) =>
      useProblemNotesController({ surface, problemSlug, target }),
    {
      initialProps: { problemSlug },
      wrapper: harness.wrapper,
      reactStrictMode: true,
    },
  )
  const refresh = () => startInvalidation(harness.queryClient)
  return { ...hook, ...harness, refresh }
}

async function startInvalidation(
  client: ReturnType<typeof createQueryTestHarness>['queryClient'],
) {
  await act(async () => {
    await client.invalidateQueries({
      queryKey: notesQueryKeys.editor(surface, 'two-sum', target),
    })
  })
  await clock(1)
}

it('opens once under StrictMode and serializes debounced writes using the new revision', async () => {
  const h = renderEditor()
  await clock()
  expect(open).toHaveBeenCalledExactlyOnceWith({
    surface,
    problemSlug: 'two-sum',
    target,
  })
  expect(h.result.current.editLeaseId).toBe('lease:two-sum')
  const first = pending<SaveNoteResult>()
  save.mockReturnValueOnce(first.promise)

  act(() => h.result.current.commands.change('A'))
  await clock(599)
  expect(save).not.toHaveBeenCalled()
  await clock(1)
  expect(h.result.current.view.saveStatus).toBe('saving')
  const command = save.mock.calls[0]![0].command
  act(() => h.result.current.commands.change('B'))
  await clock(600)
  expect(save).toHaveBeenCalledTimes(1)
  expect(h.result.current.view).toMatchObject({
    draft: 'B',
    saveStatus: 'unsaved',
  })

  await act(async () => {
    first.resolve({
      status: 'saved',
      commandId: command.commandId,
      document: note(1, 'A'),
    })
    await first.promise
  })
  expect(save.mock.calls[1]?.[0]).toMatchObject({
    editLeaseId: 'lease:two-sum',
    command: {
      problemSlug: 'two-sum',
      scope: scope('two-sum'),
      target,
      markdown: 'B',
      expectedRevision: 1,
    },
  })
  expect(h.result.current.view).toMatchObject({
    draft: 'B',
    saveStatus: 'saved',
  })
  expect(open).toHaveBeenCalledTimes(1)
})

it('flushes switch-to-preview and retries a lost response under the same command and lease', async () => {
  const h = renderEditor()
  await clock()
  save.mockRejectedValueOnce(new Error('private diagnostic'))
  act(() => {
    h.result.current.commands.change('exact private copy')
    h.result.current.commands.setMode('preview')
  })
  await clock()
  expect(h.result.current.view).toMatchObject({
    mode: 'preview',
    saveStatus: 'unsaved',
  })
  expect(h.result.current.view.error).toBeTruthy()
  expect(h.result.current.view.error).not.toContain('private diagnostic')
  const accepted = save.mock.calls[0]![0]
  act(() => {
    h.result.current.commands.retry()
    h.result.current.commands.retry()
  })
  await clock()
  expect(save).toHaveBeenCalledTimes(2)
  expect(save.mock.calls[1]?.[0]).toEqual(accepted)
  expect(h.result.current.view.saveStatus).toBe('saved')
  await clock(3_000)
  expect(save).toHaveBeenCalledTimes(2)
})

it('flushes A when leaving its route and resumes a failed old draft without rebinding it to B', async () => {
  const h = renderEditor()
  await clock()
  const first = pending<SaveNoteResult>()
  save.mockReturnValueOnce(first.promise)
  act(() => h.result.current.commands.change('A draft'))
  h.rerender({ problemSlug: 'valid-parentheses' })
  await clock()
  expect(save.mock.calls[0]?.[0]).toMatchObject({
    editLeaseId: 'lease:two-sum',
    command: {
      problemSlug: 'two-sum',
      scope: scope('two-sum'),
      markdown: 'A draft',
    },
  })
  expect(h.result.current.view.draft).toBe('')
  expect(h.result.current.editLeaseId).toBe('lease:valid-parentheses')
  await act(async () => {
    first.reject(new Error('offline'))
    await first.promise.catch(() => {})
  })
  expect(h.result.current.view.saveStatus).toBe('saved')

  h.rerender({ problemSlug: 'two-sum' })
  await clock()
  expect(h.result.current.view).toMatchObject({
    draft: 'A draft',
    saveStatus: 'unsaved',
  })
  act(() => h.result.current.commands.retry())
  await clock()
  expect(save.mock.calls[1]?.[0]).toEqual(save.mock.calls[0]?.[0])
  expect(open).toHaveBeenCalledTimes(2)
})

it('flushes the old lease when a controlled departure leaves no active editor', async () => {
  const h = renderEditor()
  await clock()
  act(() => h.result.current.commands.change('final text on A'))
  h.rerender({ problemSlug: null })
  await clock()
  expect(save).toHaveBeenCalledTimes(1)
  expect(save.mock.calls[0]?.[0]).toMatchObject({
    surface,
    editLeaseId: 'lease:two-sum',
    command: {
      problemSlug: 'two-sum',
      scope: scope('two-sum'),
      markdown: 'final text on A',
    },
  })
  expect(h.result.current.view.saveStatus).toBe('unavailable')
  expect(h.result.current.editLeaseId).toBeNull()
})

it('defers a self-invalidation before the acknowledgment and avoids leasing on refresh', async () => {
  const h = renderEditor()
  await clock(1)
  const first = pending<SaveNoteResult>()
  save.mockReturnValueOnce(first.promise)
  act(() => {
    h.result.current.commands.change('A')
    h.result.current.commands.flush()
    h.result.current.commands.change('B')
  })
  const command = save.mock.calls[0]![0].command
  read.mockResolvedValue({ scope: scope('two-sum'), document: note(1, 'A') })
  await h.refresh()
  expect(h.result.current.view).toMatchObject({
    draft: 'B',
    conflict: null,
    document: note(0, ''),
    saveStatus: 'unsaved',
  })
  expect(open).toHaveBeenCalledTimes(1)
  await act(async () => {
    first.resolve({
      status: 'saved',
      commandId: command.commandId,
      document: note(1, 'A'),
    })
    await first.promise
  })
  expect(h.result.current.view).toMatchObject({
    draft: 'B',
    conflict: null,
    document: note(1, 'A'),
    saveStatus: 'unsaved',
  })
})

it('clears the old draft and lease after reset even if an accepted save replies late', async () => {
  const h = renderEditor()
  await clock(1)
  const old = pending<SaveNoteResult>()
  save.mockReturnValueOnce(old.promise)
  act(() => {
    h.result.current.commands.change('old scope draft')
    h.result.current.commands.flush()
  })
  const command = save.mock.calls[0]![0].command
  const replacement = { datasetToken: 'next', problemToken: 'restored' }
  read.mockResolvedValue({
    scope: replacement,
    document: note(0, 'restored note'),
  })
  await h.refresh()
  expect(h.result.current.editLeaseId).toBeNull()
  expect(h.result.current.view).toMatchObject({
    draft: 'restored note',
    saveStatus: 'reset',
  })

  await act(async () => {
    old.resolve({
      status: 'saved',
      commandId: command.commandId,
      document: note(1, 'old scope draft'),
    })
    await old.promise
  })
  expect(h.result.current.view).toMatchObject({
    draft: 'restored note',
    saveStatus: 'reset',
  })
  expect(open).toHaveBeenCalledTimes(1)
  open.mockResolvedValueOnce({
    scope: replacement,
    document: note(0, 'restored note'),
    editLeaseId: 'restored lease',
  })
  act(() => h.result.current.commands.startFresh())
  await clock()
  expect(h.result.current.editLeaseId).toBe('restored lease')
  expect(h.result.current.view).toMatchObject({
    draft: 'restored note',
    saveStatus: 'saved',
  })
  expect(save).toHaveBeenCalledTimes(1)
})

it('keeps a newly opened same-route editor when an older reset session settles late', async () => {
  const h = renderEditor()
  await clock(1)
  const old = pending<SaveNoteResult>()
  save.mockReturnValueOnce(old.promise)
  act(() => {
    h.result.current.commands.change('retired text')
    h.result.current.commands.flush()
  })
  const command = save.mock.calls[0]![0].command
  const replacement = { datasetToken: 'new', problemToken: 'restored' }
  read.mockResolvedValue({ scope: replacement, document: note(0, 'durable') })
  await h.refresh()
  h.rerender({ problemSlug: null })
  await clock()
  const opening =
    pending<Awaited<ReturnType<typeof openNotesEditorViaRuntime>>>()
  open.mockReturnValueOnce(opening.promise)
  h.rerender({ problemSlug: 'two-sum' })
  await clock()
  expect(h.result.current.view.saveStatus).toBe('loading')
  await act(async () => {
    old.resolve({
      status: 'saved',
      commandId: command.commandId,
      document: note(1, 'retired text'),
    })
    await old.promise
  })
  await act(async () => {
    opening.resolve({
      scope: replacement,
      editLeaseId: 'new lease',
      document: note(0, 'durable'),
    })
    await opening.promise
  })
  expect(h.result.current.editLeaseId).toBe('new lease')
  expect(h.result.current.view).toMatchObject({
    draft: 'durable',
    saveStatus: 'saved',
  })
})
