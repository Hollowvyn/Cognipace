import { message as uiMessage } from '@/lib/i18n'
import { msgSubmissionRedirectCannotTargetItself } from '@/lib/i18n/messages'
import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import { z } from 'zod'
import type { LocalHead } from '@/platform/db/local-store-types'
import {
  noteDocumentSchema,
  notesScopeSchema,
  submissionRecordSchema,
  type NotesScope,
} from '../domain/notes-records'

export const submissionRedirectSchema = z.strictObject({
  canonicalSubmissionId: submissionRecordSchema.shape.id,
  mergedAt: utcIsoDatetimeSchema,
  reflectionRevision: noteDocumentSchema.shape.revision,
})

export function readIdb(
  request: IDBRequest,
  fail: (error: unknown) => void,
  read: (value: unknown) => void,
) {
  request.onsuccess = () => {
    try {
      read(request.result)
    } catch (error) {
      fail(error)
    }
  }
}

export function submissionRedirectKey(
  scope: NotesScope,
  problemSlug: string,
  submissionId: string,
) {
  return [
    'notes-submission-redirect',
    scope.datasetToken,
    scope.problemToken,
    problemSlug,
    submissionId,
  ]
}

export function resolveStoredSubmissionId(
  records: IDBObjectStore,
  scope: NotesScope,
  problemSlug: string,
  submissionId: string,
  read: (id: string) => void,
  fail: (error: unknown) => void,
) {
  readIdb(
    records.get(submissionRedirectKey(scope, problemSlug, submissionId)),
    fail,
    (value) => {
      if (value === undefined) {
        read(submissionId)
        return
      }
      const redirect = submissionRedirectSchema.parse(value)
      if (redirect.canonicalSubmissionId === submissionId)
        throw new Error(uiMessage(msgSubmissionRedirectCannotTargetItself))
      read(redirect.canonicalSubmissionId)
    },
  )
}

export function readActiveSubmissionScope(
  problemScopes: IDBObjectStore,
  head: LocalHead,
  problemSlug: string,
  read: (scope: NotesScope | null) => void,
  fail: (error: unknown) => void,
) {
  readIdb(
    problemScopes.get([head.archiveGeneration, problemSlug]),
    fail,
    (value) => {
      const scope = value === undefined ? null : notesScopeSchema.parse(value)
      read(scope?.datasetToken === head.datasetToken ? scope : null)
    },
  )
}

export function resolveActiveSubmissionId(
  stores: { records: IDBObjectStore; problemScopes: IDBObjectStore },
  head: LocalHead,
  problemSlug: string,
  submissionId: string,
  read: (id: string) => void,
  fail: (error: unknown) => void,
) {
  readActiveSubmissionScope(
    stores.problemScopes,
    head,
    problemSlug,
    (scope) => {
      if (!scope) read(submissionId)
      else
        resolveStoredSubmissionId(
          stores.records,
          scope,
          problemSlug,
          submissionId,
          read,
          fail,
        )
    },
    fail,
  )
}
