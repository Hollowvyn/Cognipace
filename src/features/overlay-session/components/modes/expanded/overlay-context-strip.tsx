import { displayEnumLabel } from '@/lib/i18n/enum-labels'
import { message as uiMessage } from '@/lib/i18n'
import {
  msgAfterFirstSubmission,
  msgFIRSTSOLVE,
  msgLastSubmitted,
  msgNEWPROBLEM,
  msgNextDue,
  msgNoSubmissionsYet,
  msgSubmissionStatus,
  msgText3eb416,
} from '@/lib/i18n/messages'
import type { OverlayAppShellData } from '@/features/app-shell'

import { formatOverlayDateTime } from '../../../domain'

type OverlayContextStripProps = {
  context: OverlayAppShellData['overlay'] | null
  isSubmitted: boolean
}

export function OverlayContextStrip({
  context,
  isSubmitted,
}: OverlayContextStripProps) {
  const practice = context?.practice
  const sessionLabel = practice?.isStarted
    ? displayEnumLabel('recall')
    : uiMessage(msgFIRSTSOLVE)
  const stateLabel = practice?.isStarted
    ? displayEnumLabel(practice.phase)
    : isSubmitted
      ? displayEnumLabel('saved')
      : uiMessage(msgNEWPROBLEM)

  return (
    <div className="flex min-h-10 items-center border-b border-border bg-muted px-3 text-[0.75rem] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 break-words">
        <span className="min-w-0 max-w-full">
          <bdi>{sessionLabel}</bdi>
        </span>
        <span className="text-border">{uiMessage(msgText3eb416)}</span>
        <span className="min-w-0 max-w-full">
          <bdi>{stateLabel}</bdi>
        </span>
      </div>
    </div>
  )
}

export function OverlaySubmissionSummary({
  context,
}: {
  context: OverlayAppShellData['overlay'] | null
}) {
  const practice = context?.practice
  const lastSubmittedAt =
    practice?.latestAttempt?.reviewedAt ?? practice?.lastReviewedAt ?? null
  const nextReviewAt = practice?.dueAt ?? null
  const hasSubmission = Boolean(practice?.isStarted || lastSubmittedAt)

  if (!hasSubmission) {
    return (
      <section
        aria-label={uiMessage(msgSubmissionStatus)}
        className="min-w-0 break-words border border-border bg-card px-4 py-3"
      >
        <div className="font-mono text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          {uiMessage(msgNoSubmissionsYet)}
        </div>
        <p className="m-0 mt-1 text-base font-semibold leading-snug text-foreground">
          {uiMessage(msgAfterFirstSubmission)}
        </p>
      </section>
    )
  }

  return (
    <section
      aria-label={uiMessage(msgSubmissionStatus)}
      className="grid min-w-0 grid-cols-2 gap-2 text-[0.75rem]"
      data-cp-overlay-submission-summary
    >
      <SubmissionStatusCard
        label={uiMessage(msgLastSubmitted)}
        value={formatOverlayDateTime(lastSubmittedAt)}
      />
      <SubmissionStatusCard
        label={uiMessage(msgNextDue)}
        value={formatOverlayDateTime(nextReviewAt)}
        tone={
          practice?.isOverdue
            ? 'danger'
            : practice?.isDue
              ? 'warning'
              : 'neutral'
        }
      />
    </section>
  )
}

function SubmissionStatusCard({
  label,
  tone = 'neutral',
  value,
}: {
  label: string
  tone?: 'neutral' | 'warning' | 'danger'
  value: string
}) {
  const toneClassName = {
    neutral: 'text-foreground',
    warning: 'text-[color:var(--cp-tone-warning-fg)]',
    danger: 'text-destructive',
  }[tone]

  return (
    <div className="min-w-0 border border-border bg-card px-3 py-2">
      <div className="min-w-0 break-words font-mono uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </div>
      <div
        className={`mt-1 min-w-0 break-words font-semibold ${toneClassName}`}
      >
        {value}
      </div>
    </div>
  )
}
