import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type {
  NoteEditorCommands,
  NoteEditorView,
} from '../hooks/use-problem-notes-controller'
import { makeNoteDocument } from '../testing/notes-fixtures'
import { NoteEditor } from './note-editor'
import * as markdownPreview from './note-markdown-preview'
import { parseNoteMarkdown } from '../server/note-markdown-parser'
import type { NotesPreviewRequest } from '../api/notes-preview-contracts'

vi.mock('../api/notes-preview-api', () => ({
  parseNotesPreviewViaRuntime: ({ markdown }: NotesPreviewRequest) =>
    Promise.resolve(parseNoteMarkdown(markdown)),
}))

const emptyView: NoteEditorView = {
  document: makeNoteDocument(),
  draft: '',
  mode: 'write',
  saveStatus: 'saved',
  conflict: null,
  error: null,
  scope: { datasetToken: 'dataset', problemToken: 'problem' },
  copyStatus: 'idle',
}

function makeCommands() {
  return {
    change: vi.fn(),
    flush: vi.fn(),
    retry: vi.fn(),
    setMode: vi.fn(),
    reviewSaved: vi.fn(),
    loadSaved: vi.fn(),
    replaceSaved: vi.fn(),
    startFresh: vi.fn(),
    copyDraft: vi
      .fn<NoteEditorCommands['copyDraft']>()
      .mockResolvedValue(undefined),
  } satisfies NoteEditorCommands
}

function EditorHarness({
  commands,
  initialDraft = '',
}: {
  commands: NoteEditorCommands
  initialDraft?: string
}) {
  const [draft, setDraft] = useState(initialDraft)
  const [mode, setMode] = useState<NoteEditorView['mode']>('write')
  return (
    <NoteEditor
      label="Problem notes"
      view={{
        ...emptyView,
        draft,
        mode,
        saveStatus: draft ? 'unsaved' : 'saved',
      }}
      commands={{
        ...commands,
        change: (value) => {
          commands.change(value)
          setDraft(value)
        },
        setMode: (next) => {
          commands.setMode(next)
          setMode(next)
        },
      }}
    />
  )
}

describe('Notes editor', () => {
  it('keeps mixed-direction notes automatic in the editor and each preview paragraph', async () => {
    const text = 'שלום notes — خطة A'
    render(<EditorHarness commands={makeCommands()} initialDraft={text} />)
    expect(
      screen.getByRole('textbox', { name: 'Problem notes' }),
    ).toHaveAttribute('dir', 'auto')
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Preview' }))
    const paragraph = await screen.findByText(text, { selector: 'p' })
    expect(paragraph).toHaveAttribute('dir', 'auto')
    expect(screen.getByRole('button', { name: 'Write' })).toBeEnabled()
  })

  it('labels a writable empty note, shows unsaved edits and flushes on blur', async () => {
    const user = userEvent.setup()
    const commands = makeCommands()
    render(<EditorHarness commands={commands} />)

    const editor = screen.getByRole('textbox', { name: 'Problem notes' })
    expect(editor).toBeEnabled()
    expect(screen.queryByText('Saved')).not.toBeInTheDocument()
    await user.type(editor, 'Use a map.')
    expect(screen.getByRole('status')).toHaveTextContent('Unsaved')
    expect(commands.change).toHaveBeenLastCalledWith('Use a map.')

    await user.tab()
    expect(commands.flush).toHaveBeenCalledTimes(1)
  })

  it('exposes independent Write and Preview controls over the same draft', async () => {
    const user = userEvent.setup()
    const commands = makeCommands()
    render(<EditorHarness commands={commands} initialDraft="## Approach" />)

    const preview = screen.getByRole('button', { name: 'Preview' })
    expect(preview).toHaveAttribute('aria-pressed', 'false')
    await user.click(preview)
    expect(preview).toHaveAttribute('aria-pressed', 'true')
    expect(
      await screen.findByRole('heading', { name: 'Approach' }),
    ).toBeVisible()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Write' }))
    expect(screen.getByRole('textbox', { name: 'Problem notes' })).toHaveValue(
      '## Approach',
    )
    expect(commands.setMode.mock.calls).toEqual([['preview'], ['write']])
  })

  it('keeps the draft readable and editable if Markdown preview fails', async () => {
    const user = userEvent.setup()
    const preview = vi
      .spyOn(markdownPreview, 'NoteMarkdownPreview')
      .mockImplementation(() => {
        throw new Error('Preview failed.')
      })
    try {
      render(
        <EditorHarness commands={makeCommands()} initialDraft="## Approach" />,
        {
          onCaughtError: () => {},
        },
      )
      await user.click(screen.getByRole('button', { name: 'Preview' }))
      expect(screen.getByText('## Approach')).toBeVisible()
      await user.click(screen.getByRole('button', { name: 'Write' }))
      expect(
        screen.getByRole('textbox', { name: 'Problem notes' }),
      ).toHaveValue('## Approach')
    } finally {
      preview.mockRestore()
    }
  })

  it('formats the selection, restores focus and inserts optional prompt content', async () => {
    const user = userEvent.setup()
    const commands = makeCommands()
    render(<EditorHarness commands={commands} initialDraft="Keep this." />)

    const editor = screen.getByRole<HTMLTextAreaElement>('textbox', {
      name: 'Problem notes',
    })
    editor.focus()
    editor.setSelectionRange(0, 4)
    await user.click(screen.getByRole('button', { name: 'Inline code' }))
    expect(editor).toHaveValue('`Keep` this.')
    expect(editor).toHaveFocus()
    expect(editor.selectionStart).toBe(1)
    expect(editor.selectionEnd).toBe(5)
    editor.setSelectionRange(editor.value.length, editor.value.length)
    await user.click(screen.getByRole('button', { name: 'Mistakes' }))
    expect(editor).toHaveValue('`Keep` this.\n## Mistakes\n\n')
    expect(editor.selectionStart).toBe(editor.value.length)
  })

  it('uses a separate accessible reflection label and omits problem prompts by default', () => {
    render(
      <NoteEditor
        label="Submission reflection"
        view={emptyView}
        commands={makeCommands()}
      />,
    )
    expect(
      screen.getByRole('textbox', { name: 'Submission reflection' }),
    ).toBeVisible()
    expect(
      screen.queryByRole('button', { name: 'Approach' }),
    ).not.toBeInTheDocument()
  })

  it('shows Saving and Saved only for the corresponding controller state', () => {
    const commands = makeCommands()
    const { rerender } = render(
      <NoteEditor
        label="Problem notes"
        view={{ ...emptyView, draft: 'Work', saveStatus: 'saving' }}
        commands={commands}
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Saving')
    expect(screen.queryByText('Saved')).not.toBeInTheDocument()
    rerender(
      <NoteEditor
        label="Problem notes"
        view={{
          ...emptyView,
          draft: 'Work',
          document: makeNoteDocument({
            markdown: 'Work',
            revision: 1,
            updatedAt: '2026-11-28T15:00:00Z',
          }),
        }}
        commands={commands}
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Saved')
  })

  it('keeps a failed draft available to retry or copy and surfaces clipboard errors', async () => {
    const user = userEvent.setup()
    const commands = makeCommands()
    render(
      <NoteEditor
        label="Problem notes"
        view={{
          ...emptyView,
          draft: 'Keep this.',
          saveStatus: 'unsaved',
          error: 'Could not save the note.',
          copyStatus: 'error',
        }}
        commands={commands}
      />,
    )
    expect(screen.getByRole('textbox', { name: 'Problem notes' })).toHaveValue(
      'Keep this.',
    )
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not save the note.',
    )
    expect(
      screen.getByText('Could not copy. Select the draft to copy it manually.'),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    await user.click(screen.getByRole('button', { name: 'Copy my draft' }))
    expect(commands.retry).toHaveBeenCalledTimes(1)
    expect(commands.copyDraft).toHaveBeenCalledTimes(1)
  })

  it('allows retrying a failed note open before showing the writing controls', async () => {
    const user = userEvent.setup()
    const commands = makeCommands()
    render(
      <NoteEditor
        label="Problem notes"
        view={{
          ...emptyView,
          document: null,
          scope: null,
          saveStatus: 'load-error',
          error: 'Could not open the note.',
        }}
        commands={commands}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Could not open the note.',
    )
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry' }))
    expect(commands.retry).toHaveBeenCalledTimes(1)
  })

  it('offers an explicit fresh start after a scope change without rendering the retired draft', async () => {
    const user = userEvent.setup()
    const commands = makeCommands()
    render(
      <NoteEditor
        label="Problem notes"
        view={{
          ...emptyView,
          draft: 'Retired content',
          scope: null,
          saveStatus: 'reset',
        }}
        commands={commands}
      />,
    )
    expect(screen.getByRole('status')).toHaveTextContent('reset or restore')
    expect(
      screen.queryByDisplayValue('Retired content'),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Start fresh' }))
    expect(commands.startFresh).toHaveBeenCalledTimes(1)
    expect(commands.change).not.toHaveBeenCalled()
    expect(commands.retry).not.toHaveBeenCalled()
  })
})
