import { message as uiMessage } from '@/lib/i18n'
import { msgThisNoteIsTooLargeOrDeeplyNestedFor } from '@/lib/i18n/messages'
import { z } from 'zod'

export const maxNotePreviewInputBytes = 1024 * 1024
export const maxNotePreviewOutputBytes = 4 * 1024 * 1024
export const maxNotePreviewTokens = 100_000
export const maxNotePreviewDepth = 64
export const maxNotePreviewAttributeBytes = 2048
export const notePreviewLimitMessage = uiMessage(
  msgThisNoteIsTooLargeOrDeeplyNestedFor,
)

export const notePreviewTagSchema = z.enum([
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
  'span',
])

const previewAttribute = z
  .string()
  .max(maxNotePreviewAttributeBytes)
  .refine(
    (value) =>
      new TextEncoder().encode(value).byteLength <=
      maxNotePreviewAttributeBytes,
    notePreviewLimitMessage,
  )

export const notePreviewTokenSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('text'), value: z.string().max(1024) }),
  z.strictObject({
    kind: z.literal('open'),
    tag: notePreviewTagSchema,
    attributes: z
      .strictObject({
        href: previewAttribute.optional(),
        title: previewAttribute.optional(),
        start: z.number().int().optional(),
        className: z.string().max(128).optional(),
      })
      .optional(),
  }),
  z.strictObject({ kind: z.literal('close') }),
])
export type NotePreviewToken = z.infer<typeof notePreviewTokenSchema>

export const notesPreviewRequestSchema = z.strictObject({
  surface: z.enum(['dashboard', 'content-script']),
  markdown: z
    .string()
    .max(maxNotePreviewInputBytes)
    .refine(
      (value) =>
        new TextEncoder().encode(value).byteLength <= maxNotePreviewInputBytes,
      notePreviewLimitMessage,
    ),
})

// Each token is structurally validated in the bounded renderer batch. Validating
// a large recursive tree in the UI would itself create a long synchronous task.
export const notesPreviewResultSchema = z.strictObject({
  tokens: z.array(z.unknown()).max(maxNotePreviewTokens),
})
export type NotesPreviewRequest = z.infer<typeof notesPreviewRequestSchema>
export type NotesPreviewResult = z.infer<typeof notesPreviewResultSchema>
