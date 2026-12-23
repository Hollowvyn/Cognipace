import { message as uiMessage } from '@/lib/i18n'
import {
  msgCogniPace,
  msgCogniPaceOpenOverview,
  msgCogniPacePractice,
  msgLoadingSavedPractice,
  msgOpenSettings,
  msgPracticeDataIsUnavailableTryAgainToLoadYour,
  msgPracticeDataRecovery,
  msgRetryLoadingPractice,
} from '@/lib/i18n/messages'
import { Settings } from 'lucide-react'

import { Button } from '@/components/ui/button'

import { IconButton } from '@/components/ui/icon-button'
import { SurfaceRoot } from '@/components/ui/surface'
import type { PopupAppShellController } from '@/features/app-shell'

import { MetricTiles } from './components/metric-tiles'
import { RecommendationCard } from './components/recommendation-card'
import { ScopedStatus } from './components/scoped-status'
import { StudyModeCard } from './components/study-mode-card'

export function PopupShell({
  controller,
}: {
  controller: PopupAppShellController
}) {
  const {
    actions,
    canShuffleRecommendation,
    canToggleStudyMode,
    data,
    extraPractice,
    isUpdatingStudyMode,
    status,
    view,
  } = controller
  const surfaceStatus = status?.scope === 'surface' ? status : null

  return (
    <SurfaceRoot
      className="flex flex-col gap-[var(--cp-surface-gap)] p-[var(--cp-surface-padding)]"
      surface="popup"
      theme={data.settings.appearance.themeMode}
    >
      <header className="flex items-center justify-between gap-3">
        <h1
          aria-label={uiMessage(msgCogniPacePractice)}
          className="m-0 min-w-0"
        >
          <button
            aria-label={uiMessage(msgCogniPaceOpenOverview)}
            className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-[var(--cp-control-radius)] border-0 bg-transparent p-0 text-start text-[length:var(--cp-title-font-size)] font-extrabold leading-tight text-foreground transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            onClick={actions.openOverview}
            type="button"
          >
            <span
              aria-hidden="true"
              className="grid size-7 shrink-0 place-items-center rounded-[var(--cp-radius-md)] bg-primary text-[0.8125rem] font-extrabold leading-none text-primary-foreground"
            >
              <svg
                aria-hidden="true"
                focusable="false"
                viewBox="0 0 24 24"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
              >
                <path d="M16 6a7 7 0 1 0 0 12" />
              </svg>
            </span>
            <span className="min-w-0 break-words">
              {uiMessage(msgCogniPace)}
            </span>
          </button>
        </h1>
        <IconButton
          label={uiMessage(msgOpenSettings)}
          onClick={actions.openSettings}
          tooltip={uiMessage(msgOpenSettings)}
          variant="ghost"
        >
          <Settings aria-hidden="true" />
        </IconButton>
      </header>

      <ScopedStatus status={surfaceStatus} />

      {controller.loadState === 'ready' ? (
        <>
          <MetricTiles metrics={data.metrics} />

          <RecommendationCard
            canShuffle={canShuffleRecommendation}
            extraPractice={extraPractice}
            onOpenProblem={actions.openProblem}
            onOpenProblemDetails={actions.openProblemDetails}
            onRequestExtraPractice={actions.requestExtraPractice}
            onShuffle={actions.shuffleRecommendation}
            status={status?.scope === 'recommendation' ? status : null}
            view={view.recommendation}
          />

          <StudyModeCard
            isModeActionDisabled={!canToggleStudyMode || isUpdatingStudyMode}
            onOpenProblem={actions.openProblem}
            onOpenTracks={actions.openTracks}
            onToggleStudyMode={actions.toggleStudyMode}
            status={status?.scope === 'track' ? status : null}
            view={view.studyMode}
          />
        </>
      ) : controller.loadState === 'error' ? (
        <section
          aria-label={uiMessage(msgPracticeDataRecovery)}
          className="grid gap-3"
        >
          <p>{uiMessage(msgPracticeDataIsUnavailableTryAgainToLoadYour)}</p>
          <Button onClick={actions.retryLoad}>
            {uiMessage(msgRetryLoadingPractice)}
          </Button>
        </section>
      ) : (
        <p role="status">{uiMessage(msgLoadingSavedPractice)}</p>
      )}
    </SurfaceRoot>
  )
}
