import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgRecommendationAnnouncement,
  msgExtraPractice,
  msgFindingExtraPractice,
  msgNoFutureReviewCardsAvailableForExtraPractice,
  msgOpenExtraPractice,
  msgOpenProblem,
  msgRecommendationUpdate,
  msgRecommendedNow,
  msgShuffleRecommendation,
  msgViewProblemDetails,
} from '@/lib/i18n/messages'
import { useState } from 'react'
import { ExternalLink, NotebookText, Shuffle } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { Surface } from '@/components/ui/surface'
import type {
  AppShellProblemSummary,
  PopupAppShellController,
  PopupControllerStatus,
  PopupRecommendationView,
} from '@/features/app-shell'
import { ProblemDifficultyBadge } from '@/features/problems/badges'

import { ScopedStatus } from './scoped-status'

type RecommendationCardProps = {
  canShuffle: boolean
  extraPractice: PopupAppShellController['extraPractice']
  onOpenProblem: (
    problem: AppShellProblemSummary,
    scope: 'recommendation' | 'track',
  ) => void
  onOpenProblemDetails: (problemSlug: string) => void
  onShuffle: () => void
  onRequestExtraPractice: () => void
  status: Exclude<PopupControllerStatus, null> | null
  view: PopupRecommendationView
}

export function RecommendationCard({
  canShuffle,
  extraPractice,
  onOpenProblem,
  onOpenProblemDetails,
  onRequestExtraPractice,
  onShuffle,
  status,
  view,
}: RecommendationCardProps) {
  const problem = view.problem
  const [hasShuffled, setHasShuffled] = useState(false)

  return (
    <Surface aria-labelledby="popup-recommendation-title">
      <div className="grid gap-3">
        <div className="min-w-0 pe-1">
          <p className="m-0 text-[length:var(--cp-kicker-font-size)] font-bold uppercase leading-none text-muted-foreground">
            {uiMessage(msgRecommendedNow)}
          </p>
          <h2
            className="mt-1 text-[length:var(--cp-title-font-size)] font-bold leading-tight text-foreground"
            id="popup-recommendation-title"
          >
            <bdi>{view.title}</bdi>
          </h2>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {problem ? (
            <IconButton
              label={uiMessage(msgViewProblemDetails)}
              onClick={() => onOpenProblemDetails(problem.problemSlug)}
              size="sm"
              tooltip={uiMessage(msgViewProblemDetails)}
              variant="ghost"
            >
              <NotebookText aria-hidden="true" />
            </IconButton>
          ) : null}
          {canShuffle ? (
            <IconButton
              label={uiMessage(msgShuffleRecommendation)}
              onClick={() => {
                setHasShuffled(true)
                onShuffle()
              }}
              size="sm"
              tooltip={uiMessage(msgShuffleRecommendation)}
              variant="ghost"
            >
              <Shuffle aria-hidden="true" />
            </IconButton>
          ) : null}
        </div>
      </div>

      {problem ? (
        <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1.5">
          {view.reason ? (
            <Badge className="shrink-0" tone={view.reason.tone}>
              {view.reason.label}
            </Badge>
          ) : null}
          {view.difficulty ? (
            <ProblemDifficultyBadge
              className="shrink-0"
              difficulty={view.difficulty}
            />
          ) : null}
        </div>
      ) : (
        <p className="mt-2 text-[length:var(--cp-copy-font-size)] leading-relaxed text-muted-foreground">
          {view.emptyCopy}
        </p>
      )}

      <div className="mt-4">
        <Button
          className="w-full"
          disabled={!problem}
          onClick={() => {
            if (problem) {
              onOpenProblem(problem, 'recommendation')
            }
          }}
          variant="primary"
        >
          {uiMessageParts(msgOpenProblem, {
            externalLink: (
              <ExternalLink aria-hidden="true" data-icon="inline-start" />
            ),
          })}
        </Button>
      </div>

      <p
        role="status"
        aria-label={uiMessage(msgRecommendationUpdate)}
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {hasShuffled ? (
          <bdi>
            {uiMessage(msgRecommendationAnnouncement, {
              title: view.title,
              reason: view.reason?.label ?? '',
            })}
          </bdi>
        ) : null}
      </p>
      <ScopedStatus status={status} />

      <div className="mt-4 grid gap-2 border-t border-border pt-4">
        <Button
          disabled={extraPractice.isLoading}
          onClick={onRequestExtraPractice}
          variant="outline"
        >
          {uiMessage(msgExtraPractice)}
        </Button>
        {extraPractice.isLoading ? (
          <p role="status">{uiMessage(msgFindingExtraPractice)}</p>
        ) : extraPractice.error ? (
          <p role="alert">{extraPractice.error}</p>
        ) : extraPractice.item ? (
          <div className="grid gap-2">
            <p className="m-0 font-semibold">
              <bdi>{extraPractice.item.title}</bdi>
            </p>
            <Button
              onClick={() =>
                onOpenProblem(
                  {
                    problemSlug: extraPractice.item!.problemSlug,
                    title: extraPractice.item!.title,
                    difficulty: extraPractice.item!.difficulty,
                    isPremium: extraPractice.item!.isPremium,
                  },
                  'recommendation',
                )
              }
              variant="outline"
            >
              {uiMessage(msgOpenExtraPractice)}
            </Button>
          </div>
        ) : extraPractice.hasRequested ? (
          <p role="status">
            {uiMessage(msgNoFutureReviewCardsAvailableForExtraPractice)}
          </p>
        ) : null}
      </div>
    </Surface>
  )
}
