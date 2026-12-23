import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { sendMessage } from '@/extension/runtime-client'
import {
  staleNotesReadMessage,
  type NotesRequest,
  type NotesResult,
} from '../api/notes-contracts'
import { makeNotesArchive, makeNotesFeedback } from '../testing/notes-fixtures'
import { parseNoteMarkdown } from '../server/note-markdown-parser'
import {
  ProblemDetailsScreen,
  type ProblemDetailsSelection,
} from './problem-details-screen'

vi.mock('@/extension/runtime-client', () => ({ sendMessage: vi.fn() }))

const empty = {
  formatVersion: 1 as const,
  markdown: '',
  revision: 0,
  updatedAt: null,
}
const scope = { datasetToken: 'dataset', problemToken: 'problem' }

function ScreenHarness({
  initial = { view: 'notes' },
}: {
  initial?: ProblemDetailsSelection
}) {
  const [selection, select] = useState(initial)
  return (
    <ProblemDetailsScreen
      title="Two Sum"
      problemSlug="two-sum"
      leetcodeUrl="https://leetcode.com/problems/two-sum/"
      view={selection.view}
      submissionId={selection.submissionId ?? null}
      onNavigate={select}
    />
  )
}

describe('problem details Notes and History views', () => {
  it('flushes the current note when leaving Notes and preserves its draft through History', async () => {
    let finishSave!: (result: NotesResult<'notes.saveDocument'>) => void
    const save = new Promise<NotesResult<'notes.saveDocument'>>((resolve) => {
      finishSave = resolve
    })
    const calls = vi.mocked(sendMessage)
    calls.mockImplementation((method) => {
      if (method === 'notes.openEditor')
        return Promise.resolve({ scope, document: empty, editLeaseId: 'lease' })
      if (method === 'notes.readEditor')
        return Promise.resolve({ scope, document: empty })
      if (method === 'notes.saveDocument') return save
      if (method === 'notes.listSavedAiNoteSummaries')
        return Promise.resolve({ collectionRevision: 0, items: [] })
      if (method === 'notes.listSubmissions')
        return Promise.resolve({ items: [], nextCursor: null })
      if (method === 'notes.listSubmissionIdentityConflicts')
        return Promise.resolve({ scope, conflicts: [] })
      return Promise.reject(new Error(`Unexpected runtime request ${method}`))
    })
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <ScreenHarness />
      </QueryClientProvider>,
    )

    const note = await screen.findByRole('textbox', { name: 'Problem notes' })
    await waitFor(() => expect(note).toBeEnabled())
    expect(calls).not.toHaveBeenCalledWith(
      'notes.listSubmissions',
      expect.objectContaining({ limit: 50 }),
    )
    fireEvent.change(note, { target: { value: 'My draft during navigation.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submission history' }))
    expect(
      await screen.findByRole('heading', { name: 'Archived submissions' }),
    ).toBeVisible()
    const request = calls.mock.calls.find(
      ([method]) => method === 'notes.saveDocument',
    )?.[1] as NotesRequest<'notes.saveDocument'>
    expect(request.command).toMatchObject({
      target: { kind: 'problem' },
      expectedRevision: 0,
      markdown: 'My draft during navigation.',
    })
    expect(calls).not.toHaveBeenCalledWith(
      'notes.getSubmission',
      expect.anything(),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Notes' }))
    expect(
      await screen.findByRole('textbox', { name: 'Problem notes' }),
    ).toHaveValue('My draft during navigation.')
    expect(
      calls.mock.calls.filter(([method]) => method === 'notes.openEditor'),
    ).toHaveLength(1)
    await act(async () => {
      finishSave({
        status: 'saved',
        commandId: request.command.commandId,
        document: {
          ...empty,
          markdown: request.command.markdown,
          revision: 1,
          updatedAt: '2026-11-28T16:00:00.000Z',
        },
      })
      await save
    })
  })

  it('keeps an unfinished reflection separate when archive replacement wins and scope refetch fails', async () => {
    const archive = await makeNotesArchive()
    const submission = archive.submissions[0]!
    const oldCode = 'const original = 1'
    const currentCode = 'const restored = 2'
    const currentScope = { ...scope, datasetToken: 'replacement' }
    const bridge = vi.mocked(sendMessage).mockReset()
    let replaced = false
    let editorRefreshFails = false
    let replacementScopeOpened = false
    bridge.mockImplementation((method, request) => {
      const activeScope = replaced ? currentScope : scope
      if (method === 'notes.openEditor') {
        if (replaced) replacementScopeOpened = true
        return Promise.resolve({
          scope: activeScope,
          document: empty,
          editLeaseId: 'lease',
        })
      }
      if (method === 'notes.readEditor')
        return editorRefreshFails
          ? Promise.reject(new Error('Editor refresh failed'))
          : replaced && !replacementScopeOpened
            ? Promise.resolve({ scope: null, document: null })
            : Promise.resolve({ scope: activeScope, document: empty })
      if (
        request &&
        'expectedScope' in request &&
        request.expectedScope &&
        request.expectedScope.datasetToken !== activeScope.datasetToken
      )
        return Promise.reject(new Error(staleNotesReadMessage))
      if (method === 'notes.getSubmission')
        return Promise.resolve({
          submission,
          code: replaced ? currentCode : oldCode,
        })
      if (method === 'notes.listSavedAiNoteSummaries')
        return Promise.resolve({ collectionRevision: 0, items: [] })
      if (method === 'notes.listSubmissionAssessments')
        return Promise.resolve({ items: [] })
      if (method === 'notes.listSubmissions')
        return Promise.resolve({ items: [], nextCursor: null })
      if (method === 'notes.listSubmissionIdentityConflicts')
        return Promise.resolve({ scope: activeScope, conflicts: [] })
      return Promise.reject(new Error(`Unexpected runtime request ${method}`))
    })
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <ScreenHarness
          initial={{ view: 'history', submissionId: submission.id }}
        />
      </QueryClientProvider>,
    )

    expect(await screen.findByText(oldCode)).toBeVisible()
    const editor = await screen.findByRole('textbox', {
      name: 'Submission reflection',
    })
    fireEvent.change(editor, {
      target: { value: 'An unfinished old reflection.' },
    })
    replaced = true
    editorRefreshFails = true
    await act(() => client.invalidateQueries())

    expect(
      await screen.findByRole('heading', {
        name: 'Your unfinished reflection',
      }),
    ).toBeVisible()
    expect(screen.getByText('An unfinished old reflection.')).toBeVisible()
    expect(screen.queryByText(oldCode)).not.toBeInTheDocument()
    expect(screen.queryByText(currentCode)).not.toBeInTheDocument()
    expect(
      screen.queryByRole('textbox', { name: 'Submission reflection' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Copy reflection draft' }),
    ).toBeVisible()

    editorRefreshFails = false
    fireEvent.click(screen.getByRole('button', { name: 'Refresh archive' }))
    const reopen = await screen.findByRole('button', {
      name: 'Open current archive',
    })
    expect(screen.queryByText(currentCode)).not.toBeInTheDocument()
    fireEvent.click(reopen)
    expect(await screen.findByText(currentCode)).toBeVisible()
    expect(
      screen.queryByText('An unfinished old reflection.'),
    ).not.toBeInTheDocument()
  })

  it('reads saved Notes and history when storage quota prevents creating an edit lease', async () => {
    const archive = await makeNotesArchive()
    const submission = archive.submissions[0]!
    const assessment = archive.assessments[0]!
    let rejectLease!: (error: DOMException) => void
    const lease = new Promise<never>((_, reject) => {
      rejectLease = reject
    })
    const source = {
      submissionId: submission.id,
      submittedAt: submission.submittedAt,
      status: submission.status,
      language: submission.language,
    }
    const bridge = vi.mocked(sendMessage).mockReset()
    bridge.mockImplementation((method, request) => {
      if (method === 'notes.parsePreview' && request && 'markdown' in request)
        return Promise.resolve(parseNoteMarkdown(request.markdown))
      if (method === 'notes.openEditor') return lease
      if (method === 'notes.readEditor')
        return Promise.resolve({
          scope,
          document: {
            ...empty,
            markdown:
              request &&
              'target' in request &&
              request.target.kind === 'reflection'
                ? 'Saved reflection'
                : 'Saved problem notes',
          },
        })
      if (request && 'expectedScope' in request)
        expect(request.expectedScope).toEqual(scope)
      if (method === 'notes.listSubmissions')
        return Promise.resolve({ items: [], nextCursor: null })
      if (method === 'notes.listSubmissionIdentityConflicts')
        return Promise.resolve({ scope, conflicts: [] })
      if (method === 'notes.getSubmission')
        return Promise.resolve({ submission, code: 'const savedCode = true' })
      if (method === 'notes.listSubmissionAssessments')
        return Promise.resolve({ items: [] })
      if (method === 'notes.listSavedAiNoteSummaries')
        return Promise.resolve({
          collectionRevision: 1,
          items: [
            {
              problemSlug: submission.problemSlug,
              assessmentId: assessment.id,
              savedAt: submission.submittedAt,
              source,
            },
          ],
        })
      if (method === 'notes.getAssessment')
        return Promise.resolve({
          assessment,
          feedback: makeNotesFeedback(),
          implementation: null,
        })
      return Promise.reject(new Error(`Unexpected runtime request ${method}`))
    })
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    render(
      <QueryClientProvider client={client}>
        <ScreenHarness
          initial={{ view: 'history', submissionId: submission.id }}
        />
      </QueryClientProvider>,
    )

    expect(await screen.findByText('const savedCode = true')).toBeVisible()
    await act(async () => {
      rejectLease(new DOMException('Storage is full', 'QuotaExceededError'))
      await lease.catch(() => {})
    })
    expect(await screen.findByText('Saved reflection')).toBeVisible()
    expect(
      screen.queryByRole('textbox', { name: 'Submission reflection' }),
    ).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Notes' }))
    expect(await screen.findByText('Saved problem notes')).toBeVisible()
    expect(screen.queryByRole('textbox', { name: 'Problem notes' })).toBeNull()
    fireEvent.click(await screen.findByText('AI notes · Saved'))
    expect(await screen.findByText(makeNotesFeedback().summary)).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Remove from notes' }),
    ).toBeDisabled()
    expect(bridge).not.toHaveBeenCalledWith(
      'notes.saveDocument',
      expect.anything(),
    )
  })
})
