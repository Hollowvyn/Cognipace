import type {
  NoteDocument,
  NoteTarget,
  NotesScope,
  SaveNoteCommand,
  SaveNoteResult,
} from './notes-records'

export type NoteEditorSession = Readonly<{
  editLeaseId: string
  problemSlug: string
  scope: Readonly<NotesScope>
  target: Readonly<NoteTarget>
}>

export type AcceptedNoteSave = Readonly<{
  editLeaseId: string
  command: Readonly<SaveNoteCommand>
  draftSequence: number
}>

export type NoteRemoteSnapshot = {
  scope: NotesScope
  document: NoteDocument
  /** Assigned by the reader to order responses with equal document revisions. */
  ordinal: number
}

export type NoteEditorState = {
  session: Omit<NoteEditorSession, 'editLeaseId'> & {
    editLeaseId: string | null
  }
  lifecycle: 'active' | 'retired' | 'reset'
  document: NoteDocument
  draft: string
  draftSequence: number
  savedSequence: number
  accepted: AcceptedNoteSave | null
  error: 'save-failed' | null
  conflict: { document: NoteDocument; reviewed: boolean } | null
  flushRequested: boolean
  /** Remote refresh can see this write before the matching command reply. */
  deferredRemote: NoteDocument | null
  remoteOrdinal: number
  remoteRevisionOrdinal: number
  awaitingScope: boolean
}

type AcceptedSaveTransition = {
  state: NoteEditorState
  accepted: AcceptedNoteSave | null
}

const emptyDocument: NoteDocument = Object.freeze({
  formatVersion: 1,
  revision: 0,
  markdown: '',
  updatedAt: null,
})

export function createNoteEditorState(
  session: NoteEditorSession,
  document: NoteDocument,
  remoteOrdinal = -1,
): NoteEditorState {
  return {
    session: {
      ...session,
      scope: Object.freeze({ ...session.scope }),
      target: Object.freeze({ ...session.target }),
    },
    lifecycle: 'active',
    document,
    draft: document.markdown,
    draftSequence: 0,
    savedSequence: 0,
    accepted: null,
    error: null,
    conflict: null,
    flushRequested: false,
    deferredRemote: null,
    remoteOrdinal,
    remoteRevisionOrdinal: remoteOrdinal,
    awaitingScope: false,
  }
}

function isDirty(state: NoteEditorState) {
  return state.draftSequence !== state.savedSequence
}

export function getNoteSaveStatus(state: NoteEditorState) {
  if (state.lifecycle === 'reset') return 'reset'
  if (state.conflict) return 'conflict'
  if (state.accepted?.draftSequence === state.draftSequence && !state.error)
    return 'saving'
  return isDirty(state) ? 'unsaved' : 'saved'
}

export function editNoteDraft(
  state: NoteEditorState,
  draft: string,
): NoteEditorState {
  if (state.lifecycle !== 'active' || draft === state.draft) return state
  const draftSequence = state.draftSequence + 1
  const reverted =
    !state.accepted && !state.conflict && draft === state.document.markdown
  return {
    ...state,
    draft,
    draftSequence,
    ...(reverted && { savedSequence: draftSequence, flushRequested: false }),
  }
}

/** A requested flush either accepts one immutable command or queues the newest draft. */
export function acceptNoteSave(
  state: NoteEditorState,
  commandId: string,
): AcceptedSaveTransition {
  const { session, accepted, draftSequence } = state
  if (!session.editLeaseId || state.conflict || !isDirty(state))
    return { state, accepted: null }
  if (accepted) {
    return {
      state:
        accepted.draftSequence !== draftSequence && !state.flushRequested
          ? { ...state, flushRequested: true }
          : state,
      accepted: null,
    }
  }
  const next = Object.freeze({
    editLeaseId: session.editLeaseId,
    draftSequence,
    command: Object.freeze({
      commandId,
      problemSlug: session.problemSlug,
      scope: session.scope,
      target: session.target,
      expectedRevision: state.document.revision,
      markdown: state.draft,
    }),
  })
  return {
    state: { ...state, accepted: next, flushRequested: false },
    accepted: next,
  }
}

export function retryNoteSave(state: NoteEditorState): AcceptedSaveTransition {
  if (!state.error || !state.accepted || state.lifecycle === 'reset')
    return { state, accepted: null }
  return { state: { ...state, error: null }, accepted: state.accepted }
}

export function failNoteSave(
  state: NoteEditorState,
  accepted: AcceptedNoteSave,
): NoteEditorState {
  return state.accepted === accepted
    ? { ...state, error: 'save-failed' }
    : state
}

function applyRemoteDocument(state: NoteEditorState, document: NoteDocument) {
  if (document.revision < state.document.revision) return state
  if (
    document.revision === state.document.revision &&
    document.markdown === state.document.markdown
  ) {
    // Identical text at the same revision is either a self-echo or a read-only
    // refresh. Updated metadata cannot turn a newer local sequence into Saved.
    if (document.updatedAt === state.document.updatedAt) return state
    return {
      ...state,
      document,
      conflict: state.conflict && { ...state.conflict, document },
    }
  }
  if (isDirty(state) || state.conflict) {
    return {
      ...state,
      document,
      conflict: { document, reviewed: false },
      flushRequested: false,
    }
  }
  return { ...state, document, draft: document.markdown }
}

export function acknowledgeNoteSave(
  state: NoteEditorState,
  accepted: AcceptedNoteSave,
  result: SaveNoteResult,
): NoteEditorState {
  if (state.accepted !== accepted) return state
  if (result.status === 'stale-scope') return resetNoteScope(state)
  const { deferredRemote } = state
  const settled = {
    ...state,
    accepted: null,
    error: null,
    deferredRemote: null,
  }
  if (result.status === 'conflict') {
    const reported =
      result.document.revision >= state.document.revision
        ? result.document
        : state.document
    const document =
      deferredRemote && deferredRemote.revision >= reported.revision
        ? deferredRemote
        : reported
    return {
      ...settled,
      document,
      conflict: { document, reviewed: false },
      flushRequested: false,
      remoteRevisionOrdinal:
        document.revision > (deferredRemote ?? state.document).revision
          ? state.remoteOrdinal
          : state.remoteRevisionOrdinal,
    }
  }

  if (
    result.commandId !== accepted.command.commandId ||
    result.document.markdown !== accepted.command.markdown ||
    result.document.revision < accepted.command.expectedRevision
  ) {
    return failNoteSave(state, accepted)
  }
  const next: NoteEditorState = {
    ...settled,
    document: result.document,
    savedSequence: accepted.draftSequence,
    remoteRevisionOrdinal:
      result.document.revision > (deferredRemote ?? state.document).revision
        ? state.remoteOrdinal
        : state.remoteRevisionOrdinal,
    flushRequested:
      settled.flushRequested &&
      settled.draftSequence !== accepted.draftSequence,
  }
  return deferredRemote ? applyRemoteDocument(next, deferredRemote) : next
}

function sameScope(left: NotesScope, right: NotesScope) {
  return (
    left.datasetToken === right.datasetToken &&
    left.problemToken === right.problemToken
  )
}

export function receiveRemoteNote(
  state: NoteEditorState,
  snapshot: NoteRemoteSnapshot,
): NoteEditorState {
  if (!sameScope(state.session.scope, snapshot.scope)) {
    return snapshot.ordinal > state.remoteOrdinal
      ? resetNoteScope(state, snapshot)
      : state
  }
  if (state.awaitingScope) return state

  const { document, ordinal } = snapshot
  const revision = (state.deferredRemote ?? state.document).revision
  const observed =
    ordinal > state.remoteOrdinal ? { ...state, remoteOrdinal: ordinal } : state
  if (
    document.revision < revision ||
    (document.revision === revision && ordinal <= state.remoteRevisionOrdinal)
  ) {
    return observed
  }
  const latest = {
    ...observed,
    remoteRevisionOrdinal: ordinal,
  }
  if (state.accepted) return { ...latest, deferredRemote: document }
  return applyRemoteDocument(latest, document)
}

/** A reset invalidates the old edit lease and discards drafts from that scope. */
export function resetNoteScope(
  state: NoteEditorState,
  snapshot?: NoteRemoteSnapshot,
): NoteEditorState {
  const document = snapshot?.document ?? emptyDocument
  return {
    ...state,
    session: {
      ...state.session,
      scope: Object.freeze({ ...(snapshot?.scope ?? state.session.scope) }),
      editLeaseId: null,
    },
    lifecycle: 'reset',
    document,
    draft: document.markdown,
    savedSequence: state.draftSequence,
    accepted: null,
    error: null,
    conflict: null,
    flushRequested: false,
    deferredRemote: null,
    remoteOrdinal: snapshot?.ordinal ?? state.remoteOrdinal,
    remoteRevisionOrdinal: snapshot?.ordinal ?? state.remoteOrdinal,
    awaitingScope: !snapshot,
  }
}

/** Routes may retire while their final save still owns the issued edit lease. */
export function retireNoteEditor(state: NoteEditorState): NoteEditorState {
  if (state.lifecycle !== 'active') return state
  return {
    ...state,
    lifecycle: 'retired',
    flushRequested: isDirty(state) && !state.conflict,
  }
}

export function resumeNoteEditor(state: NoteEditorState): NoteEditorState {
  return state.lifecycle === 'retired'
    ? { ...state, lifecycle: 'active' }
    : state
}

export function reviewNoteConflict(state: NoteEditorState): NoteEditorState {
  if (!state.conflict || state.conflict.reviewed) return state
  return { ...state, conflict: { ...state.conflict, reviewed: true } }
}

export function resolveNoteConflict(
  state: NoteEditorState,
  choice: 'load-saved' | 'replace',
): NoteEditorState {
  const { conflict } = state
  if (!conflict) return state
  if (choice === 'replace') {
    return conflict.reviewed
      ? { ...state, conflict: null, flushRequested: true }
      : state
  }
  const draftSequence = state.draftSequence + 1
  return {
    ...state,
    draft: conflict.document.markdown,
    draftSequence,
    savedSequence: draftSequence,
    conflict: null,
    flushRequested: false,
  }
}
