import { message as uiMessage } from '@/lib/i18n'
import { msgInvalidArchivePayload } from '@/lib/i18n/messages'
import { z } from 'zod'
import { notesPayloadSchema, type NotesPayload } from './notes-records'

const payloadEnvelopeSchema = z.strictObject({
  id: z.string(),
  kind: z.string(),
  byteLength: z.number().int().nonnegative(),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
  body: z.unknown(),
})

/** Verify the original v7 UTF-8 bytes before report schemas normalize fields. */
export async function verifyArchivePayload<Kind extends NotesPayload['kind']>(
  value: unknown,
  expectedId: string,
  expectedKind: Kind,
): Promise<Extract<NotesPayload, { kind: Kind }>> {
  const problem = () => new Error(uiMessage(msgInvalidArchivePayload))
  const parsed = payloadEnvelopeSchema.safeParse(value)
  if (
    !parsed.success ||
    parsed.data.id !== expectedId ||
    parsed.data.kind !== expectedKind
  )
    throw problem()
  const { body, byteLength, sha256 } = parsed.data
  let serialized: string | undefined
  try {
    serialized =
      expectedKind === 'submitted-code'
        ? typeof body === 'string'
          ? body
          : undefined
        : JSON.stringify(body)
  } catch {
    throw problem()
  }
  if (serialized === undefined) throw problem()
  const bytes = new TextEncoder().encode(serialized)
  if (bytes.byteLength !== byteLength) throw problem()
  const actual = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (byte) => byte.toString(16).padStart(2, '0'),
  ).join('')
  if (actual !== sha256) throw problem()
  const verified = notesPayloadSchema.safeParse(value)
  if (!verified.success || verified.data.kind !== expectedKind) throw problem()
  return verified.data as Extract<NotesPayload, { kind: Kind }>
}
