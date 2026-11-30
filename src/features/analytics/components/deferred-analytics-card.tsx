import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import { msgCouldNotBeLoaded, msgReloadAnalytics } from '@/lib/i18n/messages'
import { Component, Suspense, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'

type DeferredCardProps = {
  children: ReactNode
  placeholder: ReactNode
  label: string
  className?: string | undefined
}

/** Reserve the existing card geometry, and keep inspection state after activation. */
export function DeferredAnalyticsCard({
  children,
  placeholder,
  label,
  className,
}: DeferredCardProps) {
  const container = useRef<HTMLDivElement>(null)
  const [activated, setActivated] = useState(
    () => typeof IntersectionObserver === 'undefined',
  )

  useEffect(() => {
    if (activated || !container.current) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        setActivated(true)
        observer.disconnect()
      },
      { rootMargin: '128px' },
    )
    observer.observe(container.current)
    return () => observer.disconnect()
  }, [activated])

  return (
    <div
      ref={container}
      className={cn('min-w-0', className)}
      data-analytics-card-state={activated ? 'active' : 'deferred'}
    >
      {activated ? (
        <CardBoundary label={label}>
          <Suspense fallback={placeholder}>{children}</Suspense>
        </CardBoundary>
      ) : (
        placeholder
      )}
    </div>
  )
}

class CardBoundary extends Component<
  { children: ReactNode; label: string },
  { failed: boolean }
> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    if (!this.state.failed) return this.props.children
    return (
      <section
        className="cp-analytics-card cp-analytics-deferred-error"
        aria-label={this.props.label}
      >
        <h2>{this.props.label}</h2>
        <p role="alert">
          {uiMessageParts(msgCouldNotBeLoaded, { label: this.props.label })}
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.location.reload()}
        >
          {uiMessage(msgReloadAnalytics)}
        </Button>
      </section>
    )
  }
}
