import { useCallback, useEffect, useRef, useState } from 'react'

import { sendMessage } from '@/extension/runtime-client'
import type {
  ArchivePublication,
  AssessmentArchiveArtifact,
  RetryAssessmentPublicationRequest,
} from '@/features/leetcode-review-assistant'
import { withAiDeadline } from '@/lib/ai/operation'

export type RetainedArchiveRetry = {
  request: RetryAssessmentPublicationRequest
  assessmentId: string | undefined
}

export type AiArchiveState = {
  archive?: ArchivePublication | undefined
  archiveRetryPending?: true | undefined
}

export function retainArchiveRetry(
  problemSlug: string,
  archive: ArchivePublication | undefined,
  artifact: AssessmentArchiveArtifact,
): RetainedArchiveRetry | null {
  if (archive?.status !== 'unsaved' || !archive.retry) return null
  return {
    request: {
      surface: 'content-script',
      problemSlug,
      ...archive.retry,
      artifact: structuredClone(artifact),
    },
    assessmentId: archive.assessmentId,
  }
}

/** Sends only an already generated artifact, within the visible ready operation's scope. */
export function useLeetCodeAssessmentPublicationRetry(
  candidate: RetainedArchiveRetry | null,
  revision: number,
  readRevision: () => number,
) {
  const latest = useRef({ candidate, revision })
  const active = useRef<{
    candidate: RetainedArchiveRetry
    revision: number
    controller: AbortController
  } | null>(null)
  const completed = useRef<RetainedArchiveRetry | null>(null)
  const [view, setView] = useState<{
    candidate: RetainedArchiveRetry
    state: AiArchiveState
  } | null>(null)
  if (view && view.candidate !== candidate) setView(null)

  useEffect(() => {
    latest.current = { candidate, revision }
    if (
      active.current &&
      (active.current.candidate !== candidate ||
        active.current.revision !== revision)
    ) {
      active.current?.controller.abort()
      active.current = null
    }
    if (completed.current !== candidate) completed.current = null
  }, [candidate, revision])
  useEffect(
    () => () => {
      active.current?.controller.abort()
      active.current = null
      latest.current = { candidate: null, revision: -1 }
    },
    [],
  )

  const retryArchive = useCallback(() => {
    const { candidate, revision } = latest.current
    if (
      !candidate ||
      active.current ||
      completed.current === candidate ||
      readRevision() !== revision
    ) {
      return
    }
    const operation = { candidate, revision, controller: new AbortController() }
    active.current = operation
    const current = () =>
      active.current === operation &&
      latest.current.candidate === candidate &&
      latest.current.revision === revision &&
      readRevision() === revision
    setView({ candidate, state: { archiveRetryPending: true } })
    void withAiDeadline(
      { signal: operation.controller.signal, timeoutMs: 15_000 },
      () => sendMessage('notes.retryAssessmentPublication', candidate.request),
    )
      .then((archive) => {
        if (!current()) return
        if (
          candidate.assessmentId &&
          archive.assessmentId &&
          archive.assessmentId !== candidate.assessmentId
        ) {
          setView(null)
          return
        }
        if (archive.status !== 'unsaved' || !archive.retry) {
          completed.current = candidate
        }
        setView({ candidate, state: { archive } })
      })
      .catch(() => {
        // A failed transport leaves the initial archive error retryable.
        if (current()) setView(null)
      })
      .finally(() => {
        if (active.current === operation) active.current = null
      })
  }, [readRevision])

  return {
    retryArchive,
    publicationView: view?.candidate === candidate ? view.state : null,
  }
}
