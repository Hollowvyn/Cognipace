import { message as uiMessage } from '@/lib/i18n'
import { msgMissingLeetCodeProblem } from '@/lib/i18n/messages'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'

import { sendMessage } from '@/extension/runtime-client'
import {
  createLeetCodeCaptureRemoteClient,
  type SubmissionCapturePollRequest,
  type SubmissionCapturePollResponse,
} from '@/features/leetcode-capture'
import {
  domSubmissionCaptureResultSchema,
  normalizeSubmissionCaptureSnapshot,
  submissionCaptureAttemptSchema,
  type ArchiveCaptureResult,
  type BeginSubmissionCaptureInput,
  type BeginSubmissionCaptureResult,
  type SubmissionCaptureAttempt,
  type SubmissionCaptureIssue,
  type SubmissionCaptureView,
  type archiveDomSubmissionRequestSchema,
} from '@/features/notes/api/submission-capture-contracts'
import {
  notesScopeSchema,
  type NotesScope,
} from '@/features/notes/domain/notes-records'
import {
  parseLeetCodeProblemLocation,
  type LeetCodeSubmissionAttempt,
  type LeetCodeSubmissionResult,
  type LeetCodeSubmissionResultRemoteRequest,
} from '@/lib/leetcode'
import { queryKeys } from '@/platform/query/query-keys'
import type { z } from 'zod'

type DomArchiveInput = Omit<
  z.infer<typeof archiveDomSubmissionRequestSchema>,
  'surface'
>

type SubmissionArchiveState =
  | { status: 'idle' }
  | { status: 'saving'; attemptId: string }
  | { status: 'saved'; attemptId: string; submissionId: string }
  | { status: 'unsaved'; attemptId: string; canRetry: boolean }
  | { status: 'expired'; attemptId: string }
  | { status: 'identity-conflict'; attemptId: string }

type Terminal =
  | { source: 'api'; submissionId?: string | undefined }
  | { source: 'dom'; result: DomArchiveInput['result'] }

type ObservedAttempt = {
  id: string
  problemSlug: string
  clickedAt: number
  attempt: SubmissionCaptureAttempt | null
  scope: NotesScope | undefined
  pendingBegin: Promise<string | null> | null
  captureLeaseId: string | null
  staleScope: boolean
  terminal: Terminal | null
  waitingForLateLease: boolean
  state: SubmissionArchiveState
}

const idle: SubmissionArchiveState = { status: 'idle' }
const emptyView: SubmissionCaptureView = { saving: false, issues: [] }
const captureScopeKey = (problemSlug: string | null) =>
  [...queryKeys.notes.all, 'submission-capture-scope', problemSlug] as const

function sameScope(left: NotesScope, right: NotesScope) {
  return (
    left.datasetToken === right.datasetToken &&
    left.problemToken === right.problemToken
  )
}

function waitForLease(pending: Promise<string | null>, delayMs: number) {
  return new Promise<string | null>((resolve) => {
    const timer = setTimeout(() => resolve(null), delayMs)
    void pending.then((leaseId) => {
      clearTimeout(timer)
      resolve(leaseId)
    })
  })
}

/** Tracks raw observations before React can batch the legacy review stream. */
export function createSubmissionArchiveCapture(options: {
  readScope: (problemSlug: string) => NotesScope | undefined
  isCurrentProblem: (problemSlug: string) => boolean
  begin: (
    input: BeginSubmissionCaptureInput,
  ) => Promise<BeginSubmissionCaptureResult>
  archiveDom: (input: DomArchiveInput) => Promise<ArchiveCaptureResult>
  poll: (
    request: SubmissionCapturePollRequest,
  ) => Promise<SubmissionCapturePollResponse>
  onState: (state: SubmissionCaptureView) => void
  leaseWaitMs?: number | undefined
}) {
  const attempts = new Map<string, ObservedAttempt>()
  let latestId: string | null = null

  function isCurrent(entry: ObservedAttempt) {
    if (
      attempts.get(entry.id) !== entry ||
      !options.isCurrentProblem(entry.problemSlug)
    ) {
      return false
    }
    const current = options.readScope(entry.problemSlug)
    return !entry.scope || !current || sameScope(entry.scope, current)
  }

  function emit(entry: ObservedAttempt, state: SubmissionArchiveState) {
    if (!isCurrent(entry)) return
    entry.state = state
    publishView()
  }

  function publishView() {
    let saving = false
    const issues: SubmissionCaptureIssue[] = []
    for (const entry of attempts.values()) {
      const { state, clickedAt } = entry
      if (
        state.status === 'idle' ||
        state.status === 'saved' ||
        !isCurrent(entry)
      )
        continue
      if (state.status === 'saving') saving = true
      else issues.push({ ...state, clickedAt })
    }
    options.onState({ saving, issues })
  }

  function observeAttempt(raw: LeetCodeSubmissionAttempt) {
    const problemSlug = raw.location.slug
    if (attempts.has(raw.attemptId) || !options.isCurrentProblem(problemSlug)) {
      return
    }
    const scope = options.readScope(problemSlug)
    const parsed = scope
      ? submissionCaptureAttemptSchema.safeParse({
          ...raw,
          submittedCodeSnapshot: normalizeSubmissionCaptureSnapshot(
            raw.submittedCodeSnapshot,
          ),
        })
      : null
    const entry: ObservedAttempt = {
      id: raw.attemptId,
      problemSlug,
      clickedAt: raw.clickedAt,
      attempt: parsed?.data ?? null,
      scope,
      pendingBegin: null,
      captureLeaseId: null,
      staleScope: false,
      terminal: null,
      waitingForLateLease: false,
      state: idle,
    }
    const previous = latestId ? attempts.get(latestId) : undefined
    if (previous?.state.status === 'saved') previous.attempt = null
    latestId = entry.id
    attempts.set(entry.id, entry)
    // Issue the begin inside the raw start event, before the first poll is queued.
    startBegin(entry)
  }

  function startBegin(entry: ObservedAttempt) {
    if (
      entry.pendingBegin ||
      entry.captureLeaseId ||
      entry.staleScope ||
      !entry.attempt ||
      !entry.scope ||
      !isCurrent(entry)
    ) {
      return
    }
    const pending = beginLease(entry, {
      expectedScope: entry.scope,
      attempt: entry.attempt,
    })
    entry.pendingBegin = pending
    void pending.then(() => {
      if (entry.pendingBegin === pending) entry.pendingBegin = null
    })
  }

  async function beginLease(
    entry: ObservedAttempt,
    input: BeginSubmissionCaptureInput,
  ) {
    try {
      const result = await options.begin(input)
      if (!isCurrent(entry)) return null
      if (result.status === 'stale-scope') {
        entry.staleScope = true
        return null
      }
      if (result.status === 'expired') {
        updateResult(entry, result)
        return null
      }
      entry.captureLeaseId = result.captureLeaseId
      return result.captureLeaseId
    } catch {
      return null
    }
  }

  function leaseWithGrace(entry: ObservedAttempt) {
    return entry.captureLeaseId
      ? Promise.resolve(entry.captureLeaseId)
      : entry.pendingBegin
        ? waitForLease(entry.pendingBegin, options.leaseWaitMs ?? 150)
        : Promise.resolve(null)
  }

  function updateResult(entry: ObservedAttempt, result?: ArchiveCaptureResult) {
    if (!isCurrent(entry)) return
    if (result?.status === 'stale-scope') entry.staleScope = true
    // Enrichment can reconcile a provisional record into another canonical ID.
    // A failure must leave the last confirmed archive entry visible.
    if (
      entry.state.status === 'saved' &&
      (result?.status !== 'saved' ||
        result.submissionId === entry.state.submissionId)
    )
      return
    if (entry.state.status === 'expired' && result?.status !== 'saved') return
    const attemptId = entry.id
    if (result?.status === 'saved') {
      entry.terminal = null
      if (entry.id !== latestId) entry.attempt = null
      emit(entry, {
        status: 'saved',
        attemptId,
        submissionId: result.submissionId,
      })
    } else if (
      result?.status === 'identity-conflict' ||
      result?.status === 'expired'
    ) {
      entry.terminal = null
      entry.attempt = null
      emit(entry, { status: result.status, attemptId })
    } else {
      const canRetry = Boolean(
        entry.attempt && entry.scope && !entry.staleScope,
      )
      if (!canRetry) {
        entry.terminal = null
        entry.attempt = null
      }
      emit(entry, { status: 'unsaved', attemptId, canRetry })
    }
  }

  function recoverAfterLateBegin(entry: ObservedAttempt) {
    if (
      entry.waitingForLateLease ||
      (!entry.pendingBegin && !entry.captureLeaseId)
    )
      return
    entry.waitingForLateLease = true
    void (entry.pendingBegin ?? Promise.resolve(entry.captureLeaseId)).then(
      (leaseId) => {
        if (leaseId) void retryArchive(entry.id)
        else if (entry.staleScope && entry.state.status === 'unsaved')
          updateResult(entry, { status: 'stale-scope' })
      },
    )
  }

  function leasedPoll(
    attempt: SubmissionCaptureAttempt,
    captureLeaseId: string,
    request: Pick<
      LeetCodeSubmissionResultRemoteRequest,
      'auth' | 'refresh' | 'submissionId'
    >,
  ): SubmissionCapturePollRequest {
    return {
      ...request,
      captureLeaseId,
      attemptId: attempt.attemptId,
      location: attempt.location,
      click: {
        location: attempt.location,
        clickedAt: attempt.clickedAt,
        buttonText: attempt.submitButtonText,
      },
      submittedCodeSnapshot: attempt.submittedCodeSnapshot,
    }
  }

  async function readSubmissionResult(
    request: LeetCodeSubmissionResultRemoteRequest,
  ): Promise<SubmissionCapturePollResponse> {
    const entry = attempts.get(request.attemptId)
    if (!entry || !isCurrent(entry) || entry.state.status === 'expired')
      return options.poll(request)

    const leaseId = await leaseWithGrace(entry)
    const leased = Boolean(
      leaseId && entry.attempt && !entry.staleScope && isCurrent(entry),
    )
    const response = await options.poll(
      leased && leaseId && entry.attempt
        ? leasedPoll(entry.attempt, leaseId, {
            ...(request.auth ? { auth: request.auth } : {}),
            ...(request.refresh !== undefined
              ? { refresh: request.refresh }
              : {}),
            ...(request.submissionId
              ? { submissionId: request.submissionId }
              : {}),
          })
        : request,
    )
    if (leased && response.archive?.status === 'expired') {
      updateResult(entry, response.archive)
      return response
    }
    if (
      isCurrent(entry) &&
      response.result?.source === 'api' &&
      response.result.location.slug === entry.problemSlug
    ) {
      if (entry.state.status !== 'saved') {
        entry.terminal = {
          source: 'api',
          // A pin read outside an accepted lease cannot establish archive identity.
          ...(leased && request.submissionId
            ? { submissionId: request.submissionId }
            : {}),
        }
      }
      updateResult(entry, response.archive)
      if (!leased) recoverAfterLateBegin(entry)
    }
    return response
  }

  async function publishDomTerminal(
    attempt: LeetCodeSubmissionAttempt,
    result: LeetCodeSubmissionResult,
  ) {
    // API publication takes place only inside the trusted background poll.
    if (result.source !== 'dom') return
    const entry = attempts.get(attempt.attemptId)
    if (
      !entry ||
      !isCurrent(entry) ||
      result.location.slug !== entry.problemSlug
    )
      return
    if (
      entry.state.status === 'saved' ||
      entry.state.status === 'expired' ||
      entry.state.status === 'identity-conflict'
    )
      return

    const dom = domSubmissionCaptureResultSchema.safeParse({
      ...result,
      resultCodeSnapshot: normalizeSubmissionCaptureSnapshot(
        result.resultCodeSnapshot,
      ),
    })
    if (!dom.success) {
      emit(entry, { status: 'unsaved', attemptId: entry.id, canRetry: false })
      return
    }
    entry.terminal = { source: 'dom', result: dom.data }
    await publishTerminal(entry)
  }

  async function publishTerminal(entry: ObservedAttempt) {
    const { attempt, terminal } = entry
    if (entry.state.status === 'saving' || !terminal || !isCurrent(entry))
      return
    if (!attempt || !entry.scope || entry.staleScope) {
      updateResult(entry)
      return
    }

    emit(entry, { status: 'saving', attemptId: entry.id })
    const leaseId = await leaseWithGrace(entry)
    if (!isCurrent(entry)) return
    if (!leaseId) {
      updateResult(entry)
      recoverAfterLateBegin(entry)
      return
    }

    try {
      const result =
        terminal.source === 'dom'
          ? await options.archiveDom({
              captureLeaseId: leaseId,
              attempt,
              result: terminal.result,
            })
          : (
              await options.poll(
                leasedPoll(
                  attempt,
                  leaseId,
                  terminal.submissionId
                    ? { submissionId: terminal.submissionId }
                    : {},
                ),
              )
            ).archive
      updateResult(entry, result)
    } catch {
      updateResult(entry)
    }
  }

  async function retryArchive(attemptId: string) {
    const entry = attempts.get(attemptId)
    if (!entry || entry.state.status !== 'unsaved' || !entry.state.canRetry) {
      return
    }
    startBegin(entry)
    await publishTerminal(entry)
  }

  function clear() {
    attempts.clear()
    latestId = null
    options.onState(emptyView)
  }

  function replaceScope(problemSlug: string, scope: NotesScope | undefined) {
    if (!scope) return
    let changed = false
    for (const entry of attempts.values()) {
      if (
        entry.problemSlug === problemSlug &&
        entry.scope &&
        !sameScope(entry.scope, scope)
      ) {
        attempts.delete(entry.id)
        changed = true
        if (entry.id === latestId) latestId = null
      }
    }
    if (changed) publishView()
  }

  function readState(attemptId: string) {
    const entry = attempts.get(attemptId)
    return entry && isCurrent(entry) ? entry.state : idle
  }

  function readArchivedSubmission(attemptId: string) {
    const entry = attempts.get(attemptId)
    if (
      !entry ||
      !isCurrent(entry) ||
      entry.staleScope ||
      !entry.captureLeaseId ||
      entry.state.status !== 'saved'
    ) {
      return null
    }
    return {
      captureLeaseId: entry.captureLeaseId,
      archiveSubmissionId: entry.state.submissionId,
    }
  }

  return {
    clear,
    observeAttempt,
    publishDomTerminal,
    readArchivedSubmission,
    readState,
    readSubmissionResult,
    replaceScope,
    retryArchive,
  }
}

export function useLeetCodeSubmissionArchive(problemSlug: string | null) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<SubmissionCaptureView>(emptyView)
  const { data: scope } = useQuery({
    queryKey: captureScopeKey(problemSlug),
    enabled: Boolean(problemSlug),
    retry: false,
    queryFn: async () => {
      if (!problemSlug) throw new Error(uiMessage(msgMissingLeetCodeProblem))
      const result = await sendMessage('notes.getSubmissionCaptureScope', {
        surface: 'content-script',
        problemSlug,
      })
      return notesScopeSchema.parse(result?.scope)
    },
  })
  const controller = useMemo(() => {
    const remote = createLeetCodeCaptureRemoteClient()
    return createSubmissionArchiveCapture({
      readScope: (slug) =>
        queryClient.getQueryData<NotesScope>(captureScopeKey(slug)),
      isCurrentProblem: (slug) =>
        parseLeetCodeProblemLocation(window.location.href)?.slug === slug,
      begin: (input) =>
        sendMessage('notes.beginSubmissionCapture', {
          ...input,
          surface: 'content-script',
        }),
      archiveDom: (input) =>
        sendMessage('notes.archiveSubmission', {
          ...input,
          surface: 'content-script',
        }),
      poll: remote.readSubmissionResult,
      onState: setState,
    })
  }, [queryClient])

  useEffect(() => {
    if (problemSlug) controller.replaceScope(problemSlug, scope)
  }, [controller, problemSlug, scope])

  return { controller, state }
}
