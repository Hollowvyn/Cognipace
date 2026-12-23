import { message as uiMessage } from '@/lib/i18n'
import {
  msgHintInputIsIncompleteOrInconsistentRetryThisProblem,
  msgHintsCouldNotFinishRetryThisProblem,
  msgHintsTimedOutRetryThisProblem,
  msgSaveAnAIProviderModelAndKeyInSettings,
  msgTheSavedAIConnectionChangedRetryWithTheCurrent,
} from '@/lib/i18n/messages'
import { readAiHintConnectionSnapshot } from '@/features/genai/server/genai-settings-service'
import { AiDeadlineError, withAiDeadline } from '@/lib/ai/operation'
import type { Db } from '@/platform/db'

import {
  generateLeetCodeHintsRequestSchema,
  type GenerateLeetCodeHintsRequest,
  type GenerateLeetCodeHintsResponse,
} from '../api/code-hint-contracts'
import { generateCodeHints } from './code-hint-service'

const hintTimeoutMs = 30_000

export async function generateLeetCodeHintsInBackground(
  request: GenerateLeetCodeHintsRequest,
  loadDb: () => Promise<Db>,
  externalSignal: AbortSignal,
): Promise<GenerateLeetCodeHintsResponse> {
  const identity = { requestId: request.requestId }
  const stale = (): GenerateLeetCodeHintsResponse => ({
    status: 'error',
    ...identity,
    code: 'stale-configuration',
    message: uiMessage(msgTheSavedAIConnectionChangedRetryWithTheCurrent),
  })

  try {
    const parsed = generateLeetCodeHintsRequestSchema.safeParse(request)
    if (!parsed.success)
      return {
        status: 'error',
        ...identity,
        code: 'bad-request',
        message: uiMessage(
          msgHintInputIsIncompleteOrInconsistentRetryThisProblem,
        ),
      }
    request = parsed.data
    return await withAiDeadline(
      { timeoutMs: hintTimeoutMs, signal: externalSignal },
      async (signal): Promise<GenerateLeetCodeHintsResponse> => {
        const db = await loadDb()
        signal.throwIfAborted()
        const snapshot = await readAiHintConnectionSnapshot(db)
        signal.throwIfAborted()
        if (!snapshot.config)
          return {
            status: 'error',
            ...identity,
            code: 'not-configured',
            message: uiMessage(msgSaveAnAIProviderModelAndKeyInSettings),
          }
        if (
          snapshot.status.revision !== request.connectionRevision ||
          snapshot.status.provider !== request.connectionProvider
        )
          return stale()

        const result = await generateCodeHints(
          {
            problem: request.problem,
            snapshot: request.snapshot,
            history: request.history,
          },
          snapshot.config,
          signal,
        )
        signal.throwIfAborted()
        const current = await readAiHintConnectionSnapshot(await loadDb())
        signal.throwIfAborted()
        if (current.identity !== snapshot.identity) return stale()
        if (result.status === 'error')
          return {
            status: 'error',
            ...identity,
            code: result.code,
            message: result.message,
          }

        return { status: 'ready', ...identity, hint: result.data }
      },
    )
  } catch (error) {
    return {
      status: 'error',
      ...identity,
      code: error instanceof AiDeadlineError ? error.code : 'unknown',
      message:
        error instanceof AiDeadlineError && error.code === 'timeout'
          ? uiMessage(msgHintsTimedOutRetryThisProblem)
          : uiMessage(msgHintsCouldNotFinishRetryThisProblem),
    }
  }
}
