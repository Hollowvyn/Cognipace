import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgAddAPasswordInGooglePasswordManagerOrYour,
  msgAutomaticPasswordManagerSavingAndAutofillAreUnavailableOn,
  msgCopiedb8ad49,
  msgCopy371625,
  msgCopy9d30f2,
  msgCopyTheKeyBeforeSavingItInCogniPaceSaving,
  msgCouldNotCopyTryAgainOrCopyTheField,
  msgEnterOrPasteTheKeyAboveToCopyIt,
  msgKeyNotEntered,
  msgNotes,
  msgOpenGooglePasswordManager,
  msgOpenGooglePasswordManagerFromChromeSPasswordsAnd,
  msgPassword,
  msgSaveInYourPasswordManager,
  msgUseTheKeyEnteredAbove,
  msgUsername,
  msgWebsite,
} from '@/lib/i18n/messages'
import { Copy, ExternalLink } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { openGooglePasswordManager } from '@/platform/chrome/password-manager'

type Feedback = { message: string; failed: boolean }

export function PasswordManagerHelper({
  website,
  username,
  password,
  notes,
  disabled = false,
}: {
  website: string
  username: string
  password: string
  notes: string
  disabled?: boolean
}) {
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [pending, setPending] = useState(false)
  const enteredPassword = password.trim()
  const fields = [
    { kind: 'website', label: uiMessage(msgWebsite), value: website },
    { kind: 'username', label: uiMessage(msgUsername), value: username },
    { kind: 'password', label: uiMessage(msgPassword), value: enteredPassword },
    { kind: 'notes', label: uiMessage(msgNotes), value: notes },
  ]

  async function copyField(label: string, value: string) {
    if (disabled || pending || !value) return
    setPending(true)
    setFeedback(null)
    try {
      await navigator.clipboard.writeText(value)
      setFeedback({
        message: uiMessage(msgCopiedb8ad49, { label: label }),
        failed: false,
      })
    } catch {
      setFeedback({
        message: uiMessage(msgCouldNotCopyTryAgainOrCopyTheField),
        failed: true,
      })
    } finally {
      setPending(false)
    }
  }

  async function openManager() {
    if (disabled || pending) return
    setPending(true)
    setFeedback(null)
    try {
      await openGooglePasswordManager()
    } catch {
      setFeedback({
        message: uiMessage(msgOpenGooglePasswordManagerFromChromeSPasswordsAnd),
        failed: true,
      })
    } finally {
      setPending(false)
    }
  }

  return (
    <details
      aria-busy={pending || undefined}
      className="min-w-0 rounded-[var(--cp-control-radius)] border border-border bg-background text-[length:var(--cp-badge-font-size)]"
    >
      <summary className="cursor-pointer rounded-[var(--cp-control-radius)] px-3 py-2 font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {uiMessage(msgSaveInYourPasswordManager)}
      </summary>
      <div className="grid min-w-0 gap-3 border-t border-border p-3">
        <p className="m-0 text-muted-foreground">
          {uiMessage(msgAddAPasswordInGooglePasswordManagerOrYour)}
        </p>
        <div>
          <Button
            className="h-auto min-h-[var(--cp-control-height-sm)] whitespace-normal py-2 text-start"
            disabled={disabled || pending}
            onClick={() => {
              void openManager()
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            {uiMessageParts(msgOpenGooglePasswordManager, {
              externalLink: <ExternalLink aria-hidden="true" />,
            })}
          </Button>
        </div>
        <dl className="m-0 grid min-w-0 gap-2">
          {fields.map(({ kind, label, value }) => (
            <div
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2"
              key={kind}
            >
              <dt className="col-start-1 font-semibold">{label}</dt>
              <dd className="col-start-1 row-start-2 m-0 min-w-0 whitespace-pre-wrap text-muted-foreground [overflow-wrap:anywhere]">
                <bdi>
                  {kind === 'password'
                    ? enteredPassword
                      ? uiMessage(msgUseTheKeyEnteredAbove)
                      : uiMessage(msgKeyNotEntered)
                    : value}
                </bdi>
              </dd>
              <dd className="col-start-2 row-span-2 row-start-1 m-0">
                <Button
                  aria-label={uiMessage(msgCopy371625, { label: label })}
                  disabled={disabled || pending || !value}
                  onClick={() => {
                    void copyField(label, value)
                  }}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  {uiMessageParts(msgCopy9d30f2, {
                    copy: <Copy aria-hidden="true" />,
                  })}
                </Button>
              </dd>
            </div>
          ))}
        </dl>
        <p className="m-0 text-muted-foreground">
          {uiMessageParts(
            msgAutomaticPasswordManagerSavingAndAutofillAreUnavailableOn,
            {
              value: enteredPassword
                ? uiMessage(msgCopyTheKeyBeforeSavingItInCogniPaceSaving)
                : uiMessage(msgEnterOrPasteTheKeyAboveToCopyIt),
            },
          )}
        </p>
        {feedback ? (
          <InlineStatus
            role={feedback.failed ? 'alert' : 'status'}
            tone={feedback.failed ? 'danger' : 'neutral'}
          >
            {feedback.message}
          </InlineStatus>
        ) : null}
      </div>
    </details>
  )
}
