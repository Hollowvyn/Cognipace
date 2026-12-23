import { message as uiMessage } from '@/lib/i18n'
import { msgRequired } from '@/lib/i18n/messages'
import { z } from 'zod'

import { genAiProviderIds } from './genai-types'

export const aiProviderSecretSchema = z
  .object({
    apiKey: z.string().min(1, uiMessage(msgRequired)),
  })
  .strict()

export type AiProviderSecret = z.infer<typeof aiProviderSecretSchema>

export const aiProviderSecretPresenceSchema = z.strictObject({
  openai: z.boolean(),
  anthropic: z.boolean(),
  gemini: z.boolean(),
  openrouter: z.boolean(),
})

export type AiProviderSecretPresence = z.infer<
  typeof aiProviderSecretPresenceSchema
>

export function makeEmptyAiProviderSecretPresence(): AiProviderSecretPresence {
  return Object.fromEntries(
    genAiProviderIds.map((id) => [id, false]),
  ) as AiProviderSecretPresence
}
