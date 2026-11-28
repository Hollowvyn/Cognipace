import Markdown, { type Components, type UrlTransform } from 'react-markdown'

const allowedElements = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'p',
  'strong',
  'em',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
  'pre',
  'code',
  'hr',
  'br',
  'img',
]

const noteUrl: UrlTransform = (value, attribute) => {
  if (attribute !== 'href' || !/^(?:https?:\/\/|mailto:)/i.test(value))
    return ''
  try {
    return new URL(value).href
  } catch {
    return ''
  }
}

const components: Components = {
  img: ({ alt }) => <span>{alt}</span>,
  a: ({ href, title, children }) =>
    href ? (
      <a
        className="rounded-sm underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        href={href}
        rel="noreferrer noopener"
        target="_blank"
        title={title}
      >
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
  pre: ({ children }) => (
    <pre
      className="max-w-full overflow-x-auto rounded-md border border-border bg-muted p-2 text-xs whitespace-pre focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      tabIndex={0}
    >
      {children}
    </pre>
  ),
}

export function NoteMarkdownPreview({ markdown }: { markdown: string }) {
  return (
    <div className="min-w-0 space-y-2 text-sm break-words [&_:is(h1,h2,h3,h4,h5,h6)]:font-semibold [&_h1]:text-lg [&_h2]:text-base [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5">
      <Markdown
        allowedElements={allowedElements}
        components={components}
        skipHtml
        urlTransform={noteUrl}
      >
        {markdown}
      </Markdown>
    </div>
  )
}
