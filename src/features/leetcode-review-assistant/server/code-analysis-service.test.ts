import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/ai', () => ({ generateJson: vi.fn() }))
import { generateJson } from '@/lib/ai'
import { aiErrorCodes, type AiProviderConfig } from '@/lib/ai/types'

import { codeFeedbackSchema } from '../domain/code-feedback-schema'
import {
  makeAnalysisRequest,
  makeValidFeedback,
} from '../testing/code-analysis-fixtures'
import { analyzeCode } from './code-analysis-service'

const config: AiProviderConfig = {
  provider: 'gemini',
  model: 'fixture-model',
  apiKey: 'fixture-secret',
}
const metadata = {
  provider: 'gemini' as const,
  model: 'fixture-model',
  durationMs: 10,
}

beforeEach(() => vi.mocked(generateJson).mockReset())

describe('analyzeCode', () => {
  it.each([
    { config, metadata, timeoutMs: 12345 },
    {
      config: {
        ...config,
        provider: 'openrouter' as const,
        model: 'openrouter/free',
      },
      metadata: {
        ...metadata,
        provider: 'openrouter' as const,
        model: 'openrouter/free',
        resolvedModel: 'test/served-model:free',
      },
      timeoutMs: 30000,
    },
  ])(
    'uses one bounded SDK generation and returns the consistent $config.provider report',
    async ({ config, metadata, timeoutMs }) => {
      const report = makeValidFeedback()
      vi.mocked(generateJson).mockResolvedValue({
        status: 'success',
        data: report,
        providerMetadata: metadata,
      })
      const request = makeAnalysisRequest()
      const signal = new AbortController().signal
      expect(await analyzeCode(request, config, signal, timeoutMs)).toEqual({
        status: 'success',
        data: report,
        providerMetadata: metadata,
      })
      expect(generateJson).toHaveBeenCalledTimes(1)
      expect(Object.keys(codeFeedbackSchema.shape)).toEqual([
        'version',
        'summary',
        'approach',
        'efficiency',
        'codeStyle',
      ])
      const call = vi.mocked(generateJson).mock.calls[0]?.[0]
      if (!call) throw new Error('Expected one SDK generation.')
      expect(call.prompt.system).toContain('leetcode-code-feedback-v1')
      expect(call.schema.parse(report)).toEqual(report)
      expect(call.structuredOutputRecovery?.retryInstructions).toContain(
        'Return one concise, complete assessment',
      )
      expect(call).toEqual({
        ...config,
        prompt: {
          system: call.prompt.system,
          user: JSON.stringify({
            problem: request.problem,
            submission: {
              status: request.submission.status,
              code: request.submission.code,
              language: request.submission.language,
              runtime: request.submission.runtime,
              passedTestCount: 50,
              totalTestCount: 50,
            },
          }),
        },
        schema: call.schema,
        signal,
        timeoutMs,
        maxOutputTokens: 8192,
        retryTransientErrors: true,
        structuredOutputRecovery: call.structuredOutputRecovery,
        collectMetrics: true,
      })
    },
  )

  it.each(aiErrorCodes)(
    'returns the controlled SDK error %s unchanged',
    async (code) => {
      const error = {
        status: 'error' as const,
        code,
        message: 'Controlled SDK message.',
        providerMetadata: metadata,
      }
      vi.mocked(generateJson).mockResolvedValue(error)
      expect(
        await analyzeCode(
          makeAnalysisRequest(),
          config,
          new AbortController().signal,
          30000,
        ),
      ).toEqual(error)
      expect(generateJson).toHaveBeenCalledTimes(1)
    },
  )
})

it.each([
  ['openrouter', 'openrouter/free', true],
  ['openrouter', 'vendor/model:free', true],
  ['openrouter', 'vendor/paid', true],
  ['gemini', 'vendor/model:free', true],
] as const)(
  'opts into bounded retries for %s/%s',
  async (provider, model, expected) => {
    vi.mocked(generateJson).mockResolvedValue({
      status: 'success',
      data: makeValidFeedback(),
      providerMetadata: metadata,
    })
    await analyzeCode(
      makeAnalysisRequest(),
      { ...config, provider, model },
      new AbortController().signal,
      60000,
    )
    expect(
      vi.mocked(generateJson).mock.calls[0]?.[0].retryTransientErrors,
    ).toBe(expected)
  },
)
