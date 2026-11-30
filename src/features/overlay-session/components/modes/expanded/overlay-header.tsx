import { message as uiMessage } from '@/lib/i18n'
import {
  msgCogniPaceReviewOverlay,
  msgCollapseOverlay,
  msgDockOverlay,
  msgOpenSettings,
} from '@/lib/i18n/messages'
import { ChevronsDown, PanelRightClose, Settings } from 'lucide-react'

import type { AppShellProblemSummary } from '@/features/app-shell'
import { ProblemDifficultyBadge } from '@/features/problems'

import { OverlayControlButton } from '../../shared/overlay-control-button'

type OverlayHeaderProps = {
  problem: AppShellProblemSummary | null
  title: string
  titleId: string
  onCollapse: () => void
  onDock: () => void
  onSettings: () => void
}

export function OverlayHeader({
  problem,
  title,
  titleId,
  onCollapse,
  onDock,
  onSettings,
}: OverlayHeaderProps) {
  return (
    <header
      className="flex min-h-14 items-center gap-2 border-b border-border px-3"
      data-cp-overlay-header
    >
      <div
        className="flex shrink-0 items-center gap-1"
        data-cp-overlay-header-controls
      >
        <OverlayControlButton
          stopClickPropagation
          label={uiMessage(msgCollapseOverlay)}
          onClick={onCollapse}
        >
          <ChevronsDown className="size-4" />
        </OverlayControlButton>
        <OverlayControlButton
          stopClickPropagation
          label={uiMessage(msgOpenSettings)}
          onClick={onSettings}
        >
          <Settings className="size-4" />
        </OverlayControlButton>
        <OverlayControlButton
          stopClickPropagation
          label={uiMessage(msgDockOverlay)}
          onClick={onDock}
        >
          <PanelRightClose className="size-4" />
        </OverlayControlButton>
      </div>

      <h2
        className="min-w-0 flex-1 break-words text-[1rem] font-semibold leading-tight text-foreground"
        id={titleId}
        aria-label={uiMessage(msgCogniPaceReviewOverlay, { title })}
      >
        <bdi>{title}</bdi>
      </h2>

      <ProblemDifficultyBadge difficulty={problem?.difficulty} />
    </header>
  )
}
