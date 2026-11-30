import { message as uiMessage } from '@/lib/i18n'
import {
  msgDriveBackupByteLengthDoesNotMatchItsEnvelope,
  msgDriveBackupChecksumMismatch,
  msgDriveBackupContainsInvalidUTF8OrUnreadableBytes,
  msgDriveBackupExceedsTheSupportedSize,
  msgDriveBackupFailedVersion7RestoreValidation,
  msgDriveBackupFramingExceedsTheSupportedSize,
  msgDriveBackupSizeDoesNotMatchTheDownloadedFile,
  msgDriveBackupsRequireAVersion7Backup,
  msgDriveFilePropertiesDoNotMatchTheBackupEnvelope,
  msgInvalidDriveBackupEnvelopeMetadata,
  msgInvalidDriveBackupFileMetadata,
  msgInvalidDriveBackupFraming,
  msgInvalidDriveBackupJSON,
} from '@/lib/i18n/messages'
import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import { z } from 'zod'
import {
  backupSchemaVersion,
  type BackupFile,
} from '@/features/backup/api/backup-contracts'
import {
  prepareFullBackupRestore,
  type PreparedBackupRestore,
} from '@/features/backup/domain/backup-preflight'
import { digestJsonSha256, writeJsonFragments } from '@/lib/json-sha256'
import { createUtf8Sha256 } from '@/lib/utf8-sha256'
import {
  driveBackupMimeType,
  maxDriveBackupBytes,
  type DriveFile,
} from '@/platform/google/drive-client'

const maxFramingBytes = 4 * 1024
export const maxDriveBackupInnerBytes = maxDriveBackupBytes - maxFramingBytes
const partBytes = 256 * 1024
const backupProperty = ',"backup":'
const encoder = new TextEncoder()
const marker = encoder.encode(backupProperty)
const digestSchema = z.string().regex(/^[a-f0-9]{64}$/)
const driveDate = z.iso.datetime({ offset: true })
// These opaque values also fit Drive's per-appProperty UTF-8 byte limit.
const propertyId = z.string().regex(/^[A-Za-z0-9._-]{1,80}$/)
const propertyNumber = z
  .string()
  .max(16)
  .regex(/^(?:0|[1-9][0-9]*)$/)
  .transform(Number)
  .pipe(z.number().int().nonnegative())
const filePropertiesSchema = z.object({
  app: z.literal('cognipace'),
  kind: z.literal('data'),
  formatVersion: z.literal('1'),
  operationId: propertyId,
  writerGeneration: propertyNumber,
  deviceId: propertyId,
  localRevision: propertyNumber,
  sha256: digestSchema,
})
const driveBackupIdentitySchema = z.strictObject({
  operationId: propertyId,
  writerGeneration: z.number().int().nonnegative(),
  deviceId: propertyId,
  localRevision: z.number().int().nonnegative(),
  createdAt: utcIsoDatetimeSchema.pipe(z.string().max(64)),
})
const driveBackupIdentityInputSchema = driveBackupIdentitySchema.extend({
  operationId: propertyId.optional(),
})
const envelopeMetadataSchema = driveBackupIdentitySchema.extend({
  kind: z.literal('data'),
  formatVersion: z.literal(1),
  backupSchemaVersion: z.literal(backupSchemaVersion),
  backupByteLength: z.number().int().positive().max(maxDriveBackupInnerBytes),
  backupSha256: digestSchema,
})
const innerVersionSchema = z.object({
  schemaVersion: z.literal(backupSchemaVersion),
})

export type DriveBackupIdentity = z.infer<typeof driveBackupIdentitySchema>
export type DriveBackupIdentityInput = z.infer<
  typeof driveBackupIdentityInputSchema
>
export type DriveBackupEnvelopeMetadata = z.infer<typeof envelopeMetadataSchema>
export type VerifiedDriveBackupVersion = {
  file: DriveFile
  metadata: DriveBackupIdentity
  outerSha256: string
}
export type VerifiedDriveBackup = VerifiedDriveBackupVersion & {
  metadata: DriveBackupEnvelopeMetadata
  prepared: PreparedBackupRestore
}

function envelopePrefix(metadata: DriveBackupEnvelopeMetadata) {
  return JSON.stringify(metadata).slice(0, -1) + backupProperty
}

function identityProperties(identity: DriveBackupIdentity) {
  return {
    app: 'cognipace',
    kind: 'data',
    formatVersion: '1',
    operationId: identity.operationId,
    writerGeneration: String(identity.writerGeneration),
    deviceId: identity.deviceId,
    localRevision: String(identity.localRevision),
  }
}

/** Write the exact v7 file with bounded JSON fragments and immutable outer bytes. */
export async function prepareDriveBackupEnvelope(
  backup: BackupFile,
  identity: DriveBackupIdentityInput,
) {
  const writer = driveBackupIdentityInputSchema.parse(identity)
  if (backup.schemaVersion !== backupSchemaVersion)
    throw new Error(uiMessage(msgDriveBackupsRequireAVersion7Backup))
  const parts: Blob[] = []
  const innerHash = createUtf8Sha256()
  const part = new Uint8Array(partBytes)
  let partLength = 0
  let backupByteLength = 0
  function flushPart() {
    if (partLength === 0) return
    const bytes = part.subarray(0, partLength)
    innerHash.updateBytes(bytes)
    parts.push(new Blob([bytes]))
    partLength = 0
  }
  writeJsonFragments(backup, (fragment) => {
    for (let offset = 0; offset < fragment.length; ) {
      const { read, written } = encoder.encodeInto(
        fragment.slice(offset),
        part.subarray(partLength),
      )
      offset += read
      partLength += written
      backupByteLength += written
      if (backupByteLength > maxDriveBackupInnerBytes)
        throw new Error(uiMessage(msgDriveBackupExceedsTheSupportedSize))
      if (offset < fragment.length || partLength === part.length) flushPart()
    }
  })
  flushPart()
  const backupSha256 = innerHash.digestHex()
  const metadata = envelopeMetadataSchema.parse({
    ...writer,
    operationId:
      writer.operationId ??
      digestJsonSha256([
        writer.writerGeneration,
        writer.deviceId,
        writer.localRevision,
        backupSha256,
      ]),
    kind: 'data',
    formatVersion: 1,
    backupSchemaVersion,
    backupByteLength,
    backupSha256,
  })
  const prefix = encoder.encode(envelopePrefix(metadata))
  const suffix = encoder.encode('}')
  if (prefix.byteLength + suffix.byteLength > maxFramingBytes)
    throw new Error(uiMessage(msgDriveBackupFramingExceedsTheSupportedSize))
  const blob = new Blob([prefix, ...parts, suffix], {
    type: driveBackupMimeType,
  })
  return {
    blob,
    appProperties: {
      ...identityProperties(metadata),
      sha256: await digestBlob(blob),
    },
    metadata,
  }
}

async function digestBlob(blob: Blob) {
  const hash = createUtf8Sha256()
  const reader = blob.stream().getReader()
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      hash.updateBytes(value)
    }
  } finally {
    reader.releaseLock()
  }
  return hash.digestHex()
}

function parseJson(text: string) {
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new Error(uiMessage(msgInvalidDriveBackupJSON))
  }
}

/** Check discovery metadata without opening the file or claiming it is verified. */
export function parseDriveBackupFile(file: DriveFile, folderId: string) {
  const properties = filePropertiesSchema.safeParse(file.appProperties)
  if (
    file.trashed ||
    file.ownedByMe !== true ||
    file.shared !== false ||
    file.mimeType !== driveBackupMimeType ||
    file.parents.length !== 1 ||
    file.parents[0] !== folderId ||
    !properties.success ||
    file.size === null ||
    !Number.isSafeInteger(file.size) ||
    file.size < 1 ||
    file.size > maxDriveBackupBytes ||
    !driveDate.safeParse(file.createdTime).success
  )
    throw new Error(uiMessage(msgInvalidDriveBackupFileMetadata))
  const { operationId, writerGeneration, deviceId, localRevision, sha256 } =
    properties.data
  return {
    operationId,
    writerGeneration,
    deviceId,
    localRevision,
    outerSha256: sha256,
    size: file.size,
  }
}

async function readEnvelope(blob: Blob, file: DriveFile, folderId: string) {
  const claimed = parseDriveBackupFile(file, folderId)
  if (claimed.size !== blob.size)
    throw new Error(uiMessage(msgDriveBackupSizeDoesNotMatchTheDownloadedFile))

  const head = new Uint8Array(
    await blob.slice(0, maxFramingBytes).arrayBuffer(),
  )
  const markerAt = head.findIndex(
    (byte, offset) =>
      byte === marker[0] &&
      marker.every((expected, index) => head[offset + index] === expected),
  )
  const innerStart = markerAt + marker.length
  if (markerAt < 0 || innerStart + 1 > maxFramingBytes)
    throw new Error(uiMessage(msgInvalidDriveBackupFraming))
  const prefix = head.subarray(0, innerStart)
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
  const prefixText = decoder.decode(prefix)
  const parsed = envelopeMetadataSchema.safeParse(
    parseJson(prefixText.slice(0, -backupProperty.length) + '}'),
  )
  // Canonical framing rejects duplicate envelope keys. The inner JSON remains
  // byte-for-byte independent of this header and is never reserialized.
  if (!parsed.success || prefixText !== envelopePrefix(parsed.data))
    throw new Error(uiMessage(msgInvalidDriveBackupEnvelopeMetadata))
  const metadata = parsed.data
  if (
    metadata.operationId !== claimed.operationId ||
    metadata.writerGeneration !== claimed.writerGeneration ||
    metadata.deviceId !== claimed.deviceId ||
    metadata.localRevision !== claimed.localRevision
  )
    throw new Error(
      uiMessage(msgDriveFilePropertiesDoNotMatchTheBackupEnvelope),
    )
  const end = innerStart + metadata.backupByteLength
  const suffix = new Uint8Array(await blob.slice(-1).arrayBuffer())
  if (end + 1 !== blob.size || suffix[0] !== 0x7d)
    throw new Error(uiMessage(msgDriveBackupByteLengthDoesNotMatchItsEnvelope))

  const outerHash = createUtf8Sha256()
  const innerHash = createUtf8Sha256()
  outerHash.updateBytes(prefix)
  let text = ''
  const reader = blob.slice(innerStart, end).stream().getReader()
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      outerHash.updateBytes(value)
      innerHash.updateBytes(value)
      text += decoder.decode(value, { stream: true })
    }
    text += decoder.decode()
  } catch {
    await reader.cancel().catch(() => {})
    throw new Error(
      uiMessage(msgDriveBackupContainsInvalidUTF8OrUnreadableBytes),
    )
  } finally {
    reader.releaseLock()
  }
  outerHash.updateBytes(suffix)
  const outerSha256 = outerHash.digestHex()
  if (
    outerSha256 !== claimed.outerSha256 ||
    innerHash.digestHex() !== metadata.backupSha256
  )
    throw new Error(uiMessage(msgDriveBackupChecksumMismatch))
  return { input: parseJson(text), metadata, outerSha256 }
}

/** Provider metadata and digests establish exact bytes; preflight establishes restorability. */
export async function verifyDriveBackupEnvelope(
  blob: Blob,
  file: DriveFile,
  folderId: string,
): Promise<VerifiedDriveBackup> {
  const verifiedFile = {
    ...file,
    parents: [...file.parents],
    appProperties: { ...file.appProperties },
  }
  const { input, metadata, outerSha256 } = await readEnvelope(
    blob,
    verifiedFile,
    folderId,
  )
  if (!innerVersionSchema.safeParse(input).success)
    throw new Error(uiMessage(msgDriveBackupsRequireAVersion7Backup))
  try {
    return {
      file: verifiedFile,
      metadata,
      outerSha256,
      prepared: await prepareFullBackupRestore(input),
    }
  } catch {
    throw new Error(uiMessage(msgDriveBackupFailedVersion7RestoreValidation))
  }
}

type HeadConflict =
  | 'multiple-writers'
  | 'revision-conflict'
  | 'operation-conflict'
export type DriveBackupHead =
  | { status: 'empty' }
  | { status: 'ready'; version: VerifiedDriveBackupVersion }
  | { status: 'conflict'; reason: HeadConflict }

function mostRecentFile(
  left: VerifiedDriveBackupVersion,
  right: VerifiedDriveBackupVersion,
) {
  const date =
    Date.parse(right.file.createdTime) - Date.parse(left.file.createdTime)
  if (date) return date
  if (left.file.id === right.file.id) return 0
  return left.file.id < right.file.id ? -1 : 1
}

function highestVersion(
  left: VerifiedDriveBackupVersion,
  right: VerifiedDriveBackupVersion,
) {
  return (
    right.metadata.writerGeneration - left.metadata.writerGeneration ||
    right.metadata.localRevision - left.metadata.localRevision ||
    mostRecentFile(left, right)
  )
}

/** Derive a head after verification, with no fallthrough past an active conflict. */
export function selectDriveBackupHead(
  versions: readonly VerifiedDriveBackupVersion[],
): DriveBackupHead {
  const operations = new Map<string, VerifiedDriveBackupVersion>()
  let latest: VerifiedDriveBackupVersion | undefined
  for (const version of versions) {
    const { operationId, writerGeneration, deviceId, localRevision } =
      version.metadata
    const earlier = operations.get(operationId)
    if (
      earlier &&
      (earlier.metadata.writerGeneration !== writerGeneration ||
        earlier.metadata.deviceId !== deviceId ||
        earlier.metadata.localRevision !== localRevision ||
        earlier.outerSha256 !== version.outerSha256)
    )
      return { status: 'conflict', reason: 'operation-conflict' }
    operations.set(operationId, version)
    if (!latest || highestVersion(version, latest) < 0) latest = version
  }
  if (!latest) return { status: 'empty' }
  const { writerGeneration, deviceId } = latest.metadata
  const active = versions.filter(
    (version) => version.metadata.writerGeneration === writerGeneration,
  )
  if (active.some((version) => version.metadata.deviceId !== deviceId))
    return { status: 'conflict', reason: 'multiple-writers' }
  const revisions = new Map<number, string>()
  for (const { metadata, outerSha256 } of active) {
    const earlier = revisions.get(metadata.localRevision)
    if (earlier !== undefined && earlier !== outerSha256)
      return { status: 'conflict', reason: 'revision-conflict' }
    revisions.set(metadata.localRevision, outerSha256)
  }
  return { status: 'ready', version: latest }
}

function utcDate(time: string) {
  return new Date(time).toISOString().slice(0, 10)
}

function utcMonday(time: string) {
  const date = new Date(time)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return date.toISOString().slice(0, 10)
}

/** Only previously verified versions belong here. Preserve every file on conflict. */
export function selectDriveBackupRetention(
  versions: readonly VerifiedDriveBackupVersion[],
): { keep: VerifiedDriveBackupVersion[]; prune: VerifiedDriveBackupVersion[] } {
  const distinct = [
    ...new Map(versions.map((version) => [version.file.id, version])).values(),
  ]
  if (selectDriveBackupHead(versions).status === 'conflict')
    return { keep: distinct.sort(highestVersion), prune: [] }
  const latest = distinct.sort(highestVersion)
  const kept = new Set(latest.slice(0, 3).map(({ file }) => file.id))
  const recentFiles = [...distinct].sort(mostRecentFile)
  const days = new Set<string>()
  const weeks = new Set<string>()
  for (const { file } of recentFiles) {
    const day = utcDate(file.createdTime)
    const week = utcMonday(file.createdTime)
    if (days.size < 7 && !days.has(day)) {
      kept.add(file.id)
      days.add(day)
    }
    if (weeks.size < 4 && !weeks.has(week)) {
      kept.add(file.id)
      weeks.add(week)
    }
    if (days.size === 7 && weeks.size === 4) break
  }
  return {
    keep: latest.filter(({ file }) => kept.has(file.id)),
    prune: latest.filter(({ file }) => !kept.has(file.id)),
  }
}
