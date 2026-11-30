import { message as uiMessage } from '@/lib/i18n'
import {
  msgCouldNotOpenNotesRetryToContinue,
  msgCouldNotSaveNotesRetryToKeepThisDraft,
  msgTheNoteEditorIsUnavailable,
} from '@/lib/i18n/messages'
import { useQuery } from '@tanstack/react-query'
import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'

import {
  notesQueryKeys,
  openNotesEditorViaRuntime,
  readNotesEditorViaRuntime,
  saveNotesDocumentViaRuntime,
} from '../api/notes-api'
import {
  acceptNoteSave,
  acknowledgeNoteSave,
  createNoteEditorState,
  editNoteDraft,
  failNoteSave,
  getNoteSaveStatus,
  receiveRemoteNote,
  resetNoteScope,
  resolveNoteConflict,
  resumeNoteEditor,
  retireNoteEditor,
  retryNoteSave,
  reviewNoteConflict,
  type AcceptedNoteSave,
  type NoteEditorState,
} from '../domain/note-editor-state'
import { createNoteSaveScheduler } from '../domain/note-save-scheduler'
import type {
  NoteDocument,
  NoteTarget,
  NotesScope,
} from '../domain/notes-records'

type EditorOwner = Parameters<typeof openNotesEditorViaRuntime>[0]
type EditorRead = Awaited<ReturnType<typeof readNotesEditorViaRuntime>>
type NoteMode = 'write' | 'preview'

export type NoteEditorView = {
  document: NoteDocument | null
  draft: string
  mode: NoteMode
  saveStatus:
    | ReturnType<typeof getNoteSaveStatus>
    | 'loading'
    | 'load-error'
    | 'unavailable'
  conflict: NoteEditorState['conflict']
  error: string | null
  scope: NotesScope | null
  copyStatus: 'idle' | 'copied' | 'error'
}

export type NoteEditorCommands = {
  change: (markdown: string) => void
  flush: () => void
  retry: () => void
  setMode: (mode: NoteMode) => void
  reviewSaved: () => void
  loadSaved: () => void
  replaceSaved: () => void
  startFresh: () => void
  copyDraft: () => Promise<void>
}

export type ProblemNotesController = {
  view: NoteEditorView
  commands: NoteEditorCommands
  scope: NotesScope | null
  editLeaseId: string | null
  refreshRead: () => void
}

type Entry = {
  key: string
  owner: EditorOwner
  state: NoteEditorState | null
  opening: boolean
  loadError: boolean
  mode: NoteMode
  copyStatus: NoteEditorView['copyStatus']
  scheduler: ReturnType<typeof createNoteSaveScheduler>
}

const unavailableView: NoteEditorView = {
  document: null,
  draft: '',
  mode: 'write',
  saveStatus: 'unavailable',
  conflict: null,
  error: null,
  scope: null,
  copyStatus: 'idle',
}
const loadingView: NoteEditorView = {
  ...unavailableView,
  saveStatus: 'loading',
}
const emptySnapshot = {
  key: null as string | null,
  canRefresh: false,
  checkingDraft: false,
  view: unavailableView,
  scope: null as NotesScope | null,
  editLeaseId: null as string | null,
}
const errorOpening = uiMessage(msgCouldNotOpenNotesRetryToContinue)
const errorSaving = uiMessage(msgCouldNotSaveNotesRetryToKeepThisDraft)
const emptyDocument: NoteDocument = {
  formatVersion: 1,
  markdown: '',
  revision: 0,
  updatedAt: null,
}

export const DashboardNoteRegistries = createContext<Record<
  NoteTarget['kind'],
  ReturnType<typeof createEditorRegistry>
> | null>(null)

// Read-query data can be shared by multiple controllers in this document.
let observation = 0
const nextOrdinal = () => ++observation
const ownerKey = (owner: EditorOwner) =>
  JSON.stringify(
    notesQueryKeys.editor(owner.surface, owner.problemSlug, owner.target),
  )

function sameScope(first: NotesScope, second: NotesScope) {
  return (
    first.datasetToken === second.datasetToken &&
    first.problemToken === second.problemToken
  )
}

function readEntryView(entry: Entry): NoteEditorView {
  const state = entry.state
  const visible = state?.lifecycle === 'retired' ? null : state
  return {
    document: visible?.document ?? null,
    draft: state?.draft ?? '',
    mode: entry.mode,
    saveStatus: entry.opening
      ? 'loading'
      : entry.loadError
        ? 'load-error'
        : state
          ? getNoteSaveStatus(state)
          : 'unavailable',
    conflict: visible?.conflict ?? null,
    error: entry.loadError ? errorOpening : state?.error ? errorSaving : null,
    scope: visible && !visible.awaitingScope ? visible.session.scope : null,
    copyStatus: entry.copyStatus,
  }
}

/** Keeps retired routes until their accepted writes and final drafts settle. */
export function createEditorRegistry() {
  const entries = new Map<string, Entry>()
  const listeners = new Set<() => void>()
  let current: Entry | null = null
  let snapshot = emptySnapshot
  let attached = false

  function publish() {
    const state = current?.state
    const ownsLease =
      state?.lifecycle === 'active' && Boolean(state.session.editLeaseId)
    snapshot = current
      ? {
          key: current.key,
          canRefresh: state !== null,
          checkingDraft: state?.lifecycle === 'retired',
          view: readEntryView(current),
          scope: ownsLease ? state.session.scope : null,
          editLeaseId: ownsLease ? state.session.editLeaseId : null,
        }
      : emptySnapshot
    if (attached) for (const listener of listeners) listener()
  }

  function finish(entry: Entry) {
    if (entries.get(entry.key) !== entry) return
    if (current === entry) {
      publish()
      return
    }
    const status = entry.state && getNoteSaveStatus(entry.state)
    if (
      !entry.opening &&
      (!status || status === 'saved' || status === 'reset')
    ) {
      entry.scheduler.cancel()
      entries.delete(entry.key)
    }
  }

  async function open(entry: Entry) {
    if (entry.opening) return
    entry.opening = true
    entry.loadError = false
    publish()
    const ordinal = nextOrdinal()
    try {
      const opened = await openNotesEditorViaRuntime(entry.owner)
      if (entries.get(entry.key) !== entry) return
      const previous = entry.state
      const matchingScope =
        previous && sameScope(previous.session.scope, opened.scope)
      if (previous && previous.remoteOrdinal > ordinal && !matchingScope) return
      const document =
        matchingScope &&
        (previous.document.revision > opened.document.revision ||
          (previous.document.revision === opened.document.revision &&
            previous.remoteRevisionOrdinal > ordinal))
          ? previous.document
          : opened.document
      const state = createNoteEditorState(
        {
          problemSlug: entry.owner.problemSlug,
          target: entry.owner.target,
          scope: opened.scope,
          editLeaseId: opened.editLeaseId,
        },
        document,
        Math.max(ordinal, previous?.remoteOrdinal ?? -1),
      )
      entry.state = current === entry ? state : retireNoteEditor(state)
      entry.mode = 'write'
      entry.copyStatus = 'idle'
    } catch {
      entry.loadError = true
    } finally {
      entry.opening = false
      finish(entry)
    }
  }

  async function save(entry: Entry, accepted: AcceptedNoteSave) {
    try {
      const result = await saveNotesDocumentViaRuntime({
        surface: entry.owner.surface,
        editLeaseId: accepted.editLeaseId,
        command: accepted.command,
      })
      if (entry.state)
        entry.state = acknowledgeNoteSave(entry.state, accepted, result)
    } catch {
      if (entry.state) entry.state = failNoteSave(entry.state, accepted)
    }
    if (entry.state?.lifecycle === 'reset') entry.scheduler.cancel()
    finish(entry)
    if (
      entry.state?.flushRequested &&
      !entry.state.accepted &&
      !entry.state.error
    ) {
      flush(entry)
    }
  }

  function flush(entry: Entry) {
    if (!entry.state) return
    const transition = acceptNoteSave(entry.state, crypto.randomUUID())
    if (transition.state !== entry.state) {
      entry.state = transition.state
      finish(entry)
    }
    if (transition.accepted) void save(entry, transition.accepted)
  }

  function activate(owner: EditorOwner | null) {
    if (current && owner && current.key === ownerKey(owner)) return
    const previous = current
    current = null
    if (previous) {
      if (previous.state) previous.state = retireNoteEditor(previous.state)
      previous.scheduler.flush()
      finish(previous)
    }
    if (!owner) {
      publish()
      return
    }
    const key = ownerKey(owner)
    const existing = entries.get(key)
    if (existing) {
      current = existing
      if (
        existing.owner.surface === 'dashboard' &&
        existing.state?.lifecycle === 'retired'
      ) {
        void resumeDashboardDraft(existing)
      } else {
        if (existing.state) existing.state = resumeNoteEditor(existing.state)
        publish()
      }
      return
    }
    const entry: Entry = {
      key,
      owner,
      state: null,
      opening: false,
      loadError: false,
      mode: 'write',
      copyStatus: 'idle',
      scheduler: createNoteSaveScheduler(() => flush(entry)),
    }
    entries.set(key, entry)
    current = entry
    void open(entry)
  }

  function receive(key: string, data: EditorRead, ordinal: number) {
    const entry = entries.get(key)
    const state = entry?.state
    if (!entry || !state) return
    const { scope, document } = data
    if (!scope || !document) {
      if (ordinal <= state.remoteOrdinal) return
      entry.state = scope
        ? resetNoteScope(state, { scope, document: emptyDocument, ordinal })
        : resetNoteScope({ ...state, remoteOrdinal: ordinal })
    } else {
      entry.state = receiveRemoteNote(state, { scope, document, ordinal })
    }
    if (entry.state === state) return
    if (entry.state.conflict || entry.state.lifecycle === 'reset')
      entry.scheduler.cancel()
    finish(entry)
  }

  async function resumeDashboardDraft(entry: Entry) {
    if (entry.opening) {
      publish()
      return
    }
    entry.opening = true
    entry.loadError = false
    publish()
    const ordinal = nextOrdinal()
    try {
      const data = await readNotesEditorViaRuntime(entry.owner)
      receive(entry.key, data, ordinal)
      if (current === entry && entry.state)
        entry.state = resumeNoteEditor(entry.state)
    } catch {
      entry.loadError = true
    } finally {
      entry.opening = false
      finish(entry)
    }
  }

  function commandsFor(key: string | null): NoteEditorCommands {
    const active = () => (current?.key === key ? current : null)
    function modify(transition: (state: NoteEditorState) => NoteEditorState) {
      const entry = active()
      if (!entry?.state) return
      const next = transition(entry.state)
      if (next === entry.state) return
      entry.state = next
      return entry
    }
    return {
      change(markdown) {
        const entry = modify((state) => editNoteDraft(state, markdown))
        if (!entry?.state) return
        entry.copyStatus = 'idle'
        if (getNoteSaveStatus(entry.state) === 'unsaved')
          entry.scheduler.schedule()
        else entry.scheduler.cancel()
        finish(entry)
      },
      flush() {
        active()?.scheduler.flush()
      },
      retry() {
        const entry = active()
        if (!entry) return
        if (entry.loadError || !entry.state) {
          if (
            entry.owner.surface === 'dashboard' &&
            entry.state?.lifecycle === 'retired'
          )
            void resumeDashboardDraft(entry)
          else void open(entry)
          return
        }
        const transition = retryNoteSave(entry.state)
        if (!transition.accepted) return
        entry.state = transition.state
        finish(entry)
        void save(entry, transition.accepted)
      },
      setMode(mode) {
        const entry = active()
        if (!entry || entry.mode === mode) return
        entry.mode = mode
        if (mode === 'preview') entry.scheduler.flush()
        finish(entry)
      },
      reviewSaved() {
        const entry = modify(reviewNoteConflict)
        if (entry) finish(entry)
      },
      loadSaved() {
        const entry = modify((state) =>
          resolveNoteConflict(state, 'load-saved'),
        )
        if (!entry) return
        entry.scheduler.cancel()
        finish(entry)
      },
      replaceSaved() {
        const entry = modify((state) => resolveNoteConflict(state, 'replace'))
        if (!entry) return
        entry.scheduler.flush()
      },
      startFresh() {
        const entry = active()
        if (entry?.state?.lifecycle === 'reset') void open(entry)
      },
      async copyDraft() {
        const entry = active()
        if (!entry?.state) return
        const { draft, draftSequence } = entry.state
        let copyStatus: NoteEditorView['copyStatus']
        try {
          await navigator.clipboard.writeText(draft)
          copyStatus = 'copied'
        } catch {
          copyStatus = 'error'
        }
        if (
          entry.state.draftSequence !== draftSequence ||
          entry.state.draft !== draft
        )
          return
        entry.copyStatus = copyStatus
        finish(entry)
      },
    }
  }

  return {
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    getSnapshot: () => snapshot,
    attach: () => {
      attached = true
      return () => {
        attached = false
        activate(null)
      }
    },
    activate,
    receive,
    commandsFor,
  }
}

export function useProblemNotesController({
  surface,
  problemSlug,
  target,
  enabled = true,
}: {
  surface: EditorOwner['surface']
  problemSlug: string | null
  target: NoteTarget
  enabled?: boolean
}): ProblemNotesController {
  const [localRegistry] = useState(createEditorRegistry)
  const dashboardRegistries = useContext(DashboardNoteRegistries)
  const dashboard = surface === 'dashboard'
  const registry =
    (dashboard && dashboardRegistries?.[target.kind]) || localRegistry
  const submissionId = target.kind === 'reflection' ? target.submissionId : null
  const owner = useMemo<EditorOwner | null>(
    () =>
      problemSlug && enabled
        ? {
            surface,
            problemSlug,
            target:
              submissionId !== null
                ? { kind: 'reflection', submissionId }
                : { kind: 'problem' },
          }
        : null,
    [surface, problemSlug, submissionId, enabled],
  )
  const key = owner ? ownerKey(owner) : null
  const snapshot = useSyncExternalStore(
    registry.subscribe,
    registry.getSnapshot,
  )
  const active = key !== null && snapshot.key === key
  const { data, isFetchedAfterMount, refetch } = useQuery({
    queryKey: notesQueryKeys.editor(surface, problemSlug ?? '', target),
    enabled: Boolean(
      owner &&
      active &&
      !snapshot.checkingDraft &&
      (dashboard || snapshot.canRefresh),
    ),
    retry: false,
    ...(dashboard ? { staleTime: 0 } : {}),
    queryFn: async () => {
      if (!owner || !key)
        throw new Error(uiMessage(msgTheNoteEditorIsUnavailable))
      const ordinal = nextOrdinal()
      const refreshEditor = snapshot.canRefresh
      return {
        key,
        ordinal,
        refreshEditor,
        result: await readNotesEditorViaRuntime(owner),
      }
    },
  })
  useLayoutEffect(() => registry.attach(), [registry])
  useLayoutEffect(() => registry.activate(owner), [registry, owner])
  useLayoutEffect(() => {
    // An initial read can precede creation of a new scope by openEditor.
    if (data?.key === key && data.refreshEditor)
      registry.receive(data.key, data.result, data.ordinal)
  }, [registry, key, data])
  const commands = useMemo(() => registry.commandsFor(key), [registry, key])
  const readOnly =
    dashboard &&
    active &&
    !snapshot.canRefresh &&
    isFetchedAfterMount &&
    data?.key === key
      ? data.result
      : null
  return {
    view: readOnly
      ? { ...snapshot.view, document: readOnly.document, scope: readOnly.scope }
      : active
        ? snapshot.view
        : owner
          ? loadingView
          : unavailableView,
    commands,
    scope: active ? snapshot.scope : null,
    editLeaseId: active ? snapshot.editLeaseId : null,
    refreshRead: () => {
      if (!active) return
      if (snapshot.checkingDraft) commands.retry()
      else void refetch()
    },
  }
}
