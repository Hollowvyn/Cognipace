import { deserializeError, serializeError } from 'serialize-error'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { z } from 'zod'

const captured = vi.hoisted(
  () => new Map<string, (message: unknown) => unknown>(),
)
vi.mock('@/extension/runtime-client', () => ({
  onMessage: (method: string, listener: (message: unknown) => unknown) => {
    captured.set(method, listener)
    return () => captured.delete(method)
  },
  sendMessage: vi.fn(),
}))
import { onMessage } from '../messaging'
import { staleNotesReadMessage } from '@/features/notes/api/notes-contracts'
import { notePreviewLimitMessage } from '@/features/notes/api/notes-preview-contracts'
import { runtimeFailureDiagnostic } from './runtime-errors'
import { publicRuntimeMessage } from '@/platform/errors/public-runtime-error'

beforeEach(() => {
  captured.clear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

function failWith(error: unknown): never {
  throw error
}

// The installed messaging library catches rejected handlers and calls this
// serializer before returning {err}. Exercise that exact serialized value.
async function reply(method = 'runtime.ping') {
  try {
    const res = await captured.get(method)!({ data: { surface: 'dashboard' } })
    return { res }
  } catch (error) {
    return { err: serializeError(error) }
  }
}

it.each(['sync', 'async'])(
  'limits %s handler failures to a controlled code and message',
  async (mode) => {
    const secret = 'Bearer synthetic-private-token'
    const original = Object.assign(
      new Error(secret, { cause: new Error('synthetic-secret-cause') }),
      {
        debug: {
          headers: { Authorization: secret },
          url: 'https://synthetic.invalid/?key=private-key',
        },
        privatePayload: 'synthetic-raw-user-note',
      },
    )
    original.stack = `Error: ${secret}\n    at leaked (/Users/synthetic/private.ts:77:9)\n    at run (chrome-extension://synthetic/background.js:12:34)`
    onMessage('runtime.ping', () => {
      if (mode === 'async') return Promise.reject(original)
      throw original
    })
    const wire = await reply()
    expect(wire.err).toEqual({
      code: 'CP_REQUEST_FAILED',
      message: 'CogniPace could not complete this action. Try again.',
    })
    expect(Object.keys(wire.err!).sort()).toEqual(['code', 'message'])
    const output = JSON.stringify({
      wire,
      diagnostics: vi.mocked(console.error).mock.calls,
    })
    for (const fragment of [
      secret,
      'synthetic-secret-cause',
      'private.ts',
      'synthetic-raw-user-note',
      'private-key',
    ])
      expect(output).not.toContain(fragment)
    expect(original.message).toBe(secret)
  },
)

it.each([
  [staleNotesReadMessage, 'CP_NOTES_STALE'],
  [notePreviewLimitMessage, 'CP_PREVIEW_LIMIT'],
] as const)(
  'preserves the declared safe Notes message %s',
  async (message, code) => {
    onMessage('runtime.ping', () => {
      throw new Error(message)
    })
    const wire = (await reply()).err
    expect(wire).toEqual({ code, message })
    const clientError = deserializeError(wire)
    expect(clientError).toBeInstanceOf(Error)
    expect(clientError.message).toBe(message)
    expect(clientError).toHaveProperty('code', code)
  },
)

it.each([
  ['CP_INSTALLATION_ERASING', 'CP_INSTALLATION_ERASING'],
  ['CP_LOCAL_SAVE_PENDING', 'CP_LOCAL_SAVE_PENDING'],
  ['CP_CLOSE_OTHER_PAGES', 'CP_CLOSE_OTHER_PAGES'],
] as const)(
  'preserves safe recovery guidance for %s without custom fields',
  async (code, expectedCode) => {
    onMessage('runtime.ping', () => {
      throw Object.assign(new Error(publicRuntimeMessage(code)), {
        cause: new Error('synthetic-private-recovery-root'),
        recoveryData: 'synthetic-private-recovery-snapshot',
      })
    })
    expect((await reply()).err).toEqual({
      code: expectedCode,
      message: publicRuntimeMessage(code),
    })
  },
)

it('does not trust a message accompanying a declared public code', async () => {
  onMessage('runtime.ping', () => {
    failWith({
      code: 'CP_STORAGE_UNAVAILABLE',
      message: 'synthetic-private-key',
      stack: 'synthetic-private-stack',
    })
  })
  expect((await reply()).err).toEqual({
    code: 'CP_STORAGE_UNAVAILABLE',
    message: publicRuntimeMessage('CP_STORAGE_UNAVAILABLE'),
  })
})

it.each([
  [
    'CP_RECOVERY_REQUIRED',
    'Recovery required. Open Settings for local data recovery before making changes.',
  ],
  ['CP_PROBLEM_NOT_FOUND', 'This problem is no longer in your Library.'],
] as const)(
  'preserves safe %s semantics and excludes internal error bytes',
  async (code, message) => {
    onMessage('runtime.ping', () => {
      throw Object.assign(
        new Error('synthetic-private-operation-detail', {
          cause: new Error('synthetic-private-cause'),
        }),
        { code },
      )
    })
    const wire = (await reply()).err
    expect(wire).toEqual({ code, message })
    expect(
      JSON.stringify({
        wire,
        diagnostics: vi.mocked(console.error).mock.calls,
      }),
    ).not.toContain('synthetic-private')
  },
)

it('treats a rejected transfer-owner capability as a controlled invalid request', async () => {
  onMessage('runtime.ping', () => {
    throw new Error(
      'Transfer owner capability does not match this dashboard document.',
    )
  })
  expect((await reply()).err).toEqual({
    code: 'CP_INVALID_REQUEST',
    message: publicRuntimeMessage('CP_INVALID_REQUEST'),
  })
})

it('does not forward request validation issues or secret values', async () => {
  onMessage('runtime.ping', () => {
    return failWith(
      z
        .strictObject({ value: z.literal('valid') })
        .parse({ value: 'synthetic-private-request' }),
    )
  })
  const wire = (await reply()).err
  expect(wire).toEqual({
    code: 'CP_INVALID_REQUEST',
    message: publicRuntimeMessage('CP_INVALID_REQUEST'),
  })
  expect(
    JSON.stringify({ wire, diagnostics: vi.mocked(console.error).mock.calls }),
  ).not.toContain('synthetic-private-request')
})

it('maps an oversized Markdown request to the existing preview limit guidance', async () => {
  onMessage('notes.parsePreview', () => {
    return failWith(
      z
        .strictObject({ markdown: z.string().max(1) })
        .parse({ markdown: 'synthetic-private-markdown' }),
    )
  })
  expect((await reply('notes.parsePreview')).err).toEqual({
    code: 'CP_PREVIEW_LIMIT',
    message: notePreviewLimitMessage,
  })
})

it('maps local quota failures without exposing their private message', async () => {
  onMessage('runtime.ping', () => {
    throw new DOMException(
      'synthetic-private-storage-path',
      'QuotaExceededError',
    )
  })
  expect((await reply()).err).toEqual({
    code: 'CP_STORAGE_UNAVAILABLE',
    message: publicRuntimeMessage('CP_STORAGE_UNAVAILABLE'),
  })
})

it.each([
  null,
  'synthetic-private-throw',
  {
    name: 'synthetic-private-name',
    message: 'synthetic-private-message',
    cause: 'synthetic-private-cause',
  },
  new Proxy(
    {},
    {
      get() {
        throw new Error('synthetic-private-getter')
      },
      getPrototypeOf() {
        throw new Error('synthetic-private-prototype')
      },
    },
  ),
])(
  'contains non-Error and hostile failures without leaking values',
  async (error) => {
    onMessage('runtime.ping', () => {
      failWith(error)
    })
    const wire = (await reply()).err
    expect(wire).toEqual({
      code: 'CP_REQUEST_FAILED',
      message: publicRuntimeMessage('CP_REQUEST_FAILED'),
    })
    expect(
      JSON.stringify({
        wire,
        diagnostics: vi.mocked(console.error).mock.calls,
      }),
    ).not.toContain('synthetic-private')
  },
)

it('retains only bounded worker frame coordinates and allowlisted cause categories locally', () => {
  const error = Object.assign(new TypeError('synthetic-private-message'), {
    cause: new RangeError('synthetic-private-cause'),
  })
  Object.assign(error.cause, { cause: error })
  error.stack = `TypeError: synthetic-private-message\n    at privateName (/Users/synthetic-private/file.ts:7:9)\n${Array.from({ length: 12 }, (_, i) => `    at syntheticPrivateFunction (chrome-extension://synthetic-private/background.js:${12 + i}:34)`).join('\n')}\n    at leak (https://synthetic-private.invalid/?token=secret:7:9)`
  const diagnostic = runtimeFailureDiagnostic(
    'runtime.ping',
    'CP_REQUEST_FAILED',
    error,
  )
  expect(diagnostic).toEqual({
    method: 'runtime.ping',
    code: 'CP_REQUEST_FAILED',
    category: 'TypeError',
    frames: Array.from({ length: 8 }, (_, i) => ({
      source: 'background',
      line: 12 + i,
      column: 34,
    })),
    causeCategories: ['RangeError'],
  })
  expect(JSON.stringify(diagnostic)).not.toContain('synthetic-private')
})

it('keeps the controlled reply even when diagnostics cannot be written', async () => {
  vi.mocked(console.error).mockImplementation(() => {
    throw new Error('synthetic-private-logger')
  })
  onMessage('runtime.ping', () => {
    throw new Error('synthetic-private-failure')
  })
  expect((await reply()).err).toEqual({
    code: 'CP_REQUEST_FAILED',
    message: publicRuntimeMessage('CP_REQUEST_FAILED'),
  })
})

it('preserves successful replies and listener disposal', async () => {
  const value = {
    ok: true as const,
    surface: 'dashboard' as const,
    receivedAt: '2026-01-01T00:00:00.000Z',
  }
  const dispose = onMessage('runtime.ping', () => value)
  expect(await reply()).toEqual({ res: value })
  dispose()
  expect(captured.has('runtime.ping')).toBe(false)
})

it('preserves an ignored synchronous listener without inventing a failure', async () => {
  onMessage('runtime.ping', () => undefined)
  expect(await reply()).toEqual({ res: undefined })
  expect(console.error).not.toHaveBeenCalled()
})
