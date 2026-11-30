import { message as uiMessage } from '@/lib/i18n'
import {
  msgArchiveUsageIsUnavailable,
  msgNotesScopeIsUnavailableUntilSavingFinishes,
  msgSavedAISummariesAreUnavailable,
  msgSubmissionAssessmentsAreUnavailable,
  msgSubmissionCaptureStorageIsUnavailable,
  msgSubmissionCursorDoesNotMatchTheProblem,
  msgSubmissionCursorIsStale,
} from '@/lib/i18n/messages'
import type { NotesInvalidation } from '@/features/notes/data/notes-repository'
import { onMessage } from '@/extension/messaging'
import {
  matchesNotesReadScope,
  notesRuntimeSchemas,
  staleNotesReadMessage,
  type NotesResult,
  type NotesMethod,
} from '@/features/notes/api/notes-contracts'
import type { NotesScope } from '@/features/notes/domain/notes-records'
import type { createNotesService } from '@/features/notes/server/notes-service'
import {
  assertCanSenderCallExtensionMethod,
  assertNotesProblemSender,
} from './runtime-policy'
import { notesEditOwner, type createNotesEditScopes } from './notes-edit-scopes'
import { createSubmissionArchiveService } from './submission-archive-service'
import type { createSubmissionCaptureLeases } from './submission-capture-leases'
import { assertHintProblemSender } from './runtime-policy'
import { parseNoteMarkdown } from '@/features/notes/server/note-markdown-parser'

type Service = ReturnType<typeof createNotesService>
export interface NotesHandlerDependencies {
  getService(): Promise<Service>
  getArchiveUsage?(): Promise<NotesResult<'notes.getArchiveUsage'>>
  readSavedAiSummaries?(
    problemSlug: string,
  ): Promise<NotesResult<'notes.listSavedAiNoteSummaries'>>
  readSubmissionAssessments?(
    problemSlug: string,
    submissionId: string,
  ): Promise<NotesResult<'notes.listSubmissionAssessments'>['items']>
  getLeases(): ReturnType<typeof createNotesEditScopes>
  getCaptureLeases?(): Promise<ReturnType<typeof createSubmissionCaptureLeases>>
  runRead<T>(work: () => Promise<T>): Promise<T>
  runMutation<T>(work: () => Promise<T>): Promise<T>
  // Trusted runtime admission check, evaluated inside this queue callback.
  // Never derived from request fields or a global mutation-depth flag.
  canMutate(): boolean
  now?: () => number
  emit(
    problemSlug: string,
    source: 'dashboard' | 'content-script',
    tags: NotesInvalidation['tags'],
  ): Promise<unknown>
}
export function registerNotesHandlers(deps: NotesHandlerDependencies) {
  const outboxRetryDelayMs = 1000
  const deliveryAttempts = new Map<
    string,
    { emitted: boolean; retryAt: number }
  >()

  function authorize(
    method: NotesMethod,
    surface: 'dashboard' | 'content-script',
    sender: unknown,
    slug?: string,
  ) {
    assertCanSenderCallExtensionMethod(method, surface, sender)
    if (surface === 'content-script' && slug !== undefined)
      assertNotesProblemSender(sender, slug)
  }
  async function assertExpectedScope(
    service: Service,
    problemSlug: string,
    expected?: NotesScope,
  ) {
    if (
      expected &&
      !matchesNotesReadScope(await service.readScope(problemSlug), expected)
    )
      throw new Error(staleNotesReadMessage)
  }
  async function drain(
    service: Service,
    source: 'dashboard' | 'content-script',
  ) {
    // Reads may perform these technical writes only after the trusted runtime
    // independently proves full mutation admission in this same queue callback.
    if (!deps.canMutate()) return
    try {
      const pendingRows = await service.listPendingInvalidations()
      const keys = new Set(pendingRows.map((row) => JSON.stringify(row.key)))
      for (const key of deliveryAttempts.keys())
        if (!keys.has(key)) deliveryAttempts.delete(key)
      for (const pending of pendingRows) {
        const key = JSON.stringify(pending.key)
        const now = deps.now?.() ?? performance.now()
        const attempt = deliveryAttempts.get(key) ?? {
          emitted: false,
          retryAt: 0,
        }
        if (now < attempt.retryAt) continue
        // Set cooldown before delivery: partial success can already schedule a
        // refetch even if another recipient makes emit reject.
        attempt.retryAt = now + outboxRetryDelayMs
        deliveryAttempts.set(key, attempt)
        try {
          if (!attempt.emitted) {
            await deps.emit(pending.problemSlug, source, pending.tags)
            attempt.emitted = true
          }
          // A delivered event is never emitted again just because its durable
          // acknowledgement aborted. Later operations retry only that ack.
          await service.acknowledgeInvalidation(pending.key)
          deliveryAttempts.delete(key)
        } catch {
          // The durable outbox remains. Retry after cooldown on a later
          // authorized operation, or retry safely in a fresh worker.
        }
      }
    } catch {
      // Failed outbox reads retain all durable work for a later operation.
    }
  }
  async function getCaptureLeases() {
    if (!deps.getCaptureLeases)
      throw new Error(uiMessage(msgSubmissionCaptureStorageIsUnavailable))
    return deps.getCaptureLeases()
  }
  const archive = createSubmissionArchiveService({
    getLeases: getCaptureLeases,
    runMutation: (work) => deps.runMutation(work),
    upsert: async (input) => (await deps.getService()).upsertSubmission(input),
    flush: async () => drain(await deps.getService(), 'content-script'),
  })
  onMessage('notes.parsePreview', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.parsePreview']
    const request = schema.request.parse(data)
    authorize('notes.parsePreview', request.surface, sender)
    // Pure CPU work in the background: preview never acquires database access,
    // edit leases, mutation admission, or a read queue that can drain writes.
    return schema.result.parse(parseNoteMarkdown(request.markdown))
  })
  onMessage('notes.getSubmissionCaptureScope', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.getSubmissionCaptureScope']
    const request = schema.request.parse(data)
    authorize(
      'notes.getSubmissionCaptureScope',
      request.surface,
      sender,
      request.problemSlug,
    )
    return deps.runMutation(async () => {
      const service = await deps.getService()
      return schema.result.parse({
        scope: await service.acquireScope(request.problemSlug),
      })
    })
  })
  onMessage('notes.beginSubmissionCapture', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.beginSubmissionCapture']
    const { surface, ...input } = schema.request.parse(data)
    authorize(
      'notes.beginSubmissionCapture',
      surface,
      sender,
      input.attempt.location.slug,
    )
    assertHintProblemSender(sender, input.attempt.location)
    const owner = notesEditOwner(surface, sender)
    return deps.runMutation(async () => {
      const leases = await getCaptureLeases()
      return schema.result.parse(await leases.begin(owner, input))
    })
  })
  onMessage('notes.archiveSubmission', async ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.archiveSubmission']
    const request = schema.request.parse(data)
    authorize(
      'notes.archiveSubmission',
      request.surface,
      sender,
      request.attempt.location.slug,
    )
    assertHintProblemSender(sender, request.attempt.location)
    const owner = notesEditOwner(request.surface, sender)
    return schema.result.parse(await archive.dom(owner, request))
  })
  onMessage('notes.getArchiveUsage', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.getArchiveUsage']
    const request = schema.request.parse(data)
    authorize('notes.getArchiveUsage', request.surface, sender)
    return deps.runRead(async () => {
      if (!deps.getArchiveUsage)
        throw new Error(uiMessage(msgArchiveUsageIsUnavailable))
      return schema.result.parse(await deps.getArchiveUsage())
    })
  })
  onMessage('notes.openEditor', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.openEditor']
    const request = schema.request.parse(data)
    authorize('notes.openEditor', request.surface, sender, request.problemSlug)
    const owner = notesEditOwner(request.surface, sender)
    return deps.runMutation(async () => {
      const service = await deps.getService()
      await drain(service, request.surface)
      const document = await service.readDocument(
        request.problemSlug,
        request.target,
      )
      const scope = await service.acquireScope(request.problemSlug)
      const editLeaseId = await deps
        .getLeases()
        .issue(owner, request.problemSlug, scope, request.target)
      return schema.result.parse({ scope, editLeaseId, document })
    })
  })
  onMessage('notes.readEditor', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.readEditor']
    const { surface, problemSlug, target } = schema.request.parse(data)
    authorize('notes.readEditor', surface, sender, problemSlug)
    return deps.runRead(async () => {
      const service = await deps.getService()
      const scope = await service.readScope(problemSlug)
      if (!scope) return schema.result.parse({ scope: null, document: null })
      const document =
        target.kind === 'problem'
          ? await service.readDocument(problemSlug, target)
          : ((await service.readSubmission(problemSlug, target.submissionId))
              ?.reflection ?? null)
      return schema.result.parse({ scope, document })
    })
  })
  onMessage('notes.saveDocument', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.saveDocument']
    const request = schema.request.parse(data)
    authorize('notes.saveDocument', request.surface, sender)
    const owner = notesEditOwner(request.surface, sender)
    return deps.runMutation(async () => {
      await deps.getLeases().assert(request.editLeaseId, owner, request.command)
      const service = await deps.getService()
      const result = schema.result.parse(
        await service.saveDocument(request.command),
      )
      await drain(service, request.surface)
      return result
    })
  })
  onMessage('notes.setSavedAiNote', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.setSavedAiNote']
    const request = schema.request.parse(data)
    authorize('notes.setSavedAiNote', request.surface, sender)
    const owner = notesEditOwner(request.surface, sender)
    return deps.runMutation(async () => {
      await deps.getLeases().assert(request.editLeaseId, owner, {
        ...request.command,
        target: { kind: 'problem' },
      })
      const service = await deps.getService()
      const result = schema.result.parse(
        await service.setSavedAiNote(request.command),
      )
      await drain(service, request.surface)
      return result
    })
  })
  onMessage('notes.getProblemNotes', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.getProblemNotes']
    const request = schema.request.parse(data)
    authorize(
      'notes.getProblemNotes',
      request.surface,
      sender,
      request.problemSlug,
    )
    return deps.runRead(async () => {
      const service = await deps.getService()
      await drain(service, request.surface)
      return schema.result.parse(
        await service.getProblemNotes(request.problemSlug, {
          readOnly: !deps.canMutate(),
        }),
      )
    })
  })
  onMessage('notes.listSavedAiNoteSummaries', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.listSavedAiNoteSummaries']
    const { surface, problemSlug, expectedScope } = schema.request.parse(data)
    authorize('notes.listSavedAiNoteSummaries', surface, sender, problemSlug)
    return deps.runRead(async () => {
      if (!deps.readSavedAiSummaries)
        throw new Error(uiMessage(msgSavedAISummariesAreUnavailable))
      if (expectedScope)
        await assertExpectedScope(
          await deps.getService(),
          problemSlug,
          expectedScope,
        )
      return schema.result.parse(await deps.readSavedAiSummaries(problemSlug))
    })
  })
  onMessage('notes.listSubmissions', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.listSubmissions']
    const request = schema.request.parse(data)
    authorize(
      'notes.listSubmissions',
      request.surface,
      sender,
      request.problemSlug,
    )
    if (
      request.cursor?.problemSlug !== undefined &&
      request.cursor.problemSlug !== request.problemSlug
    )
      throw new Error(uiMessage(msgSubmissionCursorDoesNotMatchTheProblem))
    return deps.runRead(async () => {
      const service = await deps.getService()
      const { expectedScope, cursor } = request
      await assertExpectedScope(service, request.problemSlug, expectedScope)
      const scope =
        expectedScope ??
        (cursor || !deps.canMutate()
          ? await service.readScope(request.problemSlug)
          : await service.acquireScope(request.problemSlug))
      if (cursor && !matchesNotesReadScope(scope, cursor.scope))
        throw new Error(uiMessage(msgSubmissionCursorIsStale))
      if (!scope)
        throw new Error(
          uiMessage(msgNotesScopeIsUnavailableUntilSavingFinishes),
        )
      await drain(service, request.surface)
      const page = await service.listSubmissionMetadata(
        request.problemSlug,
        request.limit,
        request.cursor
          ? { submittedAt: request.cursor.submittedAt, id: request.cursor.id }
          : undefined,
      )
      return schema.result.parse({
        ...page,
        nextCursor: page.nextCursor
          ? { ...page.nextCursor, problemSlug: request.problemSlug, scope }
          : null,
      })
    })
  })
  onMessage('notes.getSubmission', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.getSubmission']
    const request = schema.request.parse(data)
    authorize(
      'notes.getSubmission',
      request.surface,
      sender,
      request.problemSlug,
    )
    return deps.runRead(async () => {
      const service = await deps.getService()
      await assertExpectedScope(
        service,
        request.problemSlug,
        request.expectedScope,
      )
      await drain(service, request.surface)
      return schema.result.parse(
        await service.readSubmissionEntry(
          request.problemSlug,
          request.submissionId,
        ),
      )
    })
  })
  onMessage('notes.listSubmissionIdentityConflicts', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.listSubmissionIdentityConflicts']
    const { surface, problemSlug } = schema.request.parse(data)
    authorize('notes.listSubmissionIdentityConflicts', surface, sender)
    return deps.runRead(async () => {
      const service = await deps.getService()
      return schema.result.parse(
        await service.listSubmissionIdentityConflicts(problemSlug),
      )
    })
  })
  onMessage('notes.resolveSubmissionIdentity', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.resolveSubmissionIdentity']
    const { surface, command } = schema.request.parse(data)
    authorize('notes.resolveSubmissionIdentity', surface, sender)
    return deps.runMutation(async () => {
      const service = await deps.getService()
      const result = schema.result.parse(
        await service.resolveSubmissionIdentity(command),
      )
      await drain(service, surface)
      return result
    })
  })
  onMessage('notes.getAssessment', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.getAssessment']
    const request = schema.request.parse(data)
    authorize(
      'notes.getAssessment',
      request.surface,
      sender,
      request.problemSlug,
    )
    return deps.runRead(async () => {
      const service = await deps.getService()
      await assertExpectedScope(
        service,
        request.problemSlug,
        request.expectedScope,
      )
      await drain(service, request.surface)
      return schema.result.parse(
        await service.readAssessment(request.problemSlug, request.assessmentId),
      )
    })
  })
  onMessage('notes.listSubmissionAssessments', ({ data, sender }) => {
    const schema = notesRuntimeSchemas['notes.listSubmissionAssessments']
    const { surface, problemSlug, submissionId, expectedScope } =
      schema.request.parse(data)
    authorize('notes.listSubmissionAssessments', surface, sender)
    return deps.runRead(async () => {
      if (!deps.readSubmissionAssessments)
        throw new Error(uiMessage(msgSubmissionAssessmentsAreUnavailable))
      const service = await deps.getService()
      await assertExpectedScope(service, problemSlug, expectedScope)
      const source = await service.readSubmission(problemSlug, submissionId)
      return schema.result.parse({
        items: source
          ? await deps.readSubmissionAssessments(problemSlug, source.id)
          : [],
      })
    })
  })
  return {
    archivePoll: archive.poll.bind(archive),
    drainPendingForContentScript: async () =>
      drain(await deps.getService(), 'content-script'),
  }
}
