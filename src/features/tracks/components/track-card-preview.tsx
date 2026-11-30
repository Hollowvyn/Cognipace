import { displayEnumLabel } from '@/lib/i18n/enum-labels'
import { msgProblemCount } from '@/lib/i18n/quantity-messages'
import { displayNumber, message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgFailedToLoadTrackPreview,
  msgGroup,
  msgLoadingTrackPreview,
  msgNextPreviewPage,
  msgNextbc9819,
  msgNoGroupsInThisTrack,
  msgNoProblemsInThisGroup,
  msgOf9662a4,
  msgPreviewPagination,
  msgPrevious,
  msgPreviousPreviewPage,
  msgProblems5571f8,
  msgRetryPreview,
} from '@/lib/i18n/messages'
import { ChevronDown } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'

import { useTrackForEdit } from '../api/tracks-api'
import type { TrackForEditResponse } from '../api/tracks-contracts'

const PREVIEW_PAGE_SIZE = 25

export function TrackCardPreview({
  onRetry,
  trackId,
}: {
  onRetry: () => void
  trackId: string
}) {
  const query = useTrackForEdit({ surface: 'dashboard', trackId })

  if (query.isPending) {
    return (
      <InlineStatus role="status">
        {uiMessage(msgLoadingTrackPreview)}
      </InlineStatus>
    )
  }

  if (query.isError || !query.data) {
    return (
      <div className="grid justify-items-start gap-3">
        <InlineStatus role="alert" tone="danger">
          {uiMessage(msgFailedToLoadTrackPreview)}
        </InlineStatus>
        <Button
          onClick={() => {
            onRetry()
            void query.refetch()
          }}
          size="sm"
          variant="outline"
        >
          {uiMessage(msgRetryPreview)}
        </Button>
      </div>
    )
  }

  const groups = [...query.data.groups].sort((a, b) => a.position - b.position)
  const problemsBySlug = new Map(
    query.data.problemRows.map((row) => [row.problem.slug, row]),
  )

  if (groups.length === 0) {
    return <InlineStatus>{uiMessage(msgNoGroupsInThisTrack)}</InlineStatus>
  }

  return (
    <div className="grid max-h-80 min-w-0 gap-3 overflow-y-auto overscroll-contain p-1">
      {groups.map((group, groupIndex) => (
        <TrackPreviewGroup
          group={group}
          initiallyOpen={groupIndex === 0}
          key={group.id ?? group.position}
          problemsBySlug={problemsBySlug}
        />
      ))}
    </div>
  )
}

function TrackPreviewGroup({
  group,
  initiallyOpen,
  problemsBySlug,
}: {
  group: TrackForEditResponse['groups'][number]
  initiallyOpen: boolean
  problemsBySlug: ReadonlyMap<
    string,
    TrackForEditResponse['problemRows'][number]
  >
}) {
  const [open, setOpen] = useState(initiallyOpen)
  const [page, setPage] = useState(0)
  const listRef = useRef<HTMLOListElement>(null)
  const pageCount = Math.max(
    1,
    Math.ceil(group.problemSlugs.length / PREVIEW_PAGE_SIZE),
  )
  const currentPage = Math.min(page, pageCount - 1)
  const start = currentPage * PREVIEW_PAGE_SIZE
  const previousPageRef = useRef(currentPage)
  useLayoutEffect(() => {
    if (previousPageRef.current === currentPage) return
    previousPageRef.current = currentPage
    listRef.current?.focus()
    listRef.current
      ?.querySelector('li')
      ?.scrollIntoView?.({ block: 'nearest', behavior: 'auto' })
  }, [currentPage])
  return (
    <details
      aria-label={uiMessage(msgGroup, { title: group.title })}
      className="group min-w-0 rounded-[var(--cp-control-radius)] border border-border bg-background/30"
      onToggle={(event) => setOpen(event.currentTarget.open)}
      open={open}
    >
      <summary className="flex min-w-0 cursor-pointer list-none items-start gap-2 rounded-[var(--cp-control-radius)] bg-muted/45 p-3 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
        <ChevronDown
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 -rotate-90 transition-transform group-open:rotate-0"
        />
        <span className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
          <span className="min-w-0 break-words text-base font-bold text-foreground">
            <bdi>{group.title}</bdi>
          </span>
          <span className="text-[length:var(--cp-badge-font-size)] text-muted-foreground">
            {uiMessage(msgProblemCount, { count: group.problemSlugs.length })}
          </span>
        </span>
      </summary>
      {open ? (
        <div className="border-t border-border px-3">
          {group.problemSlugs.length === 0 ? (
            <InlineStatus className="py-3">
              {uiMessage(msgNoProblemsInThisGroup)}
            </InlineStatus>
          ) : (
            <ol
              aria-label={uiMessage(msgProblems5571f8, { title: group.title })}
              className="m-0 grid list-none divide-y divide-border p-0"
              ref={listRef}
              start={start + 1}
              tabIndex={-1}
            >
              {group.problemSlugs
                .slice(start, start + PREVIEW_PAGE_SIZE)
                .map((slug, index) => {
                  const row = problemsBySlug.get(slug)
                  return (
                    <li
                      className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-2 py-3"
                      aria-posinset={start + index + 1}
                      aria-setsize={group.problemSlugs.length}
                      key={slug}
                    >
                      <span className="text-[length:var(--cp-badge-font-size)] text-muted-foreground tabular-nums">
                        {displayNumber(start + index + 1)}
                      </span>
                      <div className="min-w-0">
                        <p className="m-0 break-words text-[length:var(--cp-copy-font-size)] font-semibold text-foreground">
                          <bdi>{row?.problem.title ?? slug}</bdi>
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[length:var(--cp-badge-font-size)] text-muted-foreground">
                          {row && row.problem.difficulty !== 'unknown' ? (
                            <span>
                              {displayEnumLabel(row.problem.difficulty)}
                            </span>
                          ) : null}
                          {row?.topics.map((topic) => (
                            <span
                              className="rounded-sm bg-muted px-1.5 py-0.5"
                              key={topic.id}
                            >
                              {topic.label}
                            </span>
                          ))}
                        </div>
                      </div>
                    </li>
                  )
                })}
            </ol>
          )}
          {pageCount > 1 ? (
            <nav
              aria-label={uiMessage(msgPreviewPagination, {
                title: group.title,
              })}
              className="flex flex-wrap items-center justify-between gap-2 border-t border-border py-2"
            >
              <span
                aria-atomic="true"
                aria-live="polite"
                role="status"
                className="text-[length:var(--cp-copy-font-size)] text-muted-foreground tabular-nums"
              >
                {uiMessageParts(msgOf9662a4, {
                  value: start + 1,
                  min: Math.min(
                    start + PREVIEW_PAGE_SIZE,
                    group.problemSlugs.length,
                  ),
                  length: group.problemSlugs.length,
                })}
              </span>
              <div className="flex gap-2">
                <Button
                  aria-label={uiMessage(msgPreviousPreviewPage, {
                    title: group.title,
                  })}
                  disabled={currentPage === 0}
                  onClick={() => setPage(currentPage - 1)}
                  size="sm"
                  variant="outline"
                >
                  {uiMessage(msgPrevious)}
                </Button>
                <Button
                  aria-label={uiMessage(msgNextPreviewPage, {
                    title: group.title,
                  })}
                  disabled={currentPage === pageCount - 1}
                  onClick={() => setPage(currentPage + 1)}
                  size="sm"
                  variant="outline"
                >
                  {uiMessage(msgNextbc9819)}
                </Button>
              </div>
            </nav>
          ) : null}
        </div>
      ) : null}
    </details>
  )
}
