import { message as uiMessage } from '@/lib/i18n'
import { msgInsecureHTTP } from '@/lib/i18n/messages'
import type { Element, RootContent } from 'hast'
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import {
  maxNotePreviewDepth,
  maxNotePreviewInputBytes,
  maxNotePreviewOutputBytes,
  maxNotePreviewTokens,
  notePreviewLimitMessage,
  notePreviewTagSchema,
  notePreviewTokenSchema,
  type NotePreviewToken,
} from '../api/notes-preview-contracts'

// The module is only consumed by the trusted background handler. Parse the
// complete document so references and fenced blocks keep CommonMark semantics.
const createProcessor = () => unified().use(remarkParse).use(remarkRehype)
let processor: ReturnType<typeof createProcessor> | undefined

export function parseNoteMarkdown(markdown: string): {
  tokens: NotePreviewToken[]
} {
  if (
    markdown.length > maxNotePreviewInputBytes ||
    new TextEncoder().encode(markdown).byteLength > maxNotePreviewInputBytes
  )
    throw new Error(notePreviewLimitMessage)
  const configured = (processor ??= createProcessor())
  const tree = configured.runSync(configured.parse(markdown))
  const tokens: NotePreviewToken[] = []
  function add(token: NotePreviewToken) {
    if (
      tokens.length >= maxNotePreviewTokens ||
      !notePreviewTokenSchema.safeParse(token).success
    )
      throw new Error(notePreviewLimitMessage)
    tokens.push(token)
  }
  function addText(value: string) {
    let chunk = ''
    for (const point of value) {
      if (chunk.length + point.length > 1024) {
        add({ kind: 'text', value: chunk })
        chunk = ''
      }
      chunk += point
    }
    if (chunk) add({ kind: 'text', value: chunk })
  }
  function visit(node: RootContent, depth: number) {
    if (depth > maxNotePreviewDepth) throw new Error(notePreviewLimitMessage)
    if (node.type === 'text') return addText(node.value)
    if (node.type !== 'element') return
    if (node.tagName === 'img') {
      addText(
        typeof node.properties.alt === 'string' ? node.properties.alt : '',
      )
      return
    }
    const parsedTag = notePreviewTagSchema.safeParse(node.tagName)
    if (!parsedTag.success) {
      for (const child of node.children) visit(child, depth + 1)
      return
    }
    let tag = parsedTag.data
    const attributes: NonNullable<
      Extract<NotePreviewToken, { kind: 'open' }>['attributes']
    > = {}
    if (typeof node.properties.title === 'string')
      attributes.title = node.properties.title
    if (tag === 'ol' && typeof node.properties.start === 'number')
      attributes.start = node.properties.start
    if (tag === 'code' && Array.isArray(node.properties.className))
      attributes.className = node.properties.className
        .filter((value) => typeof value === 'string')
        .join(' ')
    let fallback: string | null = null
    let insecureDestination: string | null = null
    if (tag === 'a') {
      const href = allowedNoteHref(node.properties.href)
      if (!href || href.startsWith('http:')) {
        tag = 'span'
        if (href) insecureDestination = href
      } else attributes.href = href
      if (href && !readableLabel(node).trim()) fallback = href
    }
    add({
      kind: 'open',
      tag,
      ...(Object.keys(attributes).length ? { attributes } : {}),
    })
    if (fallback !== null) addText(fallback)
    else for (const child of node.children) visit(child, depth + 1)
    if (insecureDestination)
      addText(
        uiMessage(msgInsecureHTTP, {
          insecureDestination: insecureDestination,
        }),
      )
    add({ kind: 'close' })
  }
  for (const child of tree.children) visit(child, 1)
  if (
    new TextEncoder().encode(JSON.stringify(tokens)).byteLength >
    maxNotePreviewOutputBytes
  )
    throw new Error(notePreviewLimitMessage)
  return { tokens }
}

function allowedNoteHref(value: unknown) {
  if (typeof value !== 'string' || !/^(?:https?:\/\/|mailto:)/i.test(value))
    return null
  try {
    return new URL(value).href
  } catch {
    return null
  }
}

function readableLabel(node: Element) {
  const stack: RootContent[] = [...node.children].reverse()
  let text = ''
  while (stack.length) {
    const child = stack.pop()!
    if (child.type === 'text') text += child.value
    else if (child.type === 'element') {
      if (child.tagName === 'img' && typeof child.properties.alt === 'string')
        text += child.properties.alt
      stack.push(...[...child.children].reverse())
    }
  }
  return text
}
