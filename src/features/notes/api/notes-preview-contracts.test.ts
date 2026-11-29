import { describe, expect, it } from 'vitest'
import {
  maxNotePreviewInputBytes,
  notesPreviewRequestSchema,
  notePreviewTokenSchema,
} from './notes-preview-contracts'

describe('Notes preview bounds', () => {
  it('allows the 60k study draft and bounds UTF-8 input and caller surfaces', () => {
    expect(
      notesPreviewRequestSchema.safeParse({
        surface: 'dashboard',
        markdown: 'x'.repeat(60_000),
      }).success,
    ).toBe(true)
    expect(
      notesPreviewRequestSchema.safeParse({
        surface: 'popup',
        markdown: 'text',
      }).success,
    ).toBe(false)
    expect(
      notesPreviewRequestSchema.safeParse({
        surface: 'content-script',
        markdown: '😀'.repeat(maxNotePreviewInputBytes / 3),
      }).success,
    ).toBe(false)
  })
  it('rejects executable elements, attributes and unknown token fields', () => {
    expect(
      notePreviewTokenSchema.safeParse({
        kind: 'open',
        tag: 'a',
        attributes: { href: 'https://example.com/' + 'x'.repeat(2048) },
      }).success,
    ).toBe(false)
    expect(
      notePreviewTokenSchema.safeParse({
        kind: 'open',
        tag: 'a',
        attributes: { title: '😀'.repeat(600) },
      }).success,
    ).toBe(false)
    expect(
      notePreviewTokenSchema.safeParse({ kind: 'open', tag: 'script' }).success,
    ).toBe(false)
    expect(
      notePreviewTokenSchema.safeParse({
        kind: 'open',
        tag: 'a',
        attributes: { onclick: 'alert(1)' },
      }).success,
    ).toBe(false)
    expect(
      notePreviewTokenSchema.safeParse({
        kind: 'text',
        value: 'plain',
        html: '<b>bad</b>',
      }).success,
    ).toBe(false)
  })
})
