import { render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type {
  NoteEditorCommands,
  NoteEditorView,
} from '../hooks/use-problem-notes-controller'
import { makeNoteDocument } from '../testing/notes-fixtures'

vi.mock('@/lib/i18n', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/i18n')>()
  return {
    ...actual,
    message: (
      definition: import('@/lib/i18n').MessageDefinition,
      values?: Parameters<typeof actual.message>[1],
    ) =>
      actual.message(
        definition === '{label} display mode'
          ? 'Display mode for {label}'
          : definition,
        values,
      ),
  }
})
import { NoteEditor } from './note-editor'

it.each(['dashboard', 'overlay'])(
  'keeps a complete reorderable Notes mode label in %s',
  (surface) => {
    const view: NoteEditorView = {
      document: makeNoteDocument(),
      draft: '',
      mode: 'write',
      saveStatus: 'saved',
      conflict: null,
      error: null,
      scope: { datasetToken: 'dataset', problemToken: 'problem' },
      copyStatus: 'idle',
    }
    const commands: NoteEditorCommands = {
      change: vi.fn(),
      flush: vi.fn(),
      retry: vi.fn(),
      setMode: vi.fn(),
      reviewSaved: vi.fn(),
      loadSaved: vi.fn(),
      replaceSaved: vi.fn(),
      startFresh: vi.fn(),
      copyDraft: vi.fn().mockResolvedValue(undefined),
    }
    render(
      <div data-cp-surface={surface}>
        <NoteEditor label="Problem notes" view={view} commands={commands} />
      </div>,
    )
    expect(
      screen.getByRole('group', { name: 'Display mode for Problem notes' }),
    ).toBeVisible()
    expect(screen.getByRole('button', { name: 'Write' })).toBeEnabled()
  },
)
