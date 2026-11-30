import { message as uiMessage } from '@/lib/i18n'
import {
  msgAccessToken,
  msgAllowGistFileAccess,
  msgAppCogniPacePurposeGitHubGistSyncGistID,
  msgClose,
  msgCogniPaceGitHubSync,
  msgConnect,
  msgConnectGitHubSync,
  msgConnectOrCreateAPrivateGistWithoutUploadingStudy,
  msgCreateATokenForCogniPace,
  msgCreatePrivateGist,
  msgDeleteToken,
  msgExistingGistID,
  msgGhp,
  msgGistID,
  msgGitHubGistConnected,
  msgGitHubSyncActionFailed,
  msgGitHubToken,
  msgGitHubTokenDeleted,
  msgGitHubTokenSaved,
  msgGitHubTokenValidated,
  msgHideEnteredToken,
  msgLatestGistDataPulled,
  msgLocalDataPushedToGist,
  msgManageGitHubSync,
  msgNotConnected13a4cc,
  msgPrivacyPolicy,
  msgPrivateGist,
  msgPrivateGitHubGistCreated,
  msgPullLatest,
  msgPushLocal,
  msgReplaceToken,
  msgSaveToken,
  msgShowEnteredToken,
  msgStoredLocallyInTrustedExtensionStorageItIsNot,
  msgSyncCogniPaceDataThroughAPrivateGitHubGist,
  msgTestToken,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import {
  CheckCircle2,
  GitBranch,
  KeyRound,
  Loader2,
  Trash2,
  UploadCloud,
} from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'

import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { PasswordManagerHelper } from '@/features/password-manager'
import { readErrorMessage } from '@/utils/errors'
import { privacyPolicyUrl } from '@/lib/privacy-policy'

import type {
  SerializedSyncStatus,
  SyncActionResult,
} from '../api/sync-contracts'
import type {
  GitHubSyncActionResult,
  GitHubSyncPanelActions,
} from './github-sync-panel'
import {
  needsRawGistAccess,
  rawGistAccessDenied,
  useRawGistAccessRetry,
} from './sync-action-dialog'

type ConnectionFeedback = {
  message: string
  role?: 'alert' | 'status'
  tone: 'danger' | 'neutral' | 'success' | 'warning'
}

const maskedStoredToken = '................'

function createGitHubTokenCreationUrl(now: Date): string {
  const localDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const query = new URLSearchParams({
    name: `cognipace_gh_sync_${localDate}`,
    description: uiMessage(msgSyncCogniPaceDataThroughAPrivateGitHubGist),
    expires_in: 'none',
    gists: 'write',
  })

  return `https://github.com/settings/personal-access-tokens/new?${query}`
}

export function GitHubSyncConnectionDialog({
  actions,
  isPending: actionPending,
  onActionResult,
  onClose,
  status,
}: {
  actions: GitHubSyncPanelActions
  isPending: boolean
  onActionResult: (
    result: SyncActionResult | null | undefined | void,
    fallbackMessage: string,
  ) => void
  onClose: () => void
  status: SerializedSyncStatus
}) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const [feedback, setFeedback] = useState<ConnectionFeedback | null>(null)
  const [rawAccessRetry, setRawAccessRetry] = useState<{
    retry: () => Promise<void>
  } | null>(null)
  const { isRequesting, requestAndRetry } = useRawGistAccessRetry()
  const isPending = actionPending || isRequesting
  const [gistDraft, setGistDraft] = useState(status.gistId ?? '')
  const [replacingToken, setReplacingToken] = useState(!status.tokenConfigured)
  const [token, setToken] = useState('')
  const [showEnteredToken, setShowEnteredToken] = useState(false)
  const [tokenSavedInSession, setTokenSavedInSession] = useState(false)

  const hasSavedToken = status.tokenConfigured && !replacingToken
  const hasTokenForGistActions = hasSavedToken || tokenSavedInSession
  const tokenInputValue = hasSavedToken ? maskedStoredToken : token
  const tokenCreationUrl = createGitHubTokenCreationUrl(new Date())
  const title = status.configured
    ? uiMessage(msgManageGitHubSync)
    : uiMessage(msgConnectGitHubSync)
  const titleId = 'github-sync-connection-title'
  const descriptionId = 'github-sync-connection-description'
  const tokenGroupId = 'github-sync-token-group-label'
  const gistGroupId = 'github-sync-gist-group-label'

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null

    cancelButtonRef.current?.focus()

    return () => {
      previouslyFocused?.focus()
    }
  }, [])

  async function runConnectionAction(
    action: () => GitHubSyncActionResult,
    fallbackMessage: string,
    options: {
      afterSuccess?: () => void
      bubbleResult?: boolean
      conflictAsDecision?: boolean
      recoverRawGist?: boolean
    } = {},
  ) {
    setRawAccessRetry(null)
    try {
      const result = await action()

      if (options.recoverRawGist && needsRawGistAccess(result)) {
        setRawAccessRetry({
          retry: () => runConnectionAction(action, fallbackMessage, options),
        })
        setFeedback(readActionFeedback(result, fallbackMessage))
        return
      }

      if (isSuccessfulAction(result)) {
        options.afterSuccess?.()
      }

      if (options.bubbleResult) {
        onActionResult(result, fallbackMessage)
      }

      if (options.conflictAsDecision && isConfirmationRequired(result)) {
        setFeedback({
          message: result.message,
          role: 'alert',
          tone: 'warning',
        })
        return
      }

      setFeedback(readActionFeedback(result, fallbackMessage))
    } catch (error) {
      setFeedback({
        message: readErrorMessage(error, uiMessage(msgGitHubSyncActionFailed)),
        role: 'alert',
        tone: 'danger',
      })
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && !isPending) {
      event.preventDefault()
      onClose()
      return
    }

    if (event.key !== 'Tab') {
      return
    }

    const dialog = dialogRef.current
    const focusableElements = dialog ? getFocusableElements(dialog) : []

    if (focusableElements.length === 0) {
      event.preventDefault()
      dialog?.focus()
      return
    }

    const firstElement = focusableElements[0]
    const lastElement = focusableElements[focusableElements.length - 1]

    if (!firstElement || !lastElement) {
      return
    }

    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault()
      lastElement.focus()
      return
    }

    if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault()
      firstElement.focus()
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-background/75 p-4"
      onKeyDown={handleKeyDown}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault()
          if (!isPending) {
            onClose()
          }
        }
      }}
    >
      <section
        aria-busy={isPending || undefined}
        aria-describedby={descriptionId}
        aria-labelledby={titleId}
        aria-modal="true"
        className="grid max-h-[calc(100dvh-2rem)] w-full max-w-2xl gap-5 overflow-y-auto rounded-[var(--cp-panel-radius)] border border-border bg-card p-[var(--cp-panel-padding)] text-card-foreground shadow-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        ref={dialogRef}
        role="dialog"
        tabIndex={-1}
      >
        <div className="grid gap-2">
          <h2
            className="m-0 text-[length:var(--cp-title-font-size)] font-bold leading-tight"
            id={titleId}
          >
            <bdi>{title}</bdi>
          </h2>
          <p
            className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground"
            id={descriptionId}
          >
            {uiMessage(msgConnectOrCreateAPrivateGistWithoutUploadingStudy)}
          </p>
          <a
            className="w-fit text-[length:var(--cp-copy-font-size)] text-primary underline underline-offset-4"
            href={privacyPolicyUrl}
            rel="noopener noreferrer"
            target="_blank"
          >
            {uiMessage(msgPrivacyPolicy)}
          </a>
        </div>

        {feedback ? (
          <InlineStatus role={feedback.role} tone={feedback.tone}>
            {feedback.tone === 'success' ? (
              <CheckCircle2 aria-hidden="true" />
            ) : null}
            {feedback.message}
          </InlineStatus>
        ) : null}
        {rawAccessRetry ? (
          <div>
            <Button
              disabled={isPending}
              onClick={() => {
                void requestAndRetry(rawAccessRetry.retry, () => {
                  setFeedback({
                    message: rawGistAccessDenied,
                    role: 'alert',
                    tone: 'danger',
                  })
                })
              }}
              size="sm"
            >
              {uiMessage(msgAllowGistFileAccess)}
            </Button>
          </div>
        ) : null}

        <div aria-labelledby={tokenGroupId} className="grid gap-2" role="group">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
            <p
              className="m-0 text-[length:var(--cp-copy-font-size)] font-semibold"
              id={tokenGroupId}
            >
              {uiMessage(msgGitHubToken)}
            </p>
            {!hasSavedToken ? (
              <a
                className="inline-flex items-center gap-1 rounded-[var(--cp-control-radius)] text-[length:var(--cp-badge-font-size)] font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                href={tokenCreationUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {uiMessage(msgCreateATokenForCogniPace)}
              </a>
            ) : null}
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="github-sync-dialog-token">
              {uiMessage(msgAccessToken)}
            </label>
            <input
              autoComplete="new-password"
              className="min-w-[16rem] flex-1 rounded-[var(--cp-control-radius)] border border-border bg-background px-3 py-2 text-[length:var(--cp-copy-font-size)]"
              id="github-sync-dialog-token"
              onChange={(event) => {
                setToken(event.currentTarget.value)
              }}
              placeholder={uiMessage(msgGhp)}
              readOnly={hasSavedToken}
              spellCheck={false}
              type={!hasSavedToken && showEnteredToken ? 'text' : 'password'}
              value={tokenInputValue}
            />
            {!hasSavedToken ? (
              <Button
                aria-controls="github-sync-dialog-token"
                aria-pressed={showEnteredToken}
                disabled={isPending}
                onClick={() => setShowEnteredToken((visible) => !visible)}
                size="sm"
                variant="outline"
              >
                {showEnteredToken
                  ? uiMessage(msgHideEnteredToken)
                  : uiMessage(msgShowEnteredToken)}
              </Button>
            ) : null}
            <Button
              disabled={isPending || (hasSavedToken ? false : !token.trim())}
              onClick={() => {
                void runConnectionAction(
                  () =>
                    hasSavedToken
                      ? actions.onValidateStoredToken()
                      : actions.onValidateToken(token.trim()),
                  uiMessage(msgGitHubTokenValidated),
                )
              }}
              size="sm"
              variant="outline"
            >
              {uiMessage(msgTestToken)}
            </Button>
            {hasSavedToken ? (
              <Button
                disabled={isPending}
                onClick={() => {
                  setReplacingToken(true)
                  setToken('')
                  setShowEnteredToken(false)
                  setFeedback(null)
                }}
                size="sm"
                variant="outline"
              >
                {uiMessageParts(msgReplaceToken, {
                  keyRound: <KeyRound aria-hidden="true" />,
                })}
              </Button>
            ) : (
              <Button
                disabled={isPending || !token.trim()}
                onClick={() => {
                  void runConnectionAction(
                    () => actions.onSaveToken(token.trim()),
                    uiMessage(msgGitHubTokenSaved),
                    {
                      afterSuccess: () => {
                        setToken('')
                        setShowEnteredToken(false)
                        setTokenSavedInSession(true)
                      },
                    },
                  )
                }}
                size="sm"
              >
                {uiMessageParts(msgSaveToken, {
                  value: isPending ? (
                    <Loader2
                      aria-hidden="true"
                      className="animate-spin motion-reduce:animate-none"
                    />
                  ) : (
                    <KeyRound aria-hidden="true" />
                  ),
                })}
              </Button>
            )}
          </div>
          <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
            {uiMessage(msgStoredLocallyInTrustedExtensionStorageItIsNot)}
          </p>
        </div>

        <div aria-labelledby={gistGroupId} className="grid gap-2" role="group">
          <p
            className="m-0 text-[length:var(--cp-copy-font-size)] font-semibold"
            id={gistGroupId}
          >
            {uiMessage(msgPrivateGist)}
          </p>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="github-sync-dialog-gist">
              {uiMessage(msgGistID)}
            </label>
            <input
              dir="auto"
              className="min-w-[16rem] flex-1 rounded-[var(--cp-control-radius)] border border-border bg-background px-3 py-2 text-[length:var(--cp-copy-font-size)]"
              id="github-sync-dialog-gist"
              onChange={(event) => {
                setGistDraft(event.currentTarget.value)
                if (rawAccessRetry) {
                  setRawAccessRetry(null)
                  setFeedback(null)
                }
              }}
              placeholder={uiMessage(msgExistingGistID)}
              spellCheck={false}
              value={gistDraft}
            />
            <Button
              disabled={
                isPending || !gistDraft.trim() || !hasTokenForGistActions
              }
              onClick={() => {
                const gistId = gistDraft.trim()
                void runConnectionAction(
                  () => actions.onConnectGist(gistId),
                  uiMessage(msgGitHubGistConnected),
                  { conflictAsDecision: true, recoverRawGist: true },
                )
              }}
              size="sm"
              variant="outline"
            >
              {uiMessageParts(msgConnect, {
                gitBranch: <GitBranch aria-hidden="true" />,
              })}
            </Button>
            <Button
              disabled={isPending || !hasTokenForGistActions}
              onClick={() => {
                void runConnectionAction(
                  () => actions.onCreateGist(),
                  uiMessage(msgPrivateGitHubGistCreated),
                )
              }}
              size="sm"
              variant="outline"
            >
              {uiMessageParts(msgCreatePrivateGist, {
                uploadCloud: <UploadCloud aria-hidden="true" />,
              })}
            </Button>
          </div>
        </div>

        <PasswordManagerHelper
          disabled={isPending}
          website="https://gist.github.com"
          username={uiMessage(msgCogniPaceGitHubSync)}
          password={hasSavedToken ? '' : token}
          notes={uiMessage(msgAppCogniPacePurposeGitHubGistSyncGistID, {
            value: gistDraft.trim() || uiMessage(msgNotConnected13a4cc),
          })}
        />

        {feedback?.role === 'alert' && feedback.tone === 'warning' ? (
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={isPending}
              onClick={() => {
                void runConnectionAction(
                  () =>
                    actions.onPullLatest({
                      confirmLocalOverwrite: false,
                    }),
                  uiMessage(msgLatestGistDataPulled),
                  { bubbleResult: true, recoverRawGist: true },
                )
              }}
              size="sm"
              variant="outline"
            >
              {uiMessage(msgPullLatest)}
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                void runConnectionAction(
                  () =>
                    actions.onPushLocal({
                      confirmRemoteOverwrite: false,
                    }),
                  uiMessage(msgLocalDataPushedToGist),
                  { bubbleResult: true },
                )
              }}
              size="sm"
              variant="outline"
            >
              {uiMessage(msgPushLocal)}
            </Button>
          </div>
        ) : null}

        <div className="flex flex-wrap justify-end gap-2">
          {status.tokenConfigured ? (
            <Button
              disabled={isPending}
              onClick={() => {
                void runConnectionAction(
                  () => actions.onDeleteToken(),
                  uiMessage(msgGitHubTokenDeleted),
                  {
                    afterSuccess: () => {
                      setReplacingToken(true)
                      setToken('')
                      setShowEnteredToken(false)
                      setTokenSavedInSession(false)
                    },
                  },
                )
              }}
              size="sm"
              variant="ghost"
            >
              {uiMessageParts(msgDeleteToken, {
                trash2: <Trash2 aria-hidden="true" />,
              })}
            </Button>
          ) : null}
          <Button
            disabled={isPending}
            onClick={onClose}
            ref={cancelButtonRef}
            size="sm"
            variant="ghost"
          >
            {uiMessage(msgClose)}
          </Button>
        </div>
      </section>
    </div>
  )
}

function readActionFeedback(
  result: SyncActionResult | null | undefined | void,
  fallbackMessage: string,
): ConnectionFeedback {
  if (!isSyncActionResult(result)) {
    return {
      message: fallbackMessage,
      tone: 'success',
    }
  }

  if (result.outcome === 'success' || result.outcome === 'no-change') {
    return {
      message: result.message || fallbackMessage,
      tone: 'success',
    }
  }

  return {
    message: result.message || fallbackMessage,
    role: result.outcome === 'error' ? 'alert' : 'status',
    tone: result.outcome === 'error' ? 'danger' : 'warning',
  }
}

function isSuccessfulAction(result: unknown) {
  return !isSyncActionResult(result) || result.outcome === 'success'
}

function isConfirmationRequired(
  result: SyncActionResult | null | undefined | void,
): result is SyncActionResult {
  return (
    isSyncActionResult(result) && result.outcome === 'confirmation-required'
  )
}

function isSyncActionResult(result: unknown): result is SyncActionResult {
  return (
    result !== null &&
    typeof result === 'object' &&
    'outcome' in result &&
    (result.outcome === 'success' ||
      result.outcome === 'no-change' ||
      result.outcome === 'blocked' ||
      result.outcome === 'confirmation-required' ||
      result.outcome === 'error')
  )
}

function getFocusableElements(root: HTMLElement) {
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      [
        'button:not([disabled])',
        'input:not([disabled])',
        'select:not([disabled])',
        'textarea:not([disabled])',
        'a[href]',
        'summary',
        '[tabindex]:not([tabindex="-1"])',
      ].join(','),
    ),
  ).filter((element) => element.offsetParent !== null)
}
