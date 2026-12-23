import { msgTrackCount } from '@/lib/i18n/quantity-messages'
import { displayPercent, message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgActive,
  msgAllTracks,
  msgAllTracksActions,
  msgCatalogActions,
  msgCompletion,
  msgFailedToSetActiveTrack,
  msgHideAllTracks,
  msgOfCompleted717800,
  msgPreview13c9ac,
  msgPreviewb8ec73,
  msgProgressOf,
  msgSetActive,
  msgSetActivebbf8a9,
  msgShowAllTracks,
  msgTexte5544c,
  msgTrackCollection,
  msgYourCompleteStudyCollection,
} from '@/lib/i18n/messages'
import { Check, ChevronDown, ChevronUp, LibraryBig } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { InlineStatus } from '@/components/ui/inline-status'
import { cn } from '@/utils/cn'

import { useSetActiveTrack } from '../api/tracks-api'
import type { SerializedTrackWorkspaceRow } from '../api/tracks-contracts'
import { getTrackTargetStatus } from '../domain'
import { TrackActions, type RenderTrackEditAction } from './track-actions'
import { TrackCardPreview } from './track-card-preview'

export function OtherTracksAccordion({
  activeTrackId,
  generatedAt,
  importTrackAction,
  newTrackAction,
  renderEditTrackAction,
  tracks,
}: {
  activeTrackId: string | null
  generatedAt: string
  importTrackAction?: ReactNode
  newTrackAction?: ReactNode
  renderEditTrackAction: RenderTrackEditAction
  tracks: readonly SerializedTrackWorkspaceRow[]
}) {
  const [isExpandedByUser, setIsExpandedByUser] = useState(true)
  const [expandedTrackId, setExpandedTrackId] = useState<string | null>(null)
  const collectionId = useId()
  const [error, setError] = useState<string | null>(null)
  const previousTrackCountRef = useRef(tracks.length)
  const setActiveTrack = useSetActiveTrack()
  const isOpen = isExpandedByUser
  const canToggle = tracks.length > 0

  function toggleCollection() {
    setIsExpandedByUser((current) => !current)
    setExpandedTrackId(null)
  }

  useEffect(() => {
    const previousTrackCount = previousTrackCountRef.current
    previousTrackCountRef.current = tracks.length

    if (tracks.length > previousTrackCount) {
      setIsExpandedByUser(true)
    }
  }, [tracks.length])

  if (tracks.length === 0 && !newTrackAction && !importTrackAction) {
    return null
  }

  async function setActive(trackId: string) {
    setError(null)

    try {
      await setActiveTrack.mutateAsync({
        surface: 'dashboard',
        trackId,
      })
    } catch (caughtError) {
      setError(
        caughtError instanceof Error
          ? caughtError.message
          : uiMessage(msgFailedToSetActiveTrack),
      )
    }
  }

  return (
    <section
      aria-label={uiMessage(msgAllTracks)}
      className="overflow-hidden rounded-[var(--cp-panel-radius)] border border-border bg-card text-card-foreground shadow-surface"
    >
      <header className="flex min-w-0 flex-wrap items-center justify-between gap-4 bg-muted/40 px-4 py-5 md:px-5">
        <div className="flex min-w-0 max-w-full flex-wrap items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-[var(--cp-control-radius)] bg-primary/10 text-primary">
            <LibraryBig aria-hidden="true" className="size-6" />
          </span>
          <div className="min-w-0 max-w-full">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="m-0 min-w-0 max-w-full break-words font-sans text-2xl font-bold leading-tight text-foreground">
                <button
                  aria-controls={isOpen ? collectionId : undefined}
                  aria-expanded={isOpen}
                  className="max-w-full rounded-sm text-start [overflow-wrap:anywhere] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default"
                  disabled={!canToggle}
                  onClick={toggleCollection}
                  type="button"
                >
                  {uiMessage(msgAllTracks)}
                </button>
              </h2>
              <Badge
                className="rounded-full bg-card tabular-nums"
                variant="outline"
              >
                {uiMessage(msgTrackCount, { count: tracks.length })}
              </Badge>
            </div>
            <p className="m-0 mt-1 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
              {uiMessage(msgYourCompleteStudyCollection)}
            </p>
          </div>
        </div>
        <div
          aria-label={uiMessage(msgAllTracksActions)}
          role="group"
          className="flex min-w-0 w-full max-w-full flex-wrap items-center gap-2 md:w-auto md:justify-end [&>a]:h-auto [&>a]:max-w-full [&>a]:flex-wrap [&>a]:whitespace-normal [&>a]:py-2 [&>a]:[overflow-wrap:anywhere] [&>button]:h-auto [&>button]:max-w-full [&>button]:flex-wrap [&>button]:whitespace-normal [&>button]:py-2 [&>button]:[overflow-wrap:anywhere]"
        >
          {newTrackAction}
          {importTrackAction}
          {tracks.length > 0 ? (
            <IconButton
              aria-controls={isOpen ? collectionId : undefined}
              aria-expanded={isOpen}
              label={
                isOpen
                  ? uiMessage(msgHideAllTracks)
                  : uiMessage(msgShowAllTracks)
              }
              onClick={toggleCollection}
              tooltip={
                isOpen
                  ? uiMessage(msgHideAllTracks)
                  : uiMessage(msgShowAllTracks)
              }
              variant="ghost"
            >
              {isOpen ? (
                <ChevronUp aria-hidden="true" />
              ) : (
                <ChevronDown aria-hidden="true" />
              )}
            </IconButton>
          ) : null}
        </div>
      </header>
      {isOpen ? (
        <div className="border-t border-border" id={collectionId}>
          {error ? (
            <InlineStatus className="m-4 md:m-5" role="alert" tone="danger">
              {error}
            </InlineStatus>
          ) : null}
          <ul
            aria-label={uiMessage(msgTrackCollection)}
            className="m-0 grid list-none gap-2 p-3"
          >
            {tracks.map((row) => (
              <li key={row.track.id}>
                <OtherTrackRow
                  disabled={setActiveTrack.isPending}
                  isActive={row.track.id === activeTrackId}
                  isPreviewOpen={row.track.id === expandedTrackId}
                  onTogglePreview={() => {
                    setExpandedTrackId((current) =>
                      current === row.track.id ? null : row.track.id,
                    )
                  }}
                  onSetActive={() => {
                    void setActive(row.track.id)
                  }}
                  generatedAt={generatedAt}
                  renderEditTrackAction={renderEditTrackAction}
                  row={row}
                />
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  )
}

function OtherTrackRow({
  disabled,
  generatedAt,
  isActive,
  isPreviewOpen,
  onSetActive,
  onTogglePreview,
  renderEditTrackAction,
  row,
}: {
  disabled: boolean
  generatedAt: string
  isActive: boolean
  isPreviewOpen: boolean
  onSetActive: () => void
  onTogglePreview: () => void
  renderEditTrackAction: RenderTrackEditAction
  row: SerializedTrackWorkspaceRow
}) {
  const titleId = useId()
  const previewId = useId()
  const previewToggleRef = useRef<HTMLButtonElement>(null)
  const targetStatus = getTrackTargetStatus({
    dueAt: row.track.dueAt,
    generatedAt,
    progress: row.progress,
  })

  return (
    <article
      aria-labelledby={titleId}
      className={cn(
        'min-w-0 overflow-hidden rounded-[var(--cp-control-radius)] border-2 border-transparent',
        isActive
          ? 'border-s-4 border-primary/50 border-s-primary bg-primary/10'
          : isPreviewOpen
            ? 'border-muted-foreground/70 bg-muted/20'
            : 'border-t-border',
      )}
    >
      <div
        className={cn(
          'relative grid min-w-0 gap-3 px-3 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:px-4',
          isPreviewOpen && 'bg-muted/30',
        )}
      >
        <button
          aria-controls={isPreviewOpen ? previewId : undefined}
          aria-expanded={isPreviewOpen}
          aria-label={uiMessage(msgPreviewb8ec73, { title: row.track.title })}
          className="absolute inset-0 cursor-pointer rounded-[var(--cp-control-radius)] transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground/70"
          onClick={onTogglePreview}
          ref={previewToggleRef}
          type="button"
        />
        <div className="pointer-events-none relative min-w-0">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h3
              className="m-0 min-w-0 break-words text-base font-bold leading-tight text-foreground"
              id={titleId}
            >
              <bdi>{row.track.title}</bdi>
            </h3>
            {isActive ? (
              <Badge
                className="shrink-0 rounded-full border-primary bg-primary text-primary-foreground"
                tone="success"
              >
                {uiMessageParts(msgActive, {
                  check: <Check aria-hidden="true" className="size-3" />,
                })}
              </Badge>
            ) : null}
          </div>
          {row.track.description ? (
            <p className="m-0 mt-1 line-clamp-2 text-[length:var(--cp-copy-font-size)] leading-snug text-muted-foreground">
              <bdi>{row.track.description}</bdi>
            </p>
          ) : null}
          <div className="mt-3 grid gap-2 text-[length:var(--cp-badge-font-size)] text-muted-foreground">
            <ProgressText row={row} />
            {targetStatus.catalogLabel ? (
              <span
                className={cn(
                  targetStatus.tone === 'danger' && 'text-destructive',
                )}
                data-cp-tone={
                  targetStatus.tone === 'danger' ? 'danger' : undefined
                }
              >
                {targetStatus.catalogLabel}
              </span>
            ) : null}
          </div>
        </div>
        <div className="relative">
          <TrackActions
            ariaLabel={uiMessage(msgCatalogActions, { title: row.track.title })}
            className="justify-start md:justify-end"
            renderEditTrackAction={renderEditTrackAction}
            setActiveAction={
              isActive ? null : (
                <Button
                  aria-label={uiMessage(msgSetActive, {
                    title: row.track.title,
                  })}
                  disabled={disabled}
                  onClick={onSetActive}
                  size="sm"
                  variant="outline"
                >
                  {uiMessage(msgSetActivebbf8a9)}
                </Button>
              )
            }
            showClearActive={isActive}
            track={row.track}
          />
        </div>
      </div>
      {isPreviewOpen ? (
        <section
          aria-label={uiMessage(msgPreview13c9ac, { title: row.track.title })}
          className="border-t border-border bg-background/20 px-3 py-4 md:px-4"
          id={previewId}
        >
          <TrackCardPreview
            onRetry={() => previewToggleRef.current?.focus()}
            trackId={row.track.id}
          />
        </section>
      ) : null}
    </article>
  )
}

function ProgressText({ row }: { row: SerializedTrackWorkspaceRow }) {
  const percent = Math.max(0, Math.min(row.progress.percent, 100))
  return (
    <div
      aria-label={uiMessage(msgProgressOf, {
        title: row.track.title,
        completedCount: row.progress.completedCount,
        totalCount: row.progress.totalCount,
      })}
      className="grid w-full max-w-[22rem] gap-1.5"
      role="group"
    >
      <div className="flex justify-between gap-3 tabular-nums">
        <span>
          {uiMessageParts(msgOfCompleted717800, {
            completedCount: row.progress.completedCount,
            totalCount: row.progress.totalCount,
          })}
        </span>
        <span className="font-semibold text-foreground">
          {uiMessageParts(msgTexte5544c, {
            percent: displayPercent(percent / 100, {
              maximumFractionDigits: 2,
            }),
          })}
        </span>
      </div>
      <div
        aria-label={uiMessage(msgCompletion, { title: row.track.title })}
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={percent}
        className="h-1 overflow-hidden rounded-full bg-muted"
        role="progressbar"
      >
        <div
          className="h-full rounded-full bg-primary"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
