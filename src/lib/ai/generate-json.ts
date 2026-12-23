import {
  msgProviderDeniedPermissions,
  msgProviderBlockedRequest,
} from '@/lib/i18n/messages'
import { message as uiMessage } from '@/lib/i18n'
import {
  msgCheckYourOpenRouterBalanceOrKeySpendingLimitOr,
  msgSaveAProviderModelAndAPIKeyBeforeTesting,
  msgTheAIRequestFailedTryAgain,
  msgTheAIRequestTimedOutTryAgain,
  msgTheAIRequestWasCancelled,
  msgTheModelEndedBeforeFinishingTheAssessmentRetryOr,
  msgTheModelIsUnavailableForThisAPIKeyChoose,
  msgTheModelReturnedAnAssessmentThatFailedValidationChecks,
  msgTheModelReturnedAnUnreadableAssessmentRetryOrChoose,
  msgTheProviderCouldNotBeReachedCheckTheConnection,
  msgTheProviderDidNotReturnTheRequiredStructuredOutput,
  msgTheProviderQuotaOrRateLimitWasReachedCheck,
  msgTheProviderRejectedTheAPIKeyReplaceItAnd,
  msgTheProviderRejectedTheRequestCheckTheModelAnd,
  msgTheSelectedOpenRouterModelMayBeUnavailableOrExcluded,
} from '@/lib/i18n/messages'
import { createAnthropic } from '@ai-sdk/anthropic'
import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { createOpenAI } from '@ai-sdk/openai'
import { createOpenRouter } from '@openrouter/ai-sdk-provider'
import {
  APICallError,
  EmptyResponseBodyError,
  InvalidResponseDataError,
  JSONParseError,
  NoContentGeneratedError,
  NoObjectGeneratedError,
  NoOutputGeneratedError,
  NoSuchModelError,
  Output,
  TypeValidationError,
  generateText,
} from 'ai'

import {
  projectAiMetrics,
  projectAiUsage,
  type AiGenerationMetrics,
} from './metrics'
import { AiDeadlineError, withAiDeadline } from './operation'
import type {
  AiErrorCode,
  AiGenerateJsonRequest,
  AiGenerateJsonResult,
  AiProviderId,
} from './types'

// This module owns every SDK call. Provider warnings can contain arbitrary data.
globalThis.AI_SDK_LOG_WARNINGS = false

const endpoints = {
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta',
  openrouter: 'https://openrouter.ai/api/v1',
} as const
const messages: Record<AiErrorCode, string> = {
  'not-configured': uiMessage(msgSaveAProviderModelAndAPIKeyBeforeTesting),
  billing: uiMessage(msgCheckYourOpenRouterBalanceOrKeySpendingLimitOr),
  auth: uiMessage(msgTheProviderRejectedTheAPIKeyReplaceItAnd),
  permission: uiMessage(msgProviderDeniedPermissions),
  'bad-request': uiMessage(msgTheProviderRejectedTheRequestCheckTheModelAnd),
  'model-unavailable': uiMessage(msgTheModelIsUnavailableForThisAPIKeyChoose),
  'rate-limit': uiMessage(msgTheProviderQuotaOrRateLimitWasReachedCheck),
  network: uiMessage(msgTheProviderCouldNotBeReachedCheckTheConnection),
  timeout: uiMessage(msgTheAIRequestTimedOutTryAgain),
  cancelled: uiMessage(msgTheAIRequestWasCancelled),
  refused: uiMessage(msgProviderBlockedRequest),
  'invalid-output': uiMessage(
    msgTheProviderDidNotReturnTheRequiredStructuredOutput,
  ),
  unknown: uiMessage(msgTheAIRequestFailedTryAgain),
}

const openRouterModelUnavailableMessage = uiMessage(
  msgTheSelectedOpenRouterModelMayBeUnavailableOrExcluded,
)

const outputIssueMessages = {
  truncated: uiMessage(msgTheModelEndedBeforeFinishingTheAssessmentRetryOr),
  unreadable: uiMessage(msgTheModelReturnedAnUnreadableAssessmentRetryOrChoose),
  'invalid-report': uiMessage(
    msgTheModelReturnedAnAssessmentThatFailedValidationChecks,
  ),
} as const

type StructuredOutputIssue = keyof typeof outputIssueMessages

class ControlledAiError extends Error {
  constructor(
    readonly code: AiErrorCode,
    readonly outputIssue?: StructuredOutputIssue,
  ) {
    super(messages[code])
  }
}

function structuredOutputIssue(
  error: unknown,
): StructuredOutputIssue | undefined {
  if (error instanceof ControlledAiError) return error.outputIssue
  if (!NoObjectGeneratedError.isInstance(error)) return undefined
  if (error.finishReason === 'length') return 'truncated'
  if (error.finishReason !== 'stop') return undefined
  if (JSONParseError.isInstance(error.cause)) return 'unreadable'
  if (TypeValidationError.isInstance(error.cause)) return 'invalid-report'
}

function unwrapJsonFence(text: string): string {
  const fenced = /^```(?:json)?[ \t]*\r?\n([\s\S]*?)\r?\n[ \t]*```$/i.exec(
    text.trim(),
  )
  return fenced?.[1] ?? text
}

export async function generateJson<T>(
  request: AiGenerateJsonRequest<T>,
): Promise<AiGenerateJsonResult<T>> {
  const startedAt = Date.now()
  const metrics: AiGenerationMetrics = { attemptCount: 0, requestBodyBytes: 0 }
  let preparationEndedAt: number | undefined
  let generationStartedAt: number | undefined
  let generationMs = 0
  let validationMs = 0
  let validationStartedAt: number | undefined
  const metadata = () => ({
    provider: request.provider,
    model: request.model,
    durationMs: Math.max(0, Date.now() - startedAt),
    ...(request.collectMetrics === true
      ? {
          metrics: projectAiMetrics({
            ...metrics,
            preparationMs: Math.max(
              0,
              (preparationEndedAt ?? Date.now()) - startedAt,
            ),
            ...(preparationEndedAt === undefined
              ? {}
              : {
                  generationMs: Math.max(
                    0,
                    generationMs +
                      (generationStartedAt === undefined
                        ? 0
                        : Date.now() - generationStartedAt) -
                      validationMs -
                      (validationStartedAt === undefined
                        ? 0
                        : Date.now() - validationStartedAt),
                  ),
                  validationMs:
                    validationMs +
                    (validationStartedAt === undefined
                      ? 0
                      : Math.max(0, Date.now() - validationStartedAt)),
                }),
          }),
        }
      : {}),
  })
  let preparingSchema = false
  let transportStatus: number | undefined
  let retryAfter: string | null = null
  const deadlineMs = request.timeoutMs ?? 30_000
  const recovery = request.structuredOutputRecovery
  const collectMetrics = request.collectMetrics === true
  try {
    return await withAiDeadline(
      {
        timeoutMs: deadlineMs,
        ...(request.signal ? { signal: request.signal } : {}),
      },
      async (signal) => {
        const endpoint = endpoints[request.provider]
        if (!endpoint) throw new ControlledAiError('bad-request')
        if (!request.apiKey.trim() || !request.model.trim())
          throw new ControlledAiError('not-configured')
        const maxOutputTokens = request.maxOutputTokens ?? 2048
        if (
          !Number.isInteger(maxOutputTokens) ||
          maxOutputTokens < 1 ||
          maxOutputTokens > 8192 ||
          (request.temperature !== undefined &&
            (!Number.isFinite(request.temperature) ||
              request.temperature < 0 ||
              request.temperature > 2))
        ) {
          throw new ControlledAiError('bad-request')
        }
        preparingSchema = true
        const originalOutput = Output.object({ schema: request.schema })
        const output: typeof originalOutput =
          collectMetrics || recovery
            ? {
                ...originalOutput,
                parseCompleteOutput: async (value, context) => {
                  if (collectMetrics) validationStartedAt = Date.now()
                  try {
                    return await originalOutput.parseCompleteOutput(
                      recovery ? { text: unwrapJsonFence(value.text) } : value,
                      context,
                    )
                  } finally {
                    if (validationStartedAt !== undefined) {
                      validationMs += Math.max(
                        0,
                        Date.now() - validationStartedAt,
                      )
                      validationStartedAt = undefined
                    }
                  }
                },
              }
            : originalOutput
        await output.responseFormat
        preparingSchema = false
        preparationEndedAt = Date.now()
        signal.throwIfAborted()
        const providerFetch: typeof fetch = async (input, init) => {
          signal.throwIfAborted()
          if (collectMetrics && typeof init?.body === 'string')
            metrics.requestBodyBytes =
              (metrics.requestBodyBytes ?? 0) +
              new TextEncoder().encode(init.body).length
          try {
            const response = await fetch(input, { ...init, redirect: 'error' })
            transportStatus = response.status
            retryAfter = response.headers.get('retry-after')
            return response
          } catch (error) {
            if (error instanceof TypeError)
              throw new ControlledAiError('network')
            throw error
          }
        }
        const model = createModel(request, providerFetch)
        let system = request.prompt.system
        for (let attempt = 0; ; attempt++) {
          transportStatus = undefined
          retryAfter = null
          try {
            if (collectMetrics)
              metrics.attemptCount = (metrics.attemptCount ?? 0) + 1
            generationStartedAt = Date.now()
            const result = await generateText({
              model,
              output,
              system,
              prompt: request.prompt.user,
              maxOutputTokens,
              maxRetries: 0,
              abortSignal: signal,
              ...(request.temperature === undefined
                ? {}
                : { temperature: request.temperature }),
              telemetry: {
                isEnabled: false,
                recordInputs: false,
                recordOutputs: false,
              },
              ...(request.provider === 'openai'
                ? { providerOptions: { openai: { store: false } } }
                : {}),
            })
            generationMs += Math.max(0, Date.now() - generationStartedAt)
            generationStartedAt = undefined
            signal.throwIfAborted()
            if (result.finishReason === 'content-filter')
              throw new ControlledAiError('refused')
            if (result.finishReason === 'length')
              throw new ControlledAiError('invalid-output', 'truncated')
            const data = result.output
            const resolvedModel =
              request.provider === 'openrouter'
                ? validResolvedModel(result.response.modelId, request.model)
                : undefined
            if (collectMetrics) {
              Object.assign(metrics, projectAiUsage(result.usage))
              metrics.outputJsonBytes = new TextEncoder().encode(
                JSON.stringify(data),
              ).length
            }
            return {
              status: 'success' as const,
              data,
              providerMetadata: {
                ...metadata(),
                ...(resolvedModel === undefined ? {} : { resolvedModel }),
              },
            }
          } catch (error) {
            if (generationStartedAt !== undefined) {
              generationMs += Math.max(0, Date.now() - generationStartedAt)
              generationStartedAt = undefined
            }
            signal.throwIfAborted()
            if (attempt !== 0) throw error
            const remainingMs = deadlineMs - (Date.now() - startedAt)
            if (recovery && structuredOutputIssue(error) && remainingMs > 0) {
              system = `${request.prompt.system}\n\n${recovery.retryInstructions}`
              continue
            }
            const delayMs = retryDelayMs(retryAfter)
            if (
              request.retryTransientErrors !== true ||
              !isTransientError(error, request.provider, transportStatus) ||
              delayMs >= remainingMs
            )
              throw error
            await waitForRetry(delayMs, signal)
          }
        }
      },
    )
  } catch (error) {
    const code =
      preparingSchema && !(error instanceof AiDeadlineError)
        ? 'invalid-output'
        : normalizeError(error, request.provider, transportStatus)
    const outputIssue = recovery ? structuredOutputIssue(error) : undefined
    return {
      status: 'error',
      code,
      message: outputIssue
        ? outputIssueMessages[outputIssue]
        : request.provider === 'openrouter' && code === 'model-unavailable'
          ? openRouterModelUnavailableMessage
          : messages[code],
      providerMetadata: metadata(),
    }
  }
}

function createModel(
  request: AiGenerateJsonRequest<unknown>,
  providerFetch: typeof fetch,
) {
  switch (request.provider) {
    case 'openai':
      return createOpenAI({
        apiKey: request.apiKey,
        baseURL: endpoints.openai,
        fetch: providerFetch,
      }).responses(request.model)
    case 'anthropic':
      return createAnthropic({
        apiKey: request.apiKey,
        baseURL: endpoints.anthropic,
        headers: { 'anthropic-dangerous-direct-browser-access': 'true' },
        fetch: providerFetch,
      }).languageModel(request.model)
    case 'gemini':
      return createGoogleGenerativeAI({
        apiKey: request.apiKey,
        baseURL: endpoints.gemini,
        fetch: providerFetch,
      }).languageModel(request.model)
    case 'openrouter':
      return createOpenRouter({
        apiKey: request.apiKey,
        baseURL: endpoints.openrouter,
        fetch: providerFetch,
        compatibility: 'strict',
      }).chat(request.model, {
        structuredOutputs: { strict: true },
        provider: { require_parameters: true },
      })
  }
}

function validResolvedModel(
  value: unknown,
  requestedModel: string,
): string | undefined {
  if (
    typeof value !== 'string' ||
    !value.trim() ||
    value.length > 120 ||
    value.trim() === requestedModel ||
    value.trim() === 'openrouter/free' ||
    value.trim() === 'openrouter/auto'
  )
    return undefined
  return value
}

function normalizeError(
  error: unknown,
  provider: AiProviderId,
  transportStatus?: number,
): AiErrorCode {
  if (error instanceof ControlledAiError || error instanceof AiDeadlineError)
    return error.code
  if (NoObjectGeneratedError.isInstance(error))
    return error.finishReason === 'content-filter'
      ? 'refused'
      : 'invalid-output'
  if (NoSuchModelError.isInstance(error)) return 'model-unavailable'
  if (APICallError.isInstance(error)) {
    const status = transportStatus ?? error.statusCode
    if (provider === 'openrouter') {
      const code = normalizeOpenRouterError(error.data, status)
      if (code !== undefined) return code
      if (status === 402) return 'billing'
    }
    const tags =
      provider === 'openrouter' ? [] : providerErrorTags(error.data, provider)
    if (
      tags.includes('API_KEY_INVALID') ||
      tags.includes('invalid_api_key') ||
      tags.includes('authentication_error') ||
      tags.includes('UNAUTHENTICATED')
    )
      return 'auth'
    if (tags.includes('PERMISSION_DENIED') || tags.includes('permission_error'))
      return 'permission'
    if (
      tags.includes('model_not_found') ||
      tags.includes('NOT_FOUND') ||
      tags.includes('not_found_error')
    )
      return 'model-unavailable'
    if (
      tags.includes('RESOURCE_EXHAUSTED') ||
      tags.includes('insufficient_quota')
    )
      return 'rate-limit'
    if (isProviderRefusal(error.cause, provider)) return 'refused'
    if (status === 401) return 'auth'
    if (status === 403) return 'permission'
    if (status === 404) return 'model-unavailable'
    if (status === 429) return 'rate-limit'
    if (status === 400 || status === 422) return 'bad-request'
    if (
      status === 408 ||
      (status !== undefined && status >= 500) ||
      (status === undefined && error.isRetryable)
    )
      return 'network'
    if (status !== undefined && status >= 200 && status < 300)
      return 'invalid-output'
    return 'unknown'
  }
  if (isProviderRefusal(error, provider)) return 'refused'
  if (
    EmptyResponseBodyError.isInstance(error) ||
    NoContentGeneratedError.isInstance(error) ||
    NoOutputGeneratedError.isInstance(error) ||
    InvalidResponseDataError.isInstance(error) ||
    TypeValidationError.isInstance(error) ||
    JSONParseError.isInstance(error)
  )
    return 'invalid-output'
  // Fetch TypeErrors are wrapped by the SDK as APICallError. A direct TypeError
  // indicates the adapter could not interpret an otherwise parsed envelope.
  if (error instanceof TypeError) return 'invalid-output'
  return 'unknown'
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : undefined
}

const openRouterMachineErrorCodes = new Map<string, AiErrorCode>([
  ['authentication', 'auth'],
  ['permission_denied', 'permission'],
  ['payment_required', 'billing'],
  ['not_found', 'model-unavailable'],
  ['rate_limit_exceeded', 'rate-limit'],
  ['provider_overloaded', 'network'],
  ['provider_unavailable', 'network'],
  ['context_length_exceeded', 'bad-request'],
  ['max_tokens_exceeded', 'invalid-output'],
  ['token_limit_exceeded', 'bad-request'],
  ['string_too_long', 'bad-request'],
  ['invalid_request', 'bad-request'],
  ['invalid_prompt', 'bad-request'],
  ['precondition_failed', 'bad-request'],
  ['payload_too_large', 'bad-request'],
  ['unprocessable', 'bad-request'],
  ['content_policy_violation', 'refused'],
  ['refusal', 'refused'],
  ['server', 'network'],
  ['timeout', 'timeout'],
])

const openRouterEmbeddedStatusCodes = new Map<number, AiErrorCode>([
  [400, 'bad-request'],
  [401, 'auth'],
  [402, 'billing'],
  [403, 'permission'],
  [404, 'model-unavailable'],
  [408, 'network'],
  [422, 'bad-request'],
  [429, 'rate-limit'],
  [500, 'network'],
  [502, 'network'],
  [503, 'network'],
  [504, 'network'],
])

/** Read only numeric machine codes and allowlisted metadata; never raw text. */
function normalizeOpenRouterError(
  data: unknown,
  transportStatus: number | undefined,
): AiErrorCode | undefined {
  const record = asRecord(data)
  const error = asRecord(record?.error) ?? record
  const tag = asRecord(error?.metadata)?.error_type
  if (typeof tag === 'string') {
    const code = openRouterMachineErrorCodes.get(tag)
    if (code !== undefined) return code
  }
  if (
    transportStatus === undefined ||
    transportStatus < 200 ||
    transportStatus >= 300
  )
    return undefined
  const embeddedStatus = error?.code
  return typeof embeddedStatus === 'number' && Number.isInteger(embeddedStatus)
    ? openRouterEmbeddedStatusCodes.get(embeddedStatus)
    : undefined
}

/** Read only allowlisted machine tags; never inspect or copy provider messages. */
function providerErrorTags(data: unknown, provider: AiProviderId): string[] {
  const error = asRecord(asRecord(data)?.error)
  const tags: string[] = []
  for (const field of ['code', 'type', 'status']) {
    const value = error?.[field]
    if (typeof value === 'string') tags.push(value)
  }
  if (provider === 'gemini' && Array.isArray(error?.details)) {
    for (const detail of error.details) {
      const info = asRecord(detail)
      if (
        info?.['@type'] === 'type.googleapis.com/google.rpc.ErrorInfo' &&
        info.domain === 'googleapis.com' &&
        info.reason === 'API_KEY_INVALID'
      )
        tags.push('API_KEY_INVALID')
    }
  }
  return tags
}

function isProviderRefusal(error: unknown, provider: AiProviderId): boolean {
  // OpenAI's adapter rejects the native refusal content during envelope validation.
  // Only its known transport validation value is inspected, never arbitrary output.
  if (provider !== 'openai' || !TypeValidationError.isInstance(error))
    return false
  const output = asRecord(error.value)?.output
  return (
    Array.isArray(output) &&
    output.some((item) => {
      const message = asRecord(item)
      return (
        message?.type === 'message' &&
        Array.isArray(message.content) &&
        message.content.some((part) => asRecord(part)?.type === 'refusal')
      )
    })
  )
}

function isTransientError(
  error: unknown,
  provider: AiProviderId,
  status?: number,
): boolean {
  if (!APICallError.isInstance(error)) return false
  if (normalizeError(error, provider, status) !== 'network') return false
  // An HTTP auth/quota/billing failure cannot be overridden by embedded metadata.
  if (
    status !== undefined &&
    status >= 400 &&
    ![502, 503, 504].includes(status)
  )
    return false
  if (status !== undefined && [502, 503, 504].includes(status)) return true
  if (provider !== 'openrouter') return false
  const record = asRecord(error.data)
  const body = asRecord(record?.error) ?? record
  const tag = asRecord(body?.metadata)?.error_type
  return tag === 'provider_unavailable' || tag === 'provider_overloaded'
}

function retryDelayMs(header: string | null): number {
  if (header === null || !header.trim()) return 1000
  const seconds = Number(header)
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000
  const date = Date.parse(header)
  return Number.isFinite(date) ? Math.max(0, date - Date.now()) : 1000
}

function waitForRetry(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const cleanup = () => signal.removeEventListener('abort', onAbort)
    const onAbort = () => {
      clearTimeout(timer)
      cleanup()
      reject(
        signal.reason instanceof Error
          ? signal.reason
          : new AiDeadlineError('cancelled'),
      )
    }
    const timer = setTimeout(() => {
      cleanup()
      resolve()
    }, delayMs)
    signal.addEventListener('abort', onAbort, { once: true })
  })
}
