import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgCouldNotLoadTheNextProblem,
  msgFindingNextProblem,
  msgOpen,
  msgOpen258f42,
  msgUpNext567bfc,
} from '@/lib/i18n/messages'
import { ArrowRight, LoaderCircle } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { createLeetCodeProblemUrl } from '@/lib/leetcode'

import type { OverlayNextStepState } from '../../../domain'

type OverlayNextCardProps = {
  nextStep: OverlayNextStepState
}

export function OverlayNextCard({ nextStep }: OverlayNextCardProps) {
  if (nextStep.status === 'hidden') {
    return null
  }

  if (nextStep.status === 'loading') {
    return (
      <section
        aria-label={uiMessage(msgUpNext567bfc)}
        aria-live="polite"
        className="border border-border bg-card p-3"
      >
        <div className="flex items-center gap-2 text-[0.8rem] text-muted-foreground">
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
          <span>{nextStep.message ?? uiMessage(msgFindingNextProblem)}</span>
        </div>
      </section>
    )
  }

  if (nextStep.status === 'error') {
    return (
      <section
        aria-label={uiMessage(msgUpNext567bfc)}
        aria-live="polite"
        className="border border-border bg-card p-3"
      >
        <div className="font-mono text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {uiMessage(msgUpNext567bfc)}
        </div>
        <p className="m-0 mt-2 text-base text-destructive">
          {nextStep.message ?? uiMessage(msgCouldNotLoadTheNextProblem)}
        </p>
      </section>
    )
  }

  const value = nextStep.value

  if (!value) {
    return null
  }

  return (
    <section
      aria-label={uiMessage(msgUpNext567bfc)}
      aria-live="polite"
      className="border border-border bg-card p-3"
    >
      <div className="font-mono text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {uiMessage(msgUpNext567bfc)}
      </div>
      <div className="mt-2 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h4 className="m-0 truncate font-mono text-[0.86rem] font-semibold text-foreground">
            <bdi>{value.title}</bdi>
          </h4>
          <p className="m-0 mt-1 truncate text-base text-muted-foreground">
            {value.detail}
          </p>
        </div>
        {value.problem ? (
          <Button asChild size="sm" variant="outline">
            <a
              aria-label={uiMessage(msgOpen, { title: value.title })}
              href={createLeetCodeProblemUrl(value.problem.problemSlug)}
            >
              {uiMessageParts(msgOpen258f42, {
                arrowRight: <ArrowRight aria-hidden="true" />,
              })}
            </a>
          </Button>
        ) : null}
      </div>
    </section>
  )
}
