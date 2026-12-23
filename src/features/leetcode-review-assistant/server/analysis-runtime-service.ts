import { message as uiMessage } from '@/lib/i18n'
import {
  msgEnableAIAssessmentAndSaveAProviderModelAnd,
  msgSubmissionAnalysisTimedOutPleaseRetry,
  msgSubmissionAnalysisWasCancelledPleaseRetry,
  msgTheAIConnectionChangedRetryWithTheSavedConnection,
  msgTheSubmissionCouldNotBeAnalyzedPleaseRetry,
} from '@/lib/i18n/messages'
import { loadActiveProviderConfigSnapshot } from '@/features/genai/server/genai-settings-service'
import { AiDeadlineError, withAiDeadline } from '@/lib/ai'
import type { Db } from '@/platform/db'

import {
  analysisIdentity,
  type AnalyzeLeetCodeSubmissionRequest,
  type AnalyzeLeetCodeSubmissionResponse,
} from '../api/code-analysis-contracts'
import { analyzeCode } from './code-analysis-service'

const analysisTimeoutMs = 60_000

export async function analyzeLeetCodeSubmissionInBackground(
  request: AnalyzeLeetCodeSubmissionRequest,
  loadDb: () => Promise<Db>,
  externalSignal: AbortSignal,
): Promise<AnalyzeLeetCodeSubmissionResponse> {
  const identity = analysisIdentity(request)
  const startedAt = Date.now()

  try {
    return await withAiDeadline(
      { timeoutMs: analysisTimeoutMs, signal: externalSignal },
      async (signal): Promise<AnalyzeLeetCodeSubmissionResponse> => {
        const db = await loadDb()
        signal.throwIfAborted()
        const snapshot = await loadActiveProviderConfigSnapshot(db)
        signal.throwIfAborted()
        if (!snapshot)
          return {
            status: 'unavailable',
            ...identity,
            reason: 'configuration',
            message: uiMessage(msgEnableAIAssessmentAndSaveAProviderModelAnd),
          }

        const result = await analyzeCode(
          request,
          snapshot.config,
          signal,
          Math.max(0, analysisTimeoutMs - (Date.now() - startedAt)),
        )
        signal.throwIfAborted()
        const current = await loadActiveProviderConfigSnapshot(await loadDb())
        signal.throwIfAborted()
        if (!current || current.identity !== snapshot.identity)
          return {
            status: 'error',
            ...identity,
            code: 'stale-configuration',
            message: uiMessage(
              msgTheAIConnectionChangedRetryWithTheSavedConnection,
            ),
          }
        if (result.status === 'error')
          return {
            status: 'error',
            ...identity,
            code: result.code,
            message: result.message,
          }

        return {
          status: 'ready',
          ...identity,
          report: result.data,
          providerMetadata: result.providerMetadata,
        }
      },
    )
  } catch (error) {
    if (error instanceof AiDeadlineError)
      return {
        status: 'error',
        ...identity,
        code: error.code,
        message:
          error.code === 'timeout'
            ? uiMessage(msgSubmissionAnalysisTimedOutPleaseRetry)
            : uiMessage(msgSubmissionAnalysisWasCancelledPleaseRetry),
      }
    return {
      status: 'error',
      ...identity,
      code: 'unknown',
      message: uiMessage(msgTheSubmissionCouldNotBeAnalyzedPleaseRetry),
    }
  }
}
