import { expect, it } from 'vitest'
import {
  acceptNoteSave,
  acknowledgeNoteSave,
  createNoteEditorState,
  editNoteDraft,
  failNoteSave,
  getNoteSaveStatus,
  receiveRemoteNote,
  resolveNoteConflict,
  resumeNoteEditor,
  retireNoteEditor,
  retryNoteSave,
  reviewNoteConflict,
  type NoteEditorState,
} from './note-editor-state'
import type { NoteDocument, NotesScope } from './notes-records'

const scope = { datasetToken: 'dataset', problemToken: 'old-scope' }
const newScope = { ...scope, problemToken: 'new-scope' }
const session = {
  problemSlug: 'two-sum',
  editLeaseId: 'old-owned-lease',
  target: { kind: 'problem' } as const,
  scope,
}
const document = (revision: number, markdown: string): NoteDocument => ({
  formatVersion: 1,
  revision,
  markdown,
  updatedAt: revision ? '2026-11-28T10:00:00Z' : null,
})
const initial = () => createNoteEditorState(session, document(0, ''))
const remote = (
  revision: number,
  markdown: string,
  ordinal: number,
  owner: NotesScope = scope,
) => ({
  scope: owner,
  document: document(revision, markdown),
  ordinal,
})

function begin(state: NoteEditorState, commandId: string) {
  const accepted = acceptNoteSave(state, commandId)
  if (!accepted.accepted) throw new Error('Expected an accepted save.')
  return { state: accepted.state, save: accepted.accepted }
}

it('accepts one command, preserves newer edits and saves them at the acknowledged revision', () => {
  const first = begin(editNoteDraft(initial(), 'A'), 'first')
  expect(getNoteSaveStatus(first.state)).toBe('saving')
  const newerDraft = editNoteDraft(first.state, 'B')
  expect(getNoteSaveStatus(newerDraft)).toBe('unsaved')
  const queued = acceptNoteSave(newerDraft, 'skip')
  expect(queued.accepted).toBeNull()
  expect(queued.state.flushRequested).toBe(true)
  const saved = acknowledgeNoteSave(queued.state, first.save, {
    status: 'saved',
    commandId: 'first',
    document: document(1, 'A'),
  })
  expect(saved.draft).toBe('B')
  expect(saved.document).toEqual(document(1, 'A'))
  expect(saved.flushRequested).toBe(true)
  expect(getNoteSaveStatus(saved)).toBe('unsaved')

  const second = begin(saved, 'second')
  expect(second.save.editLeaseId).toBe(session.editLeaseId)
  expect(second.save.command).toEqual({
    commandId: 'second',
    expectedRevision: 1,
    markdown: 'B',
    problemSlug: session.problemSlug,
    scope,
    target: session.target,
  })
  const done = acknowledgeNoteSave(second.state, second.save, {
    status: 'saved',
    commandId: 'second',
    document: document(2, 'B'),
  })
  expect(getNoteSaveStatus(done)).toBe('saved')
  expect(done.flushRequested).toBe(false)
})

it('uses the exact accepted lease and command after a lost response', () => {
  const first = begin(editNoteDraft(initial(), 'A'), 'first')
  const failed = failNoteSave(editNoteDraft(first.state, 'B'), first.save)
  const echo = receiveRemoteNote(failed, remote(1, 'A', 1))
  expect(echo.conflict).toBeNull()
  expect(getNoteSaveStatus(echo)).toBe('unsaved')
  const retried = retryNoteSave(echo)
  expect(retried.accepted).toBe(first.save)
  expect(retried.accepted?.command.markdown).toBe('A')
  expect(retried.accepted?.editLeaseId).toBe('old-owned-lease')
  expect(retried.state.draft).toBe('B')
})

it('holds a remote self-echo before acknowledgment and never overwrites a newer local sequence', () => {
  const first = begin(editNoteDraft(initial(), 'A'), 'first')
  const echo = receiveRemoteNote(
    editNoteDraft(first.state, 'B'),
    remote(1, 'A', 1),
  )
  expect(echo.conflict).toBeNull()
  expect(echo.document).toEqual(document(0, ''))
  expect(echo.draft).toBe('B')
  const saved = acknowledgeNoteSave(echo, first.save, {
    status: 'saved',
    commandId: 'first',
    document: document(1, 'A'),
  })
  expect(saved).toMatchObject({
    document: document(1, 'A'),
    draft: 'B',
    conflict: null,
  })
  expect(getNoteSaveStatus(saved)).toBe('unsaved')
})

it('keeps an equal-text newer sequence unsaved until it gets its own confirmation', () => {
  const first = begin(editNoteDraft(initial(), 'A'), 'first')
  const newest = editNoteDraft(editNoteDraft(first.state, 'B'), 'A')
  const saved = acknowledgeNoteSave(newest, first.save, {
    status: 'saved',
    commandId: 'first',
    document: document(1, 'A'),
  })
  expect(getNoteSaveStatus(saved)).toBe('unsaved')
  expect(begin(saved, 'second').save.command).toMatchObject({
    expectedRevision: 1,
    markdown: 'A',
  })
})

it('applies a newer remote document without regressing revision and retains a dirty conflict', () => {
  const first = begin(editNoteDraft(initial(), 'A'), 'first')
  const remoteAhead = receiveRemoteNote(
    editNoteDraft(first.state, 'B'),
    remote(3, 'latest C', 4),
  )
  const followedByStaleSnapshot = receiveRemoteNote(
    remoteAhead,
    remote(2, 'stale D', 5),
  )
  const saved = acknowledgeNoteSave(followedByStaleSnapshot, first.save, {
    status: 'saved',
    commandId: 'first',
    document: document(1, 'A'),
  })
  expect(saved.draft).toBe('B')
  expect(saved.conflict?.document).toEqual(document(3, 'latest C'))
  expect(getNoteSaveStatus(saved)).toBe('conflict')
  expect(acceptNoteSave(saved, 'blocked').accepted).toBeNull()
})

it('only replaces the current reviewed document and respects authoritative equal-revision ordinals', () => {
  let state = receiveRemoteNote(
    editNoteDraft(initial(), 'draft'),
    remote(2, 'saved', 5),
  )
  expect(state.conflict?.document.markdown).toBe('saved')
  expect(resolveNoteConflict(state, 'replace')).toBe(state)
  state = reviewNoteConflict(state)
  const ignored = receiveRemoteNote(state, remote(2, 'old response', 4))
  expect(ignored).toBe(state)

  state = receiveRemoteNote(state, remote(2, 'current server', 6))
  expect(state.conflict).toMatchObject({
    document: document(2, 'current server'),
    reviewed: false,
  })
  expect(resolveNoteConflict(state, 'replace')).toBe(state)
  const reviewed = resolveNoteConflict(reviewNoteConflict(state), 'replace')
  expect(begin(reviewed, 'replacement').save.command).toMatchObject({
    expectedRevision: 2,
    markdown: 'draft',
  })
  const loaded = resolveNoteConflict(state, 'load-saved')
  expect(loaded.draft).toBe('current server')
  expect(getNoteSaveStatus(loaded)).toBe('saved')
})

it('retires a route without rebinding its last flush and fences late replies on scope replacement', () => {
  const retired = retireNoteEditor(editNoteDraft(initial(), 'last on A'))
  expect(retired.flushRequested).toBe(true)
  expect(editNoteDraft(retired, 'wrong next route')).toBe(retired)
  const pending = begin(retired, 'old-last-command')
  expect(pending.save.command.problemSlug).toBe('two-sum')
  expect(pending.save.editLeaseId).toBe('old-owned-lease')

  const reset = receiveRemoteNote(pending.state, remote(0, '', 2, newScope))
  expect(reset.draft).toBe('')
  expect(reset.accepted).toBeNull()
  expect(reset.session.editLeaseId).toBeNull()
  expect(getNoteSaveStatus(reset)).toBe('reset')
  expect(receiveRemoteNote(reset, remote(999, 'old response', 1))).toBe(reset)
  expect(failNoteSave(reset, pending.save)).toBe(reset)
  expect(
    acknowledgeNoteSave(reset, pending.save, {
      status: 'saved',
      commandId: 'old-last-command',
      document: document(1, 'last on A'),
    }),
  ).toBe(reset)
  expect(retryNoteSave(reset).accepted).toBeNull()
})

it('accepts the current clean remote document and stops writes after a stale-scope response', () => {
  const current = receiveRemoteNote(initial(), remote(2, 'from another tab', 5))
  expect(current.draft).toBe('from another tab')
  expect(getNoteSaveStatus(current)).toBe('saved')
  expect(receiveRemoteNote(current, remote(1, 'stale', 6)).draft).toBe(
    'from another tab',
  )

  const pending = begin(editNoteDraft(current, 'discarded by reset'), 'old')
  const reset = acknowledgeNoteSave(pending.state, pending.save, {
    status: 'stale-scope',
  })
  expect(getNoteSaveStatus(reset)).toBe('reset')
  expect(reset.draft).toBe('')
  expect(acceptNoteSave(reset, 'unsafe').accepted).toBeNull()
})

it('ranks revisions before query order and uses the newest observation to fence scope changes', () => {
  const current = receiveRemoteNote(initial(), remote(5, 'current', 2))
  const olderRevision = receiveRemoteNote(current, remote(3, 'old body', 4))
  expect(olderRevision.document.revision).toBe(5)
  expect(
    receiveRemoteNote(
      olderRevision,
      remote(0, 'late retired scope', 3, newScope),
    ),
  ).toBe(olderRevision)
  const equalRevision = receiveRemoteNote(
    olderRevision,
    remote(5, 'authoritative same revision', 3),
  )
  expect(equalRevision.draft).toBe('authoritative same revision')
})

it('captures a frozen owner and resumes a retired draft under the same lease', () => {
  const sessionWithMutableOwner = {
    ...session,
    scope: { ...scope },
    target: { kind: 'reflection' as const, submissionId: 'reflected' },
  }
  const editor = createNoteEditorState(sessionWithMutableOwner, document(0, ''))
  const initialDraft = editNoteDraft(editor, 'draft')
  const writing = begin(retireNoteEditor(initialDraft), 'original-command')
  sessionWithMutableOwner.scope.problemToken = 'wrong'
  sessionWithMutableOwner.target.submissionId = 'wrong'

  const resumed = resumeNoteEditor(writing.state)
  const updated = editNoteDraft(resumed, 'newer draft')
  expect(updated.accepted).toBe(writing.save)
  expect(updated.accepted?.command.scope).toEqual(scope)
  expect(updated.accepted?.command.target).toEqual({
    kind: 'reflection',
    submissionId: 'reflected',
  })
  expect(Object.isFrozen(updated.accepted?.command)).toBe(true)
  expect(Object.isFrozen(updated.accepted?.command.scope)).toBe(true)
  expect(updated.draft).toBe('newer draft')
})
