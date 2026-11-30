import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderNotePreview } from './note-preview-renderer'
import { parseNoteMarkdown } from '../server/note-markdown-parser'

afterEach(() => document.body.replaceChildren())
function host() {
  const element = document.createElement('div')
  document.body.append(element)
  return element
}

describe('Bounded Notes preview rendering', () => {
  it('yields within a giant list, preserves native semantics and exact code text', async () => {
    const root = host(),
      draft =
        '3. First\n4. Second\n\n```ts\n  return "😀 مرحبا e\u0301";\n```\n\n' +
        Array.from(
          { length: 600 },
          (_, i) => '- Item ' + i + ' ' + 'study '.repeat(15),
        ).join('\n')
    const yieldToMain = vi.fn(async () => {})
    await renderNotePreview(root, parseNoteMarkdown(draft).tokens, {
      yieldToMain,
    })
    expect(root.querySelector('ol')).toHaveAttribute('start', '3')
    expect(root.querySelector('pre code')?.textContent).toBe(
      '  return "😀 مرحبا e\u0301";\n',
    )
    expect(root.querySelectorAll('li')).toHaveLength(602)
    expect(yieldToMain.mock.calls.length).toBeGreaterThan(10)
    expect(root.querySelector('pre')).toHaveAttribute('tabindex', '0')
  })
  it('does not write after cancellation, detached roots or a later preview replaces it', async () => {
    const root = host(),
      controller = new AbortController()
    let release!: () => void
    const pause = new Promise<void>((resolve) => (release = resolve))
    const pending = renderNotePreview(
      root,
      parseNoteMarkdown('paragraph '.repeat(6000)).tokens,
      { signal: controller.signal, yieldToMain: () => pause },
    )
    const first = root.textContent
    expect(first.length).toBeGreaterThan(0)
    expect(first.length).toBeLessThan(60_000)
    controller.abort()
    root.textContent = 'New preview'
    root.remove()
    release()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    expect(root.textContent).toBe('New preview')
  })
  it('validates tokens and link schemes before creating executable attributes or resources', async () => {
    const root = host()
    await expect(
      renderNotePreview(root, [
        { kind: 'open', tag: 'a', attributes: { href: 'javascript:alert(1)' } },
      ]),
    ).rejects.toThrow()
    expect(root.querySelector('a')).toBeNull()
    await expect(
      renderNotePreview(root, [
        { kind: 'open', tag: 'p', attributes: { onclick: 'bad()' } },
      ]),
    ).rejects.toThrow()
    expect(root.querySelector('[onclick]')).toBeNull()
    await expect(renderNotePreview(root, [{ kind: 'close' }])).rejects.toThrow()
    await expect(
      renderNotePreview(root, [{ kind: 'open', tag: 'p' }]),
    ).rejects.toThrow()
    expect(root.childElementCount).toBe(0)
    expect(root.querySelector('img,script,iframe,video,[src]')).toBeNull()
  })
})
