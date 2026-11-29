// @vitest-environment node
import { describe, expect, it, vi } from 'vitest'
import {
  createDriveClient,
  DriveClientError,
  driveBackupMimeType,
  maxDriveBackupBytes,
  type DriveUploadSession,
} from './drive-client'

const token = 'fixture-in-memory-token'
const uploadSession =
  'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&upload_id=fixture-session'
const chunkSize = 4 * 1024 * 1024
const persistedSession = {
  uploadId: 'fixture-session',
  includeUploadType: true,
  includeFields: false,
} as const
const folder = {
  id: 'folder-1',
  createdTime: '2026-10-01T00:00:00.000Z',
  appProperties: { app: 'cognipace', kind: 'folder' },
  parents: ['my-drive'],
  trashed: false,
  ownedByMe: true,
  shared: false,
  mimeType: 'application/vnd.google-apps.folder',
}
const data = {
  ...folder,
  id: 'allocated-id',
  size: '10',
  version: '9223372036854775807',
  parents: [folder.id],
  appProperties: { app: 'cognipace', kind: 'data', operationId: 'operation-1' },
  mimeType: 'application/octet-stream',
}

function setup() {
  const fetch = vi.fn<typeof globalThis.fetch>()
  return { fetch, client: createDriveClient(token, { fetch }) }
}

function requestUrl(input: Parameters<typeof globalThis.fetch>[0]) {
  if (input instanceof URL) return input
  return new URL(typeof input === 'string' ? input : input.url)
}

function location(url = uploadSession) {
  return new Response(null, { status: 200, headers: { Location: url } })
}

function resume(range?: string, redirectLocation?: string) {
  const headers = new Headers()
  if (range) headers.set('Range', range)
  if (redirectLocation) headers.set('Location', redirectLocation)
  return new Response(null, { status: 308, headers })
}

function uploadInput(blob = new Blob(['0123456789'])) {
  return {
    id: data.id,
    folderId: folder.id,
    name: 'fixture.json',
    appProperties: data.appProperties,
    blob,
  }
}

describe('Drive metadata requests', () => {
  it('asks only for the opaque Drive account ID and omits ambient credentials', async () => {
    const { fetch, client } = setup()
    fetch.mockResolvedValueOnce(
      Response.json({ user: { permissionId: '12345' } }),
    )

    await expect(client.getAccountId()).resolves.toBe('12345')
    const [url, request] = fetch.mock.calls[0]!
    expect(requestUrl(url).href).toBe(
      'https://www.googleapis.com/drive/v3/about?fields=user%28permissionId%29',
    )
    expect(new Headers(request?.headers).get('Authorization')).toBe(
      `Bearer ${token}`,
    )
    expect(request).toMatchObject({ credentials: 'omit', redirect: 'error' })
  })

  it('lists marked objects across empty and nonempty pages', async () => {
    const { fetch, client } = setup()
    fetch
      .mockResolvedValueOnce(Response.json({ files: [folder] }))
      .mockResolvedValueOnce(
        Response.json({ files: [], nextPageToken: 'page+2/=' }),
      )
      .mockResolvedValueOnce(
        Response.json({ files: [data], incompleteSearch: false }),
      )

    await expect(client.listFolders()).resolves.toEqual([
      { ...folder, size: null, version: null },
    ])
    await expect(client.listDataFiles(folder.id)).resolves.toEqual([
      { ...data, size: 10 },
    ])
    const urls = fetch.mock.calls.map(([url]) => requestUrl(url))
    expect(urls.every((url) => url.pathname === '/drive/v3/files')).toBe(true)
    expect(urls[0]!.searchParams.get('q')).toContain("value='folder'")
    expect(urls[1]!.searchParams.get('q')).toContain(
      `'${folder.id}' in parents`,
    )
    expect(urls[1]!.searchParams.get('q')).toContain("value='data'")
    expect(urls[1]!.searchParams.get('fields')).toContain('version')
    expect(urls[2]!.searchParams.get('pageToken')).toBe('page+2/=')
  })

  it.each([
    { files: [], incompleteSearch: true },
    { files: [{ ...data, parents: ['wrong-parent'] }] },
    { files: [{ ...data, trashed: true }] },
    { files: [{ ...data, ownedByMe: false }] },
    { files: [{ ...data, shared: true }] },
    { files: [{ ...data, appProperties: { app: 'other', kind: 'data' } }] },
    { files: [{ ...data, size: '9007199254740992' }] },
    { files: [{ ...data, version: 'provider-supplied-text' }] },
    { files: [{ ...data, mimeType: 'text/other' }] },
    { kind: 'drive#fileList' },
  ])('rejects an incomplete, malformed or foreign listing %j', async (page) => {
    const { fetch, client } = setup()
    fetch.mockResolvedValueOnce(Response.json(page))
    await expect(client.listDataFiles(folder.id)).rejects.toMatchObject({
      code: 'invalid-response',
    })
  })

  it('finds only usable private versions in a complete recovery listing', async () => {
    const { fetch, client } = setup()
    const firstPage = {
      files: [
        { ...data, id: 'empty', size: '0' },
        { ...data, id: 'malformed', version: '?invalid' },
        { ...data, id: 'unowned', ownedByMe: false },
        { ...data, id: 'shared', shared: true },
        { ...data, id: 'other-folder', parents: ['foreign'] },
      ],
      nextPageToken: 'next',
    }
    const lastPage = { files: [data] }
    fetch
      .mockResolvedValueOnce(Response.json(firstPage))
      .mockResolvedValueOnce(Response.json(lastPage))
      .mockResolvedValueOnce(Response.json(firstPage))
      .mockResolvedValueOnce(Response.json(lastPage))

    await expect(
      client.listDataFiles(folder.id, { recovery: true }),
    ).resolves.toEqual([{ ...data, size: 10 }])
    await expect(client.listDataFiles(folder.id)).rejects.toMatchObject({
      code: 'invalid-response',
    })
    expect(fetch).toHaveBeenCalledTimes(4)
  })

  it('rejects an incomplete recovery listing even when it already found a usable version', async () => {
    const { fetch, client } = setup()
    fetch
      .mockResolvedValueOnce(
        Response.json({ files: [data], nextPageToken: 'next' }),
      )
      .mockResolvedValueOnce(
        Response.json({ files: [], incompleteSearch: true }),
      )
    await expect(
      client.listDataFiles(folder.id, { recovery: true }),
    ).rejects.toThrow('incomplete list')
  })

  it('rejects a cyclic page token rather than returning a partial list', async () => {
    const { fetch, client } = setup()
    fetch.mockImplementation(() =>
      Promise.resolve(Response.json({ files: [], nextPageToken: 'same-page' })),
    )
    await expect(client.listFolders()).rejects.toMatchObject({
      code: 'invalid-response',
    })
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('refuses shared or unowned folders with otherwise valid backup markers', async () => {
    const { fetch, client } = setup()
    fetch
      .mockResolvedValueOnce(
        Response.json({ files: [{ ...folder, shared: true }] }),
      )
      .mockResolvedValueOnce(
        Response.json({ files: [{ ...folder, ownedByMe: false }] }),
      )
    await expect(client.listFolders()).rejects.toMatchObject({
      code: 'invalid-response',
    })
    await expect(client.listFolders()).rejects.toMatchObject({
      code: 'invalid-response',
    })
    expect(
      requestUrl(fetch.mock.calls[0]![0]).searchParams.get('fields'),
    ).toContain('ownedByMe,shared')
  })

  it('creates a marked folder, allocates one ID, and handles missing metadata and repeated deletion', async () => {
    const { fetch, client } = setup()
    fetch
      .mockResolvedValueOnce(Response.json(folder))
      .mockResolvedValueOnce(Response.json({ ids: [data.id] }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))

    await expect(client.createFolder()).resolves.toEqual({
      ...folder,
      size: null,
      version: null,
    })
    expect(fetch.mock.calls[0]![1]?.method).toBe('POST')
    expect(fetch.mock.calls[0]![1]?.body).toContain('"kind":"folder"')
    await expect(client.allocateFileId()).resolves.toBe(data.id)
    expect(requestUrl(fetch.mock.calls[1]![0]).pathname).toBe(
      '/drive/v3/files/generateIds',
    )
    await expect(client.getFile(data.id)).resolves.toBeNull()
    await expect(client.deleteFile(data.id)).resolves.toBeUndefined()
    await expect(client.deleteFile(data.id)).resolves.toBeUndefined()
  })

  it('rejects IDs that cannot be used safely as a Drive path or query literal', async () => {
    const { fetch, client } = setup()
    await expect(client.getFile('../files')).rejects.toMatchObject({
      code: 'invalid-request',
    })
    await expect(
      client.listDataFiles("' or trashed=false"),
    ).rejects.toMatchObject({ code: 'invalid-request' })
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('Drive resumable upload', () => {
  it('uses the existing generated ID and advances from a partial Range in 4 MiB chunks', async () => {
    const { fetch, client } = setup()
    const blob = new Blob([new Uint8Array(chunkSize + 2)])
    fetch
      .mockResolvedValueOnce(location())
      .mockResolvedValueOnce(resume('bytes=0-0'))
      .mockResolvedValueOnce(resume(`bytes=0-${chunkSize}`))
      .mockResolvedValueOnce(
        Response.json({ ...data, size: String(blob.size) }, { status: 201 }),
      )

    await expect(client.uploadFile(uploadInput(blob))).resolves.toEqual({
      ...data,
      size: blob.size,
    })
    const [initial, ...parts] = fetch.mock.calls
    expect(requestUrl(initial![0]).searchParams.get('uploadType')).toBe(
      'resumable',
    )
    expect(initial![1]?.method).toBe('POST')
    expect(initial![1]?.body).toContain(`"id":"${data.id}"`)
    expect(
      new Headers(initial![1]?.headers).get('X-Upload-Content-Length'),
    ).toBe(String(blob.size))
    expect(
      parts.map(([url, request]) => [
        requestUrl(url).href,
        new Headers(request?.headers).get('Content-Range'),
        (request?.body as Blob).size,
      ]),
    ).toEqual([
      [uploadSession, `bytes 0-${chunkSize - 1}/${blob.size}`, chunkSize],
      [uploadSession, `bytes 1-${chunkSize}/${blob.size}`, chunkSize],
      [
        uploadSession,
        `bytes ${chunkSize + 1}-${chunkSize + 1}/${blob.size}`,
        1,
      ],
    ])
  })

  it('probes the same session after a lost chunk reply before sending remaining bytes', async () => {
    const { fetch, client } = setup()
    fetch
      .mockResolvedValueOnce(location())
      .mockRejectedValueOnce(new Error(`Lost ${token} from ${uploadSession}`))
      .mockResolvedValueOnce(resume('bytes=0-1'))
      .mockResolvedValueOnce(Response.json(data))
    await expect(client.uploadFile(uploadInput())).resolves.toMatchObject({
      id: data.id,
    })
    expect(
      new Headers(fetch.mock.calls[2]![1]?.headers).get('Content-Range'),
    ).toBe('bytes */10')
    expect(
      new Headers(fetch.mock.calls[3]![1]?.headers).get('Content-Range'),
    ).toBe('bytes 2-9/10')
  })

  it('retries from zero when a 308 response acknowledges no bytes', async () => {
    const { fetch, client } = setup()
    fetch
      .mockResolvedValueOnce(location())
      .mockResolvedValueOnce(resume())
      .mockResolvedValueOnce(Response.json(data))
    await expect(client.uploadFile(uploadInput())).resolves.toMatchObject({
      id: data.id,
    })
    for (const call of fetch.mock.calls.slice(1)) {
      expect(new Headers(call[1]?.headers).get('Content-Range')).toBe(
        'bytes 0-9/10',
      )
    }
  })

  it('resumes from Drive’s offset using the session credential saved by the first worker', async () => {
    const blob = new Blob([new Uint8Array(chunkSize + 2)])
    const expectedSession = {
      ...persistedSession,
      includeFields: true,
      sessionCredential: 'provider-session-credential_1',
    }
    const sessionUrl = new URL(uploadSession)
    sessionUrl.search = new URLSearchParams({
      uploadType: 'resumable',
      fields:
        'id,createdTime,size,appProperties,parents,trashed,mimeType,ownedByMe,shared,version',
      upload_id: expectedSession.uploadId,
      session_crd: expectedSession.sessionCredential,
    }).toString()
    const first = setup()
    let saved: DriveUploadSession | null = null
    const saveSession = vi.fn((session: DriveUploadSession | null) => {
      saved = session
      return Promise.resolve()
    })
    first.fetch
      .mockResolvedValueOnce(location(sessionUrl.href))
      .mockImplementationOnce(() => {
        expect(saved).toEqual(expectedSession)
        return Promise.resolve(resume(`bytes=0-${chunkSize - 1}`))
      })
      .mockRejectedValue(new Error('The previous worker stopped.'))
    await expect(
      first.client.uploadFile(uploadInput(blob), { saveSession }),
    ).rejects.toMatchObject({ code: 'retryable' })

    const second = setup()
    second.fetch
      .mockResolvedValueOnce(resume(`bytes=0-${chunkSize - 1}`))
      .mockResolvedValueOnce(
        Response.json({ ...data, size: String(blob.size) }),
      )
    await expect(
      second.client.uploadFile(uploadInput(blob), {
        session: saved,
        saveSession,
      }),
    ).resolves.toMatchObject({ id: data.id })
    expect(saveSession).toHaveBeenCalledExactlyOnceWith(expectedSession)
    expect(
      second.fetch.mock.calls.map(([url, init]) => [
        requestUrl(url).href,
        init?.method,
        new Headers(init?.headers).get('Content-Range'),
      ]),
    ).toEqual([
      [sessionUrl.href, 'PUT', `bytes */${blob.size}`],
      [
        sessionUrl.href,
        'PUT',
        `bytes ${chunkSize}-${blob.size - 1}/${blob.size}`,
      ],
    ])
  })

  it('recovers the exact file without replacing an expired session after a lost completion reply', async () => {
    const { fetch, client } = setup()
    const saveSession =
      vi.fn<(session: DriveUploadSession | null) => Promise<void>>()
    fetch
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(Response.json(data))
    await expect(
      client.uploadFile(uploadInput(), {
        session: persistedSession,
        saveSession,
      }),
    ).resolves.toMatchObject({ id: data.id })
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(requestUrl(fetch.mock.calls[1]![0]).pathname).toBe(
      `/drive/v3/files/${data.id}`,
    )
    expect(saveSession).not.toHaveBeenCalled()
  })

  it('restarts an expired session after an exact-ID miss using the same generated ID', async () => {
    const { fetch, client } = setup()
    const saveSession = vi
      .fn<(session: DriveUploadSession | null) => Promise<void>>()
      .mockResolvedValue(undefined)
    const next = { ...persistedSession, uploadId: 'replacement-session' }
    fetch
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(
        location(
          uploadSession.replace(persistedSession.uploadId, next.uploadId),
        ),
      )
      .mockResolvedValueOnce(Response.json(data))
    await expect(
      client.uploadFile(uploadInput(), {
        session: persistedSession,
        saveSession,
      }),
    ).resolves.toMatchObject({ id: data.id })

    expect(saveSession.mock.calls).toEqual([[null], [next]])
    expect(fetch.mock.calls[2]![1]?.method).toBe('POST')
    expect(fetch.mock.calls[2]![1]?.body).toContain(`"id":"${data.id}"`)
    expect(
      new Headers(fetch.mock.calls[3]![1]?.headers).get('Content-Range'),
    ).toBe('bytes 0-9/10')
  })

  it('validates persisted capability and waits for durable save before sending bytes', async () => {
    const { fetch, client } = setup()
    const saveSession = vi
      .fn<(session: DriveUploadSession | null) => Promise<void>>()
      .mockRejectedValue(new Error('Unable to save the transfer state.'))
    await expect(
      client.uploadFile(uploadInput(), {
        session: { ...persistedSession, uploadId: 'id&redirect=other.invalid' },
        saveSession,
      }),
    ).rejects.toMatchObject({ code: 'invalid-request' })
    expect(fetch).not.toHaveBeenCalled()

    fetch.mockResolvedValueOnce(location())
    await expect(
      client.uploadFile(uploadInput(), { saveSession }),
    ).rejects.toThrow('Unable to save the transfer state.')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it.each([
    'http://www.googleapis.com/upload/drive/v3/files?upload_id=fixture-session',
    'https://googleapis.com.example/upload/drive/v3/files?upload_id=fixture-session',
    'https://www.googleapis.com:444/upload/drive/v3/files?upload_id=fixture-session',
    'https://user@www.googleapis.com/upload/drive/v3/files?upload_id=fixture-session',
    'https://www.googleapis.com/drive/v3/files?upload_id=fixture-session',
    'https://www.googleapis.com/upload/drive/v3/files?upload_id=a&upload_id=b',
    'https://www.googleapis.com/upload/drive/v3/files?upload_id=a&session_crd=b&session_crd=c',
    'https://www.googleapis.com/upload/drive/v3/files?upload_id=a&session_crd=b%26c',
    'https://www.googleapis.com/upload/drive/v3/files?upload_id=a&access_token=leak',
  ])('refuses to send the upload to %s', async (url) => {
    const { fetch, client } = setup()
    fetch.mockResolvedValueOnce(location(url))
    await expect(client.uploadFile(uploadInput())).rejects.toMatchObject({
      code: 'invalid-response',
    })
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it.each([
    () => resume('bytes=1-2'),
    () => resume('bytes=0-10'),
    () => resume('bytes=0-9'),
    () => resume('bytes=0-1', 'https://other.invalid/'),
    () => Response.json({ ...data, id: 'different-file' }),
  ])(
    'rejects conflicting acknowledgements, redirects and upload receipts',
    async (badResponse) => {
      const { fetch, client } = setup()
      fetch
        .mockResolvedValueOnce(location())
        .mockResolvedValueOnce(badResponse())
      await expect(client.uploadFile(uploadInput())).rejects.toMatchObject({
        code: 'invalid-response',
      })
      expect(fetch).toHaveBeenCalledTimes(2)
    },
  )

  it.each([
    { id: data.id },
    {
      id: data.id,
      kind: 'drive#file',
      name: 'fixture.json',
      mimeType: driveBackupMimeType,
    },
  ])(
    're-reads projected metadata for a successful minimal receipt',
    async (receipt) => {
      const { fetch, client } = setup()
      fetch
        .mockResolvedValueOnce(location())
        .mockResolvedValueOnce(Response.json(receipt, { status: 201 }))
        .mockResolvedValueOnce(Response.json(data))
      await expect(client.uploadFile(uploadInput())).resolves.toMatchObject({
        id: data.id,
        appProperties: data.appProperties,
      })
      expect(fetch).toHaveBeenCalledTimes(3)
      const projection = requestUrl(fetch.mock.calls[2]![0])
      expect(projection.pathname).toBe(`/drive/v3/files/${data.id}`)
      expect(projection.searchParams.get('fields')).toContain(
        'ownedByMe,shared',
      )
    },
  )

  it.each([
    { id: 'different-file' },
    { id: data.id, shared: true },
    { id: data.id, mimeType: 'text/plain' },
    { kind: 'drive#file' },
  ])(
    'rejects a mismatched or suspicious partial receipt without looking it up',
    async (receipt) => {
      const { fetch, client } = setup()
      fetch
        .mockResolvedValueOnce(location())
        .mockResolvedValueOnce(Response.json(receipt, { status: 201 }))
      await expect(client.uploadFile(uploadInput())).rejects.toMatchObject({
        code: 'invalid-response',
      })
      expect(fetch).toHaveBeenCalledTimes(2)
    },
  )

  it('rejects projected metadata that fails immutable upload checks after a minimal receipt', async () => {
    const { fetch, client } = setup()
    fetch
      .mockResolvedValueOnce(location())
      .mockResolvedValueOnce(Response.json({ id: data.id }, { status: 201 }))
      .mockResolvedValueOnce(Response.json({ ...data, shared: true }))
    await expect(client.uploadFile(uploadInput())).rejects.toMatchObject({
      code: 'invalid-response',
    })
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('returns a safe conflict error for the service to resolve by reading the same ID', async () => {
    const { fetch, client } = setup()
    fetch
      .mockResolvedValueOnce(
        Response.json(
          { error: { message: `Do not expose ${token} or ${uploadSession}` } },
          { status: 409 },
        ),
      )
      .mockResolvedValueOnce(Response.json(data))
    await expect(client.uploadFile(uploadInput())).rejects.toMatchObject({
      code: 'conflict',
      status: 409,
      message: 'A Google Drive file already uses this ID.',
    })
    await expect(client.getFile(data.id)).resolves.toMatchObject({
      id: data.id,
    })
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('Drive bounded readback and safe errors', () => {
  it('returns exact media bytes in a Blob', async () => {
    const { fetch, client } = setup()
    const bytes = new Uint8Array([0, 7, 123, 255])
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.subarray(0, 2))
        controller.enqueue(new Uint8Array())
        controller.enqueue(bytes.subarray(2))
        controller.close()
      },
    })
    fetch.mockResolvedValueOnce(new Response(body))
    const result = await client.downloadFile(data.id, bytes.length)
    expect(result.type).toBe(driveBackupMimeType)
    expect(new Uint8Array(await result.arrayBuffer())).toEqual(bytes)
    expect(requestUrl(fetch.mock.calls[0]![0]).searchParams.get('alt')).toBe(
      'media',
    )
  })

  it('rejects oversized and truncated downloads even without Content-Length', async () => {
    const { fetch, client } = setup()
    await expect(
      client.downloadFile(data.id, maxDriveBackupBytes + 1),
    ).rejects.toMatchObject({
      code: 'invalid-request',
    })
    expect(fetch).not.toHaveBeenCalled()
    fetch
      .mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3])))
      .mockResolvedValueOnce(new Response(new Uint8Array([1])))
    await expect(client.downloadFile(data.id, 2)).rejects.toMatchObject({
      code: 'invalid-response',
    })
    await expect(client.downloadFile(data.id, 2)).rejects.toMatchObject({
      code: 'invalid-response',
    })
  })

  it.each([
    [401, 'ignored', 'authorization'],
    [403, 'storageQuotaExceeded', 'quota'],
    [403, 'rateLimitExceeded', 'retryable'],
    [429, 'ignored', 'retryable'],
    [503, 'ignored', 'retryable'],
  ])(
    'classifies HTTP %d and provider reason %s safely',
    async (status, reason, code) => {
      const { fetch, client } = setup()
      fetch.mockResolvedValueOnce(
        Response.json(
          { error: { errors: [{ reason }], message: token } },
          { status },
        ),
      )
      const error = await client
        .getAccountId()
        .catch((failure: unknown) => failure)
      expect(error).toBeInstanceOf(DriveClientError)
      expect(error).toMatchObject({ code, status })
      expect((error as Error).message).not.toContain(token)
    },
  )

  it('limits metadata responses and ignores raw network errors', async () => {
    const { fetch, client } = setup()
    fetch
      .mockResolvedValueOnce(new Response(' '.repeat(1024 * 1024)))
      .mockRejectedValueOnce(new Error(`Request failed for ${token}`))
    await expect(client.getAccountId()).rejects.toMatchObject({
      code: 'invalid-response',
    })
    await expect(client.getAccountId()).rejects.toMatchObject({
      code: 'retryable',
      message: 'Google Drive could not be reached.',
    })
  })

  it('aborts a stalled response body at the network deadline', async () => {
    vi.useFakeTimers()
    try {
      const { fetch, client } = setup()
      const body = new ReadableStream<Uint8Array>({
        pull: () => new Promise(() => {}),
      })
      fetch.mockResolvedValueOnce(new Response(body))
      const result = expect(client.getAccountId()).rejects.toMatchObject({
        code: 'retryable',
      })
      await vi.runAllTimersAsync()
      await result
      expect(fetch.mock.calls[0]![1]?.signal?.aborted).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
})
