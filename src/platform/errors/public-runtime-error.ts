import { message as uiMessage } from '@/lib/i18n'
import {
  msgActionFailedRetry,
  msgRequestInvalidRefresh,
  msgLocalStorageUnavailableRecovery,
  msgErasureIncompleteBeforeEditing,
  msgReplacementNeedsSaving,
  msgCloseOtherCogniPacePagesThenRetryErasureToClear,
  msgTheProblemArchiveChanged,
  msgThisNoteIsTooLargeOrDeeplyNestedFor,
  msgRecoveryRequiredBeforeEditing,
  msgThisProblemIsNoLongerInYourLibrary,
} from '@/lib/i18n/messages'

export const publicRuntimeErrorCodes = [
  'CP_REQUEST_FAILED',
  'CP_INVALID_REQUEST',
  'CP_STORAGE_UNAVAILABLE',
  'CP_NOTES_STALE',
  'CP_PREVIEW_LIMIT',
  'CP_INSTALLATION_ERASING',
  'CP_LOCAL_SAVE_PENDING',
  'CP_CLOSE_OTHER_PAGES',
  'CP_RECOVERY_REQUIRED',
  'CP_PROBLEM_NOT_FOUND',
] as const
export type PublicRuntimeErrorCode = (typeof publicRuntimeErrorCodes)[number]
export type PublicRuntimeError = {
  code: PublicRuntimeErrorCode
  message: string
}

const messages = {
  CP_REQUEST_FAILED: msgActionFailedRetry,
  CP_INVALID_REQUEST: msgRequestInvalidRefresh,
  CP_STORAGE_UNAVAILABLE: msgLocalStorageUnavailableRecovery,
  CP_NOTES_STALE: msgTheProblemArchiveChanged,
  CP_PREVIEW_LIMIT: msgThisNoteIsTooLargeOrDeeplyNestedFor,
  CP_INSTALLATION_ERASING: msgErasureIncompleteBeforeEditing,
  CP_LOCAL_SAVE_PENDING: msgReplacementNeedsSaving,
  CP_CLOSE_OTHER_PAGES: msgCloseOtherCogniPacePagesThenRetryErasureToClear,
  CP_RECOVERY_REQUIRED: msgRecoveryRequiredBeforeEditing,
  CP_PROBLEM_NOT_FOUND: msgThisProblemIsNoLongerInYourLibrary,
} as const satisfies Record<PublicRuntimeErrorCode, string>

export function publicRuntimeMessage(code: PublicRuntimeErrorCode): string {
  return uiMessage(messages[code])
}

export function readErrorProperty(error: unknown, key: string): unknown {
  if (!error || (typeof error !== 'object' && typeof error !== 'function'))
    return undefined
  try {
    return Reflect.get(error, key)
  } catch {
    return undefined
  }
}

export function readPublicRuntimeErrorCode(
  error: unknown,
): PublicRuntimeErrorCode | null {
  const code = readErrorProperty(error, 'code')
  return typeof code === 'string' && Object.hasOwn(messages, code)
    ? (code as PublicRuntimeErrorCode)
    : null
}

export function readPublicRuntimeMessage(error: unknown): string | null {
  const code = readPublicRuntimeErrorCode(error)
  return code ? publicRuntimeMessage(code) : null
}
