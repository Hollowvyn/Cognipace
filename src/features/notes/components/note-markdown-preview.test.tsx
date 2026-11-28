import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { NoteMarkdownPreview } from './note-markdown-preview'

describe('Notes Markdown preview', () => {
  it('renders headings, lists, links and literal inline and block code', () => {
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
    expect(container.querySelector('pre')).toHaveClass('overflow-x-auto')
  })

  it('keeps raw HTML, images and embedded media inert while retaining image alt text', () => {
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
    expect(screen.getByText('Diagram')).toBeVisible()
    expect(screen.getByText('<script>')).toBeVisible()
    expect(
      container.querySelector('img, iframe, video, script, [src], [srcset]'),
    ).toBeNull()
  })

  it('keeps absolute web and mail links clickable and disallowed schemes as text', () => {
    render(
      <NoteMarkdownPreview
        markdown={[
          '[Web](http://example.com)',
          '[Email](mailto:note@example.com)',
          '[Blocked script](javascript:void(0))',
          '[Blocked data](data:text/plain,note)',
          '[Blocked relative](/some-page)',
          '[Blocked protocol relative](//example.com)',
        ].join('\n\n')}
      />,
    )
    expect(screen.getAllByRole('link')).toHaveLength(2)
    const web = screen.getByRole('link', { name: 'Web' })
    expect(web).toHaveAttribute('href', 'http://example.com/')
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
})
