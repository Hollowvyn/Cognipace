import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  abortLeetCodeAnalyses,
  analysisOwner,
  cancelOwnedAnalysis,
  runOwnedAnalysis,
  runOwnedHints,
  cancelOwnedHints,
  abortLeetCodeHints,
} from './leetcode-analysis-operations'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((finish, fail) => {
    resolve = finish
    reject = fail
  })
  return { promise, resolve, reject }
}
afterEach(() => {
  abortLeetCodeAnalyses()
  abortLeetCodeHints()
})

describe('independent sender-owned hints', () => {
  it('isolates hints from reports, provider cancellation, and other owners', async () => {
    const report = deferred<void>()
    const hint = deferred<void>()
    let reportSignal!: AbortSignal
    let hintSignal!: AbortSignal
    const reportWork = runOwnedAnalysis('10:0', 'report', (signal) => {
      reportSignal = signal
      return report.promise
    })
    const hintWork = runOwnedHints('10:0', 'hint', 'gemini', (signal) => {
      hintSignal = signal
      return hint.promise
    })
    await Promise.resolve()
    expect(hintSignal).not.toBe(reportSignal)
    abortLeetCodeHints('anthropic')
    expect(hintSignal.aborted).toBe(false)
    expect(cancelOwnedHints('20:0', 'hint')).toBe(false)
    expect(cancelOwnedHints('10:0', 'hint')).toBe(true)
    expect(hintSignal.aborted).toBe(true)
    expect(reportSignal.aborted).toBe(false)
    report.resolve()
    hint.resolve()
    await Promise.all([reportWork, hintWork])
  })

  it('shares duplicate promises and protects replacement ownership from old cleanup', async () => {
    const old = deferred<void>()
    const current = deferred<void>()
    const work = vi.fn<(signal: AbortSignal) => Promise<void>>(
      () => old.promise,
    )
    const first = runOwnedHints('replacement', 'old', 'gemini', work)
    expect(runOwnedHints('replacement', 'old', 'gemini', work)).toBe(first)
    await Promise.resolve()
    const second = runOwnedHints(
      'replacement',
      'new',
      'anthropic',
      () => current.promise,
    )
    expect(work).toHaveBeenCalledTimes(1)
    expect(work.mock.calls[0]![0].aborted).toBe(true)
    expect(cancelOwnedHints('replacement', 'old')).toBe(false)
    old.resolve()
    await first
    expect(cancelOwnedHints('replacement', 'new')).toBe(true)
    current.resolve()
    await second
    expect(cancelOwnedHints('replacement', 'new')).toBe(false)
  })

  it('aborts only matching providers, or all providers when omitted', async () => {
    const finishes = [deferred<void>(), deferred<void>()]
    const signals: AbortSignal[] = []
    const pending = (['gemini', 'anthropic'] as const).map((provider, index) =>
      runOwnedHints(`provider-${index}`, 'id', provider, (signal) => {
        signals[index] = signal
        return finishes[index]!.promise
      }),
    )
    await Promise.resolve()
    abortLeetCodeHints('gemini')
    expect(signals.map((signal) => signal.aborted)).toEqual([true, false])
    abortLeetCodeHints()
    expect(signals.every((signal) => signal.aborted)).toBe(true)
    finishes.forEach((finish) => finish.resolve())
    await Promise.all(pending)
  })

  it('cleans up rejected hint work and permits retrying the same id', async () => {
    const first = runOwnedHints('failure', 'id', 'gemini', () =>
      Promise.reject(new Error('controlled')),
    )
    await expect(first).rejects.toThrow('controlled')
    expect(cancelOwnedHints('failure', 'id')).toBe(false)
    await expect(
      runOwnedHints('failure', 'id', 'gemini', () => Promise.resolve('retry')),
    ).resolves.toBe('retry')
  })
})

describe('analysis ownership from actual Chrome sender', () => {
  it('allows zero tab/frame ids and separates frames and tabs', () => {
    expect(analysisOwner({ tab: { id: 0 }, frameId: 0 })).toBe('0:0')
    expect(analysisOwner({ tab: { id: 7 }, frameId: 2 })).toBe('7:2')
  })
  it('separates successive documents occupying the same tab and frame', () => {
    const origin = { tab: { id: 7 }, frameId: 2 }
    expect(analysisOwner({ ...origin, documentId: 'previous' })).not.toBe(
      analysisOwner({ ...origin, documentId: 'current' }),
    )
  })
  it.each([
    null,
    {},
    { tab: { id: 1 } },
    { frameId: 0 },
    { tab: { id: -1 }, frameId: 0 },
    { tab: { id: 1.5 }, frameId: 0 },
    { tab: { id: 1 }, frameId: -1 },
    { tab: { id: 1 }, frameId: 0.5 },
    { tab: { id: '1' }, frameId: 0 },
    { tab: { id: 1 }, frameId: '0' },
  ])('rejects incomplete or invalid owner %j', (sender) => {
    expect(() => analysisOwner(sender)).toThrow(/tab.*frame/i)
  })
})

describe('volatile sender-owned operations', () => {
  it('rejects an in-flight request ID reused for a different archive source', async () => {
    const finish = deferred<string>()
    const work = vi.fn(() => finish.promise)
    const first = runOwnedAnalysis('document', 'request', work, 'source-a')
    await expect(
      runOwnedAnalysis('document', 'request', work, 'source-b'),
    ).rejects.toThrow('different content')
    expect(runOwnedAnalysis('document', 'request', work, 'source-a')).toBe(
      first,
    )
    finish.resolve('done')
    await expect(first).resolves.toBe('done')
    expect(work).toHaveBeenCalledTimes(1)
  })
  it('registers synchronously and shares the exact promise for active duplicate ids', async () => {
    const finish = deferred<string>()
    const work = vi.fn<(signal: AbortSignal) => Promise<string>>(
      () => finish.promise,
    )
    const first = runOwnedAnalysis('duplicate', 'request-1', work)
    const duplicate = runOwnedAnalysis('duplicate', 'request-1', work)
    expect(duplicate).toBe(first)
    expect(work).not.toHaveBeenCalled()
    expect(cancelOwnedAnalysis('duplicate', 'request-1')).toBe(true)
    await Promise.resolve()
    expect(work).toHaveBeenCalledTimes(1)
    expect(work.mock.calls[0]?.[0].aborted).toBe(true)
    finish.resolve('done')
    await expect(first).resolves.toBe('done')
    expect(cancelOwnedAnalysis('duplicate', 'request-1')).toBe(false)
  })

  it('supersedes old work and never lets older completion delete the newer operation', async () => {
    const old = deferred<string>()
    const current = deferred<string>()
    let oldSignal!: AbortSignal
    const first = runOwnedAnalysis('supersession', 'old', (signal) => {
      oldSignal = signal
      return old.promise
    })
    await Promise.resolve()
    const second = runOwnedAnalysis(
      'supersession',
      'new',
      () => current.promise,
    )
    expect(oldSignal.aborted).toBe(true)
    expect(cancelOwnedAnalysis('supersession', 'old')).toBe(false)
    old.resolve('old-done')
    await first
    expect(cancelOwnedAnalysis('supersession', 'new')).toBe(true)
    current.resolve('new-done')
    await second
  })

  it('isolates cancellation by tab, frame, and current request id', async () => {
    const finishes = [deferred<void>(), deferred<void>(), deferred<void>()]
    const owners = ['10:0', '10:1', '11:0']
    const signals: AbortSignal[] = []
    const pending = owners.map((owner, index) =>
      runOwnedAnalysis(owner, 'shared-id', (signal) => {
        signals[index] = signal
        return finishes[index]!.promise
      }),
    )
    await Promise.resolve()
    expect(cancelOwnedAnalysis('10:0', 'stale-id')).toBe(false)
    expect(cancelOwnedAnalysis('12:0', 'shared-id')).toBe(false)
    expect(cancelOwnedAnalysis('10:0', 'shared-id')).toBe(true)
    expect(signals.map((signal) => signal.aborted)).toEqual([
      true,
      false,
      false,
    ])
    finishes.forEach((finish) => finish.resolve())
    await Promise.all(pending)
  })

  it.each(['resolve', 'reject', 'throw'] as const)(
    'cleans up %s completion and allows the same id to run again',
    async (kind) => {
      const finish = deferred<string>()
      const first = runOwnedAnalysis(`cleanup-${kind}`, 'id', () => {
        if (kind === 'throw') throw new Error('controlled test error')
        return finish.promise
      })
      const assertion =
        kind === 'resolve'
          ? expect(first).resolves.toBe('done')
          : expect(first).rejects.toThrow('controlled test error')
      if (kind === 'resolve') finish.resolve('done')
      if (kind === 'reject') finish.reject(new Error('controlled test error'))
      await assertion
      expect(cancelOwnedAnalysis(`cleanup-${kind}`, 'id')).toBe(false)
      const work = vi.fn(() => Promise.resolve('again'))
      const second = runOwnedAnalysis(`cleanup-${kind}`, 'id', work)
      expect(second).not.toBe(first)
      await expect(second).resolves.toBe('again')
      expect(work).toHaveBeenCalledTimes(1)
    },
  )

  it('aborts every active owner without deleting pending ownership early', async () => {
    const finishes = [deferred<void>(), deferred<void>()]
    const signals: AbortSignal[] = []
    const pending = finishes.map((finish, index) =>
      runOwnedAnalysis(`all-${index}`, 'id', (signal) => {
        signals[index] = signal
        return finish.promise
      }),
    )
    await Promise.resolve()
    abortLeetCodeAnalyses()
    expect(signals.every((signal) => signal.aborted)).toBe(true)
    expect(cancelOwnedAnalysis('all-0', 'id')).toBe(true)
    finishes.forEach((finish) => finish.resolve())
    await Promise.all(pending)
    expect(cancelOwnedAnalysis('all-0', 'id')).toBe(false)
  })
})

it('keeps implementation operations independent and coalesces duplicate activations', async () => {
  const operations = await import('./leetcode-analysis-operations')
  expect(operations.runOwnedImplementation).toBeTypeOf('function')
  let finish!: () => void
  const task = new Promise<void>((resolve) => {
    finish = resolve
  })
  let codeSignal!: AbortSignal
  const work = vi.fn((signal: AbortSignal) => {
    codeSignal = signal
    return task
  })
  const first = operations.runOwnedImplementation(
    'implementation-test',
    'code-1',
    work,
  )
  expect(
    operations.runOwnedImplementation('implementation-test', 'code-1', work),
  ).toBe(first)
  await Promise.resolve()
  operations.abortLeetCodeHints()
  expect(codeSignal.aborted).toBe(false)
  operations.abortLeetCodeAnalyses()
  expect(codeSignal.aborted).toBe(true)
  finish()
  await first
  expect(work).toHaveBeenCalledTimes(1)
})
