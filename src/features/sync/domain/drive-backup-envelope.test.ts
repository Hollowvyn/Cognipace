// @vitest-environment node
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import {
  backupFileSchema,
  type BackupFile,
} from '@/features/backup/api/backup-contracts'
import { makeNotesPayload } from '@/features/notes/testing/notes-fixtures'
import v7Fixture from '../../../../docs/superpowers/fixtures/notes-phase-1-v7.json'
import {
  maxDriveBackupInnerBytes,
  parseDriveBackupFile,
  prepareDriveBackupEnvelope,
  selectDriveBackupHead,
  selectDriveBackupRetention,
  verifyDriveBackupEnvelope,
  type DriveBackupEnvelopeMetadata,
  type DriveBackupIdentity,
  type VerifiedDriveBackupVersion,
} from './drive-backup-envelope'

const folder = 'fixture-folder'
const identity = {
  operationId: 'fixture-operation',
  writerGeneration: 4,
  deviceId: 'fixture-device',
  localRevision: 9,
  createdAt: '2026-11-28T12:00:00.000Z',
}
const mimeType = 'application/octet-stream'

function sha(value: string | Uint8Array) {
  return createHash('sha256').update(value).digest('hex')
}

function forFile(blob: Blob, appProperties: Record<string, string>) {
  return {
    id: 'fixture-file',
    createdTime: identity.createdAt,
    version: null,
    size: blob.size,
    appProperties,
    parents: [folder],
    trashed: false,
    ownedByMe: true,
    shared: false,
    mimeType,
  }
}

function rawEnvelope(metadata: DriveBackupEnvelopeMetadata, inner: string) {
  return JSON.stringify(metadata).slice(0, -1) + ',"backup":' + inner + '}'
}

describe('Drive v7 envelope', () => {
  it('matches native JSON bytes including raw Notes payloads across Blob parts', async () => {
    const backup = backupFileSchema.parse(v7Fixture)
    const original = backup.notesArchive.payloads.find(
      ({ kind }) => kind === 'submitted-code',
    )!
    const body = 'x'.repeat(16_382) + '😀\r\nπ\uD801'.repeat(31_000)
    backup.notesArchive.payloads[
      backup.notesArchive.payloads.indexOf(original)
    ] = await makeNotesPayload('submitted-code', body, original.id)
    const encoded = await prepareDriveBackupEnvelope(backup, identity)
    const inner = JSON.stringify(backup)
    const exact = rawEnvelope(encoded.metadata, inner)
    const bytes = new Uint8Array(await encoded.blob.arrayBuffer())
    expect(Buffer.from(bytes)).toEqual(Buffer.from(exact))
    expect(encoded.blob.type).toBe(mimeType)
    expect(encoded.metadata).toEqual({
      ...identity,
      kind: 'data',
      formatVersion: 1,
      backupSchemaVersion: 7,
      backupByteLength: Buffer.byteLength(inner),
      backupSha256: sha(inner),
    })
    expect(encoded.appProperties).toEqual({
      app: 'cognipace',
      kind: 'data',
      formatVersion: '1',
      operationId: identity.operationId,
      writerGeneration: String(identity.writerGeneration),
      deviceId: identity.deviceId,
      localRevision: String(identity.localRevision),
      sha256: sha(bytes),
    })
    const file = forFile(encoded.blob, encoded.appProperties)
    const verified = await verifyDriveBackupEnvelope(encoded.blob, file, folder)
    expect(verified).toMatchObject({
      file,
      metadata: encoded.metadata,
      outerSha256: sha(bytes),
      prepared: {
        sourceSchemaVersion: 7,
        archiveAbsent: false,
        sourceInput: backup,
        notesArchive: backup.notesArchive,
      },
    })
  })

  it('derives a stable operation ID from the writer, revision and exact backup SHA', async () => {
    const backup = backupFileSchema.parse(v7Fixture)
    const { writerGeneration, deviceId, localRevision, createdAt } = identity
    const writer = { writerGeneration, deviceId, localRevision, createdAt }
    const encoded = await prepareDriveBackupEnvelope(backup, writer)
    const expected = sha(
      JSON.stringify([
        writerGeneration,
        deviceId,
        localRevision,
        sha(JSON.stringify(backup)),
      ]),
    )
    expect(encoded.metadata.operationId).toBe(expected)
    expect(encoded.appProperties.operationId).toBe(expected)
    expect(
      (
        await prepareDriveBackupEnvelope(backup, {
          ...writer,
          createdAt: '2026-11-29T12:00:00.000Z',
        })
      ).metadata.operationId,
    ).toBe(expected)
    expect(
      (
        await prepareDriveBackupEnvelope(backup, {
          ...writer,
          localRevision: localRevision + 1,
        })
      ).metadata.operationId,
    ).not.toBe(expected)
  })

  it('verifies the exact raw inner slice even when its whitespace differs', async () => {
    const backup = backupFileSchema.parse(v7Fixture)
    const inner = '\n ' + JSON.stringify(backup, null, 1) + ' \r\n'
    const { appProperties, metadata } = await prepareDriveBackupEnvelope(
      backup,
      identity,
    )
    const raw = rawEnvelope(
      {
        ...metadata,
        backupByteLength: Buffer.byteLength(inner),
        backupSha256: sha(inner),
      },
      inner,
    )
    const blob = new Blob([raw])
    const file = forFile(blob, { ...appProperties, sha256: sha(raw) })
    await expect(
      verifyDriveBackupEnvelope(blob, file, folder),
    ).resolves.toMatchObject({
      metadata: { backupSha256: sha(inner) },
      prepared: { notesArchive: backup.notesArchive },
    })
  })

  it('rejects an invalid outer checksum, size, metadata or file ownership', async () => {
    const backup = backupFileSchema.parse(v7Fixture)
    const { blob, appProperties } = await prepareDriveBackupEnvelope(
      backup,
      identity,
    )
    const file = forFile(blob, appProperties)
    for (const patch of [
      { size: null },
      { size: blob.size - 1 },
      { parents: ['another-folder'] },
      { mimeType: 'application/json' },
      { trashed: true },
      { ownedByMe: false },
      { shared: true },
      { appProperties: { ...appProperties, app: 'other' } },
      { appProperties: { ...appProperties, operationId: 'other' } },
      { appProperties: { ...appProperties, kind: 'folder' } },
      { appProperties: { ...appProperties, deviceId: 'other' } },
      { appProperties: { ...appProperties, writerGeneration: '5' } },
      { appProperties: { ...appProperties, localRevision: '10' } },
      { appProperties: { ...appProperties, sha256: '0'.repeat(64) } },
    ]) {
      await expect(
        verifyDriveBackupEnvelope(blob, { ...file, ...patch }, folder),
      ).rejects.toThrow()
    }
    await expect(
      verifyDriveBackupEnvelope(blob.slice(0, -1), file, folder),
    ).rejects.toThrow()
  })

  it('pins file metadata before asynchronous verification', async () => {
    const backup = backupFileSchema.parse(v7Fixture)
    const { blob, appProperties } = await prepareDriveBackupEnvelope(
      backup,
      identity,
    )
    const file = forFile(blob, appProperties)
    const verification = verifyDriveBackupEnvelope(blob, file, folder)
    const expectedSha = appProperties.sha256
    file.appProperties.sha256 = '0'.repeat(64)
    file.parents[0] = 'changed'
    await expect(verification).resolves.toMatchObject({
      file: { appProperties: { sha256: expectedSha }, parents: [folder] },
      outerSha256: expectedSha,
    })
  })

  it('classifies bounded discovery metadata before downloading', async () => {
    const backup = backupFileSchema.parse(v7Fixture)
    const { blob, appProperties } = await prepareDriveBackupEnvelope(
      backup,
      identity,
    )
    const file = forFile(blob, appProperties)
    expect(parseDriveBackupFile(file, folder)).toEqual({
      operationId: identity.operationId,
      writerGeneration: identity.writerGeneration,
      deviceId: identity.deviceId,
      localRevision: identity.localRevision,
      outerSha256: appProperties.sha256,
      size: blob.size,
    })
    for (const localRevision of ['09', '-1', '9.0', ' 9', '9007199254740992']) {
      expect(() =>
        parseDriveBackupFile(
          {
            ...file,
            appProperties: { ...appProperties, localRevision },
          },
          folder,
        ),
      ).toThrow()
    }
    expect(() =>
      parseDriveBackupFile(
        {
          ...file,
          size: maxDriveBackupInnerBytes + 4097,
        },
        folder,
      ),
    ).toThrow()
    const opaque = 'x'.repeat(80)
    const longest = (
      await prepareDriveBackupEnvelope(backup, {
        ...identity,
        operationId: opaque,
        deviceId: opaque,
      })
    ).appProperties
    for (const [key, value] of Object.entries(longest))
      expect(Buffer.byteLength(key + value)).toBeLessThanOrEqual(124)
  })

  it('rejects changed raw inner bytes, unsupported schemas and preflight-invalid Notes', async () => {
    const backup = backupFileSchema.parse(v7Fixture)
    const { appProperties, metadata } = await prepareDriveBackupEnvelope(
      backup,
      identity,
    )
    const corrupt = structuredClone(backup)
    corrupt.notesArchive.payloads[0]!.sha256 = '0'.repeat(64)
    for (const [value, recalculateInner] of [
      [{ ...backup, exportedAt: '2026-11-29T12:00:00.000Z' }, false],
      [{ ...backup, schemaVersion: 6 }, true],
      [corrupt, true],
    ] as const) {
      const inner = JSON.stringify(value)
      const raw = rawEnvelope(
        {
          ...metadata,
          backupByteLength: Buffer.byteLength(inner),
          backupSha256: recalculateInner ? sha(inner) : metadata.backupSha256,
        },
        inner,
      )
      const blob = new Blob([raw])
      await expect(
        verifyDriveBackupEnvelope(
          blob,
          forFile(blob, {
            ...appProperties,
            sha256: sha(raw),
          }),
          folder,
        ),
      ).rejects.toThrow()
    }
  })

  it('rejects oversized framing and malformed UTF-8 before accepting the inner data', async () => {
    const backup = backupFileSchema.parse(v7Fixture)
    const { appProperties, metadata } = await prepareDriveBackupEnvelope(
      backup,
      identity,
    )
    const raw = rawEnvelope(metadata, JSON.stringify(backup))
    const oversized = new Blob([' '.repeat(4096), raw])
    await expect(
      verifyDriveBackupEnvelope(
        oversized,
        forFile(oversized, appProperties),
        folder,
      ),
    ).rejects.toThrow()

    const unsupported = rawEnvelope(
      { ...metadata, backupByteLength: maxDriveBackupInnerBytes + 1 },
      JSON.stringify(backup),
    )
    const blob = new Blob([unsupported])
    await expect(
      verifyDriveBackupEnvelope(
        blob,
        forFile(blob, { ...appProperties, sha256: sha(unsupported) }),
        folder,
      ),
    ).rejects.toThrow()

    const invalid = Buffer.from([0x22, 0xc3, 0x22])
    const invalidMetadata = {
      ...metadata,
      backupByteLength: invalid.length,
      backupSha256: sha(invalid),
    }
    const prefix = JSON.stringify(invalidMetadata).slice(0, -1) + ',"backup":'
    const invalidText = new Blob([prefix, invalid, '}'])
    await expect(
      verifyDriveBackupEnvelope(
        invalidText,
        forFile(invalidText, {
          ...appProperties,
          sha256: sha(new Uint8Array(await invalidText.arrayBuffer())),
        }),
        folder,
      ),
    ).rejects.toThrow()
    await expect(
      prepareDriveBackupEnvelope(
        { ...backup, schemaVersion: 6 } as unknown as BackupFile,
        identity,
      ),
    ).rejects.toThrow()
  })

  it('rejects ambiguous duplicate header keys even when the outer digest matches', async () => {
    const backup = backupFileSchema.parse(v7Fixture)
    const { appProperties, metadata } = await prepareDriveBackupEnvelope(
      backup,
      identity,
    )
    const raw =
      '{"operationId":"contradiction",' +
      rawEnvelope(metadata, JSON.stringify(backup)).slice(1)
    const blob = new Blob([raw])
    await expect(
      verifyDriveBackupEnvelope(
        blob,
        forFile(blob, {
          ...appProperties,
          sha256: sha(raw),
        }),
        folder,
      ),
    ).rejects.toThrow('Invalid Drive backup envelope metadata.')
  })
})

function version(
  id: string,
  patch: Partial<DriveBackupIdentity> = {},
  date = identity.createdAt,
): VerifiedDriveBackupVersion {
  return {
    file: { ...forFile(new Blob(), {}), id, createdTime: date },
    outerSha256: sha(id),
    metadata: {
      ...identity,
      operationId: 'operation-' + id,
      ...patch,
    },
  }
}

it('selects the highest writer generation and then revision, with deterministic equivalent retries', () => {
  const old = version('old', { writerGeneration: 3, localRevision: 999 })
  const lower = version('lower', { localRevision: 8 })
  const head = version('head')
  const equivalent = { ...head, file: { ...head.file, id: 'other-id' } }
  expect(selectDriveBackupHead([])).toEqual({ status: 'empty' })
  expect(selectDriveBackupHead([lower, equivalent, old, head])).toEqual({
    status: 'ready',
    version: head,
  })
})

it('reports same-generation writers, contradictory revisions and reused operations', () => {
  const current = version('current')
  const writer = version('writer', {
    deviceId: 'other-device',
    localRevision: 7,
  })
  const revision = version('revision')
  const operation = version('reused', {
    writerGeneration: 2,
    operationId: current.metadata.operationId,
  })
  expect(selectDriveBackupHead([current, writer])).toEqual({
    status: 'conflict',
    reason: 'multiple-writers',
  })
  expect(selectDriveBackupHead([current, revision])).toEqual({
    status: 'conflict',
    reason: 'revision-conflict',
  })
  expect(selectDriveBackupHead([current, operation])).toEqual({
    status: 'conflict',
    reason: 'operation-conflict',
  })
  expect(selectDriveBackupRetention([current, writer]).prune).toEqual([])
  const takeover = version('takeover', {
    writerGeneration: 5,
    localRevision: 0,
  })
  expect(selectDriveBackupHead([current, writer, revision, takeover])).toEqual({
    status: 'ready',
    version: takeover,
  })
})

it('retains the latest three plus seven distinct UTC dates and four distinct UTC weeks', () => {
  const dates = [
    '2026-11-28',
    '2026-11-28',
    '2026-11-28',
    '2026-11-28',
    '2026-11-27',
    '2026-11-26',
    '2026-11-25',
    '2026-11-24',
    '2026-11-23',
    '2026-11-22',
    '2026-11-21',
    '2026-11-17',
    '2026-11-15',
    '2026-11-14',
    '2026-11-08',
    '2026-11-07',
    '2026-11-01',
  ]
  const versions = dates.map((date, index) =>
    version(
      String(index),
      { localRevision: dates.length - index },
      date + 'T' + String(22 - index).padStart(2, '0') + ':00:00.000Z',
    ),
  )
  const result = selectDriveBackupRetention(
    [...versions].reverse().concat(versions[0]!),
  )
  expect(result.keep.map(({ file }) => file.id).sort()).toEqual(
    ['0', '1', '2', '4', '5', '6', '7', '8', '9', '12', '14'].sort(),
  )
  expect(result.prune.map(({ file }) => file.id).sort()).toEqual(
    ['3', '10', '11', '13', '15', '16'].sort(),
  )
  expect(selectDriveBackupRetention(versions.slice(0, 2)).prune).toEqual([])
})
