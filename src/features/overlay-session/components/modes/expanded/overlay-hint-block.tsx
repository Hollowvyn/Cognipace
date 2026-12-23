import { displayEnumLabel } from '@/lib/i18n/enum-labels'
import { message as uiMessage } from '@/lib/i18n'
import {
  msgAIHints,
  msgAISettings,
  msgAll3HintsRequested,
  msgBasedOnCodeWhenRequested,
  msgGeneratingHint,
  msgGetNextHint,
  msgHintsOf3,
  msgReadingCodeAndProblemDetails,
  msgRetryHints,
} from '@/lib/i18n/messages'
import { Button } from '@/components/ui/button'

import type { OverlayHintState } from '../../../hooks/use-leetcode-code-hints'

type OverlayHintBlockProps = {
  state: OverlayHintState
  onRevealNext?: (() => void) | undefined
  onRetry?: (() => void) | undefined
  onSettings?: (() => void) | undefined
}

export function OverlayHintBlock({
  state,
  onRevealNext,
  onRetry,
  onSettings,
}: OverlayHintBlockProps) {
  if (!state.isOpen || state.status === 'idle') return null

  return (
    <section
      aria-label={uiMessage(msgAIHints)}
      aria-busy={state.status === 'pending'}
      className="mt-3 grid gap-3 rounded-lg border border-border p-3"
    >
      <h5 id="overlay-ai-hints-heading" className="text-base font-semibold">
        {uiMessage(msgHintsOf3, { length: state.history.length })}
      </h5>
      <p className="text-base text-muted-foreground">
        {uiMessage(msgBasedOnCodeWhenRequested)}
      </p>
      {state.history.length ? (
        <ol className="list-decimal space-y-2 ps-5 text-base">
          {state.history.map(({ hint }, index) => (
            <li key={index} className="break-words whitespace-pre-wrap">
              <span className="mb-1 block text-xs font-medium text-muted-foreground">
                {displayEnumLabel(hint.strength)}
              </span>
              {hint.text}
            </li>
          ))}
        </ol>
      ) : null}
      {state.status === 'pending' ? (
        <>
          <p role="status" className="text-base text-muted-foreground">
            {state.phase === 'preparation'
              ? uiMessage(msgReadingCodeAndProblemDetails)
              : uiMessage(msgGeneratingHint)}
          </p>
          {state.history.length ? (
            <Button variant="outline" size="sm" disabled>
              {uiMessage(msgGetNextHint)}
            </Button>
          ) : null}
        </>
      ) : state.status === 'ready' ? (
        state.history.length < 3 ? (
          <Button variant="outline" size="sm" onClick={onRevealNext}>
            {uiMessage(msgGetNextHint)}
          </Button>
        ) : (
          <p role="status" className="text-base text-muted-foreground">
            {uiMessage(msgAll3HintsRequested)}
          </p>
        )
      ) : (
        <>
          <p role="status" className="text-base text-muted-foreground">
            {state.message}
          </p>
          <div className="flex flex-wrap gap-2">
            {state.canRetry ? (
              <Button variant="outline" size="sm" onClick={onRetry}>
                {uiMessage(msgRetryHints)}
              </Button>
            ) : null}
            {state.showSettings ? (
              <Button variant="ghost" size="sm" onClick={onSettings}>
                {uiMessage(msgAISettings)}
              </Button>
            ) : null}
          </div>
        </>
      )}
    </section>
  )
}
