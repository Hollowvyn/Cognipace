import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgCreateOrImportATrackToOrganizeOrderedGroups,
  msgFailedToLoadTracks,
  msgLoadingTracks,
  msgNoActiveTrackSelected,
  msgNoTracksYet,
  msgRetry49ce3f,
  msgSetATrackActiveFromTheListBelow,
} from '@/lib/i18n/messages'
import {
  useProblemDataConfirmation,
  type ProblemDataConfirmation,
} from '@/features/problems'
import { RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { Surface } from '@/components/ui/surface'
import type {
  RenderProblemAction,
  RenderProblemEditAction,
} from '@/features/problems'

import { useTrackWorkspace } from '../api/tracks-api'
import type {
  SerializedTrack,
  TrackWorkspaceResponse,
} from '../api/tracks-contracts'
import {
  ActiveTrackWorkspace,
  type RenderTrackEditAction,
} from './active-track-workspace'
import { OtherTracksAccordion } from './other-tracks-accordion'

export interface TracksScreenProps {
  importTrackAction?: ReactNode
  newTrackAction: ReactNode
  renderEditProblemAction: RenderProblemEditAction
  renderViewProblemAction?: RenderProblemAction | undefined
  renderEditTrackAction: RenderTrackEditAction
}

function TracksScreenContent({
  confirmation,
  importTrackAction,
  newTrackAction,
  renderEditProblemAction,
  renderViewProblemAction,
  renderEditTrackAction,
}: TracksScreenProps & { confirmation: ProblemDataConfirmation }) {
  const workspaceQuery = useTrackWorkspace({ surface: 'dashboard' })
  const workspace = workspaceQuery.data

  if (workspaceQuery.isPending || !workspaceQuery.isFetchedAfterMount) {
    return <TracksLoadingState />
  }

  if (workspaceQuery.isError || !workspace) {
    return (
      <TracksErrorState
        onRetry={() => {
          void workspaceQuery.refetch()
        }}
      />
    )
  }

  return (
    <TracksWorkspaceView
      importTrackAction={importTrackAction}
      newTrackAction={newTrackAction}
      confirmation={confirmation}
      renderEditProblemAction={renderEditProblemAction}
      renderViewProblemAction={renderViewProblemAction}
      renderEditTrackAction={renderEditTrackAction}
      workspace={workspace}
    />
  )
}

function TracksWorkspaceView({
  confirmation,
  importTrackAction,
  newTrackAction,
  renderEditProblemAction,
  renderViewProblemAction,
  renderEditTrackAction,
  workspace,
}: {
  importTrackAction?: ReactNode
  newTrackAction: ReactNode
  renderEditProblemAction: RenderProblemEditAction
  renderViewProblemAction?: RenderProblemAction | undefined
  renderEditTrackAction: RenderTrackEditAction
  confirmation: ProblemDataConfirmation
  workspace: TrackWorkspaceResponse
}) {
  if (workspace.tracks.length === 0) {
    return (
      <NoTracksState
        importTrackAction={importTrackAction}
        newTrackAction={newTrackAction}
      />
    )
  }

  return (
    <TracksFrame>
      {workspace.activeTrack ? (
        <ActiveTrackWorkspace
          key={workspace.activeTrack.track.id}
          activeTrack={workspace.activeTrack}
          dueCount={workspace.dueCount}
          generatedAt={workspace.generatedAt}
          groups={workspace.activeTrackGroups}
          confirmation={confirmation}
          renderEditProblemAction={renderEditProblemAction}
          renderViewProblemAction={renderViewProblemAction}
          renderEditTrackAction={renderEditTrackAction}
          rows={workspace.activeTrackRows}
        />
      ) : (
        <NoActiveTrackState />
      )}
      <OtherTracksAccordion
        importTrackAction={importTrackAction}
        activeTrackId={workspace.activeTrack?.track.id ?? null}
        generatedAt={workspace.generatedAt}
        newTrackAction={newTrackAction}
        renderEditTrackAction={renderEditTrackAction}
        tracks={workspace.tracks}
      />
    </TracksFrame>
  )
}

function TracksLoadingState() {
  return (
    <TracksFrame>
      <Surface className="w-full">
        <InlineStatus>{uiMessage(msgLoadingTracks)}</InlineStatus>
      </Surface>
    </TracksFrame>
  )
}

function TracksErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <TracksFrame>
      <Surface className="grid w-full gap-3">
        <InlineStatus role="alert" tone="danger">
          {uiMessage(msgFailedToLoadTracks)}
        </InlineStatus>
        <div>
          <Button onClick={onRetry} size="sm" variant="outline">
            {uiMessageParts(msgRetry49ce3f, {
              refreshCw: <RefreshCw aria-hidden="true" />,
            })}
          </Button>
        </div>
      </Surface>
    </TracksFrame>
  )
}

function NoTracksState({
  importTrackAction,
  newTrackAction,
}: {
  importTrackAction?: ReactNode
  newTrackAction: ReactNode
}) {
  return (
    <TracksFrame>
      <Surface className="grid w-full gap-3">
        <div className="grid gap-1">
          <h2 className="m-0 text-[length:var(--cp-title-font-size)] font-bold leading-tight text-foreground">
            {uiMessage(msgNoTracksYet)}
          </h2>
          <p className="m-0 max-w-2xl text-[length:var(--cp-copy-font-size)] leading-relaxed text-muted-foreground">
            {uiMessage(msgCreateOrImportATrackToOrganizeOrderedGroups)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {newTrackAction}
          {importTrackAction}
        </div>
      </Surface>
    </TracksFrame>
  )
}

function NoActiveTrackState() {
  return (
    <Surface className="grid w-full gap-3">
      <div className="grid gap-1">
        <h2 className="m-0 text-[length:var(--cp-title-font-size)] font-bold leading-tight text-foreground">
          {uiMessage(msgNoActiveTrackSelected)}
        </h2>
        <p className="m-0 max-w-2xl text-[length:var(--cp-copy-font-size)] leading-relaxed text-muted-foreground">
          {uiMessage(msgSetATrackActiveFromTheListBelow)}
        </p>
      </div>
    </Surface>
  )
}

function TracksFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-[var(--cp-surface-gap)]">{children}</div>
  )
}

export type { RenderTrackEditAction, SerializedTrack }

export function TracksScreen(
  props: Omit<Parameters<typeof TracksScreenContent>[0], 'confirmation'>,
) {
  const confirmation = useProblemDataConfirmation()
  return (
    <>
      <TracksScreenContent {...props} confirmation={confirmation} />
      {confirmation.dialog}
    </>
  )
}
