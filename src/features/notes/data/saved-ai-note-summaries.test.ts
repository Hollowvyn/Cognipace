import { describe, expect, it } from 'vitest'
import { createArchiveGenerationRepository } from './archive-generation-repository'
import {
  readSavedAiNoteSummaries,
  readSubmissionAssessmentSummaries,
} from './saved-ai-note-summaries'
import { createNotesTestContext } from '../testing/notes-test-context'
import { makeNotesArchive } from '../testing/notes-fixtures'

describe('saved AI note summaries', () => {
  it('joins the saved membership to source metadata without reading report or code bodies', async () => {
    const c = await createNotesTestContext()
    try {
      const archive = await makeNotesArchive()
      await createArchiveGenerationRepository(
        c.localStore,
      ).stageImportedArchive({
        nextGeneration: 'restore',
        archive,
      })
      const head = await c.localStore.readHead()
      await c.localStore.transact(
        ['records', 'payloads'],
        'readwrite',
        (s, done) => {
          s.records.put({ ...head, archiveGeneration: 'restore' }, 'active')
          s.payloads.clear()
          done(undefined)
        },
      )
      const [source] = archive.submissions
      expect(await readSavedAiNoteSummaries(c.localStore, 'two-sum')).toEqual({
        collectionRevision: 1,
        items: [
          {
            ...archive.savedAiNotes[0],
            source: {
              submissionId: source?.id,
              submittedAt: source?.submittedAt,
              status: source?.status,
              language: source?.language,
            },
          },
        ],
      })
      expect(
        await readSavedAiNoteSummaries(c.localStore, 'other-problem'),
      ).toEqual({ collectionRevision: 0, items: [] })
      expect(
        await readSubmissionAssessmentSummaries(
          c.localStore,
          'two-sum',
          source!.id,
        ),
      ).toEqual([
        {
          assessmentId: archive.assessments[0]!.id,
          generatedAt: archive.assessments[0]!.generatedAt,
          providerMetadata: archive.assessments[0]!.providerMetadata,
          implementationAvailable: true,
        },
      ])
      expect(
        await readSubmissionAssessmentSummaries(
          c.localStore,
          'two-sum',
          'another-submission',
        ),
      ).toEqual([])
    } finally {
      await c.close()
    }
  })
})
