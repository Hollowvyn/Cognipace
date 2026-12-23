import { message as uiMessage } from '@/lib/i18n'
import { msgMarkdownPreviewTimedOut } from '@/lib/i18n/messages'
import { sendMessage } from '@/extension/runtime-client'
import {
  maxNotePreviewInputBytes,
  notePreviewLimitMessage,
  notesPreviewRequestSchema,
  notesPreviewResultSchema,
  type NotesPreviewRequest,
} from './notes-preview-contracts'

export async function parseNotesPreviewViaRuntime(input: NotesPreviewRequest) {
  if (
    input.markdown.length > maxNotePreviewInputBytes ||
    new TextEncoder().encode(input.markdown).byteLength >
      maxNotePreviewInputBytes
  )
    throw new Error(notePreviewLimitMessage)
  const request = notesPreviewRequestSchema.parse(input)
  let timer: ReturnType<typeof setTimeout> | undefined
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(uiMessage(msgMarkdownPreviewTimedOut))),
      10_000,
    )
  })
  try {
    return notesPreviewResultSchema.parse(
      await Promise.race([
        sendMessage('notes.parsePreview', request),
        deadline,
      ]),
    )
  } finally {
    clearTimeout(timer)
  }
}
