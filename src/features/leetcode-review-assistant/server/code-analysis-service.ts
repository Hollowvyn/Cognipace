import { z } from 'zod'

import { generateJson } from '@/lib/ai'
import type { AiProviderConfig } from '@/lib/ai/types'

import type { AnalyzeLeetCodeSubmissionRequest } from '../api/code-analysis-contracts'
import { isCodeFeedbackConsistent } from '../domain/code-analysis-consistency'
import { codeFeedbackSchema } from '../domain/code-feedback-schema'
import { buildCodeAnalysisPrompt } from './build-code-analysis-prompt'

// The wire schema keeps Consider required and nullable. Only an omitted
// optional note gains a local default. All scored fields still have to validate.
const assessmentOutputSchema = z.preprocess((value) => {
  if (!value || typeof value !== 'object' || !('approach' in value))
    return value
  const { approach } = value
  if (
    !approach ||
    typeof approach !== 'object' ||
    Array.isArray(approach) ||
    Object.hasOwn(approach, 'consider')
  )
    return value
  return { ...value, approach: { ...approach, consider: null } }
}, codeFeedbackSchema.refine(isCodeFeedbackConsistent))

export async function analyzeCode(
  request: AnalyzeLeetCodeSubmissionRequest,
  config: AiProviderConfig,
  signal: AbortSignal,
  timeoutMs: number,
) {
  return generateJson({
    ...config,
    prompt: buildCodeAnalysisPrompt(request),
    schema: assessmentOutputSchema,
    signal,
    timeoutMs,
    maxOutputTokens: 8192,
    retryTransientErrors: true,
    structuredOutputRecovery: {
      retryInstructions:
        'Return one concise, complete assessment as a single JSON object. Fill every required field, use null for unavailable nullable fields, and follow the score consistency rules. Use one short sentence per rationale and keep lists brief.',
    },
    collectMetrics: true,
  })
}
