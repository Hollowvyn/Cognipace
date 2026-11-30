import { msgTrackProgressComplete } from '@/lib/i18n/quantity-messages'
import { displayPercent, message as uiMessage } from '@/lib/i18n'

import {
  msgActiveTrack,
  msgContinueTrack,
  msgFreestyleMode,
  msgOpenTracksb18946,
  msgUpNext,
} from '@/lib/i18n/messages'
import { Map } from 'lucide-react'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { Surface } from '@/components/ui/surface'
import type {
  AppShellProblemSummary,
  PopupControllerStatus,
  PopupStudyModeView,
} from '@/features/app-shell'

import { ScopedStatus } from './scoped-status'

type StudyModeCardProps = {
  isModeActionDisabled: boolean
  onOpenProblem: (
    problem: AppShellProblemSummary,
    scope: 'recommendation' | 'track',
  ) => void
  onOpenTracks: () => void
  onToggleStudyMode: () => void
  status: Exclude<PopupControllerStatus, null> | null
  view: PopupStudyModeView
}

type StudyPlanStudyModeView = Extract<PopupStudyModeView, { kind: 'studyPlan' }>
type StudyModeStatus = Exclude<PopupControllerStatus, null> | null

export function StudyModeCard({
  isModeActionDisabled,
  onOpenProblem,
  onOpenTracks,
  onToggleStudyMode,
  status,
  view,
}: StudyModeCardProps) {
  const titleId = 'popup-study-mode-title'
  return (
    <StudyModeSurface titleId={titleId}>
      {view.kind === 'freePractice' ? (
        <>
          <StudyModeTitleBlock
            kicker={uiMessage(msgFreestyleMode)}
            title={view.title}
            titleId={titleId}
          />
          <StudyModeBody>
            <bdi>{view.body}</bdi>
          </StudyModeBody>
        </>
      ) : (
        <>
          <ActiveTrackHeader
            onOpenTracks={onOpenTracks}
            title={view.title}
            titleId={titleId}
          />
          <StudyModeBody>
            <bdi>{view.body}</bdi>
          </StudyModeBody>
          <TrackProgressBadges
            groupTitle={view.groupTitle}
            progressPercent={view.progressPercent}
            targetStatus={view.targetStatus}
          />
          {view.nextProblem ? (
            <NextTrackProblem
              nextProblem={view.nextProblem}
              onOpenProblem={onOpenProblem}
            />
          ) : null}
        </>
      )}
      <StudyModeFooter
        isModeActionDisabled={isModeActionDisabled}
        label={view.modeActionLabel}
        onToggleStudyMode={onToggleStudyMode}
        status={status}
      />
    </StudyModeSurface>
  )
}

function StudyModeSurface({
  children,
  titleId,
}: {
  children: ReactNode
  titleId: string
}) {
  return <Surface aria-labelledby={titleId}>{children}</Surface>
}

function StudyModeTitleBlock({
  kicker,
  title,
  titleVariant = 'default',
  titleId,
}: {
  kicker: string
  title: string
  titleVariant?: 'default' | 'clamped'
  titleId: string
}) {
  const titleClassName =
    titleVariant === 'clamped'
      ? 'mt-1 text-[length:var(--cp-title-font-size)] font-bold leading-tight text-foreground'
      : 'mt-1 text-[length:var(--cp-title-font-size)] font-bold leading-tight text-foreground'

  return (
    <>
      <p className="m-0 text-[length:var(--cp-kicker-font-size)] font-bold uppercase leading-none text-muted-foreground">
        {kicker}
      </p>
      <h2 className={titleClassName} id={titleId}>
        <bdi>{title}</bdi>
      </h2>
    </>
  )
}

function ActiveTrackHeader({
  onOpenTracks,
  title,
  titleId,
}: {
  onOpenTracks: () => void
  title: string
  titleId: string
}) {
  return (
    <div className="grid gap-3">
      <div className="min-w-0 pe-1">
        <StudyModeTitleBlock
          kicker={uiMessage(msgActiveTrack)}
          title={title}
          titleVariant="clamped"
          titleId={titleId}
        />
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <IconButton
          label={uiMessage(msgOpenTracksb18946)}
          onClick={onOpenTracks}
          size="sm"
          tooltip={uiMessage(msgOpenTracksb18946)}
          variant="ghost"
        >
          <Map aria-hidden="true" />
        </IconButton>
      </div>
    </div>
  )
}

function StudyModeBody({
  children,
  variant = 'default',
}: {
  children: ReactNode
  variant?: 'default' | 'clamped'
}) {
  const className =
    variant === 'clamped'
      ? 'mt-2 text-[length:var(--cp-copy-font-size)] leading-relaxed text-muted-foreground'
      : 'mt-2 text-[length:var(--cp-copy-font-size)] leading-relaxed text-muted-foreground'

  return <p className={className}>{children}</p>
}

function TrackProgressBadges({
  groupTitle,
  progressPercent,
  targetStatus,
}: {
  groupTitle: string | null
  progressPercent: number | null
  targetStatus: StudyPlanStudyModeView['targetStatus']
}) {
  if (progressPercent === null) {
    return null
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-1.5">
      {groupTitle ? (
        <Badge tone="neutral" variant="outline">
          <bdi>{groupTitle}</bdi>
        </Badge>
      ) : null}
      <Badge tone="neutral" variant="outline">
        <span className="sr-only">
          {uiMessage(msgTrackProgressComplete, {
            percent: displayPercent(progressPercent / 100, {
              maximumFractionDigits: 2,
            }),
          })}
        </span>
        <span aria-hidden="true">
          {displayPercent(progressPercent / 100, { maximumFractionDigits: 2 })}
        </span>
      </Badge>
      {targetStatus ? (
        <Badge tone={targetStatus.tone}>{targetStatus.label}</Badge>
      ) : null}
    </div>
  )
}

function NextTrackProblem({
  nextProblem,
  onOpenProblem,
}: {
  nextProblem: AppShellProblemSummary
  onOpenProblem: (
    problem: AppShellProblemSummary,
    scope: 'recommendation' | 'track',
  ) => void
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[var(--cp-radius-md)] border border-border bg-muted px-3 py-2">
      <div className="min-w-0 flex-1 basis-40">
        <p className="m-0 text-[length:var(--cp-kicker-font-size)] font-bold uppercase leading-none text-muted-foreground">
          {uiMessage(msgUpNext)}
        </p>
        <p className="mt-1 text-base font-semibold leading-tight text-foreground">
          <bdi>{nextProblem.title}</bdi>
        </p>
      </div>
      <Button
        className="min-w-0 max-w-full whitespace-normal break-words"
        onClick={() => onOpenProblem(nextProblem, 'track')}
        size="sm"
        variant="outline"
      >
        {uiMessage(msgContinueTrack)}
      </Button>
    </div>
  )
}

function StudyModeFooter({
  isModeActionDisabled,
  label,
  onToggleStudyMode,
  status,
}: {
  isModeActionDisabled: boolean
  label: string
  onToggleStudyMode: () => void
  status: StudyModeStatus
}) {
  return (
    <>
      <ScopedStatus status={status} />
      <div className="mt-3 flex items-center gap-2">
        <Button
          className="flex-1 aria-disabled:cursor-wait aria-disabled:opacity-50"
          aria-disabled={isModeActionDisabled || undefined}
          onClick={() => {
            if (!isModeActionDisabled) onToggleStudyMode()
          }}
          variant="outline"
        >
          {label}
        </Button>
      </div>
    </>
  )
}
