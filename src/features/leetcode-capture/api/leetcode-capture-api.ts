import {
  sendMessage,
  type LeetCodeProblemRemoteRuntimeRequest,
  type LeetCodeSubmissionResultRemoteRuntimeRequest,
} from '@/extension/runtime-client'
import type {
  LeetCodeMetadataResult,
  LeetCodeProblemContentResult,
  LeetCodeSubmissionResultRemoteRequest,
  LeetCodeSubmissionResultRemoteResponse,
} from '@/lib/leetcode'
import type { ArchiveCaptureResult } from '@/features/notes/api/submission-capture-contracts'
import {
  readLeetCodeRemoteAuthFromDocument,
  type LeetCodeRemoteAuth,
  type LeetCodeRemoteClient,
} from '@/lib/leetcode'

import type {
  SerializedLeetCodeMetadataResult,
  SerializedLeetCodeProblemContentResult,
} from './leetcode-capture-contracts'

export type SubmissionCapturePollRequest =
  LeetCodeSubmissionResultRemoteRequest & {
    captureLeaseId?: string | undefined
  }
export type SubmissionCapturePollResponse =
  LeetCodeSubmissionResultRemoteResponse & {
    archive?: ArchiveCaptureResult | undefined
  }

export function createLeetCodeCaptureRemoteClient(
  options: {
    getAuth?: (() => LeetCodeRemoteAuth) | undefined
  } = {},
): Omit<LeetCodeRemoteClient, 'readSubmissionResult'> & {
  readSubmissionResult: (
    request: SubmissionCapturePollRequest,
  ) => Promise<SubmissionCapturePollResponse>
} {
  const getAuth =
    options.getAuth ?? (() => readLeetCodeRemoteAuthFromDocument(document))

  return {
    readProblemMetadata: async (request) => {
      try {
        return deserializeLeetCodeMetadataResult(
          await sendMessage('leetcode.readProblemMetadata', {
            surface: 'content-script',
            location: request.location,
            refresh: request.refresh,
            auth: request.auth ?? getAuth(),
          } satisfies LeetCodeProblemRemoteRuntimeRequest),
        )
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error : new Error(String(error)),
        }
      }
    },
    readProblemContent: async (request) => {
      try {
        return deserializeLeetCodeProblemContentResult(
          await sendMessage('leetcode.readProblemContent', {
            surface: 'content-script',
            location: request.location,
            refresh: request.refresh,
            auth: request.auth ?? getAuth(),
          } satisfies LeetCodeProblemRemoteRuntimeRequest),
        )
      } catch (error) {
        return {
          ok: false,
          error: error instanceof Error ? error : new Error(String(error)),
        }
      }
    },
    readSubmissionResult: async (request: SubmissionCapturePollRequest) => {
      try {
        return await sendMessage('leetcode.readSubmissionResult', {
          surface: 'content-script',
          location: request.location,
          attemptId: request.attemptId,
          ...(request.captureLeaseId
            ? { captureLeaseId: request.captureLeaseId }
            : {}),
          submissionId: request.submissionId,
          refresh: request.refresh,
          click: request.click,
          submittedCodeSnapshot: request.submittedCodeSnapshot,
          auth: request.auth ?? getAuth(),
        } satisfies LeetCodeSubmissionResultRemoteRuntimeRequest)
      } catch {
        return {
          result: null,
          debugEvents: [],
        }
      }
    },
  }
}

function deserializeLeetCodeMetadataResult(
  result: SerializedLeetCodeMetadataResult,
): LeetCodeMetadataResult {
  return result.ok
    ? result
    : {
        ok: false,
        error: new Error(result.errorMessage),
      }
}

function deserializeLeetCodeProblemContentResult(
  result: SerializedLeetCodeProblemContentResult,
): LeetCodeProblemContentResult {
  return result.ok
    ? result
    : {
        ok: false,
        error: new Error(result.errorMessage),
      }
}
