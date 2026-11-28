import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sendMessage } from '@/extension/messaging'
import {
  getNotesAssessmentViaRuntime,
  getNotesSubmissionViaRuntime,
} from '../api/notes-api'
import type { NotesResult } from '../api/notes-contracts'
import { SubmissionDetail } from './submission-detail'

vi.mock('@/extension/messaging', () => ({ sendMessage: vi.fn() }))
vi.mock('../api/notes-api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../api/notes-api')>()),
  getNotesSubmissionViaRuntime: vi.fn(),
  getNotesAssessmentViaRuntime: vi.fn(),
}))
vi.mock('../hooks/use-problem-notes-controller', () => ({
  useProblemNotesController: () => ({ view: {}, commands: {} }),
}))
vi.mock('./note-editor', () => ({
  NoteEditor: ({ label }: { label: string }) => <textarea aria-label={label} />,
}))

const timestamp = '2026-11-28T20:30:00.000Z'
const providerMetadata = {
  provider: 'openai' as const,
  model: 'test-model',
  durationMs: 10,
}
const body: NonNullable<NotesResult<'notes.getSubmission'>> = {
  code: 'const submitted = 42',
  submission: {
    id: 'canonical',
    problemSlug: 'two-sum',
    observedAttemptIds: ['captured'],
    externalSubmissionId: null,
    host: 'leetcode.com',
    submittedAt: timestamp,
    status: 'wrong-answer',
    statusText: 'Wrong Answer',
    language: 'TypeScript',
    completeness: 'complete',
    codePayloadId: 'code',
    diagnostics: {
      errorMessage: null,
      compileError: null,
      runtimeError: null,
      failingTestcase: '[2,7]',
      lastTestcase: null,
      codeOutput: '[1,0]',
      expectedOutput: '[0,1]',
      stdOutput: null,
    },
    omittedDiagnostics: ['stdOutput'],
    reflection: {
      formatVersion: 1,
      markdown: '',
      revision: 0,
      updatedAt: null,
    },
  },
}
const props = {
  enabled: true,
  problemSlug: 'two-sum',
  submissionId: 'old-id',
  scope: { datasetToken: 'old', problemToken: 'one' },
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getNotesSubmissionViaRuntime).mockResolvedValue(body)
  vi.mocked(sendMessage).mockResolvedValue({
    items: [
      {
        assessmentId: 'report',
        generatedAt: timestamp,
        providerMetadata,
        implementationAvailable: true,
      },
    ],
  })
  vi.mocked(getNotesAssessmentViaRuntime).mockResolvedValue(null)
})

function setup(enabled: boolean) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const view = (currentEnabled: boolean) => (
    <QueryClientProvider client={client}>
      <SubmissionDetail {...props} enabled={currentEnabled} />
    </QueryClientProvider>
  )
  return { ...render(view(enabled)), view }
}

describe('selected archived submission', () => {
  it('fetches a selected body only on the active history view and a report only when opened', async () => {
    const result = setup(false)
    expect(getNotesSubmissionViaRuntime).not.toHaveBeenCalled()
    expect(sendMessage).not.toHaveBeenCalled()
    result.rerender(result.view(true))
    expect(await screen.findByText(body.code!)).toBeInTheDocument()
    expect(screen.getByText('[2,7]')).toBeInTheDocument()
    expect(screen.getByText(/omitted from capture/i)).toBeInTheDocument()
    expect(
      screen.getByRole('textbox', { name: 'Submission reflection' }),
    ).toBeInTheDocument()
    expect(getNotesSubmissionViaRuntime).toHaveBeenCalledWith({
      surface: 'dashboard',
      problemSlug: 'two-sum',
      submissionId: 'old-id',
      expectedScope: props.scope,
    })
    expect(sendMessage).toHaveBeenCalledWith(
      'notes.listSubmissionAssessments',
      {
        surface: 'dashboard',
        problemSlug: 'two-sum',
        submissionId: 'canonical',
        expectedScope: props.scope,
      },
    )
    expect(getNotesAssessmentViaRuntime).not.toHaveBeenCalled()
    fireEvent.click(
      await screen.findByText(/AI assessment/i, { selector: 'summary' }),
    )
    await waitFor(() =>
      expect(getNotesAssessmentViaRuntime).toHaveBeenCalledWith({
        surface: 'dashboard',
        problemSlug: 'two-sum',
        assessmentId: 'report',
        expectedScope: props.scope,
      }),
    )
  })

  it('shows the saved unavailable reason and cannot copy a missing code body', async () => {
    vi.mocked(getNotesSubmissionViaRuntime).mockResolvedValue({
      submission: {
        ...body.submission,
        completeness: 'missing',
        codeUnavailableReason: 'oversized',
        codePayloadId: null,
      },
      code: null,
    })
    setup(true)
    expect(
      await screen.findByText(/exceeded the archive limit/i),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /copy code/i }),
    ).not.toBeInTheDocument()
  })
})
