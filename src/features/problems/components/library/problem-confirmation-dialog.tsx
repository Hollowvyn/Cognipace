import { message as uiMessage } from '@/lib/i18n'
import {
  msgCancel,
  msgRetrySaving,
  msgSavingIsIncompleteRetrySavingOrOpenSettingsData,
} from '@/lib/i18n/messages'
import { Loader2 } from 'lucide-react'
import { useRef } from 'react'

import { Button } from '@/components/ui/button'
import { useModalFocus } from '@/components/ui/use-modal-focus'

export function ProblemConfirmationDialog({
  confirmLabel,
  savingPending = false,
  error,
  description,
  onCancel,
  onConfirm,
  pending,
  title,
}: {
  confirmLabel: string
  savingPending?: boolean
  error?: string | null
  description: string
  onCancel: () => void
  onConfirm: () => void
  pending: boolean
  title: string
}) {
  const cancelButtonRef = useRef<HTMLButtonElement>(null)
  const dialogRef = useRef<HTMLElement>(null)
  const titleId = `problem-confirmation-${title.toLowerCase().replace(/\W+/g, '-')}`
  const descriptionId = `${titleId}-description`

  const handleKeyDown = useModalFocus({
    dialogRef,
    initialFocusRef: cancelButtonRef,
    onDismiss: onCancel,
    dismissDisabled: pending || savingPending,
    fallbackFocus: () => {
      const heading = document.querySelector<HTMLElement>(
        'main h1, main h2, main h3',
      )
      if (heading) heading.tabIndex = -1
      return heading
    },
  })

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-background/75 p-4"
      onKeyDown={handleKeyDown}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) {
          event.preventDefault()
          if (!pending && !savingPending) {
            onCancel()
          }
        }
      }}
    >
      <section
        aria-busy={pending || undefined}
        aria-describedby={descriptionId}
        aria-labelledby={titleId}
        aria-modal="true"
        className="grid max-h-[calc(100dvh-2rem)] w-full max-w-md gap-4 overflow-y-auto rounded-[var(--cp-panel-radius)] border border-border bg-card p-[var(--cp-panel-padding)] text-card-foreground shadow-surface"
        role="dialog"
        ref={dialogRef}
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
            <bdi>{description}</bdi>
          </p>
        </div>
        {savingPending ? (
          <p role="status">
            {uiMessage(msgSavingIsIncompleteRetrySavingOrOpenSettingsData)}
          </p>
        ) : null}
        {error ? <p role="alert">{error}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            disabled={pending || savingPending}
            onClick={onCancel}
            ref={cancelButtonRef}
            size="sm"
            variant="ghost"
          >
            {uiMessage(msgCancel)}
          </Button>
          <Button
            disabled={pending}
            onClick={onConfirm}
            size="sm"
            variant="destructive"
          >
            {pending ? (
              <Loader2
                aria-hidden="true"
                className="animate-spin motion-reduce:animate-none"
              />
            ) : null}
            <bdi>
              {savingPending ? uiMessage(msgRetrySaving) : confirmLabel}
            </bdi>
          </Button>
        </div>
      </section>
    </div>
  )
}
