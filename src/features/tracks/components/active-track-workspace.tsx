import { msgProblemsLeft } from '@/lib/i18n/quantity-messages'
import { displayPercent, displayNumber, message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgComplete6938b5,
  msgNextMetric,
  msgNextbc9819,
  msgNoGroupsInThisTrack,
  msgNone,
  msgOf295dbf,
  msgOfCompleted,
  msgProblems,
  msgProgress,
  msgReviewsDue,
  msgReviewsDueMetric,
  msgScroll,
  msgScrollTrackGroups,
  msgSelectedGroup,
  msgTarget61ad50,
  msgTextb3269f,
  msgTextd3dacf,
  msgTrackActions,
  msgTrackGroups,
  msgTrackProgressSummary,
  msgTrackTargetSummary,
} from '@/lib/i18n/messages'
import type { ProblemDataConfirmation } from '@/features/problems'
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  ListChecks,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

import { IconButton } from '@/components/ui/icon-button'
import { InlineStatus } from '@/components/ui/inline-status'
import { Surface } from '@/components/ui/surface'
import { createLeetCodeProblemUrl } from '@/lib/leetcode'
import { cn } from '@/utils/cn'

import type {
  SerializedActiveTrack,
  SerializedTrack,
  SerializedTrackGroup,
  TrackProblemRow,
} from '../api/tracks-contracts'
import { getTrackTargetStatus } from '../domain'
import { TrackActions } from './track-actions'
import { TrackProblemTable } from './track-problem-table'
import type {
  RenderProblemAction,
  RenderProblemEditAction,
} from '@/features/problems'

export type RenderTrackEditAction = (track: SerializedTrack) => ReactNode

export function ActiveTrackWorkspace({
  activeTrack,
  groups,
  confirmation,
  renderEditProblemAction,
  renderViewProblemAction,
  renderEditTrackAction,
  rows,
  dueCount,
  generatedAt,
}: {
  activeTrack: NonNullable<SerializedActiveTrack>
  dueCount: number
  generatedAt: string
  groups: readonly SerializedTrackGroup[]
  confirmation: ProblemDataConfirmation
  renderEditProblemAction: RenderProblemEditAction
  renderViewProblemAction?: RenderProblemAction | undefined
  renderEditTrackAction: RenderTrackEditAction
  rows: readonly TrackProblemRow[]
}) {
  const defaultGroupId =
    groups.find((group) => group.id === activeTrack.activeGroup?.id)?.id ??
    groups[0]?.id ??
    null
  const [selectedGroupId, setSelectedGroupId] = useState(defaultGroupId)
  const activeGroupId = groups.some((group) => group.id === selectedGroupId)
    ? selectedGroupId
    : defaultGroupId
  if (selectedGroupId !== activeGroupId) {
    setSelectedGroupId(activeGroupId)
  }
  const activeRows = activeGroupId
    ? rows.filter((row) => row.membership.groupId === activeGroupId)
    : rows
  const groupProgressById = getGroupProgressById(groups, rows)
  const tabSetId = useId()
  const activeTable = (
    <TrackProblemTable
      key={`${activeTrack.track.id}:${activeGroupId}`}
      label={uiMessage(msgProblems, {
        title: activeTrack.track.title,
        value:
          groups.find((group) => group.id === activeGroupId)?.title ??
          uiMessage(msgSelectedGroup),
      })}
      confirmation={confirmation}
      renderEditProblemAction={renderEditProblemAction}
      renderViewProblemAction={renderViewProblemAction}
      rows={activeRows}
    />
  )

  return (
    <Surface className="cp-track-workspace @container/track-workspace grid w-full grid-cols-[minmax(0,1fr)] overflow-hidden p-0">
      <ActiveTrackHeader
        activeTrack={activeTrack}
        dueCount={dueCount}
        generatedAt={generatedAt}
        renderEditTrackAction={renderEditTrackAction}
      />
      <ActiveTrackGroups
        activeGroupId={activeGroupId}
        groupProgressById={groupProgressById}
        groups={groups}
        onSelectGroup={setSelectedGroupId}
        trackId={activeTrack.track.id}
        tabSetId={tabSetId}
      />
      {groups.length === 0 ? (
        <div className="border-t border-border px-4 py-5 md:px-5">
          <InlineStatus>{uiMessage(msgNoGroupsInThisTrack)}</InlineStatus>
        </div>
      ) : groups.length === 1 ? (
        activeTable
      ) : (
        groups.map((group, index) => (
          <div
            aria-labelledby={`${tabSetId}-tab-${index}`}
            hidden={group.id !== activeGroupId}
            id={`${tabSetId}-panel-${index}`}
            key={group.id}
            role="tabpanel"
            tabIndex={0}
          >
            {group.id === activeGroupId ? activeTable : null}
          </div>
        ))
      )}
    </Surface>
  )
}

function ActiveTrackHeader({
  activeTrack,
  dueCount,
  generatedAt,
  renderEditTrackAction,
}: {
  activeTrack: NonNullable<SerializedActiveTrack>
  dueCount: number
  generatedAt: string
  renderEditTrackAction: RenderTrackEditAction
}) {
  const targetStatus = getTrackTargetStatus({
    dueAt: activeTrack.track.dueAt,
    generatedAt,
    progress: activeTrack.progress,
  })

  return (
    <div className="grid gap-4 px-4 pb-4 pt-4 md:px-5 lg:px-7 lg:py-5">
      <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-start">
        <div className="min-w-0">
          <h2 className="m-0 break-words text-[length:var(--cp-title-font-size)] font-bold leading-tight text-foreground">
            <bdi>{activeTrack.track.title}</bdi>
          </h2>
          {activeTrack.track.description ? (
            <p className="m-0 mt-2 max-w-3xl break-words text-[length:var(--cp-copy-font-size)] leading-relaxed text-muted-foreground">
              <bdi>{activeTrack.track.description}</bdi>
            </p>
          ) : null}
        </div>
        <TrackActions
          ariaLabel={uiMessage(msgTrackActions, {
            title: activeTrack.track.title,
          })}
          className="justify-start md:justify-end"
          renderEditTrackAction={renderEditTrackAction}
          showClearActive
          track={activeTrack.track}
        />
      </div>
      <div
        className={cn(
          'cp-track-summary-panels grid min-w-0 gap-3 @max-[32rem]/track-workspace:grid-cols-1',
          targetStatus.hasTarget ? 'grid-cols-2' : 'grid-cols-1',
        )}
      >
        <ProgressSummaryPanel progress={activeTrack.progress} />
        {targetStatus.hasTarget ? (
          <TargetSummaryPanel targetStatus={targetStatus} />
        ) : null}
      </div>
      <div className="grid gap-3 border-y border-border py-3 sm:grid-cols-2 sm:gap-0 sm:divide-x sm:divide-border">
        <MetricBlock
          ariaLabel={uiMessage(msgReviewsDueMetric)}
          icon={<CalendarClock aria-hidden="true" />}
          label={uiMessage(msgReviewsDue)}
          value={
            <span className="tabular-nums">{displayNumber(dueCount)}</span>
          }
        />
        <MetricBlock
          ariaLabel={uiMessage(msgNextMetric)}
          icon={<ListChecks aria-hidden="true" />}
          label={uiMessage(msgNextbc9819)}
          value={
            activeTrack.nextProblem ? (
              <a
                className="font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                href={createLeetCodeProblemUrl(activeTrack.nextProblem.slug)}
                rel="noopener noreferrer"
                target="_blank"
              >
                <bdi>{activeTrack.nextProblem.title}</bdi>
              </a>
            ) : (
              <span className="text-muted-foreground">
                {uiMessage(msgNone)}
              </span>
            )
          }
        />
      </div>
    </div>
  )
}

function ProgressSummaryPanel({
  progress,
}: {
  progress: NonNullable<SerializedActiveTrack>['progress']
}) {
  const remainingCount = Math.max(
    progress.totalCount - progress.completedCount,
    0,
  )

  return (
    <div
      aria-label={uiMessage(msgTrackProgressSummary)}
      role="group"
      className="cp-track-summary-panel grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-[var(--cp-panel-radius)] border border-border bg-muted/25 p-3 @max-[32rem]/track-workspace:grid-cols-1"
    >
      <ProgressRing percent={progress.percent} />
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <div className="text-[length:var(--cp-badge-font-size)] font-bold uppercase text-muted-foreground">
          {uiMessage(msgProgress)}
        </div>
        <div className="mt-1 text-[length:var(--cp-copy-font-size)] font-bold text-foreground tabular-nums [overflow-wrap:anywhere]">
          {uiMessageParts(msgOf295dbf, {
            completedCount: progress.completedCount,
            totalCount: progress.totalCount,
          })}
        </div>
        <div className="mt-1 text-[length:var(--cp-badge-font-size)] text-muted-foreground [overflow-wrap:anywhere]">
          {uiMessage(msgProblemsLeft, { count: remainingCount })}
        </div>
      </div>
    </div>
  )
}

function TargetSummaryPanel({
  targetStatus,
}: {
  targetStatus: ReturnType<typeof getTrackTargetStatus>
}) {
  return (
    <div
      aria-label={uiMessage(msgTrackTargetSummary)}
      role="group"
      className={cn(
        'cp-track-summary-panel grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-[var(--cp-panel-radius)] border bg-[var(--cp-tone-bg)] p-3 @max-[32rem]/track-workspace:grid-cols-1',
        targetStatus.tone === 'danger'
          ? 'border-destructive/35 border-s-2 text-destructive'
          : 'border-[color:var(--cp-tone-border)] text-[color:var(--cp-tone-fg)]',
      )}
      data-cp-tone={targetStatus.tone}
    >
      <span
        aria-hidden="true"
        className={cn(
          'grid size-10 place-items-center rounded-full border bg-[var(--cp-tone-bg)]',
          targetStatus.tone === 'danger'
            ? 'border-destructive/30 text-destructive'
            : 'border-[color:var(--cp-tone-border)] text-[color:var(--cp-tone-fg)]',
        )}
      >
        <CalendarClock className="size-4" />
      </span>
      <div className="min-w-0 [overflow-wrap:anywhere]">
        <div className="text-[length:var(--cp-badge-font-size)] font-bold uppercase text-muted-foreground">
          {uiMessage(msgTarget61ad50)}
        </div>
        <div className="mt-1 text-[length:var(--cp-copy-font-size)] font-bold text-foreground [overflow-wrap:anywhere]">
          <bdi>{targetStatus.dateLabel}</bdi>
        </div>
        <div
          className={cn(
            'mt-1 text-[length:var(--cp-badge-font-size)] font-semibold [overflow-wrap:anywhere]',
            targetStatus.tone === 'danger'
              ? 'text-destructive'
              : 'text-[color:var(--cp-tone-fg)]',
          )}
        >
          {targetStatus.detailLabel ? (
            <>
              <span>{targetStatus.statusLabel}</span>
              <span aria-hidden="true">{uiMessage(msgTextd3dacf)}</span>
              <span>{targetStatus.detailLabel}</span>
            </>
          ) : (
            targetStatus.statusLabel
          )}
        </div>
      </div>
    </div>
  )
}

function ProgressRing({ percent }: { percent: number }) {
  const clampedPercent = Math.max(0, Math.min(percent, 100))

  return (
    <span
      aria-label={uiMessage(msgComplete6938b5, {
        clampedPercent: displayPercent(clampedPercent / 100, {
          maximumFractionDigits: 2,
        }),
      })}
      className="grid size-11 shrink-0 place-items-center rounded-full"
      role="img"
      style={{
        background: `conic-gradient(var(--cp-color-primary) ${clampedPercent}%, var(--cp-color-muted) 0)`,
      }}
    >
      <span className="grid size-8 place-items-center rounded-full bg-card text-[0.75rem] font-bold text-foreground tabular-nums">
        {displayNumber(clampedPercent)}
      </span>
    </span>
  )
}

function ActiveTrackGroups({
  activeGroupId,
  groupProgressById,
  groups,
  onSelectGroup,
  trackId,
  tabSetId,
}: {
  activeGroupId: string | null
  groupProgressById: ReadonlyMap<string, TrackGroupProgress>
  groups: readonly SerializedTrackGroup[]
  onSelectGroup: (groupId: string) => void
  trackId: string
  tabSetId: string
}) {
  const tabListRef = useRef<HTMLDivElement | null>(null)
  const [scrollState, setScrollState] = useState({
    canScrollLeft: false,
    canScrollRight: false,
    hasOverflow: false,
  })
  const activeTabRef = useRef<HTMLButtonElement | null>(null)
  const pendingRevealKeyRef = useRef<string | null>(null)
  const groupOrderKey = groups.map((group) => group.id).join('\u0000')
  const layoutKey = [trackId, activeGroupId ?? '', groupOrderKey].join('\u0000')

  const updateScrollState = useCallback(() => {
    const tabList = tabListRef.current

    if (!tabList) {
      return
    }

    const maxScrollLeft = Math.max(0, tabList.scrollWidth - tabList.clientWidth)

    setScrollState({
      canScrollLeft: tabList.scrollLeft > 1,
      canScrollRight: tabList.scrollLeft < maxScrollLeft - 1,
      hasOverflow: maxScrollLeft > 1,
    })
  }, [])

  useLayoutEffect(() => {
    pendingRevealKeyRef.current = layoutKey
    updateScrollState()
  }, [layoutKey, updateScrollState])

  useLayoutEffect(() => {
    if (pendingRevealKeyRef.current !== layoutKey) {
      return
    }
    const tabList = tabListRef.current
    const hasOverflow = tabList
      ? tabList.scrollWidth - tabList.clientWidth > 1
      : false
    if (hasOverflow && !tabList?.classList.contains('px-9')) {
      return
    }
    pendingRevealKeyRef.current = null

    activeTabRef.current?.scrollIntoView?.({
      behavior: 'auto',
      block: 'nearest',
      inline: 'nearest',
    })
    updateScrollState()
  }, [layoutKey, scrollState.hasOverflow, updateScrollState])

  useEffect(() => {
    updateScrollState()

    window.addEventListener('resize', updateScrollState)

    return () => {
      window.removeEventListener('resize', updateScrollState)
    }
  }, [groups.length, updateScrollState])

  if (groups.length <= 1) {
    return null
  }

  return (
    <div className="min-w-0 border-t border-border px-4 py-3 md:px-5 lg:px-7">
      <div className="relative min-w-0">
        {scrollState.canScrollLeft ? (
          <TrackGroupScrollButton
            direction="left"
            onClick={() => {
              scrollTrackGroups(tabListRef.current, 'left')
            }}
          />
        ) : null}
        {scrollState.canScrollRight ? (
          <TrackGroupScrollButton
            direction="right"
            onClick={() => {
              scrollTrackGroups(tabListRef.current, 'right')
            }}
          />
        ) : null}
        <div
          aria-label={uiMessage(msgTrackGroups)}
          aria-orientation="horizontal"
          className={cn(
            'flex min-w-0 flex-nowrap gap-6 overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            scrollState.hasOverflow && 'px-9',
          )}
          onScroll={updateScrollState}
          ref={tabListRef}
          role="tablist"
        >
          {groups.map((group, groupIndex) => {
            const isActive = group.id === activeGroupId
            const progress =
              groupProgressById.get(group.id) ?? emptyGroupProgress

            return (
              <button
                aria-label={uiMessage(msgOfCompleted, {
                  title: group.title,
                  completedCount: progress.completedCount,
                  totalCount: progress.totalCount,
                })}
                aria-controls={`${tabSetId}-panel-${groupIndex}`}
                aria-selected={isActive}
                id={`${tabSetId}-tab-${groupIndex}`}
                className={cn(
                  'inline-flex min-h-12 min-w-0 max-w-[min(18rem,72vw)] shrink-0 items-center gap-2 border-b-2 px-0 py-3 text-[length:var(--cp-badge-font-size)] font-bold uppercase leading-none scroll-mx-14 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                  isActive
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground',
                )}
                key={group.id}
                onClick={() => {
                  onSelectGroup(group.id)
                }}
                onKeyDown={(event) => {
                  if (event.altKey || event.ctrlKey || event.metaKey) return
                  const forward =
                    getComputedStyle(event.currentTarget).direction === 'rtl'
                      ? -1
                      : 1
                  let nextIndex: number
                  switch (event.key) {
                    case 'ArrowRight':
                      nextIndex =
                        (groupIndex + forward + groups.length) % groups.length
                      break
                    case 'ArrowLeft':
                      nextIndex =
                        (groupIndex - forward + groups.length) % groups.length
                      break
                    case 'Home':
                      nextIndex = 0
                      break
                    case 'End':
                      nextIndex = groups.length - 1
                      break
                    default:
                      return
                  }
                  event.preventDefault()
                  const nextGroup = groups[nextIndex]
                  if (!nextGroup) return
                  onSelectGroup(nextGroup.id)
                  const tabs =
                    tabListRef.current?.querySelectorAll<HTMLButtonElement>(
                      '[role="tab"]',
                    )
                  tabs?.[nextIndex]?.focus()
                }}
                role="tab"
                ref={isActive ? activeTabRef : undefined}
                type="button"
                tabIndex={isActive ? 0 : -1}
              >
                <span className="min-w-0 max-w-full truncate">
                  <bdi>{group.title}</bdi>
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'shrink-0 text-muted-foreground tabular-nums',
                    isActive && 'text-primary/80',
                  )}
                >
                  {uiMessageParts(msgTextb3269f, {
                    completedCount: progress.completedCount,
                    totalCount: progress.totalCount,
                  })}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function TrackGroupScrollButton({
  direction,
  onClick,
}: {
  direction: 'left' | 'right'
  onClick: () => void
}) {
  const isLeft = direction === 'left'

  return (
    <span
      className={cn(
        'pointer-events-none absolute inset-y-0 z-10 flex w-14 items-center',
        isLeft
          ? 'left-0 justify-start bg-gradient-to-r from-card via-card/95 to-transparent'
          : 'right-0 justify-end bg-gradient-to-l from-card via-card/95 to-transparent',
      )}
    >
      <IconButton
        className="pointer-events-auto size-8 border-border bg-card/95 text-muted-foreground shadow-surface hover:text-foreground"
        label={uiMessage(msgScrollTrackGroups, { direction: direction })}
        onClick={onClick}
        size="sm"
        tooltip={uiMessage(msgScroll, { direction: direction })}
        type="button"
        variant="outline"
      >
        {isLeft ? (
          <ChevronLeft aria-hidden="true" />
        ) : (
          <ChevronRight aria-hidden="true" />
        )}
      </IconButton>
    </span>
  )
}

function scrollTrackGroups(
  tabList: HTMLDivElement | null,
  direction: 'left' | 'right',
) {
  if (!tabList) {
    return
  }

  tabList.scrollBy({
    behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ? 'instant'
      : 'smooth',
    left:
      (direction === 'left' ? -1 : 1) *
      Math.max(180, tabList.clientWidth * 0.72),
  })
}

type TrackGroupProgress = {
  completedCount: number
  totalCount: number
}

function getGroupProgressById(
  groups: readonly SerializedTrackGroup[],
  rows: readonly TrackProblemRow[],
) {
  const progressByGroup = new Map<string, TrackGroupProgress>(
    groups.map((group) => [
      group.id,
      {
        completedCount: 0,
        totalCount: 0,
      },
    ]),
  )

  for (const row of rows) {
    const progress = progressByGroup.get(row.membership.groupId)

    if (!progress) {
      continue
    }

    progress.totalCount += 1

    if (row.membership.completion.status === 'completed') {
      progress.completedCount += 1
    }
  }

  return progressByGroup
}

const emptyGroupProgress = {
  completedCount: 0,
  totalCount: 0,
} satisfies TrackGroupProgress

function MetricBlock({
  ariaLabel,
  icon,
  label,
  value,
}: {
  ariaLabel: string
  icon: ReactNode
  label: string
  value: ReactNode
}) {
  return (
    <div
      aria-label={ariaLabel}
      role="group"
      className="grid min-w-0 gap-1 sm:px-3 sm:first:ps-0"
    >
      <div className="flex min-w-0 items-center gap-1.5 text-[length:var(--cp-badge-font-size)] font-bold uppercase text-muted-foreground">
        <span className="[&_svg]:size-3.5">{icon}</span>
        <span>{label}</span>
      </div>
      <div className="min-w-0 text-[length:var(--cp-copy-font-size)] font-bold text-foreground [overflow-wrap:anywhere]">
        {value}
      </div>
    </div>
  )
}
