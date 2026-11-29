// @vitest-environment node
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, mkdtemp, open, rm, stat, writeFile } from 'node:fs/promises'
import { arch, platform, release, tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  IDBCursor,
  IDBFactory,
  IDBIndex,
  IDBKeyRange,
  IDBObjectStore,
} from 'fake-indexeddb'
import { afterEach, expect, it, vi } from 'vitest'
import { createBackupReplacementCoordinator } from '@/extension/background/backup-replacement'
import {
  createFullBackupPreview,
  exportDurableFullBackup,
  prepareFullBackupReplacement,
  validateFullBackupConfirmation,
} from '@/extension/background/full-backup-service'
import {
  backupTransferChunkBytes,
  splitUtf8Text,
} from '@/features/backup/api/backup-transfer-contracts'
import { createBackupRepository } from '@/features/backup/data/backup-repository'
import { restoreFullBackup } from '@/features/backup/server/backup-service'
import {
  createBackupTransferService,
  transferBudgetKey,
} from '@/features/backup/server/backup-transfer-service'
import { createFrozenV6BackupFixture } from '@/features/backup/testing/backup-v6-fixture'
import { createArchiveGenerationRepository } from '@/features/notes/data/archive-generation-repository'
import {
  createNotesRepository,
  type SubmissionCursor,
} from '@/features/notes/data/notes-repository'
import type {
  NotesArchive,
  SubmissionRecord,
} from '@/features/notes/domain/notes-records'
import { createNotesTestContext } from '@/features/notes/testing/notes-test-context'
import { preparePracticeStorage } from '@/features/practice/server/practice-storage-service'
import {
  flushDbSnapshot,
  getAppDb,
  resetAppDbForTesting,
} from '@/platform/db/instance'
import { createLocalIdbStore } from '@/platform/db/local-idb'
import type { LocalIdbStore } from '@/platform/db/local-store-types'
import * as snapshot from '@/platform/db/snapshot'
import { createSnapshotIdbStore } from '@/platform/db/snapshot-idb'
import {
  collectTimingSamples,
  summarizeTimingSamples,
  type TimingSample,
} from './fsrs-scaling-samples'
import {
  createNotesScalingFixture,
  notesScalingCases,
  notesScalingProblemSlug,
} from './notes-scaling-fixtures'

const requested = process.env.COGNIPACE_NOTES_SCALING
if (
  requested !== undefined &&
  requested !== 'standard' &&
  requested !== 'stress'
)
  throw new Error('COGNIPACE_NOTES_SCALING must be standard or stress.')
const slug = notesScalingProblemSlug
const owner = 'notes-benchmark-document'
const reportDirectory = join('test-results', 'notes-scaling')
const transferBudgetBytes = 256 * 1024 * 1024
const includeStressAliasTiming =
  process.env.COGNIPACE_NOTES_LEGACY_ALIAS === '1'

afterEach(() => {
  resetAppDbForTesting()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

async function seedArchive(local: LocalIdbStore, archive: NotesArchive) {
  const generations = createArchiveGenerationRepository(local)
  await generations.stageImportedArchive({
    archive,
    nextGeneration: 'notes-scaling',
  })
  const head = await local.readHead()
  if (!head) throw new Error('No fixture core.')
  // Setup only. The timed restore below uses the actual full replacement owner.
  await local.writeTechnicalRecord('active', {
    ...head,
    archiveGeneration: 'notes-scaling',
  })
  return generations
}

function observeIo() {
  const serialize = vi.spyOn(snapshot, 'serializeDb')
  const get = vi.spyOn(IDBObjectStore.prototype, 'get')
  const add = vi.spyOn(IDBObjectStore.prototype, 'add')
  const put = vi.spyOn(IDBObjectStore.prototype, 'put')
  const startCursor = vi.spyOn(IDBIndex.prototype, 'openCursor')
  const nextCursor = vi.spyOn(IDBCursor.prototype, 'continue')
  return {
    clear() {
      for (const spy of [serialize, get, add, put, startCursor, nextCursor])
        spy.mockClear()
    },
    read() {
      const writes = [...add.mock.contexts, ...put.mock.contexts]
      const isHistory = (index: unknown) =>
        index instanceof IDBIndex &&
        index.name === 'byProblem' &&
        index.objectStore.name === 'submissions'
      return {
        sqliteSerializeCalls: serialize.mock.calls.length,
        corePayloadWrites: writes.filter(
          (store) =>
            store instanceof IDBObjectStore && store.name === 'coreSnapshots',
        ).length,
        archivePayloadWrites: writes.filter(
          (store) =>
            store instanceof IDBObjectStore && store.name === 'payloads',
        ).length,
        payloadReads: get.mock.contexts.filter(
          (store) =>
            store instanceof IDBObjectStore && store.name === 'payloads',
        ).length,
        historyCursorRowsUpperBound:
          startCursor.mock.contexts.filter(isHistory).length +
          nextCursor.mock.contexts.filter(
            (cursor) => cursor instanceof IDBCursor && isHistory(cursor.source),
          ).length,
      }
    },
    stop() {
      for (const spy of [serialize, get, add, put, startCursor, nextCursor])
        spy.mockRestore()
    },
  }
}

it('reads dense history in 50/50/25 metadata-only pages across timestamp ties', async () => {
  const c = await createNotesTestContext()
  try {
    await seedArchive(
      c.localStore,
      await createNotesScalingFixture({ count: 125 }),
    )
    const io = observeIo()
    try {
      const pages: string[][] = []
      let cursor: SubmissionCursor | undefined
      for (let i = 0; i < 3; i += 1) {
        const page = await c.repository.listSubmissionMetadata(slug, 50, cursor)
        pages.push(page.items.map(({ id }) => id))
        cursor = page.nextCursor ?? undefined
      }
      expect(cursor).toBeUndefined()
      expect(pages.map((page) => page.length)).toEqual([50, 50, 25])
      expect(new Set(pages.flat()).size).toBe(125)
      expect(io.read().payloadReads).toBe(0)
    } finally {
      io.stop()
    }
  } finally {
    await c.close()
  }
})

function archiveDigest(archive: NotesArchive) {
  const sha = createHash('sha256')
  for (const rows of [
    archive.notes,
    archive.submissions,
    archive.assessments,
    archive.savedAiNotes,
    archive.payloads,
  ])
    for (const row of rows) sha.update(JSON.stringify(row)).update('\n')
  return sha.digest('hex')
}

async function clearLegacyAliases(local: LocalIdbStore, generation: string) {
  const markerKey = ['archive-generation', generation]
  const marker = await local.readRecord(markerKey)
  if (!marker || typeof marker !== 'object')
    throw new Error('Expected ready fixture generation.')
  await local.transact(
    ['records', 'submissions'],
    'readwrite',
    (s, done, fail) => {
      // This is the legacy v7 IDB projection: body records and external aliases were
      // present, while the attempt index and its proof of completeness were absent.
      const legacy = { ...marker }
      Reflect.deleteProperty(legacy, 'submissionAliasesVersion')
      s.records.put(legacy, markerKey)
      const cursor = s.submissions
        .index('byAttemptAlias')
        .openKeyCursor(IDBKeyRange.bound([generation], [generation, []]))
      cursor.onsuccess = () => {
        try {
          const entry = cursor.result
          if (!entry) {
            done(undefined)
            return
          }
          s.submissions.delete(entry.primaryKey)
          entry.continue()
        } catch (error) {
          fail(error)
        }
      }
    },
  )
}

async function measureLegacyAliases(
  local: LocalIdbStore,
  source: SubmissionRecord,
  checkpoint: (stage: string) => Promise<void>,
) {
  const repo = createNotesRepository(local)
  const scope = await repo.acquireScope(slug)
  const head = (await local.readHead())!
  await checkpoint('legacy-alias-fixture-preparation')
  await clearLegacyAliases(local, head.archiveGeneration)
  const selected = await repo.readSubmissionEntry(slug, source.id)
  const code = selected?.code
  if (code == null) throw new Error('Missing legacy source.')
  const replay = () =>
    repo.upsertSubmission({
      problemSlug: slug,
      scope,
      host: source.host,
      attemptId: source.observedAttemptIds[0]!,
      externalSubmissionId: source.externalSubmissionId,
      submittedAt: source.submittedAt,
      status: source.status,
      statusText: source.statusText,
      language: source.language,
      diagnostics: source.diagnostics,
      code: { completeness: 'complete', body: code },
    })
  await checkpoint('legacy-first-alias-repair')
  const repairStart = performance.now()
  expect(await replay()).toEqual({
    status: 'saved',
    submissionId: source.id,
    changed: false,
  })
  const legacyFirstAliasRepairMs = performance.now() - repairStart
  const legacySubsequentReplay = await collectTimingSamples(replay, 10)
  expect(legacySubsequentReplay.failures).toBe(0)
  expect(await local.readHead()).toEqual(head)
  return {
    legacyAliasStatus: 'measured',
    legacyFirstAliasRepairMs,
    legacySubsequentReplay,
  }
}

function memory() {
  const { rss, heapUsed, external, arrayBuffers } = process.memoryUsage()
  return { rss, heapUsed, external, arrayBuffers }
}
function memoryMeter() {
  const initial = memory()
  const peak = { ...initial }
  const sample = () => {
    const current = memory()
    for (const key of ['rss', 'heapUsed', 'external', 'arrayBuffers'] as const)
      peak[key] = Math.max(peak[key], current[key])
    return current
  }
  const interval = setInterval(sample, 25)
  return {
    sample,
    report: () => {
      const latest = sample()
      return {
        initial,
        peakSampled: { ...peak },
        latest,
        processMaxRssKiB: process.resourceUsage().maxRSS,
      }
    },
    stop: () => clearInterval(interval),
  }
}

function transferService(local: LocalIdbStore) {
  return createBackupTransferService({
    local,
    currentRevision: async () => (await local.readHead())!.revision,
    exportSnapshot: async (consume) => {
      const { backup, revision } = await exportDurableFullBackup(local)
      await consume(backup, revision)
    },
    preview: (input) => createFullBackupPreview(local, input),
    restore: async (input, token) => {
      const prepared = await validateFullBackupConfirmation(local, input, token)
      return createBackupReplacementCoordinator({
        store: createSnapshotIdbStore(indexedDB),
      }).run({
        kind: 'restore',
        prepare: () =>
          prepareFullBackupReplacement(local, { prepared, commandId: token }),
        onDurable: async () => {},
        finishSyncMetadata: async () => {},
      })
    },
  })
}

async function exportFile(local: LocalIdbStore, path: string) {
  const transfer = transferService(local)
  const session = await transfer.begin(owner, { direction: 'export' })
  expect(session.status).toBe('ready')
  expect(session.digest).toMatch(/^[a-f0-9]{64}$/)
  const sha = createHash('sha256')
  let largestChunkBytes = 0
  const file = await open(path, 'w')
  try {
    for (let sequence = 0; sequence < session.nextSequence; sequence += 1) {
      const { text } = await transfer.read(owner, session, sequence)
      const bytes = Buffer.byteLength(text)
      largestChunkBytes = Math.max(largestChunkBytes, bytes)
      sha.update(text)
      await file.writeFile(text, 'utf8')
    }
  } finally {
    await file.close()
    await transfer.cancel(owner, session)
  }
  expect(await local.readRecord(transferBudgetKey)).toEqual({
    bytes: 0,
    sessions: 0,
  })
  expect(sha.digest('hex')).toBe(session.digest)
  expect((await stat(path)).size).toBe(session.bytes)
  expect(largestChunkBytes).toBeLessThanOrEqual(backupTransferChunkBytes)
  expect(session.bytes).toBeLessThanOrEqual(transferBudgetBytes)
  return {
    digest: session.digest!,
    largestChunkBytes,
    bytes: session.bytes,
    chunks: session.nextSequence,
  }
}

async function restoreFile(
  local: LocalIdbStore,
  path: string,
  digest: string,
  byteCount: number,
  onStage: (progress: {
    stage: 'preview' | 'restore'
    count: number
    largestChunkBytes: number
    previewMs?: number
  }) => Promise<void>,
) {
  const transfer = transferService(local)
  const session = await transfer.begin(owner, { direction: 'import' })
  let count = 0
  let largestChunkBytes = 0
  let received = 0
  try {
    for await (const piece of createReadStream(path, {
      highWaterMark: backupTransferChunkBytes,
      encoding: 'utf8',
    })) {
      if (typeof piece !== 'string')
        throw new Error('Expected UTF-8 backup text.')
      const texts =
        Buffer.byteLength(piece) <= backupTransferChunkBytes
          ? [piece]
          : splitUtf8Text(piece)
      for (const text of texts) {
        const bytes = Buffer.byteLength(text)
        largestChunkBytes = Math.max(largestChunkBytes, bytes)
        received += bytes
        await transfer.append(owner, session, count++, text)
      }
    }
    expect(received).toBe(byteCount)
    expect(largestChunkBytes).toBeLessThanOrEqual(backupTransferChunkBytes)
    await onStage({ stage: 'preview', count, largestChunkBytes })
    const previewStart = performance.now()
    const preview = await transfer.finish(owner, session, {
      chunks: count,
      digest,
    })
    const previewMs = performance.now() - previewStart
    if (!('confirmationToken' in preview))
      throw new Error('Expected the real v7 restore preview.')
    expect(preview.archiveAbsent).toBe(false)
    await onStage({ stage: 'restore', count, largestChunkBytes, previewMs })
    const restoreStart = performance.now()
    const restored = await transfer.finish(owner, session, {
      chunks: count,
      digest,
      confirmationToken: preview.confirmationToken,
    })
    const restoreMs = performance.now() - restoreStart
    expect(restored).toMatchObject({ status: 'durable' })
    return { count, largestChunkBytes, previewMs, restoreMs }
  } finally {
    await transfer.cancel(owner, session)
  }
}

it.skipIf(requested === undefined)(
  'measures the real Notes archive path in an isolated Node fixture',
  async () => {
    const kind = requested!
    await mkdir(reportDirectory, { recursive: true })
    const reportPath = join(reportDirectory, kind + '.json')
    const temp = await mkdtemp(join(tmpdir(), 'cognipace-notes-scaling-'))
    const file = join(temp, 'temporary-public-archive.json')
    const meter = memoryMeter()
    const report: Record<string, unknown> = {
      fixture: kind,
      ...notesScalingCases[kind],
      runner: {
        node: process.version,
        os: platform(),
        release: release(),
        arch: arch(),
        idb: 'fake-indexeddb',
      },
      visibleSaved:
        'Measured separately in installed Chrome, includes debounce.',
      chromeQuota: 'Unavailable in Node fake IndexedDB.',
      transferBudgetBytes,
      chunkLimitBytes: backupTransferChunkBytes,
    }
    let stage = 'startup'
    const saveReport = () =>
      writeFile(
        reportPath,
        JSON.stringify({ ...report, stage, memory: meter.report() }, null, 2) +
          '\n',
      )
    const checkpoint = (nextStage: string) => {
      stage = nextStage
      return saveReport()
    }
    try {
      vi.stubGlobal('chrome', {
        storage: {
          local: {
            get: () => Promise.resolve({}),
            set: async () => {},
            remove: async () => {},
          },
        },
      })
      vi.stubGlobal('indexedDB', new IDBFactory())
      vi.stubGlobal('IDBKeyRange', IDBKeyRange)
      const startup = performance.now()
      const handle = await getAppDb({
        beforePublish: ({ db }) => preparePracticeStorage(db),
      })
      report.coldCoreOpenMs = performance.now() - startup
      await restoreFullBackup(handle.db, createFrozenV6BackupFixture())
      await flushDbSnapshot()
      const practice = (
        await createBackupRepository(handle.db).readBackupData()
      ).practice
      let local = createLocalIdbStore(indexedDB)

      stage = 'fixture'
      const { source, firstReport } = await seedMeasuredFixture(
        local,
        kind,
        report,
      )
      let generations = createArchiveGenerationRepository(local)
      await measureNotesIo(local, firstReport, report, checkpoint)

      if (kind === 'standard')
        Object.assign(
          report,
          await measureLegacyAliases(local, source, checkpoint),
        )
      else
        report.legacyAliasStatus = includeStressAliasTiming
          ? 'pending after transfer measurements'
          : 'not requested; set COGNIPACE_NOTES_LEGACY_ALIAS=1 for a separate fake-IDB sample after transfer'
      const digest = archiveDigest(
        await generations.readArchiveGeneration(
          (await local.readHead())!.archiveGeneration,
        ),
      )
      await saveReport()

      // Reuse the same disk path and clear the export session before import. Two
      // concurrent stress-sized spools would exceed the real 256 MiB budget.
      // Run each stress sample in its own process so fake IndexedDB cannot
      // retain several large generations between rounds.
      const cycles = kind === 'stress' ? 1 : 10
      report.plannedRoundTrips = cycles
      report.importTarget =
        kind === 'stress' ? 'fresh fake IndexedDB' : 'existing fake IndexedDB'
      const exportEvents: Array<
        Awaited<ReturnType<typeof exportFile>> & {
          exportMs: number
        }
      > = []
      const events: Array<{
        exportMs: number
        importRoundTripMs: number
        previewMs: number
        restoreMs: number
        bytes: number
        chunks: number
        importChunks: number
        biggestChunkBytes: number
      }> = []
      report.exports = exportEvents
      report.roundTrips = events
      for (let i = 0; i < cycles; i += 1) {
        stage = 'export-' + String(i + 1)
        await saveReport()
        const exportStart = performance.now()
        const exported = await exportFile(local, file)
        const exportMs = performance.now() - exportStart
        exportEvents.push({ ...exported, exportMs })
        await checkpoint('import-' + String(i + 1))
        if (kind === 'stress') {
          // Fake IndexedDB keeps its data in the JS heap. Release the source
          // before importing the same bytes into an isolated destination.
          resetAppDbForTesting()
          vi.stubGlobal('indexedDB', new IDBFactory())
          local = createLocalIdbStore(indexedDB)
          generations = createArchiveGenerationRepository(local)
          await getAppDb({
            beforePublish: ({ db }) => preparePracticeStorage(db),
          })
        }
        const importStart = performance.now()
        const imported = await restoreFile(
          local,
          file,
          exported.digest,
          exported.bytes,
          (progress) => {
            report.importProgress = { cycle: i + 1, ...progress }
            return checkpoint(progress.stage + '-' + String(i + 1))
          },
        )
        const importRoundTripMs = performance.now() - importStart
        const restoredHead = (await local.readHead())!
        expect(
          archiveDigest(
            await generations.readArchiveGeneration(
              restoredHead.archiveGeneration,
            ),
          ),
        ).toBe(digest)
        const restoredDb = await getAppDb()
        const restoredPractice = (
          await createBackupRepository(restoredDb.db).readBackupData()
        ).practice
        expect(restoredPractice.fsrsCards).toEqual(practice.fsrsCards)
        expect(restoredPractice.reviewAttempts).toEqual(practice.reviewAttempts)
        events.push({
          exportMs,
          importRoundTripMs,
          previewMs: imported.previewMs,
          restoreMs: imported.restoreMs,
          bytes: exported.bytes,
          chunks: exported.chunks,
          importChunks: imported.count,
          biggestChunkBytes: Math.max(
            exported.largestChunkBytes,
            imported.largestChunkBytes,
          ),
        })
        await saveReport()
      }
      report.transferTiming = Object.fromEntries(
        (
          ['exportMs', 'importRoundTripMs', 'previewMs', 'restoreMs'] as const
        ).map((name) => [
          name,
          summarizeTimingSamples(
            events.map((event) => ({ elapsedMs: event[name], error: null })),
          ),
        ]),
      )
      await checkpoint('transfer-measurements-complete')
      // Do not delay stress transfer proof on fake-IDB's much slower legacy
      // cursor/index operations. Native Chrome timing is recorded separately.
      if (kind === 'stress' && includeStressAliasTiming)
        Object.assign(
          report,
          await measureLegacyAliases(local, source, checkpoint),
        )
      stage = 'complete'
    } catch (error) {
      report.failure =
        error instanceof Error
          ? error.name + ': ' + error.message
          : 'Unknown error'
      throw error
    } finally {
      meter.stop()
      await saveReport()
      await rm(temp, { recursive: true, force: true })
    }
  },
  900_000,
)

async function measureNotesIo(
  local: LocalIdbStore,
  firstReport: NotesArchive['assessments'][number],
  report: Record<string, unknown>,
  checkpoint: (stage: string) => Promise<void>,
) {
  const repo = createNotesRepository(local)
  const scope = await repo.acquireScope(slug)
  const head = (await local.readHead())!
  report.sqliteBytes = (await local.readCore(head.coreSnapshotId))!.byteLength
  await checkpoint('bounded-history-and-saves')
  const io = observeIo()
  try {
    const first = await repo.listSubmissionMetadata(slug, 50)
    expect(first.items).toHaveLength(50)
    const historyIo = io.read()
    report.historyIo = historyIo
    expect(historyIo.payloadReads).toBe(0)
    expect(historyIo.historyCursorRowsUpperBound).toBeLessThanOrEqual(51)
    io.clear()
    expect(
      await repo.readSubmissionEntry(slug, firstReport.submissionId),
    ).not.toBeNull()
    expect(await repo.readAssessment(slug, firstReport.id)).not.toBeNull()
    report.selectedIo = io.read()
    expect(io.read().payloadReads).toBe(3)
    io.clear()
    const current = await repo.readDocument(slug, { kind: 'problem' })
    let revision = current.revision
    let counter = 0
    const commit: TimingSample[] = []
    const readback: TimingSample[] = []
    const note = await collectTimingSamples(async () => {
      const prefix =
        '## Two Sum\n\nSynthetic benchmark ' + String(counter) + '\n'
      const markdown = prefix + 'x'.repeat(2048 - prefix.length)
      const started = performance.now()
      const saved = await repo.saveDocument({
        commandId: 'scaling-note-' + String(counter++),
        problemSlug: slug,
        scope,
        target: { kind: 'problem' },
        expectedRevision: revision,
        markdown,
      })
      commit.push({ elapsedMs: performance.now() - started, error: null })
      if (saved.status !== 'saved') throw new Error('Warm note write failed.')
      revision = saved.document.revision
      const read = performance.now()
      expect(await repo.readDocument(slug, { kind: 'problem' })).toEqual(
        saved.document,
      )
      readback.push({ elapsedMs: performance.now() - read, error: null })
    }, 30)
    const savesIo = io.read()
    report.saves = {
      note,
      commit: summarizeTimingSamples(commit),
      readback: summarizeTimingSamples(readback),
      io: savesIo,
    }
    expect(note.failures).toBe(0)
    expect(savesIo.sqliteSerializeCalls).toBe(0)
    expect(savesIo.corePayloadWrites).toBe(0)
    expect(savesIo.archivePayloadWrites).toBe(0)
  } finally {
    io.stop()
  }
  const firstPage = await collectTimingSamples(
    () => repo.listSubmissionMetadata(slug, 50),
    10,
    1,
  )
  expect(firstPage.failures).toBe(0)
  report.firstPage = firstPage
}

async function seedMeasuredFixture(
  local: LocalIdbStore,
  kind: keyof typeof notesScalingCases,
  report: Record<string, unknown>,
) {
  const fixture = await createNotesScalingFixture(notesScalingCases[kind])
  report.logicalPayloadBytes = fixture.payloads.reduce(
    (sum, payload) => sum + payload.byteLength,
    0,
  )
  report.submittedCodeBytes = fixture.payloads
    .filter(({ kind }) => kind === 'submitted-code')
    .reduce((sum, payload) => sum + payload.byteLength, 0)
  await seedArchive(local, fixture)
  return {
    source: fixture.submissions[0]!,
    firstReport: fixture.assessments[0]!,
  }
}
