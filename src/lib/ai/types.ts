import type { ZodType } from 'zod'

import type { AiGenerationMetrics } from './metrics'

export const aiProviderIds = [
  'openai',
  'anthropic',
  'gemini',
  'openrouter',
] as const
export type AiProviderId = (typeof aiProviderIds)[number]

export const aiErrorCodes = [
  'not-configured',
  'auth',
  'permission',
  'bad-request',
  'model-unavailable',
  'billing',
  'rate-limit',
  'network',
  'timeout',
  'cancelled',
  'refused',
  'invalid-output',
  'unknown',
] as const
export type AiErrorCode = (typeof aiErrorCodes)[number]

export type AiProviderConfig = {
  provider: AiProviderId
  model: string
  apiKey: string
}
export type AiPrompt = { system: string; user: string }
export type AiGenerateJsonRequest<T> = AiProviderConfig & {
  prompt: AiPrompt
  schema: ZodType<T>
  /** Omitted by default so models can use their supported sampling settings. */
  temperature?: number
  /** Default 30,000; bounds preparation, transport, body reading and validation. */
  timeoutMs?: number
  /** One transient retry for any provider/model; disabled by default. */
  retryTransientErrors?: boolean
  /** Accept one JSON fence and use the shared retry slot to request corrected output. */
  structuredOutputRecovery?: { retryInstructions: string }
  /** Safe numeric measurements; omitted unless explicitly requested. */
  collectMetrics?: boolean
  signal?: AbortSignal
  /** Default 2,048; must be a positive integer no greater than 8,192. */
  maxOutputTokens?: number
}
export type AiProviderMetadata = {
  provider: AiProviderId
  model: string
  resolvedModel?: string
  /** Whole operation duration, including preparation and validation. */
  durationMs: number
  metrics?: AiGenerationMetrics
}
export type AiGenerateJsonResult<T> =
  | { status: 'success'; data: T; providerMetadata: AiProviderMetadata }
  | {
      status: 'error'
      code: AiErrorCode
      message: string
      providerMetadata: Pick<
        AiProviderMetadata,
        'provider' | 'model' | 'durationMs' | 'metrics'
      >
    }
