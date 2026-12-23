import { displayDate, message as uiMessage } from '@/lib/i18n'
import {
  msgRatingShortDate,
  msgRatingPastShortDate,
  msgRatingNextPreview,
  msgRatingNextOriginal,
  msgRatingPastOriginal,
} from '@/lib/i18n/quantity-messages'
import {
  msgAgain,
  msgAgainFailedSaveThisWhenYouCouldNotFinish,
  msgAssessment,
  msgCompatibilityEstimateFromVerifiedLegacyEvidence,
  msgEasy,
  msgEasyFastYouSolvedItQuicklyWithClearRecall,
  msgEstimateFailed,
  msgEstimateLoading,
  msgEstimatesCouldNotLoadReviewSavingIsStillAvailable,
  msgEstimating,
  msgFailed,
  msgFailedAttemptSavedAsAgain,
  msgFast,
  msgGood,
  msgGoodStableConceptIsClearImplementationWasSteady,
  msgHard,
  msgHardLaggingYouFinishedButRecallOrImplementationWas,
  msgLagging,
  msgNoEstimate,
  msgReviewAssessment,
  msgStable,
  msgStrictTimingOvertimeForcesAgainForThisAttempt,
  msgUnavailable,
  msgUnhandledAssessmentRating,
} from '@/lib/i18n/messages'
import { useId, type CSSProperties } from 'react'

import type { AssessmentLockReason } from '@/features/assessment'
import type { ReviewRating } from '@/lib/fsrs'
import { cn } from '@/utils/cn'
import type { OverlayReviewPreviewState } from '../../../hooks/use-overlay-review-preview'

type AssessmentOption = {
  label: string
  meaning: string
  rating: ReviewRating
  token: string
}

const assessmentOptions = [
  {
    label: uiMessage(msgEasy),
    meaning: uiMessage(msgFast),
    rating: 'easy',
    token: 'easy',
  },
  {
    label: uiMessage(msgGood),
    meaning: uiMessage(msgStable),
    rating: 'good',
    token: 'good',
  },
  {
    label: uiMessage(msgHard),
    meaning: uiMessage(msgLagging),
    rating: 'hard',
    token: 'hard',
  },
  {
    label: uiMessage(msgAgain),
    meaning: uiMessage(msgFailed),
    rating: 'again',
    token: 'again',
  },
] as const satisfies readonly AssessmentOption[]

type OverlayAssessmentRailProps = {
  isDisabled?: boolean
  lockReason: AssessmentLockReason | null
  selectedRating: ReviewRating
  preview: OverlayReviewPreviewState
  onSelectRating: (rating: ReviewRating) => void
}

export function OverlayAssessmentRail({
  isDisabled,
  lockReason,
  selectedRating,
  preview,
  onSelectRating,
}: OverlayAssessmentRailProps) {
  const idPrefix = useId()
  const selectedOption = assessmentOptions.find(
    (option) => option.rating === selectedRating,
  )

  return (
    <section aria-labelledby="overlay-assessment-heading">
      <h4
        className="mb-2 font-mono text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground"
        id="overlay-assessment-heading"
      >
        {uiMessage(msgAssessment)}
      </h4>
      <div
        aria-label={uiMessage(msgReviewAssessment)}
        className="grid grid-cols-2 gap-px overflow-hidden border border-border bg-card"
        data-cp-rating-options
        role="group"
      >
        {assessmentOptions.map((option) => {
          const selected = option.rating === selectedRating
          const isOptionDisabled =
            isDisabled || (Boolean(lockReason) && !selected)
          const estimate = formatRatingEstimate(preview, option.rating)
          const optionId = `${idPrefix}-${option.rating}`

          return (
            <button
              aria-labelledby={`${optionId}-label ${optionId}-meaning ${optionId}-date`}
              aria-describedby={`${optionId}-description`}
              aria-pressed={selected}
              className={cn(
                'min-w-0 break-words bg-card px-2 py-3 text-center transition-colors',
                'focus-visible:relative focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                'disabled:cursor-not-allowed disabled:opacity-35',
                selected
                  ? 'bg-[color:var(--overlay-rating-bg)] text-[color:var(--overlay-rating-fg)] ring-1 ring-inset ring-[color:var(--overlay-rating-fg)]'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
              disabled={isOptionDisabled}
              key={option.rating}
              onClick={() => onSelectRating(option.rating)}
              style={ratingStyle(option.token)}
              type="button"
            >
              <span className="block font-semibold" id={`${optionId}-label`}>
                {option.label}
              </span>{' '}
              <span
                className="mt-1 block break-words font-mono text-[0.75rem] uppercase tracking-[0.08em]"
                id={`${optionId}-meaning`}
              >
                {option.meaning}
              </span>{' '}
              <span
                className="mt-1 block break-words text-[0.75rem] leading-snug"
                id={`${optionId}-date`}
              >
                {estimate.short}
              </span>
              <span hidden id={`${optionId}-description`}>
                {estimate.accessible}
              </span>
            </button>
          )
        })}
      </div>
      {preview.status === 'unavailable' ? (
        <p className="mt-2 text-base text-muted-foreground" role="status">
          {preview.reason}
        </p>
      ) : preview.status === 'error' ? (
        <p className="mt-2 text-base text-muted-foreground" role="status">
          {uiMessage(msgEstimatesCouldNotLoadReviewSavingIsStillAvailable)}
        </p>
      ) : preview.status === 'ready' &&
        preview.result.evidence === 'legacy-derived' ? (
        <p className="mt-2 text-base text-muted-foreground">
          {uiMessage(msgCompatibilityEstimateFromVerifiedLegacyEvidence)}
        </p>
      ) : null}
      <p
        className="mt-3 border-s-2 border-[color:var(--overlay-rating-fg)] ps-2 text-base leading-snug text-foreground"
        style={ratingStyle(selectedOption?.token ?? 'good')}
      >
        {formatAssessmentHelper(selectedRating, lockReason)}
      </p>
    </section>
  )
}

function formatRatingEstimate(
  preview: OverlayReviewPreviewState,
  rating: ReviewRating,
): { short: string; accessible: string } {
  if (preview.status === 'loading') {
    return {
      short: uiMessage(msgEstimating),
      accessible: uiMessage(msgEstimateLoading),
    }
  }
  if (preview.status === 'error') {
    return {
      short: uiMessage(msgNoEstimate),
      accessible: uiMessage(msgEstimateFailed),
    }
  }
  if (preview.status === 'unavailable') {
    return { short: uiMessage(msgUnavailable), accessible: preview.reason }
  }
  const result = preview.result.ratings[rating]
  const date = new Date(`${result.eligibleOn}T12:00:00`)
  const shortDate = displayDate(date, { month: 'short', day: 'numeric' })
  const fullDate = displayDate(date, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
  const today = new Date()
  const todayKey = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-')
  const past = result.eligibleOn < todayKey
  const update = preview.result.identity.mode === 'update'
  return {
    short: uiMessage(
      past && update ? msgRatingPastShortDate : msgRatingShortDate,
      {
        date: shortDate,
        count: result.studyDays,
      },
    ),
    accessible: uiMessage(
      update
        ? past
          ? msgRatingPastOriginal
          : msgRatingNextOriginal
        : msgRatingNextPreview,
      { date: fullDate, count: result.studyDays },
    ),
  }
}

function ratingStyle(token: string): CSSProperties {
  return {
    '--overlay-rating-bg': `var(--cp-tone-review-${token}-bg)`,
    '--overlay-rating-fg': `var(--cp-tone-review-${token}-fg)`,
  } as CSSProperties
}

function formatAssessmentHelper(
  rating: ReviewRating,
  lockReason: AssessmentLockReason | null,
) {
  if (lockReason === 'hard-mode-overtime') {
    return uiMessage(msgStrictTimingOvertimeForcesAgainForThisAttempt)
  }

  if (lockReason === 'failed') {
    return uiMessage(msgFailedAttemptSavedAsAgain)
  }

  switch (rating) {
    case 'easy':
      return uiMessage(msgEasyFastYouSolvedItQuicklyWithClearRecall)
    case 'good':
      return uiMessage(msgGoodStableConceptIsClearImplementationWasSteady)
    case 'hard':
      return uiMessage(msgHardLaggingYouFinishedButRecallOrImplementationWas)
    case 'again':
      return uiMessage(msgAgainFailedSaveThisWhenYouCouldNotFinish)
    default:
      return assertNever(rating)
  }
}

function assertNever(value: never): never {
  void value
  throw new Error(uiMessage(msgUnhandledAssessmentRating))
}
