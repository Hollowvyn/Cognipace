import {
  maxNotePreviewDepth,
  maxNotePreviewOutputBytes,
  maxNotePreviewTokens,
  notePreviewLimitMessage,
  notePreviewTokenSchema,
  type NotePreviewToken,
} from '../api/notes-preview-contracts'

type PreviewRenderOptions = {
  signal?: AbortSignal
  yieldToMain?: () => Promise<void>
  minimumHeadingLevel?: 2 | 4
}

/** An isolated DOM escape hatch: only this effect-owned subtree is written. */
export async function renderNotePreview(
  root: HTMLElement,
  tokens: readonly unknown[],
  options: PreviewRenderOptions = {},
) {
  try {
    await renderTokens(root, tokens, options)
  } catch (error) {
    // Never clear a newer preview or touch a detached subtree after cancellation.
    if (!options.signal?.aborted && root.isConnected) root.replaceChildren()
    throw error
  }
}

async function renderTokens(
  root: HTMLElement,
  tokens: readonly unknown[],
  options: PreviewRenderOptions,
) {
  if (tokens.length > maxNotePreviewTokens)
    throw new Error(notePreviewLimitMessage)
  const parents: HTMLElement[] = [root]
  const encoder = new TextEncoder()
  let index = 0
  let outputBytes = 1
  const checkActive = () => {
    if (options.signal?.aborted || !root.isConnected)
      throw new DOMException('Preview was cancelled.', 'AbortError')
  }
  checkActive()
  while (index < tokens.length) {
    checkActive()
    let consumed = 0
    let textBytes = 0
    while (index < tokens.length && consumed < 128) {
      const token = notePreviewTokenSchema.parse(tokens[index])
      const tokenTextBytes =
        token.kind === 'text' ? encoder.encode(token.value).byteLength : 0
      if (consumed && textBytes + tokenTextBytes > 8192) break
      outputBytes += encoder.encode(JSON.stringify(token)).byteLength + 1
      if (outputBytes > maxNotePreviewOutputBytes)
        throw new Error(notePreviewLimitMessage)
      const parent = parents.at(-1)!
      if (token.kind === 'text')
        parent.append(root.ownerDocument.createTextNode(token.value))
      else if (token.kind === 'open') {
        if (parents.length > maxNotePreviewDepth)
          throw new Error(notePreviewLimitMessage)
        const element = previewElement(
          root.ownerDocument,
          token,
          options.minimumHeadingLevel ?? 2,
        )
        parent.append(element)
        parents.push(element)
      } else {
        if (parents.length === 1) throw new Error('Invalid preview structure.')
        parents.pop()
      }
      index += 1
      consumed += 1
      textBytes += tokenTextBytes
    }
    if (index < tokens.length) await (options.yieldToMain ?? yieldToMain)()
  }
  checkActive()
  if (parents.length !== 1) throw new Error('Invalid preview structure.')
}

function previewElement(
  document: Document,
  token: Extract<NotePreviewToken, { kind: 'open' }>,
  minimumHeadingLevel: 2 | 4,
) {
  const attributes = token.attributes ?? {}
  if (
    (attributes.href !== undefined && token.tag !== 'a') ||
    (attributes.start !== undefined && token.tag !== 'ol') ||
    (attributes.className !== undefined && token.tag !== 'code') ||
    (attributes.title !== undefined &&
      token.tag !== 'a' &&
      token.tag !== 'span')
  )
    throw new Error('Invalid preview attributes.')
  if (token.tag === 'a') {
    const href = attributes.href
    if (!href || !/^(?:https:\/\/|mailto:)/i.test(href))
      throw new Error('Invalid preview link.')
    const url = new URL(href)
    if (url.protocol !== 'https:' && url.protocol !== 'mailto:')
      throw new Error('Invalid preview link.')
  }
  if (attributes.className && !/^language-[^\s]+$/.test(attributes.className))
    throw new Error('Invalid preview code language.')
  // Authored headings remain unchanged in stored Markdown/parser tokens.
  // Render them below the owning page or Notes panel heading.
  const tag = /^h[1-6]$/.test(token.tag)
    ? `h${Math.min(6, Number(token.tag[1]) + minimumHeadingLevel - 1)}`
    : token.tag
  const element = document.createElement(tag)
  if (
    ['p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'th', 'td'].includes(
      token.tag,
    )
  ) {
    element.dir = 'auto'
  }
  if (attributes.href) {
    element.setAttribute('href', attributes.href)
    element.setAttribute('rel', 'noreferrer noopener')
    element.setAttribute('target', '_blank')
    element.className =
      'rounded-sm underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
  }
  if (attributes.title !== undefined) element.title = attributes.title
  if (attributes.start !== undefined)
    element.setAttribute('start', String(attributes.start))
  if (attributes.className) element.className = attributes.className
  if (token.tag === 'pre') {
    element.dir = 'ltr'
    element.tabIndex = 0
    element.className =
      'max-w-full overflow-x-auto rounded-md border border-border bg-muted p-2 text-base whitespace-pre focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
  }
  return element
}

async function yieldToMain() {
  const scheduler = (
    globalThis as typeof globalThis & {
      scheduler?: { yield?: () => Promise<void> }
    }
  ).scheduler
  if (scheduler?.yield) await scheduler.yield()
  else await new Promise<void>((resolve) => setTimeout(resolve, 0))
}
