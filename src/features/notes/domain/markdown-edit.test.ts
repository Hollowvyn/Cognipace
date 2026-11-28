import { describe, expect, it } from 'vitest'
import { editMarkdownSelection, wrapMarkdownSelection } from './markdown-edit'

describe('Markdown selection edits', () => {
  it('wraps a selection without changing the surrounding text', () => {
    expect(wrapMarkdownSelection('Before code after', 7, 11, '`', '`')).toEqual(
      {
        value: 'Before `code` after',
        selectionStart: 8,
        selectionEnd: 12,
      },
    )
  })

  it('formats the current line and keeps the caret next to the written text', () => {
    const formatted = editMarkdownSelection(
      'Paragraph\nIdea continues',
      14,
      14,
      'heading',
    )
    expect(formatted).toEqual({
      value: 'Paragraph\n## Idea continues',
      selectionStart: 17,
      selectionEnd: 17,
    })
  })

  it('adds a list marker to each selected line, leaving the next line unchanged', () => {
    const formatted = editMarkdownSelection(
      'Before\r\nOne\r\nTwo\r\nAfter',
      8,
      18,
      'list',
    )
    expect(formatted.value).toBe('Before\r\n- One\r\n- Two\r\nAfter')
    expect(
      formatted.value.slice(formatted.selectionStart, formatted.selectionEnd),
    ).toBe('One\r\n- Two\r\n')
  })

  it('positions a link caret after the protocol and selects the label for an empty selection', () => {
    const link = editMarkdownSelection('Read notes.', 5, 10, 'link')
    expect(link.value).toBe('Read [notes](https://).')
    expect(link.value[link.selectionStart]).toBe(')')
    expect(link.selectionEnd).toBe(link.selectionStart)

    const empty = editMarkdownSelection('', 0, 0, 'link')
    expect(empty.value).toBe('[link text](https://)')
    expect(empty.value.slice(empty.selectionStart, empty.selectionEnd)).toBe(
      'link text',
    )
  })

  it('uses delimiters that keep selected backticks literal', () => {
    const inline = editMarkdownSelection('a`b', 0, 3, 'inline-code')
    expect(inline.value).toBe('``a`b``')
    expect(inline.value.slice(inline.selectionStart, inline.selectionEnd)).toBe(
      'a`b',
    )
    const fenced = editMarkdownSelection('Before```After', 6, 9, 'code-block')
    expect(fenced.value).toBe('Before\n````\n```\n````\nAfter')
    expect(fenced.value.slice(fenced.selectionStart, fenced.selectionEnd)).toBe(
      '```',
    )
  })

  it('places the caret inside an empty fenced block', () => {
    expect(editMarkdownSelection('', 0, 0, 'code-block')).toEqual({
      value: '```\n\n```',
      selectionStart: 4,
      selectionEnd: 4,
    })
  })

  it('inserts an editable prompt without deleting the selected passage or following paragraphs', () => {
    const formatted = editMarkdownSelection(
      'Intro. Existing.\n\nLater.',
      7,
      16,
      {
        kind: 'prompt',
        heading: 'Approach',
      },
    )
    expect(formatted.value).toBe('Intro. \n## Approach\n\nExisting.\n\nLater.')
    expect(
      formatted.value.slice(formatted.selectionStart, formatted.selectionEnd),
    ).toBe('Existing.')
  })
})
