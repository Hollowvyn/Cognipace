import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { sendMessage } from '@/extension/runtime-client'
import { parseNotesPreviewViaRuntime } from './notes-preview-api'
import {
  maxNotePreviewInputBytes,
  notePreviewLimitMessage,
} from './notes-preview-contracts'
vi.mock('@/extension/runtime-client', () => ({ sendMessage: vi.fn() }))
beforeEach(() => {
  vi.mocked(sendMessage).mockReset()
})
afterEach(() => vi.useRealTimers())

describe('Notes preview runtime client', () => {
  it('sends a pure preview request and validates the bounded response envelope', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce({
      tokens: [{ kind: 'text', value: 'plain' }],
    })
    expect(
      await parseNotesPreviewViaRuntime({
        surface: 'content-script',
        markdown: 'plain',
      }),
    ).toEqual({ tokens: [{ kind: 'text', value: 'plain' }] })
    expect(sendMessage).toHaveBeenCalledWith('notes.parsePreview', {
      surface: 'content-script',
      markdown: 'plain',
    })
    // The wire can be malformed even though the compile-time protocol cannot.
    vi.mocked(sendMessage).mockResolvedValueOnce({
      tokens: 'not-an-array',
    } as unknown as Awaited<ReturnType<typeof sendMessage>>)
    await expect(
      parseNotesPreviewViaRuntime({ surface: 'dashboard', markdown: 'plain' }),
    ).rejects.toThrow()
  })
  it('rejects oversized UTF-8 input before transport', async () => {
    await expect(
      parseNotesPreviewViaRuntime({
        surface: 'dashboard',
        markdown: '😀'.repeat(maxNotePreviewInputBytes / 3),
      }),
    ).rejects.toThrow(notePreviewLimitMessage)
    expect(sendMessage).not.toHaveBeenCalled()
  })
  it('leaves the preview recoverable when the worker never responds', async () => {
    vi.useFakeTimers()
    vi.mocked(sendMessage).mockImplementation(() => new Promise(() => {}))
    const pending = expect(
      parseNotesPreviewViaRuntime({
        surface: 'dashboard',
        markdown: 'retained',
      }),
    ).rejects.toThrow('timed out')
    await vi.advanceTimersByTimeAsync(10_000)
    await pending
  })
})
