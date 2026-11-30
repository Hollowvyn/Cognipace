import { message as uiMessage } from '@/lib/i18n'
import {
  msgAGoogleDriveFileAlreadyUsesThisID,
  msgGoogleDriveAuthorizationIsRequired,
  msgGoogleDriveCouldNotBeReached,
  msgGoogleDriveIsTemporarilyLimitingRequests,
  msgGoogleDriveIsTemporarilyUnavailable,
  msgGoogleDriveRedirectsAreNotAccepted,
  msgGoogleDriveRejectedTheRequest,
  msgGoogleDriveResponseExceedsTheByteLimit,
  msgGoogleDriveResponseLengthDoesNotMatchTheExpected,
  msgGoogleDriveReturnedADifferentFileID,
  msgGoogleDriveReturnedADuplicateFile,
  msgGoogleDriveReturnedAnIncompleteDownload,
  msgGoogleDriveReturnedAnIncompleteList,
  msgGoogleDriveReturnedAnInvalidBackupFolder,
  msgGoogleDriveReturnedAnInvalidResponse,
  msgGoogleDriveReturnedAnInvalidResponseLength,
  msgGoogleDriveReturnedAnInvalidUploadRange,
  msgGoogleDriveReturnedAnInvalidUploadReceipt,
  msgGoogleDriveReturnedAnInvalidUploadSession,
  msgGoogleDriveReturnedAnUnexpectedFileInTheList,
  msgGoogleDriveReturnedAnUnusableBackupEntry,
  msgGoogleDriveReturnedInvalidJSON,
  msgGoogleDriveStorageIsFull,
  msgGoogleDriveUploadMetadataIsNotAvailableYet,
  msgTheGoogleDriveBackupSizeIsInvalid,
  msgTheGoogleDriveFileIDIsInvalid,
  msgTheGoogleDriveRequestTimedOut,
  msgTheGoogleDriveUploadCouldNotFinish,
  msgTheGoogleDriveUploadMetadataOrSizeIsInvalid,
  msgTheGoogleDriveUploadSessionExpired,
  msgTheStoredGoogleDriveUploadSessionIsInvalid,
} from '@/lib/i18n/messages'

import { z } from 'zod'

const googleApi = 'https://www.googleapis.com'
const filesPath = '/drive/v3/files'
const uploadPath = '/upload/drive/v3/files'
const folderMimeType = 'application/vnd.google-apps.folder'
export const driveBackupMimeType = 'application/octet-stream'
export const maxDriveBackupBytes = 256 * 1024 * 1024 + 4 * 1024

const chunkBytes = 4 * 1024 * 1024
const responseChunkBytes = 256 * 1024
const maxJsonBytes = 512 * 1024
const maxErrorBytes = 16 * 1024
const requestTimeoutMs = 30_000
const downloadTimeoutMs = 120_000
const pageSize = 100
const maxPages = 100
const fileFields =
  'id,createdTime,size,appProperties,parents,trashed,mimeType,ownedByMe,shared,version'
const fileIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,256}$/)
const appPropertiesSchema = z.record(
  z.string().min(1).max(124),
  z.string().max(124),
)
const fileSchema = z.object({
  id: fileIdSchema,
  createdTime: z.iso.datetime({ offset: true }),
  size: z
    .string()
    .regex(/^(?:0|[1-9][0-9]{0,15})$/)
    .transform(Number)
    .refine(Number.isSafeInteger)
    .optional(),
  appProperties: appPropertiesSchema.default({}),
  parents: z.array(fileIdSchema).max(1).default([]),
  trashed: z.boolean(),
  mimeType: z.string().min(1).max(255),
  ownedByMe: z.boolean(),
  shared: z.boolean(),
  version: z
    .string()
    .regex(/^(?:0|[1-9][0-9]{0,18})$/)
    .optional(),
})
const minimalUploadReceiptSchema = z.strictObject({
  id: fileIdSchema,
  kind: z.literal('drive#file').optional(),
  name: z.string().min(1).max(255).optional(),
  mimeType: z.literal(driveBackupMimeType).optional(),
})
const filePageSchema = z.object({
  files: z.array(z.unknown()).max(pageSize),
  incompleteSearch: z.boolean().default(false),
  nextPageToken: z.string().min(1).max(4096).optional(),
})
const accountSchema = z.object({
  user: z.object({ permissionId: z.string().min(1).max(256) }),
})
const generatedIdSchema = z.object({ ids: z.tuple([fileIdSchema]) })
const errorSchema = z.object({
  error: z.object({
    errors: z.array(z.object({ reason: z.string() })).max(16),
  }),
})

export type DriveFile = Omit<z.infer<typeof fileSchema>, 'size' | 'version'> & {
  size: number | null
  version: string | null
}

export type DriveClientErrorCode =
  | 'authorization'
  | 'quota'
  | 'conflict'
  | 'retryable'
  | 'invalid-response'
  | 'invalid-request'

export class DriveClientError extends Error {
  constructor(
    readonly code: DriveClientErrorCode,
    message: string,
    readonly status: number | null = null,
  ) {
    super(message)
    this.name = 'DriveClientError'
  }
}

export class DriveDataListingEntryError extends DriveClientError {
  constructor() {
    super(
      'invalid-response',
      uiMessage(msgGoogleDriveReturnedAnUnusableBackupEntry),
    )
    this.name = 'DriveDataListingEntryError'
  }
}

export interface DriveUploadInput {
  id: string
  folderId: string
  name: string
  appProperties: Record<string, string>
  blob: Blob
}

export const driveUploadSessionSchema = z.strictObject({
  uploadId: z.string().regex(/^[A-Za-z0-9._~-]{1,2048}$/),
  includeUploadType: z.boolean(),
  includeFields: z.boolean(),
  sessionCredential: z
    .string()
    .regex(/^[A-Za-z0-9._~-]{1,2048}$/)
    .optional(),
})

export type DriveUploadSession = Readonly<
  z.infer<typeof driveUploadSessionSchema>
>

export interface DriveUploadResumeOptions {
  session?: DriveUploadSession | null | undefined
  saveSession: (session: DriveUploadSession | null) => Promise<void>
}

function driveUrl(path: string, parameters: Record<string, string> = {}) {
  const url = new URL(path, googleApi)
  url.search = new URLSearchParams(parameters).toString()
  return url
}

function validatedFileId(value: string) {
  if (!fileIdSchema.safeParse(value).success) {
    throw new DriveClientError(
      'invalid-request',
      uiMessage(msgTheGoogleDriveFileIDIsInvalid),
    )
  }
  return value
}

function invalidResponse(
  message: string = uiMessage(msgGoogleDriveReturnedAnInvalidResponse),
) {
  return new DriveClientError('invalid-response', message)
}

function discardResponse(response: Response | undefined) {
  if (!response?.body?.locked) void response?.body?.cancel().catch(() => {})
}

function parseShape<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value)
  if (!parsed.success) throw invalidResponse()
  return parsed.data
}

function isBackupSize(value: number | null): value is number {
  return (
    value !== null &&
    Number.isSafeInteger(value) &&
    value > 0 &&
    value <= maxDriveBackupBytes
  )
}

function contentLength(response: Response) {
  const encoding = response.headers.get('Content-Encoding')
  if (encoding && encoding.toLowerCase() !== 'identity') return null
  const header = response.headers.get('Content-Length')
  if (header === null) return null
  if (!/^\d{1,16}$/.test(header) || !Number.isSafeInteger(Number(header))) {
    throw invalidResponse(
      uiMessage(msgGoogleDriveReturnedAnInvalidResponseLength),
    )
  }
  return Number(header)
}

async function boundedBody(
  response: Response,
  signal: AbortSignal,
  limit: number,
  expectedSize?: number,
) {
  const expectedLength = contentLength(response)
  if (
    expectedLength !== null &&
    (expectedLength > limit ||
      (expectedSize !== undefined && expectedLength !== expectedSize))
  ) {
    throw invalidResponse(
      uiMessage(msgGoogleDriveResponseLengthDoesNotMatchTheExpected),
    )
  }
  const reader = response.body?.getReader()
  const cancel = () => void reader?.cancel().catch(() => {})
  signal.addEventListener('abort', cancel, { once: true })
  const byteLimit = Math.min(limit, expectedLength ?? limit)
  const buffer = new Uint8Array(Math.min(responseChunkBytes, byteLimit))
  let size = 0
  let buffered = 0
  const chunks: Blob[] = []
  try {
    if (reader) {
      while (true) {
        const chunk = await reader.read()
        if (chunk.done) break
        size += chunk.value.byteLength
        if (size > byteLimit)
          throw invalidResponse(
            uiMessage(msgGoogleDriveResponseExceedsTheByteLimit),
          )
        for (let offset = 0; offset < chunk.value.byteLength; ) {
          const count = Math.min(
            buffer.byteLength - buffered,
            chunk.value.byteLength - offset,
          )
          buffer.set(chunk.value.subarray(offset, offset + count), buffered)
          buffered += count
          offset += count
          if (buffered === buffer.byteLength) {
            chunks.push(new Blob([buffer]))
            buffered = 0
          }
        }
      }
    }
  } catch (error) {
    cancel()
    throw error
  } finally {
    signal.removeEventListener('abort', cancel)
    reader?.releaseLock()
  }
  if (
    (expectedSize !== undefined && size !== expectedSize) ||
    (expectedLength !== null && size !== expectedLength)
  ) {
    throw invalidResponse(
      uiMessage(msgGoogleDriveResponseLengthDoesNotMatchTheExpected),
    )
  }
  if (buffered) chunks.push(new Blob([buffer.subarray(0, buffered)]))
  return new Blob(chunks, { type: driveBackupMimeType })
}

async function readJson(
  response: Response,
  signal: AbortSignal,
  limit = maxJsonBytes,
) {
  const body = await boundedBody(response, signal, limit)
  try {
    const bytes = await body.arrayBuffer()
    return JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(bytes),
    ) as unknown
  } catch {
    throw invalidResponse(uiMessage(msgGoogleDriveReturnedInvalidJSON))
  }
}

async function statusError(response: Response, signal: AbortSignal) {
  const status = response.status
  if (status === 409) {
    return new DriveClientError(
      'conflict',
      uiMessage(msgAGoogleDriveFileAlreadyUsesThisID),
      status,
    )
  }
  if (status === 403) {
    const payload = await readJson(response, signal, maxErrorBytes).catch(
      () => undefined,
    )
    const parsed = errorSchema.safeParse(payload)
    const reasons = parsed.success
      ? parsed.data.error.errors.map(({ reason }) => reason)
      : []
    if (reasons.includes('storageQuotaExceeded')) {
      return new DriveClientError(
        'quota',
        uiMessage(msgGoogleDriveStorageIsFull),
        status,
      )
    }
    if (
      reasons.some(
        (reason) =>
          reason === 'rateLimitExceeded' || reason === 'userRateLimitExceeded',
      )
    ) {
      return new DriveClientError(
        'retryable',
        uiMessage(msgGoogleDriveIsTemporarilyLimitingRequests),
        status,
      )
    }
  }
  if (status === 401 || status === 403) {
    return new DriveClientError(
      'authorization',
      uiMessage(msgGoogleDriveAuthorizationIsRequired),
      status,
    )
  }
  if (status === 408 || status === 429 || status >= 500) {
    return new DriveClientError(
      'retryable',
      uiMessage(msgGoogleDriveIsTemporarilyUnavailable),
      status,
    )
  }
  return new DriveClientError(
    'invalid-response',
    uiMessage(msgGoogleDriveRejectedTheRequest),
    status,
  )
}

function normalizeFile(file: z.infer<typeof fileSchema>): DriveFile {
  return { ...file, size: file.size ?? null, version: file.version ?? null }
}

export function isDriveBackupFolder(file: DriveFile) {
  return (
    file.trashed === false &&
    file.ownedByMe === true &&
    file.shared === false &&
    file.mimeType === folderMimeType &&
    file.appProperties.app === 'cognipace' &&
    file.appProperties.kind === 'folder'
  )
}

function matchesDataFile(file: DriveFile, folderId: string) {
  return (
    file.trashed === false &&
    file.ownedByMe === true &&
    file.shared === false &&
    file.mimeType === driveBackupMimeType &&
    file.appProperties.app === 'cognipace' &&
    file.appProperties.kind === 'data' &&
    isBackupSize(file.size) &&
    file.parents[0] === folderId
  )
}

function readUploadSession(location: string | null) {
  const expected = `${googleApi}${uploadPath}?`
  if (
    !location?.startsWith(expected) ||
    location.length > 4096 ||
    /[\s\\#]/.test(location)
  ) {
    throw invalidResponse(
      uiMessage(msgGoogleDriveReturnedAnInvalidUploadSession),
    )
  }
  const url = new URL(location)
  const keys = Array.from(url.searchParams.keys())
  const allowed = ['uploadType', 'upload_id', 'fields', 'session_crd']
  const uploadType = url.searchParams.get('uploadType')
  const requestedFields = url.searchParams.get('fields')
  const sessionCredential = url.searchParams.get('session_crd')
  const session = driveUploadSessionSchema.safeParse({
    uploadId: url.searchParams.get('upload_id'),
    includeUploadType: uploadType !== null,
    includeFields: requestedFields !== null,
    ...(sessionCredential !== null ? { sessionCredential } : {}),
  })
  if (
    !session.success ||
    keys.some((key) => !allowed.includes(key)) ||
    new Set(keys).size !== keys.length ||
    (uploadType !== null && uploadType !== 'resumable') ||
    (requestedFields !== null && requestedFields !== fileFields)
  ) {
    throw invalidResponse(
      uiMessage(msgGoogleDriveReturnedAnInvalidUploadSession),
    )
  }
  return session.data
}

function uploadSessionUrl(session: DriveUploadSession) {
  return driveUrl(uploadPath, {
    ...(session.includeUploadType ? { uploadType: 'resumable' } : {}),
    ...(session.includeFields ? { fields: fileFields } : {}),
    upload_id: session.uploadId,
    ...(session.sessionCredential
      ? { session_crd: session.sessionCredential }
      : {}),
  })
}

function expiredSession(error: unknown) {
  return (
    error instanceof DriveClientError &&
    error.code === 'retryable' &&
    error.status === 404
  )
}

function acknowledgedOffset(
  range: string | null,
  start: number,
  end: number,
  total: number,
) {
  const parsed =
    range === null ? null : /^bytes=0-(0|[1-9][0-9]{0,8})$/.exec(range)
  const offset = parsed ? Number(parsed[1]) + 1 : 0
  if (
    (range !== null && !parsed) ||
    offset < start ||
    offset > end ||
    offset >= total
  ) {
    throw invalidResponse(uiMessage(msgGoogleDriveReturnedAnInvalidUploadRange))
  }
  return offset
}

export function createDriveClient(
  accessToken: string,
  options: { fetch?: typeof fetch | undefined } = {},
) {
  if (!/^[\x21-\x7e]{1,4096}$/.test(accessToken)) {
    throw new DriveClientError(
      'authorization',
      uiMessage(msgGoogleDriveAuthorizationIsRequired),
    )
  }
  const fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis)

  async function request<T>(
    url: URL,
    init: RequestInit,
    handle: (response: Response, signal: AbortSignal) => Promise<T>,
    timeout = requestTimeoutMs,
  ) {
    const controller = new AbortController()
    const headers = new Headers(init.headers)
    headers.set('Authorization', `Bearer ${accessToken}`)
    let response: Response | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    const deadlineError = new DriveClientError(
      'retryable',
      uiMessage(msgTheGoogleDriveRequestTimedOut),
    )
    const deadline = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => {
        controller.abort()
        reject(deadlineError)
      }, timeout)
    })
    async function run() {
      response = await fetchImpl(url, {
        ...init,
        headers,
        signal: controller.signal,
        cache: 'no-store',
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
      })
      if (controller.signal.aborted) {
        discardResponse(response)
        throw deadlineError
      }
      if (
        response.redirected ||
        response.type === 'opaqueredirect' ||
        (response.url && response.url !== url.href) ||
        (response.status >= 300 &&
          response.status < 400 &&
          (response.status !== 308 || response.headers.has('Location')))
      ) {
        throw invalidResponse(uiMessage(msgGoogleDriveRedirectsAreNotAccepted))
      }
      return handle(response, controller.signal)
    }
    try {
      return await Promise.race([run(), deadline])
    } catch (error) {
      if (controller.signal.aborted) throw deadlineError
      if (error instanceof DriveClientError) throw error
      throw new DriveClientError(
        'retryable',
        uiMessage(msgGoogleDriveCouldNotBeReached),
      )
    } finally {
      clearTimeout(timer)
      discardResponse(response)
    }
  }

  function requestJson<T>(
    url: URL,
    schema: z.ZodType<T>,
    init: RequestInit = {},
  ) {
    return request(url, init, async (response, signal) => {
      if (!response.ok) throw await statusError(response, signal)
      return parseShape(schema, await readJson(response, signal))
    })
  }

  async function listFiles(
    query: string,
    includes: (file: DriveFile) => boolean,
    dataFileMode?: 'strict' | 'recovery',
  ) {
    const files: DriveFile[] = []
    const ids = new Set<string>()
    const pageTokens = new Set<string>()
    const entryIdSchema = z.object({ id: fileIdSchema })
    let unusable = false
    const parameters = {
      q: query,
      fields: `incompleteSearch,nextPageToken,files(${fileFields})`,
      pageSize: String(pageSize),
      corpora: 'user',
      spaces: 'drive',
    }
    let pageToken: string | undefined
    for (let pageIndex = 0; pageIndex < maxPages; pageIndex++) {
      const url = driveUrl(
        filesPath,
        pageToken ? { ...parameters, pageToken } : parameters,
      )
      const page = await requestJson(url, filePageSchema)
      if (page.incompleteSearch)
        throw invalidResponse(uiMessage(msgGoogleDriveReturnedAnIncompleteList))
      for (const row of page.files) {
        const parsed = fileSchema.safeParse(row)
        const file = parsed.success ? normalizeFile(parsed.data) : null
        const id = file?.id ?? entryIdSchema.safeParse(row).data?.id
        if (id) {
          if (ids.has(id))
            throw invalidResponse(
              uiMessage(msgGoogleDriveReturnedADuplicateFile),
            )
          ids.add(id)
        }
        if (file && includes(file)) files.push(file)
        else unusable = true
      }
      pageToken = page.nextPageToken
      if (!pageToken) {
        if (unusable && dataFileMode === 'strict')
          throw new DriveDataListingEntryError()
        if (unusable && dataFileMode !== 'recovery')
          throw invalidResponse(
            uiMessage(msgGoogleDriveReturnedAnUnexpectedFileInTheList),
          )
        return files
      }
      if (pageTokens.has(pageToken))
        throw invalidResponse(uiMessage(msgGoogleDriveReturnedAnIncompleteList))
      pageTokens.add(pageToken)
    }
    throw invalidResponse(uiMessage(msgGoogleDriveReturnedAnIncompleteList))
  }

  function jsonRequest(method: string, body: unknown): RequestInit {
    return {
      method,
      headers: { 'Content-Type': 'application/json; charset=UTF-8' },
      body: JSON.stringify(body),
    }
  }

  async function getFile(id: string) {
    const url = driveUrl(`${filesPath}/${validatedFileId(id)}`, {
      fields: fileFields,
    })
    return request(url, {}, async (response, signal) => {
      if (response.status === 404) return null
      if (!response.ok) throw await statusError(response, signal)
      const file = normalizeFile(
        parseShape(fileSchema, await readJson(response, signal)),
      )
      if (file.id !== id)
        throw invalidResponse(uiMessage(msgGoogleDriveReturnedADifferentFileID))
      return file
    })
  }

  async function uploadFile(
    input: DriveUploadInput,
    resume?: DriveUploadResumeOptions,
  ): Promise<DriveFile> {
    const id = validatedFileId(input.id)
    const folderId = validatedFileId(input.folderId)
    const properties = appPropertiesSchema.safeParse(input.appProperties)
    const name = input.name.trim()
    const blob = input.blob
    const total = blob.size
    const encoder = new TextEncoder()
    if (
      !name ||
      name.length > 255 ||
      !isBackupSize(total) ||
      !properties.success ||
      properties.data.app !== 'cognipace' ||
      properties.data.kind !== 'data' ||
      Object.keys(properties.data).length > 30 ||
      Object.entries(properties.data).some(
        ([key, value]) => encoder.encode(key + value).byteLength > 124,
      )
    ) {
      throw new DriveClientError(
        'invalid-request',
        uiMessage(msgTheGoogleDriveUploadMetadataOrSizeIsInvalid),
      )
    }
    const appProperties = properties.data

    function checkedReceipt(file: DriveFile) {
      if (
        file.id !== id ||
        file.size !== total ||
        !matchesDataFile(file, folderId) ||
        Object.entries(appProperties).some(
          ([key, value]) => file.appProperties[key] !== value,
        )
      ) {
        throw invalidResponse(
          uiMessage(msgGoogleDriveReturnedAnInvalidUploadReceipt),
        )
      }
      return file
    }

    async function startUpload() {
      const initial = jsonRequest('POST', {
        id,
        name,
        mimeType: driveBackupMimeType,
        parents: [folderId],
        appProperties,
      })
      const headers = new Headers(initial.headers)
      headers.set('X-Upload-Content-Type', driveBackupMimeType)
      headers.set('X-Upload-Content-Length', String(total))
      const session = await request(
        driveUrl(uploadPath, { uploadType: 'resumable', fields: fileFields }),
        { ...initial, headers },
        async (response, signal) => {
          if (!response.ok) throw await statusError(response, signal)
          return readUploadSession(response.headers.get('Location'))
        },
      )
      // A restarted worker can now probe Drive even if the next request dies.
      const capability = Object.freeze(session)
      await resume?.saveSession(capability)
      return capability
    }

    async function sendUploadRange(
      session: URL,
      start: number,
      end: number,
      probe: boolean,
    ) {
      const range = probe
        ? `bytes */${total}`
        : `bytes ${start}-${end - 1}/${total}`
      const result = await request(
        session,
        {
          method: 'PUT',
          headers: {
            'Content-Type': driveBackupMimeType,
            'Content-Range': range,
          },
          ...(probe
            ? {}
            : { body: blob.slice(start, end, driveBackupMimeType) }),
        },
        async (response, signal) => {
          if (response.status === 308)
            return acknowledgedOffset(
              response.headers.get('Range'),
              start,
              end,
              total,
            )
          if (response.status === 404) {
            throw new DriveClientError(
              'retryable',
              uiMessage(msgTheGoogleDriveUploadSessionExpired),
              404,
            )
          }
          if (!response.ok) throw await statusError(response, signal)
          if (
            (response.status !== 200 && response.status !== 201) ||
            end !== total
          ) {
            throw invalidResponse(
              uiMessage(msgGoogleDriveReturnedAnInvalidUploadReceipt),
            )
          }
          const payload = await readJson(response, signal)
          const complete = fileSchema.safeParse(payload)
          if (complete.success)
            return checkedReceipt(normalizeFile(complete.data))
          const minimal = minimalUploadReceiptSchema.safeParse(payload)
          if (!minimal.success || minimal.data.id !== id)
            throw invalidResponse(
              uiMessage(msgGoogleDriveReturnedAnInvalidUploadReceipt),
            )
          return null
        },
      )
      if (result !== null) return result
      // The upload session can return only default fields. Re-read this exact
      // allocated ID with the full verified metadata projection.
      const file = await getFile(id)
      if (!file)
        throw new DriveClientError(
          'retryable',
          uiMessage(msgGoogleDriveUploadMetadataIsNotAvailableYet),
        )
      return checkedReceipt(file)
    }

    async function sendRemaining(session: URL, offset: number) {
      const limit = Math.ceil((total - offset) / chunkBytes) + 16
      for (let attempts = 0; attempts < limit; attempts++) {
        const end = Math.min(total, offset + chunkBytes)
        let result: DriveFile | number
        try {
          result = await sendUploadRange(session, offset, end, false)
        } catch (error) {
          if (
            !(error instanceof DriveClientError) ||
            error.code !== 'retryable' ||
            expiredSession(error)
          )
            throw error
          result = await sendUploadRange(session, offset, end, true)
        }
        if (typeof result !== 'number') return result
        offset = result
      }
      throw new DriveClientError(
        'retryable',
        uiMessage(msgTheGoogleDriveUploadCouldNotFinish),
      )
    }

    let session: DriveUploadSession | null = null
    if (resume?.session != null) {
      const stored = driveUploadSessionSchema.safeParse(resume.session)
      if (!stored.success)
        throw new DriveClientError(
          'invalid-request',
          uiMessage(msgTheStoredGoogleDriveUploadSessionIsInvalid),
        )
      session = stored.data
    }
    let restartedExpiredSession = false
    for (;;) {
      const mustProbe = session !== null
      session ??= await startUpload()
      const url = uploadSessionUrl(session)
      try {
        const status = mustProbe
          ? await sendUploadRange(url, 0, total, true)
          : 0
        if (typeof status !== 'number') return status
        return await sendRemaining(url, status)
      } catch (error) {
        if (!resume || restartedExpiredSession || !expiredSession(error))
          throw error
        const existing = await getFile(id)
        if (existing) return checkedReceipt(existing)
        await resume.saveSession(null)
        restartedExpiredSession = true
        session = null
      }
    }
  }

  const marked = (kind: 'folder' | 'data') =>
    `trashed = false and appProperties has { key='app' and value='cognipace' } and appProperties has { key='kind' and value='${kind}' }`

  return {
    async getAccountId() {
      return (
        await requestJson(
          driveUrl('/drive/v3/about', { fields: 'user(permissionId)' }),
          accountSchema,
        )
      ).user.permissionId
    },
    listFolders() {
      return listFiles(
        `${marked('folder')} and mimeType = '${folderMimeType}'`,
        isDriveBackupFolder,
      )
    },
    async createFolder() {
      const file = normalizeFile(
        await requestJson(
          driveUrl(filesPath, { fields: fileFields }),
          fileSchema,
          jsonRequest('POST', {
            name: 'CogniPace Backups',
            mimeType: folderMimeType,
            appProperties: { app: 'cognipace', kind: 'folder' },
          }),
        ),
      )
      if (!isDriveBackupFolder(file))
        throw invalidResponse(
          uiMessage(msgGoogleDriveReturnedAnInvalidBackupFolder),
        )
      return file
    },
    async listDataFiles(folderId: string, { recovery = false } = {}) {
      return listFiles(
        `${marked('data')} and mimeType = '${driveBackupMimeType}' and '${validatedFileId(folderId)}' in parents`,
        (file) => matchesDataFile(file, folderId),
        recovery ? 'recovery' : 'strict',
      )
    },
    async allocateFileId() {
      const { ids } = await requestJson(
        driveUrl(`${filesPath}/generateIds`, {
          count: '1',
          space: 'drive',
          type: 'files',
        }),
        generatedIdSchema,
      )
      return ids[0]
    },
    getFile,
    uploadFile,
    async downloadFile(id: string, expectedSize: number) {
      if (!isBackupSize(expectedSize))
        throw new DriveClientError(
          'invalid-request',
          uiMessage(msgTheGoogleDriveBackupSizeIsInvalid),
        )
      const url = driveUrl(`${filesPath}/${validatedFileId(id)}`, {
        alt: 'media',
      })
      return request(
        url,
        {},
        async (response, signal) => {
          if (!response.ok) throw await statusError(response, signal)
          if (response.status !== 200)
            throw invalidResponse(
              uiMessage(msgGoogleDriveReturnedAnIncompleteDownload),
            )
          return boundedBody(response, signal, expectedSize, expectedSize)
        },
        downloadTimeoutMs,
      )
    },
    async deleteFile(id: string) {
      const url = driveUrl(`${filesPath}/${validatedFileId(id)}`)
      await request(url, { method: 'DELETE' }, async (response, signal) => {
        if (response.status !== 404 && response.status !== 204)
          throw await statusError(response, signal)
      })
    },
  }
}

export type DriveClient = ReturnType<typeof createDriveClient>
