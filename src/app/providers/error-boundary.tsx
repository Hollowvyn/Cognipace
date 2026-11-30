import { Component, useId, type ReactNode } from 'react'

import { SurfaceRoot } from '@/components/ui/surface'
import { Button } from '@/components/ui/button'
import type { SurfaceName } from '@/components/ui/types'
import { message as uiMessage } from '@/lib/i18n'
import {
  msgSurfaceError,
  msgCouldNotRenderView,
  msgViewUnavailableRetry,
  msgRetry,
} from '@/lib/i18n/messages'

type ErrorBoundaryProps = {
  children: ReactNode
  fallback?: ReactNode
  surface?: SurfaceName
}

type ErrorBoundaryState = {
  failed: boolean
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = {
    failed: false,
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { failed: true }
  }

  override componentDidCatch() {
    console.error('CogniPace surface failed', { code: 'CP_RENDER_FAILED' })
  }

  override render() {
    if (this.state.failed) {
      return (
        this.props.fallback ?? (
          <SurfaceFailure
            surface={this.props.surface ?? 'dashboard'}
            onRetry={() => this.setState({ failed: false })}
          />
        )
      )
    }

    return this.props.children
  }
}

function SurfaceFailure({
  surface,
  onRetry,
}: {
  surface: SurfaceName
  onRetry: () => void
}) {
  const id = useId()
  const Heading = surface === 'overlay' ? 'h2' : 'h1'
  return (
    <SurfaceRoot
      asChild
      surface={surface}
      lang="en"
      dir="ltr"
      className={
        surface === 'overlay'
          ? 'max-h-[calc(100dvh-2rem)] w-[min(26.25rem,calc(100vw-2rem))] overflow-y-auto p-4'
          : 'max-w-full p-4'
      }
    >
      <section role="alert" aria-labelledby={id}>
        <p className="m-0 text-[length:var(--cp-kicker-font-size)] font-bold uppercase leading-none text-muted-foreground">
          {uiMessage(msgSurfaceError)}
        </p>
        <Heading
          id={id}
          className="mt-1 text-[length:var(--cp-title-font-size)] font-bold leading-tight text-foreground"
        >
          {uiMessage(msgCouldNotRenderView)}
        </Heading>
        <p className="mt-1 text-[length:var(--cp-copy-font-size)] leading-relaxed text-muted-foreground">
          {uiMessage(msgViewUnavailableRetry)}
        </p>
        <Button className="mt-3 max-w-full" onClick={onRetry}>
          {uiMessage(msgRetry)}
        </Button>
      </section>
    </SurfaceRoot>
  )
}
