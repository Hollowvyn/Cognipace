import { message as uiMessage } from '@/lib/i18n'
import { msgClose, msgModalContent } from '@/lib/i18n/messages'
import { Link, useNavigate } from '@tanstack/react-router'
import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent,
  type ReactNode,
} from 'react'

import { Button } from '@/components/ui/button'
import { Surface } from '@/components/ui/surface'
import { useModalFocus } from '@/components/ui/use-modal-focus'
import type { DashboardModalClosePath } from '@/app/dashboard/navigation/route-manifest'
import { cn } from '@/utils/cn'

export function RouteModal({
  children,
  closeLabel = uiMessage(msgClose),
  closeTo,
  description,
  dismissDisabled = false,
  eyebrow,
  showCloseButton = true,
  variant = 'default',
  title,
}: {
  children?: ReactNode
  closeLabel?: string
  closeTo: DashboardModalClosePath
  description?: string | undefined
  dismissDisabled?: boolean
  eyebrow?: ReactNode
  showCloseButton?: boolean
  title: string
  variant?: 'default' | 'form'
}) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const titleId = `dashboard-modal-${title.toLowerCase().replace(/\s+/g, '-')}`
  const descriptionId = `${titleId}-description`
  const isFormVariant = variant === 'form'

  const closeModal = useCallback(() => {
    if (dismissDisabled) return
    void navigate({ to: closeTo, replace: true })
  }, [closeTo, dismissDisabled, navigate])
  const handleKeyDown = useModalFocus({
    dialogRef,
    onDismiss: closeModal,
    dismissDisabled,
  })

  useEffect(() => {
    function replaceModalRouteBeforeUnload() {
      window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${window.location.search}#${closeTo}`,
      )
    }

    window.addEventListener('beforeunload', replaceModalRouteBeforeUnload)

    return () => {
      window.removeEventListener('beforeunload', replaceModalRouteBeforeUnload)
    }
  }, [closeTo])

  function handleBackdropPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) {
      return
    }

    closeModal()
  }

  return (
    <div
      className="fixed inset-0 z-[var(--cp-z-dialog)] flex items-start justify-center overflow-y-auto overscroll-contain bg-background/75 p-4 backdrop-blur-sm sm:items-center"
      onKeyDown={handleKeyDown}
      onPointerDown={handleBackdropPointerDown}
    >
      <Surface
        asChild
        className={cn(
          'max-h-[calc(100dvh-2rem)] w-full overflow-y-auto overscroll-contain shadow-overlay',
          isFormVariant ? 'max-w-[46rem] p-0' : 'max-w-lg',
        )}
      >
        <div
          aria-describedby={description ? descriptionId : undefined}
          aria-labelledby={titleId}
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          tabIndex={-1}
        >
          <div
            className={cn(
              'flex min-w-0 items-start justify-between gap-4',
              isFormVariant &&
                'border-b border-border px-[var(--cp-panel-padding)] py-5',
            )}
          >
            <div className="min-w-0">
              {eyebrow ? (
                <p className="m-0 text-[length:var(--cp-kicker-font-size)] font-bold uppercase leading-none text-muted-foreground">
                  {eyebrow}
                </p>
              ) : null}
              <h2
                className={cn(
                  'text-[length:var(--cp-title-font-size)] font-bold leading-tight text-foreground',
                  eyebrow && 'mt-1',
                )}
                id={titleId}
              >
                {title}
              </h2>
            </div>
            {showCloseButton ? (
              dismissDisabled ? (
                <Button disabled size="sm" variant="outline">
                  {closeLabel}
                </Button>
              ) : (
                <Button asChild size="sm" variant="outline">
                  <Link replace to={closeTo}>
                    {closeLabel}
                  </Link>
                </Button>
              )
            ) : null}
          </div>
          {description ? (
            <p
              className={cn(
                'text-[length:var(--cp-copy-font-size)] leading-relaxed text-muted-foreground',
                isFormVariant
                  ? 'm-0 px-[var(--cp-panel-padding)] pt-[var(--cp-panel-padding)]'
                  : 'mt-3',
              )}
              id={descriptionId}
            >
              {description}
            </p>
          ) : null}
          {children ? (
            <div
              aria-label={
                isFormVariant ? uiMessage(msgModalContent) : undefined
              }
              role={isFormVariant ? 'region' : undefined}
              className={cn(
                'text-[length:var(--cp-copy-font-size)] leading-relaxed text-muted-foreground',
                isFormVariant
                  ? 'px-[var(--cp-panel-padding)] pt-[var(--cp-panel-padding)]'
                  : 'mt-4',
              )}
            >
              {children}
            </div>
          ) : null}
        </div>
      </Surface>
    </div>
  )
}
