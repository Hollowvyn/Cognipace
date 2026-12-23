import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import { z } from 'zod'

import { createUtf8Sha256 } from '@/lib/utf8-sha256'
import type { LocalIdbStore } from '@/platform/db/local-store-types'
import {
  driveBackupMimeType,
  driveUploadSessionSchema,
  type DriveUploadSession,
  maxDriveBackupBytes,
} from '@/platform/google/drive-client'

const chunkBytes = 256 * 1024
const id = z.string().min(1).max(256).regex(/\S/)
const propertyId = z.string().regex(/^[A-Za-z0-9._-]{1,80}$/)
const sha256 = z.string().regex(/^[a-f0-9]{64}$/)
const revision = z.number().int().nonnegative()
const timestamp = utcIsoDatetimeSchema
const byteSize = z.number().int().positive().max(maxDriveBackupBytes)
const fileVersion = z.string().regex(/^(?:0|[1-9][0-9]{0,18})$/)
const destination = { accountId: id, folderId: id }
const verification = { outerSha256: sha256, size: byteSize, fileVersion }

export const driveBackupFailureSchema = z.enum([
  'reconnect-required',
  'account-mismatch',
  'folder-unavailable',
  'quota-exceeded',
  'corrupt-backup',
  'head-conflict',
  'transport',
  'local-storage',
  'restore-takeover-pending',
])

export const driveBackupStateSchema = z.strictObject({
  binding: z
    .strictObject({ ...destination, deviceId: id, writerGeneration: revision })
    .nullable(),
  mode: z.enum(['disconnected', 'direction-required', 'enabled', 'paused']),
  firstVerifiedFileId: id.nullable(),
  lastVerified: z
    .strictObject({
      fileId: id,
      revision,
      writerGeneration: revision,
      verifiedAt: timestamp,
      outerSha256: verification.outerSha256.optional(),
      size: verification.size.optional(),
      fileVersion: verification.fileVersion.optional(),
    })
    .nullable(),
  verifiedFiles: z
    .array(z.strictObject({ ...destination, fileId: id, ...verification }))
    .max(64)
    .optional(),
  pendingSince: revision.nullable(),
  nextAttemptAt: revision.nullable(),
  retryCount: revision,
  failure: driveBackupFailureSchema.nullable(),
  cleanupPending: z.boolean().optional(),
  restoreIntent: z
    .strictObject({
      ...destination,
      commandId: id,
      fileId: id,
      sha256,
      expectedLocalRevision: revision,
      writerGeneration: revision.nullable(),
    })
    .nullable()
    .optional(),
})

export const driveBackupUploadDescriptorSchema = z
  .strictObject({
    ...destination,
    id,
    operationId: propertyId,
    writerGeneration: revision,
    localRevision: revision,
    size: byteSize,
    sha256,
    name: z.string().min(1).max(255),
    purpose: z.enum(['automatic', 'push', 'takeover']),
    appProperties: z.record(z.string().min(1).max(124), z.string().max(124)),
  })
  .refine(
    (upload) => {
      const properties = upload.appProperties
      return (
        Object.keys(properties).length === 8 &&
        properties.app === 'cognipace' &&
        properties.kind === 'data' &&
        properties.formatVersion === '1' &&
        properties.operationId === upload.operationId &&
        properties.writerGeneration === String(upload.writerGeneration) &&
        propertyId.safeParse(properties.deviceId).success &&
        properties.localRevision === String(upload.localRevision) &&
        properties.sha256 === upload.sha256
      )
    },
    {
      message: 'Drive upload properties do not match its identity.',
      path: ['appProperties'],
    },
  )

const completeUploadSchema = z.strictObject({
  status: z.literal('complete'),
  descriptor: driveBackupUploadDescriptorSchema,
  verifiedAt: timestamp.nullable(),
  session: driveUploadSessionSchema.nullable().optional(),
})
const uploadRecordSchema = z.discriminatedUnion('status', [
  z.strictObject({
    status: z.literal('staging'),
    descriptor: driveBackupUploadDescriptorSchema,
    stageToken: z.uuid(),
  }),
  completeUploadSchema,
])

export type DriveBackupFailure = z.infer<typeof driveBackupFailureSchema>
export type DriveBackupState = z.infer<typeof driveBackupStateSchema>
export type DriveBackupUploadDescriptor = z.infer<
  typeof driveBackupUploadDescriptorSchema
>
export type DriveBackupUpload = Omit<
  z.infer<typeof completeUploadSchema>,
  'status'
>
type UploadRecord = z.infer<typeof uploadRecordSchema>

const stateKey = ['drive-backup-state']
const uploadKey = ['drive-backup-upload']
const chunkPrefix = (operationId: string) => [
  'drive-backup-upload-chunk',
  operationId,
]
const chunkKey = (operationId: string, index: number) => [
  ...chunkPrefix(operationId),
  index,
]

function publicUpload({
  descriptor,
  verifiedAt,
  session,
}: z.infer<typeof completeUploadSchema>): DriveBackupUpload {
  return { descriptor, verifiedAt, ...(session ? { session } : {}) }
}

function descriptorFingerprint(descriptor: DriveBackupUploadDescriptor) {
  const properties = Object.entries(descriptor.appProperties).sort(
    ([left], [right]) => (left < right ? -1 : left > right ? 1 : 0),
  )
  return JSON.stringify({ ...descriptor, appProperties: properties })
}

function sameDescriptor(
  left: DriveBackupUploadDescriptor,
  right: DriveBackupUploadDescriptor,
) {
  return descriptorFingerprint(left) === descriptorFingerprint(right)
}

function deleteChunks(store: IDBObjectStore, operationId: string) {
  const prefix = chunkPrefix(operationId)
  store.delete(IDBKeyRange.bound(prefix, [...prefix, []]))
}

function parseUpload(value: unknown) {
  return value === undefined ? null : uploadRecordSchema.parse(value)
}

export function createDriveBackupStore(local: LocalIdbStore) {
  function updateUpload<T>(
    work: (store: IDBObjectStore, record: UploadRecord | null) => T,
  ) {
    return local.transact<T, 'records'>(
      ['records'],
      'readwrite',
      ({ records }, done, fail) => {
        const request = records.get(uploadKey)
        request.onsuccess = () => {
          try {
            done(work(records, parseUpload(request.result)))
          } catch (error) {
            fail(error)
          }
        }
      },
    )
  }

  function requireComplete(
    record: UploadRecord | null,
    descriptor: DriveBackupUploadDescriptor,
  ) {
    if (
      record?.status !== 'complete' ||
      !sameDescriptor(record.descriptor, descriptor)
    )
      throw new Error('The staged Drive upload does not match this operation.')
    return record
  }

  function requireStage(record: UploadRecord | null, stageToken: string) {
    if (record?.status !== 'staging' || record.stageToken !== stageToken)
      throw new Error('The staging operation has changed.')
    return record
  }

  return {
    async readState(): Promise<DriveBackupState> {
      const state = await local.readRecord(stateKey)
      return state === undefined
        ? {
            binding: null,
            mode: 'disconnected',
            firstVerifiedFileId: null,
            lastVerified: null,
            pendingSince: null,
            nextAttemptAt: null,
            retryCount: 0,
            failure: null,
          }
        : driveBackupStateSchema.parse(state)
    },
    async writeState(state: DriveBackupState) {
      await local.writeTechnicalRecord(
        stateKey,
        driveBackupStateSchema.parse(state),
      )
    },
    async readUpload(): Promise<DriveBackupUpload | null> {
      const record = parseUpload(await local.readRecord(uploadKey))
      return record?.status === 'complete' ? publicUpload(record) : null
    },
    async stageUpload(
      input: DriveBackupUploadDescriptor,
      blob: Blob,
    ): Promise<DriveBackupUpload> {
      const descriptor = driveBackupUploadDescriptorSchema.parse(input)
      if (blob.size !== descriptor.size)
        throw new Error('Drive upload size does not match its descriptor.')
      const { operationId } = descriptor
      const stageToken = crypto.randomUUID()
      const prior = await updateUpload((store, record) => {
        if (record?.status === 'complete') {
          if (sameDescriptor(record.descriptor, descriptor))
            return publicUpload(record)
          throw new Error('A different Drive upload is already staged.')
        }
        if (record) {
          if (
            record.descriptor.operationId === operationId &&
            !sameDescriptor(record.descriptor, descriptor)
          )
            throw new Error('Drive upload staging identity does not match.')
          deleteChunks(store, record.descriptor.operationId)
        }
        const staged: UploadRecord = {
          status: 'staging',
          descriptor,
          stageToken,
        }
        store.put(staged, uploadKey)
        return null
      })
      if (prior) return prior

      const hash = createUtf8Sha256()
      for (
        let offset = 0, index = 0;
        offset < descriptor.size;
        offset += chunkBytes, index++
      ) {
        const end = Math.min(offset + chunkBytes, descriptor.size)
        const bytes = await blob.slice(offset, end).arrayBuffer()
        if (bytes.byteLength !== end - offset)
          throw new Error('Drive upload chunk size does not match.')
        hash.updateBytes(new Uint8Array(bytes))
        await updateUpload((store, record) => {
          requireStage(record, stageToken)
          store.add(bytes, chunkKey(operationId, index))
        })
      }
      if (hash.digestHex() !== descriptor.sha256) {
        await updateUpload((store, record) => {
          requireStage(record, stageToken)
          deleteChunks(store, operationId)
          store.delete(uploadKey)
        })
        throw new Error('Drive upload checksum does not match.')
      }
      return updateUpload((store, record) => {
        requireStage(record, stageToken)
        const complete = {
          status: 'complete',
          descriptor,
          verifiedAt: null,
        } as const
        store.put(complete, uploadKey)
        return publicUpload(complete)
      })
    },
    async readUploadBlob(input: DriveBackupUploadDescriptor): Promise<Blob> {
      const descriptor = driveBackupUploadDescriptorSchema.parse(input)
      const { operationId, size } = descriptor
      requireComplete(
        parseUpload(await local.readRecord(uploadKey)),
        descriptor,
      )
      const hash = createUtf8Sha256()
      const chunks: Blob[] = []
      for (
        let offset = 0, index = 0;
        offset < size;
        offset += chunkBytes, index++
      ) {
        const bytes = await local.readRecord(chunkKey(operationId, index))
        if (
          !(bytes instanceof ArrayBuffer) ||
          bytes.byteLength !== Math.min(size - offset, chunkBytes)
        )
          throw new Error('The staged Drive upload is missing a valid chunk.')
        hash.updateBytes(new Uint8Array(bytes))
        chunks.push(new Blob([bytes]))
      }
      if (hash.digestHex() !== descriptor.sha256)
        throw new Error('Drive upload checksum does not match.')
      requireComplete(
        parseUpload(await local.readRecord(uploadKey)),
        descriptor,
      )
      return new Blob(chunks, { type: driveBackupMimeType })
    },
    async setUploadSession(
      input: DriveBackupUploadDescriptor,
      before: DriveUploadSession | null,
      after: DriveUploadSession | null,
    ) {
      const descriptor = driveBackupUploadDescriptorSchema.parse(input)
      const session = driveUploadSessionSchema.nullable().parse(after)
      const expected = driveUploadSessionSchema.nullable().parse(before)
      return updateUpload((store, record) => {
        const previous = requireComplete(record, descriptor)
        if (
          previous.verifiedAt ||
          JSON.stringify(previous.session ?? null) !== JSON.stringify(expected)
        )
          throw new Error('The staged Drive session has changed.')
        store.put({ ...previous, session }, uploadKey)
      })
    },
    async markUploadVerified(
      input: DriveBackupUploadDescriptor,
      verifiedAt: string,
    ): Promise<DriveBackupUpload> {
      const descriptor = driveBackupUploadDescriptorSchema.parse(input)
      const instant = timestamp.parse(verifiedAt)
      return updateUpload((store, record) => {
        const previous = requireComplete(record, descriptor)
        if (previous.verifiedAt) return publicUpload(previous)
        const verified = { ...previous, verifiedAt: instant, session: null }
        store.put(verified, uploadKey)
        return publicUpload(verified)
      })
    },
    async clearUpload(input: string) {
      const operationId = propertyId.parse(input)
      return updateUpload((store, record) => {
        if (record?.descriptor.operationId !== operationId) return false
        deleteChunks(store, operationId)
        store.delete(uploadKey)
        return true
      })
    },
  }
}
