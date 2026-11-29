import { afterEach, expect, it, vi } from 'vitest'
import { createNoteSaveScheduler } from './note-save-scheduler'

afterEach(() => vi.useRealTimers())

it('debounces a burst until 600 ms after the final edit', async () => {
  vi.useFakeTimers()
  const save = vi.fn()
  const scheduler = createNoteSaveScheduler(save)
  scheduler.schedule()
  await vi.advanceTimersByTimeAsync(599)
  scheduler.schedule()
  await vi.advanceTimersByTimeAsync(599)
  expect(save).not.toHaveBeenCalled()
  await vi.advanceTimersByTimeAsync(1)
  expect(save).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
})

it('flushes continuous edits at 3,000 ms even when both timers become due', async () => {
  vi.useFakeTimers()
  const save = vi.fn()
  const scheduler = createNoteSaveScheduler(save)
  for (let index = 0; index < 6; index++) {
    scheduler.schedule()
    await vi.advanceTimersByTimeAsync(500)
  }
  expect(save).toHaveBeenCalledTimes(1)
  expect(vi.getTimerCount()).toBe(0)
  scheduler.schedule()
  await vi.advanceTimersByTimeAsync(600)
  expect(save).toHaveBeenCalledTimes(2)
})

it('flushes and cancels explicitly without leaving a duplicate timer', async () => {
  vi.useFakeTimers()
  const save = vi.fn()
  const scheduler = createNoteSaveScheduler(save)
  scheduler.schedule()
  scheduler.flush()
  await vi.advanceTimersByTimeAsync(4000)
  expect(save).toHaveBeenCalledTimes(1)
  scheduler.schedule()
  scheduler.cancel()
  await vi.advanceTimersByTimeAsync(4000)
  expect(save).toHaveBeenCalledTimes(1)
})
