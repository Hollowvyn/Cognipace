import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NoteMarkdownPreview } from './note-markdown-preview'
import { parseNotesPreviewViaRuntime } from '../api/notes-preview-api'
import { parseNoteMarkdown } from '../server/note-markdown-parser'
vi.mock('../api/notes-preview-api', () => ({
  parseNotesPreviewViaRuntime: vi.fn(),
}))
beforeEach(() => {
  vi.mocked(parseNotesPreviewViaRuntime)
    .mockReset()
    .mockImplementation(({ markdown }) =>
      Promise.resolve(parseNoteMarkdown(markdown)),
    )
})

describe('Notes Markdown preview', () => {
  it('renders headings, lists, links and literal inline and block code', async () => {
    const { container } = render(
      <NoteMarkdownPreview
        markdown={[
          '## Approach',
          '- Read the input\n- Keep a map',
          '[Reference](https://example.com/notes)',
          'Use `a < b`.',
          '```ts\n  return "<tag>";\n```',
        ].join('\n\n')}
      />,
    )

    await screen.findByText('Preview ready.')
    expect(screen.getByRole('heading', { name: 'Approach' })).toBeVisible()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
    expect(screen.getByRole('link', { name: 'Reference' })).toHaveAttribute(
      'href',
      'https://example.com/notes',
    )
    expect(container.querySelector('p code')?.textContent).toBe('a < b')
    expect(container.querySelector('pre code')?.textContent).toBe(
      '  return "<tag>";\n',
    )
    expect(container.querySelector('pre')).toHaveAttribute('tabindex', '0')
  })

  it.each([
    { surface: 'dashboard', levels: [2, 3, 4, 6] },
    { surface: 'overlay', levels: [4, 5, 6, 6] },
  ])(
    'nests authored headings within the $surface outline without changing Markdown',
    async ({ surface, levels }) => {
      const markdown = '# First\n\n## Second\n\n### Third\n\n###### Last'
      const { container } = render(
        <section data-cp-surface={surface}>
          <NoteMarkdownPreview markdown={markdown} />
        </section>,
      )
      await screen.findByText('Preview ready.')
      const headings = [...container.querySelectorAll('h1,h2,h3,h4,h5,h6')]
      expect(
        headings.map((heading) => Number(heading.tagName.slice(1))),
      ).toEqual(levels)
      expect(headings.map((heading) => heading.textContent)).toEqual([
        'First',
        'Second',
        'Third',
        'Last',
      ])
      expect(parseNotesPreviewViaRuntime).toHaveBeenCalledWith({
        surface: surface === 'overlay' ? 'content-script' : 'dashboard',
        markdown,
      })
    },
  )

  it('keeps raw HTML, images and embedded media inert while retaining image alt text', async () => {
    const { container } = render(
      <NoteMarkdownPreview
        markdown={[
          '<script>ignored</script>',
          '<iframe src="https://example.com/embed"></iframe>',
          '<video src="https://example.com/video"></video>',
          '<img src="https://example.com/html-image" alt="Raw image">',
          '![Diagram](https://example.com/image)',
          'Literal `<script>`.',
        ].join('\n\n')}
      />,
    )
    await screen.findByText('Preview ready.')
    expect(screen.getByText('Diagram')).toBeVisible()
    expect(screen.getByText('<script>')).toBeVisible()
    expect(
      container.querySelector('img, iframe, video, script, [src], [srcset]'),
    ).toBeNull()
  })

  it('keeps secure web and mail links clickable and other schemes as text', async () => {
    render(
      <NoteMarkdownPreview
        markdown={[
          '[Web](http://example.com)',
          '[Secure](https://example.com)',
          '[Email](mailto:note@example.com)',
          '[Blocked script](javascript:void(0))',
          '[Blocked data](data:text/plain,note)',
          '[Blocked relative](/some-page)',
          '[Blocked protocol relative](//example.com)',
        ].join('\n\n')}
      />,
    )
    await screen.findByText('Preview ready.')
    expect(screen.getAllByRole('link')).toHaveLength(2)
    expect(screen.queryByRole('link', { name: 'Web' })).toBeNull()
    expect(screen.getByText(/Web.*insecure HTTP/)).toBeVisible()
    const web = screen.getByRole('link', { name: 'Secure' })
    expect(web).toHaveAttribute('href', 'https://example.com/')
    expect(web).toHaveAttribute('target', '_blank')
    expect(web).toHaveAttribute('rel', 'noreferrer noopener')
    expect(screen.getByRole('link', { name: 'Email' })).toHaveAttribute(
      'href',
      'mailto:note@example.com',
    )
    expect(screen.getByText('Blocked script')).toBeVisible()
    expect(screen.getByText('Blocked data')).toBeVisible()
    expect(screen.getByText('Blocked relative')).toBeVisible()
    expect(screen.getByText('Blocked protocol relative')).toBeVisible()
  })

  it('names empty links with their destination', async () => {
    render(<NoteMarkdownPreview markdown="[](https://example.com/study)" />)
    expect(
      await screen.findByRole('link', { name: 'https://example.com/study' }),
    ).toBeVisible()
  })

  it('preserves the overlay caller context inside its shadow root', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const shadow = host.attachShadow({ mode: 'open' }),
      container = document.createElement('div')
    shadow.append(container)
    const { unmount } = render(
      <aside data-cp-surface="overlay">
        <NoteMarkdownPreview markdown="Local preview" />
      </aside>,
      { container },
    )
    await waitFor(() =>
      expect(
        shadow.querySelector('[data-note-preview-state="ready"]'),
      ).not.toBeNull(),
    )
    expect(parseNotesPreviewViaRuntime).toHaveBeenCalledWith({
      surface: 'content-script',
      markdown: 'Local preview',
    })
    unmount()
    host.remove()
  })

  it('ignores stale parse completions after a later draft is mounted', async () => {
    let resolveOld!: (value: ReturnType<typeof parseNoteMarkdown>) => void
    vi.mocked(parseNotesPreviewViaRuntime).mockImplementationOnce(
      () => new Promise((resolve) => (resolveOld = resolve)),
    )
    const { rerender } = render(<NoteMarkdownPreview markdown="Old draft" />)
    rerender(<NoteMarkdownPreview markdown="New draft" />)
    await screen.findByText('New draft')
    resolveOld(parseNoteMarkdown('Old draft'))
    await waitFor(() => expect(screen.queryByText('Old draft')).toBeNull())
    expect(screen.getByText('New draft')).toBeVisible()
  })

  it('keeps controlled retry feedback and retries without changing Markdown', async () => {
    const user = userEvent.setup()
    vi.mocked(parseNotesPreviewViaRuntime).mockRejectedValueOnce(
      new Error('Synthetic internal diagnostics'),
    )
    render(<NoteMarkdownPreview markdown="Retained note" />)
    expect(await screen.findByRole('alert')).not.toHaveTextContent(
      'internal diagnostics',
    )
    await user.click(screen.getByRole('button', { name: 'Retry preview' }))
    expect(await screen.findByText('Retained note')).toBeVisible()
    expect(parseNotesPreviewViaRuntime).toHaveBeenLastCalledWith({
      surface: 'dashboard',
      markdown: 'Retained note',
    })
  })
})
