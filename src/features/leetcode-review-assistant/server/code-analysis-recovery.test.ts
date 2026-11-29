import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  makeAnthropicSuccessResponse,
  makeGeminiSuccessResponse,
  makeOpenAiSuccessResponse,
  makeOpenRouterSuccessResponse,
  makeProviderErrorResponse,
} from '@/features/genai/testing/genai-fixtures'

import { groupAnagramsAnalysisRequest } from '../testing/code-analysis-evaluation-fixtures'
import { makeValidFeedback } from '../testing/code-analysis-fixtures'
import { analyzeCode } from './code-analysis-service'

const groupFeedback = makeValidFeedback({
  summary: 'Sorting each word gives all its anagrams the same group key.',
  approach: {
    score: 5,
    rationale:
      'Anagrams have the same multiset of letters, including an empty multiset.',
    confidence: 'high',
    strategyAssessment: 'appropriate',
    current: ['Sorted keys in a hash map'],
    suggested: ['Keep the sorted-key map'],
    keyIdea: 'Sort each word to give every permutation the same key.',
    consider: null,
  },
  efficiency: {
    score: 4,
    rationale:
      'The map avoids comparing every pair, and sorting dominates key creation.',
    confidence: 'high',
    current: {
      time: 'O(n k log k) expected',
      space: 'O(n k) auxiliary',
      assumptions: [
        'n words of maximum length k, expected constant-time map operations after hashing.',
      ],
    },
    suggested: null,
    timeComparison: 'unknown',
    spaceComparison: 'unknown',
    suggestions: [],
  },
  codeStyle: {
    score: 5,
    rationale: 'Clear names and getOrPut make the grouping intent direct.',
    confidence: 'high',
    readability: 'Excellent',
    structure: 'Excellent',
    suggestions: [],
  },
})
const router = { provider: 'openrouter', model: 'openrouter/free' } as const
const providers = [
  {
    provider: 'openai',
    model: 'gpt-4.1-mini',
    fixture: makeOpenAiSuccessResponse,
  },
  {
    provider: 'anthropic',
    model: 'claude-sonnet-4-5-20250929',
    fixture: makeAnthropicSuccessResponse,
  },
  {
    provider: 'gemini',
    model: 'gemini-3.5-flash-lite',
    fixture: makeGeminiSuccessResponse,
  },
  { ...router, fixture: makeOpenRouterSuccessResponse },
] as const

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function assess(
  config: Pick<(typeof providers)[number], 'provider' | 'model'> = router,
  signal = new AbortController().signal,
  timeoutMs = 60_000,
) {
  return analyzeCode(
    groupAnagramsAnalysisRequest,
    { ...config, apiKey: 'fixture-key' },
    signal,
    timeoutMs,
  )
}

async function routerReply(text: string, reason = 'stop') {
  const body = (await makeOpenRouterSuccessResponse(groupFeedback).json()) as {
    choices: [{ message: { content: string }; finish_reason: string }]
  }
  body.choices[0].message.content = text
  body.choices[0].finish_reason = reason
  return Response.json(body)
}

function routerRequest(init: RequestInit | undefined) {
  if (typeof init?.body !== 'string') throw new Error('Expected a JSON body.')

  return JSON.parse(init.body) as {
    model: string
    messages: { content: { type: string; text: string }[] }[]
    response_format: {
      json_schema: {
        strict: boolean
        schema: { properties: { approach: { required: string[] } } }
      }
    }
  }
}

const validJson = JSON.stringify(groupFeedback)
const incompleteReport = JSON.stringify({
  ...groupFeedback,
  approach: { ...groupFeedback.approach, current: undefined },
})
const inconsistentReport = JSON.stringify({
  ...groupFeedback,
  approach: { ...groupFeedback.approach, strategyAssessment: 'incorrect' },
})

describe('Group Anagrams assessment through the SDK', () => {
  it.each(providers)(
    'fills a missing optional note on $provider in one call',
    async ({ fixture, ...config }) => {
      const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
        fixture({
          ...groupFeedback,
          approach: { ...groupFeedback.approach, consider: undefined },
        }),
      )

      expect(await assess(config)).toMatchObject({
        status: 'success',
        data: groupFeedback,
      })
      expect(fetch).toHaveBeenCalledOnce()
    },
  )

  it('accepts one complete Markdown JSON fence without a second request', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(await routerReply('```json\n' + validJson + '\n```'))

    expect(await assess()).toMatchObject({
      status: 'success',
      data: groupFeedback,
    })
    expect(fetch).toHaveBeenCalledOnce()
    const body = routerRequest(fetch.mock.calls[0]?.[1])
    expect(
      body.response_format.json_schema.schema.properties.approach.required,
    ).toContain('consider')
    expect(body.response_format.json_schema.strict).toBe(true)
  })

  it.each([
    {
      issue: 'unreadable JSON',
      reply: '{private provider text',
      reason: 'stop',
    },
    {
      issue: 'a truncated report',
      reply: validJson.slice(0, 45),
      reason: 'length',
    },
    {
      issue: 'a token cutoff with valid JSON',
      reply: validJson,
      reason: 'length',
    },
    { issue: 'a token cutoff without text', reply: '', reason: 'length' },
    {
      issue: 'a missing mandatory field',
      reply: incompleteReport,
      reason: 'stop',
    },
    {
      issue: 'inconsistent scoring',
      reply: inconsistentReport,
      reason: 'stop',
    },
    {
      issue: 'unknown report fields',
      reply: JSON.stringify({ ...groupFeedback, unexpected: true }),
      reason: 'stop',
    },
  ])(
    'requests one corrected report after $issue',
    async ({ reply, reason }) => {
      const fetch = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(await routerReply(reply, reason))
        .mockResolvedValueOnce(await routerReply(validJson))

      expect(await assess()).toMatchObject({
        status: 'success',
        data: groupFeedback,
        providerMetadata: { model: router.model, metrics: { attemptCount: 2 } },
      })
      expect(fetch).toHaveBeenCalledTimes(2)
      const first = routerRequest(fetch.mock.calls[0]?.[1])
      const second = routerRequest(fetch.mock.calls[1]?.[1])
      expect(second.model).toBe(first.model)
      expect(second.response_format).toEqual(first.response_format)
      expect(second.messages[1]).toEqual(first.messages[1])
      expect(second.messages[0]?.content[0]?.text).toContain(
        'Return one concise, complete assessment',
      )
      expect(JSON.stringify(second)).not.toContain('private provider text')
    },
  )

  it.each([
    { message: /ended before/i, reply: '', reason: 'length' },
    { message: /unreadable/i, reply: '{private provider text', reason: 'stop' },
    { message: /checks/i, reply: incompleteReport, reason: 'stop' },
  ])(
    'returns a safe diagnostic when recovery is exhausted ($reason, $message)',
    async ({ reply, reason, message }) => {
      const fetch = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(await routerReply(reply, reason))
        .mockResolvedValueOnce(await routerReply(reply, reason))

      const result = await assess()
      expect(result).toMatchObject({
        status: 'error',
        code: 'invalid-output',
      })
      expect(result.status === 'error' ? result.message : '').toMatch(message)
      expect(JSON.stringify(result)).not.toContain('private provider text')
      expect(fetch).toHaveBeenCalledTimes(2)
    },
  )

  it.each([
    { status: 401, code: 'auth' },
    { status: 402, code: 'billing' },
    { status: 429, code: 'rate-limit' },
  ])('does not retry HTTP $status', async ({ status, code }) => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(makeProviderErrorResponse('openrouter', status))
    expect(await assess()).toMatchObject({ status: 'error', code })
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('preserves refusal even with malformed text', async () => {
    const fetch = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(
        await routerReply('private provider text', 'content_filter'),
      )
    expect(await assess()).toMatchObject({ status: 'error', code: 'refused' })
    expect(fetch).toHaveBeenCalledOnce()
  })

  it.each(['outage', 'output'] as const)(
    'uses the same retry slot after %s',
    async (first) => {
      const outage = () =>
        Response.json(
          { error: { message: 'private provider text' } },
          {
            status: 503,
            headers: { 'Retry-After': '0' },
          },
        )
      const invalid = await routerReply(incompleteReport)
      const fetch = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValueOnce(first === 'outage' ? outage() : invalid)
        .mockResolvedValueOnce(first === 'outage' ? invalid : outage())

      expect(await assess()).toMatchObject({
        status: 'error',
        code: first === 'outage' ? 'invalid-output' : 'network',
      })
      expect(fetch).toHaveBeenCalledTimes(2)
    },
  )

  it.each(['cancelled', 'timeout'] as const)(
    'bounds a hung corrective request when %s',
    async (code) => {
      vi.useFakeTimers()
      const first = await routerReply(incompleteReport)
      const fetch = vi
        .spyOn(globalThis, 'fetch')
        .mockImplementationOnce(async () => {
          await new Promise((resolve) => setTimeout(resolve, 600))
          return first
        })
        .mockImplementationOnce(() => new Promise(() => {}))
      const controller = new AbortController()
      const pending = assess(router, controller.signal, 1000)
      await vi.advanceTimersByTimeAsync(999)
      expect(fetch).toHaveBeenCalledTimes(2)
      if (code === 'cancelled') controller.abort()
      else await vi.advanceTimersByTimeAsync(1)
      expect(await pending).toMatchObject({ status: 'error', code })
    },
  )
})
