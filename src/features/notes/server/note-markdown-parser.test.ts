import { describe, expect, it } from 'vitest'
import { parseNoteMarkdown } from './note-markdown-parser'
import {
  maxNotePreviewDepth,
  maxNotePreviewInputBytes,
  notePreviewTokenSchema,
} from '../api/notes-preview-contracts'

const text = (markdown: string) =>
  parseNoteMarkdown(markdown)
    .tokens.filter((t) => t.kind === 'text')
    .map((t) => t.value)
    .join('')

describe('Background Markdown parsing', () => {
  it('resolves references across the whole document and preserves multiline fenced code', () => {
    const draft =
      '[Later][reference]\n\n```ts\n  return "<tag>";\n  // 😀 مرحبا e\u0301\n```\n\n[reference]: https://example.com/study'
    const { tokens } = parseNoteMarkdown(draft)
    expect(tokens).toContainEqual({
      kind: 'open',
      tag: 'a',
      attributes: { href: 'https://example.com/study' },
    })
    expect(text(draft)).toContain('  return "<tag>";\n  // 😀 مرحبا e\u0301\n')
    for (const token of tokens)
      expect(notePreviewTokenSchema.safeParse(token).success).toBe(true)
  })
  it('keeps raw HTML/media inert and retains image alt text without resources', () => {
    const { tokens } = parseNoteMarkdown(
      '<script>bad()</script>\n\n![Diagram](https://example.com/image)\n\n[Unsafe](javascript:alert(1))',
    )
    expect(tokens.some((t) => t.kind === 'open' && t.tag === 'a')).toBe(false)
    expect(
      tokens
        .filter((t) => t.kind === 'text')
        .map((t) => t.value)
        .join(''),
    ).toContain('Diagram')
    expect(JSON.stringify(tokens)).not.toContain('https://example.com/image')
    expect(JSON.stringify(tokens)).not.toContain('bad()')
  })
  it('names empty HTTPS/mail anchors and represents HTTP destinations as insecure text', () => {
    const { tokens } = parseNoteMarkdown(
      '[](https://example.com/study)\n\n[ ](mailto:note@example.com)\n\n[Web](http://example.com/study)',
    )
    const values = tokens
      .filter((t) => t.kind === 'text')
      .map((t) => t.value)
      .join('')
    expect(values).toContain('https://example.com/study')
    expect(values).toContain('mailto:note@example.com')
    expect(values).toContain('http://example.com/study')
    expect(values).toMatch(/insecure HTTP/)
    expect(
      tokens.filter((t) => t.kind === 'open' && t.tag === 'a'),
    ).toHaveLength(2)
  })
  it('splits long text at codepoint boundaries without changing emoji, RTL or combining text', () => {
    const draft = 'a'.repeat(1023) + '😀' + 'مرحبا e\u0301'.repeat(300)
    const values = parseNoteMarkdown(draft)
      .tokens.filter((t) => t.kind === 'text')
      .map((t) => t.value)
    expect(values.join('')).toBe(draft)
    expect(values.length).toBeGreaterThan(1)
    expect(
      values.every(
        (v) =>
          v.length <= 1024 &&
          !/[\uD800-\uDBFF]$/.test(v) &&
          !/[\uDC00-\uDFFF]/.test(v[0] ?? ''),
      ),
    ).toBe(true)
  })
  it('bounds oversized input and deeply nested output without changing saved data', () => {
    expect(() =>
      parseNoteMarkdown('x'.repeat(maxNotePreviewInputBytes + 1)),
    ).toThrow(/too large|deeply nested/)
    expect(() =>
      parseNoteMarkdown('> '.repeat(maxNotePreviewDepth + 2) + 'nested'),
    ).toThrow(/too large|deeply nested/)
    expect(() =>
      parseNoteMarkdown(`[A](https://example.com/${'x'.repeat(2048)})`),
    ).toThrow(/too large|deeply nested/)
    expect(() =>
      parseNoteMarkdown(`[A](https://example.com/ "${'😀'.repeat(600)}")`),
    ).toThrow(/too large|deeply nested/)
  })
})
