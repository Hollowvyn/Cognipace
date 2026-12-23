import { z, ZodError } from 'zod'

import type { ProtocolMap } from '../messaging'
import {
  publicRuntimeErrorCodes,
  publicRuntimeMessage,
  readErrorProperty,
  readPublicRuntimeErrorCode,
  type PublicRuntimeError,
  type PublicRuntimeErrorCode,
} from '@/platform/errors/public-runtime-error'

const publicFailureSchema = z.strictObject({
  code: z.enum(publicRuntimeErrorCodes),
  message: z.string().max(1024),
})
const categories = new Set([
  'Error',
  'TypeError',
  'RangeError',
  'ReferenceError',
  'SyntaxError',
  'ZodError',
  'QuotaExceededError',
  'AbortError',
  'DOMException',
  'NotFoundError',
])

function classify(
  error: unknown,
  method: keyof ProtocolMap,
): PublicRuntimeErrorCode {
  const declared = readPublicRuntimeErrorCode(error)
  if (declared) return declared
  const message = readErrorProperty(error, 'message')
  if (
    message ===
    'Transfer owner capability does not match this dashboard document.'
  )
    return 'CP_INVALID_REQUEST'
  for (const code of publicRuntimeErrorCodes) {
    if (message === publicRuntimeMessage(code)) return code
  }
  if (error instanceof ZodError) {
    if (
      method === 'notes.parsePreview' &&
      error.issues.some(
        (issue) => issue.path[0] === 'markdown' && issue.code === 'too_big',
      )
    )
      return 'CP_PREVIEW_LIMIT'
    return 'CP_INVALID_REQUEST'
  }
  if (readErrorProperty(error, 'name') === 'QuotaExceededError')
    return 'CP_STORAGE_UNAVAILABLE'
  return 'CP_REQUEST_FAILED'
}

function category(error: unknown) {
  const name = readErrorProperty(error, 'name')
  if (typeof name === 'string' && categories.has(name)) return name
  return error && typeof error === 'object' ? 'UnknownError' : 'NonError'
}

/** Keep source coordinates useful locally, without messages, URLs or request data. */
export function runtimeFailureDiagnostic(
  method: keyof ProtocolMap,
  code: PublicRuntimeErrorCode,
  error: unknown,
) {
  const stack = readErrorProperty(error, 'stack')
  const frames: { source: 'background'; line: number; column: number }[] = []
  if (typeof stack === 'string') {
    for (const line of stack.slice(0, 8192).split('\n')) {
      const frame =
        /^\s+at (?:[^()\n]+ \()?chrome-extension:\/\/[^/\s]+\/background\.js:(\d+):(\d+)\)?$/.exec(
          line,
        )
      if (frame)
        frames.push({
          source: 'background',
          line: Number(frame[1]),
          column: Number(frame[2]),
        })
      if (frames.length === 8) break
    }
  }
  const causeCategories: string[] = [],
    seen = new Set<unknown>([error])
  let cause = readErrorProperty(error, 'cause')
  while (cause && !seen.has(cause) && causeCategories.length < 3) {
    seen.add(cause)
    causeCategories.push(category(cause))
    cause = readErrorProperty(cause, 'cause')
  }
  return { method, code, category: category(error), frames, causeCategories }
}

/** Async entry guarantees both synchronous and rejected handlers are contained. */
export async function guardBackgroundRpc<T>(
  method: keyof ProtocolMap,
  work: () => T | PromiseLike<T>,
): Promise<T> {
  try {
    return await work()
  } catch (error) {
    let code: PublicRuntimeErrorCode = 'CP_REQUEST_FAILED'
    try {
      code = classify(error, method)
    } catch {
      /* Unknown failure stays generic. */
    }
    const response: PublicRuntimeError = publicFailureSchema.parse({
      code,
      message: publicRuntimeMessage(code),
    })
    try {
      console.error(
        'CogniPace runtime action failed',
        runtimeFailureDiagnostic(method, code, error),
      )
    } catch {
      /* Diagnostics cannot replace the controlled reply. */
    }
    // A plain DTO deliberately avoids serialize-error's Error stack/cause copy.
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- The wire failure must be a plain DTO without Error internals.
    throw response
  }
}
