import { message as uiMessage } from '@/lib/i18n'
import {
  msgSavedAssessmentSourceDoesNotBelongToThisProblem,
  msgSavedAssessmentSubmissionDoesNotBelongToThisProblem,
} from '@/lib/i18n/messages'
import { utcIsoSortKey } from '@/lib/utc-iso-sort-key'
import { readReadyArchive } from '@/platform/db/local-root-validation'
import {
  localHeadSchema,
  type LocalIdbStore,
} from '@/platform/db/local-store-types'
import {
  assessmentRecordSchema,
  problemNoteRecordSchema,
  savedAiNoteRecordSchema,
  submissionRecordSchema,
} from '../domain/notes-records'
import type {
  SavedAiNoteSummary,
  SubmissionAssessmentSummary,
} from '../domain/saved-ai-note-summary'

const readSource = submissionRecordSchema
  .pick({
    id: true,
    problemSlug: true,
    submittedAt: true,
    status: true,
    language: true,
  })
  .strip()

const readAssessmentLink = assessmentRecordSchema
  .pick({
    problemSlug: true,
    submissionId: true,
  })
  .strip()

const readAssessmentSummary = assessmentRecordSchema
  .pick({
    id: true,
    problemSlug: true,
    submissionId: true,
    generatedAt: true,
    providerMetadata: true,
    implementationPayloadId: true,
  })
  .strip()

function handle<T>(
  request: IDBRequest<T>,
  fail: (error: unknown) => void,
  consume: (result: T) => void,
) {
  request.onsuccess = () => {
    try {
      consume(request.result)
    } catch (error) {
      fail(error)
    }
  }
}

/** Walk only the active problem's report metadata. The payload store stays closed. */
export function readSubmissionAssessmentSummaries(
  local: LocalIdbStore,
  problemSlug: string,
  submissionId: string,
) {
  return local.transact<
    SubmissionAssessmentSummary[],
    'records' | 'analysisReports'
  >(['records', 'analysisReports'], 'readonly', (stores, done, fail) => {
    handle(stores.records.get('active'), fail, (value) => {
      const { archiveGeneration } = localHeadSchema.parse(value)
      readReadyArchive(
        stores.records,
        archiveGeneration,
        () => {
          const prefix = [archiveGeneration, problemSlug]
          const request = stores.analysisReports
            .index('byProblem')
            .openCursor(IDBKeyRange.bound(prefix, [...prefix, []]))
          const summaries: SubmissionAssessmentSummary[] = []
          handle(request, fail, (cursor) => {
            if (!cursor) {
              summaries.sort(
                (left, right) =>
                  utcIsoSortKey(right.generatedAt).localeCompare(
                    utcIsoSortKey(left.generatedAt),
                  ) || left.assessmentId.localeCompare(right.assessmentId),
              )
              done(summaries)
              return
            }
            const record = readAssessmentSummary.parse(cursor.value)
            if (
              record.problemSlug === problemSlug &&
              record.submissionId === submissionId
            ) {
              summaries.push({
                assessmentId: record.id,
                generatedAt: record.generatedAt,
                providerMetadata: record.providerMetadata,
                implementationAvailable:
                  record.implementationPayloadId !== null,
              })
            }
            cursor.continue()
          })
        },
        fail,
      )
    })
  })
}

/** Collapsed disclosures need source metadata and never open the payload store. */
export function readSavedAiNoteSummaries(
  local: LocalIdbStore,
  problemSlug: string,
) {
  return local.transact<
    { collectionRevision: number; items: SavedAiNoteSummary[] },
    | 'records'
    | 'problemNotes'
    | 'savedAiNotes'
    | 'analysisReports'
    | 'submissions'
  >(
    [
      'records',
      'problemNotes',
      'savedAiNotes',
      'analysisReports',
      'submissions',
    ],
    'readonly',
    (stores, done, fail) => {
      handle(stores.records.get('active'), fail, (value) => {
        const { archiveGeneration } = localHeadSchema.parse(value)
        readReadyArchive(
          stores.records,
          archiveGeneration,
          () => {
            const prefix = [archiveGeneration, problemSlug]
            handle(stores.problemNotes.get(prefix), fail, (note) => {
              const collectionRevision =
                note === undefined
                  ? 0
                  : problemNoteRecordSchema
                      .pick({ savedAiCollectionRevision: true })
                      .strip()
                      .parse(note).savedAiCollectionRevision
              listMemberships(collectionRevision)
            })
            function listMemberships(collectionRevision: number) {
              handle(
                stores.savedAiNotes
                  .index('byProblem')
                  .getAll(IDBKeyRange.bound(prefix, [...prefix, []])),
                fail,
                (rows) => {
                  const memberships = savedAiNoteRecordSchema
                    .strip()
                    .array()
                    .parse(rows)
                  const summaries: SavedAiNoteSummary[] = []
                  if (memberships.length === 0)
                    return done({ collectionRevision, items: summaries })
                  for (const membership of memberships) {
                    handle(
                      stores.analysisReports.get([
                        archiveGeneration,
                        membership.assessmentId,
                      ]),
                      fail,
                      (record) => {
                        const link = readAssessmentLink.parse(record)
                        if (
                          link.problemSlug !== problemSlug ||
                          membership.problemSlug !== problemSlug
                        ) {
                          throw new Error(
                            uiMessage(
                              msgSavedAssessmentSourceDoesNotBelongToThisProblem,
                            ),
                          )
                        }
                        handle(
                          stores.submissions.get([
                            archiveGeneration,
                            link.submissionId,
                          ]),
                          fail,
                          (record) => {
                            const source = readSource.parse(record)
                            if (
                              source.problemSlug !== problemSlug ||
                              source.id !== link.submissionId
                            ) {
                              throw new Error(
                                uiMessage(
                                  msgSavedAssessmentSubmissionDoesNotBelongToThisProblem,
                                ),
                              )
                            }
                            summaries.push({
                              ...membership,
                              source: {
                                submissionId: source.id,
                                submittedAt: source.submittedAt,
                                status: source.status,
                                language: source.language,
                              },
                            })
                            if (summaries.length === memberships.length) {
                              summaries.sort((left, right) => {
                                const dateOrder = utcIsoSortKey(
                                  right.savedAt,
                                ).localeCompare(utcIsoSortKey(left.savedAt))
                                if (dateOrder) return dateOrder
                                return left.assessmentId < right.assessmentId
                                  ? -1
                                  : 1
                              })
                              done({ collectionRevision, items: summaries })
                            }
                          },
                        )
                      },
                    )
                  }
                },
              )
            }
          },
          fail,
        )
      })
    },
  )
}
