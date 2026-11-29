import { cognipaceGistFileName, type GitHubGistSummary } from './gist-contracts'

const rawOrigin = 'https://gist.githubusercontent.com'
const maxRawBytes = 10 * 1024 * 1024
const timeoutMs = 30_000
const revisionPattern = /^[a-f0-9]{40}$/i

export const githubRawGistHostPermission = `${rawOrigin}/*`

function pinnedRawUrl(gist: GitHubGistSummary) {
  const url = gist.rawUrl
  if (
    !url?.startsWith(`${rawOrigin}/`) ||
    url.length > 2048 ||
    /[\s\\?#]/.test(url)
  ) {
    throw new Error('GitHub Gist raw sync file has an invalid URL.')
  }
  const parsed = new URL(url)
  const match =
    /^\/([a-z0-9-]{1,39})\/([a-z0-9_-]{1,128})\/raw\/(?:([a-f0-9]{40})\/)?([a-z0-9.-]+)$/i.exec(
      parsed.pathname,
    )
  if (
    !match ||
    parsed.href !== url ||
    match[2] !== gist.id ||
    match[4] !== cognipaceGistFileName
  ) {
    throw new Error(
      'GitHub Gist raw sync file does not match the selected Gist.',
    )
  }
  const revision = match[3] ?? gist.remoteVersion
  if (!revision || !revisionPattern.test(revision)) {
    throw new Error('GitHub Gist raw sync file does not name a fixed revision.')
  }
  return `${rawOrigin}/${match[1]}/${gist.id}/raw/${revision}/${cognipaceGistFileName}`
}

function responseError(status: number) {
  if (status === 401 || status === 403)
    return new Error('GitHub Gist download is unauthorized.')
  if (status === 404)
    return new Error('GitHub Gist raw sync file was not found.')
  if (status === 429)
    return new Error('GitHub Gist download reached the rate limit.')
  if (status >= 500) return networkError()
  return new Error('GitHub Gist raw sync file response was invalid.')
}

function networkError() {
  return new Error('GitHub Gist download failed due to a network error.')
}

async function readExactUtf8(
  response: Response,
  size: number,
  signal: AbortSignal,
) {
  const rawLength = response.headers.get('Content-Length')
  const encoding = response.headers.get('Content-Encoding')
  if (
    (!encoding || encoding.toLowerCase() === 'identity') &&
    rawLength !== null &&
    (!/^\d+$/.test(rawLength) || Number(rawLength) !== size)
  ) {
    throw new Error('GitHub Gist raw sync file size does not match.')
  }
  const reader = response.body?.getReader()
  if (!reader) throw new Error('GitHub Gist raw sync file is empty.')
  const cancel = () => void reader.cancel().catch(() => {})
  signal.addEventListener('abort', cancel, { once: true })
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  let length = 0
  let text = ''
  function decode(bytes?: Uint8Array) {
    try {
      return decoder.decode(bytes, { stream: bytes !== undefined })
    } catch {
      throw new Error('GitHub Gist raw sync file contains invalid UTF-8.')
    }
  }
  try {
    while (true) {
      const chunk = await reader.read().catch(() => {
        throw networkError()
      })
      if (chunk.done) break
      length += chunk.value.byteLength
      if (length > size)
        throw new Error('GitHub Gist raw sync file size does not match.')
      text += decode(chunk.value)
    }
    if (length !== size)
      throw new Error('GitHub Gist raw sync file size does not match.')
    return text + decode()
  } catch (error) {
    cancel()
    throw error
  } finally {
    signal.removeEventListener('abort', cancel)
    reader.releaseLock()
  }
}

/** Read the explicitly selected immutable Gist bytes without sharing its credential. */
export async function readRawGistSyncContent(
  gist: GitHubGistSummary,
  fetchImpl: typeof fetch,
) {
  const size = gist.rawSize
  if (
    !gist.contentTruncated ||
    size === undefined ||
    !Number.isSafeInteger(size) ||
    size < 1 ||
    size > maxRawBytes
  ) {
    throw new Error('GitHub Gist raw sync file size is missing or unsupported.')
  }
  const expectedSize = size
  const url = pinnedRawUrl(gist)
  const controller = new AbortController()
  let response: Response | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Error('GitHub Gist download timed out.')
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      controller.abort()
      reject(timeout)
    }, timeoutMs)
  })
  async function request() {
    try {
      response = await fetchImpl(url, {
        method: 'GET',
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
      })
    } catch {
      throw networkError()
    }
    if (controller.signal.aborted) {
      void response.body?.cancel().catch(() => {})
      throw timeout
    }
    if (
      response.redirected ||
      (response.url && response.url !== url) ||
      response.headers.has('Location')
    ) {
      throw new Error('GitHub Gist raw sync file response was invalid.')
    }
    if (response.status !== 200) throw responseError(response.status)
    return readExactUtf8(response, expectedSize, controller.signal)
  }
  try {
    return await Promise.race([request(), deadline])
  } catch (error) {
    if (controller.signal.aborted) throw timeout
    throw error
  } finally {
    clearTimeout(timer)
    if (!response?.body?.locked) void response?.body?.cancel().catch(() => {})
  }
}
