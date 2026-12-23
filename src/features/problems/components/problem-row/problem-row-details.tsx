import { displayNumber, message as uiMessage } from '@/lib/i18n'
import {
  msgAnalyticsAndHistory,
  msgCompanies,
  msgDays,
  msgDetails,
  msgDifficulty,
  msgFree,
  msgLastReviewed,
  msgLastSolved,
  msgNeverReviewed,
  msgNeverSolved,
  msgPremium,
  msgReps,
  msgRetrievability,
  msgStability,
  msgTopics,
  msgTracks,
} from '@/lib/i18n/messages'
import type { ReactNode } from 'react'

import { Badge } from '@/components/ui/badge'
import { cn } from '@/utils/cn'

import type { ProblemLibraryRow } from '../../api/problems-contracts'
import { ProblemChipList } from '../library/problem-chip-list'
import {
  formatDateCell,
  formatMetric,
  formatPercentMetric,
} from '../library/problem-library-formatting'

export function ProblemRowDetails({
  actions,
  row,
}: {
  actions: ReactNode
  row: ProblemLibraryRow
}) {
  return (
    <div className="grid gap-8 text-[length:var(--cp-copy-font-size)] md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="min-w-0">
        <h3 className="m-0 pb-3 text-[length:var(--cp-title-font-size)] font-bold leading-tight text-foreground">
          {uiMessage(msgDetails)}
        </h3>
        <dl>
          <ProblemDetailLine label={uiMessage(msgPremium)}>
            {row.problem.isPremium ? (
              <Badge tone="premium">{uiMessage(msgPremium)}</Badge>
            ) : (
              <Badge tone="neutral" variant="outline">
                {uiMessage(msgFree)}
              </Badge>
            )}
          </ProblemDetailLine>
          <ProblemDetailLine label={uiMessage(msgTopics)}>
            <ProblemChipList items={row.topics} limit={8} wrap />
          </ProblemDetailLine>
          <ProblemDetailLine label={uiMessage(msgCompanies)}>
            <ProblemChipList items={row.companies} limit={8} wrap />
          </ProblemDetailLine>
          <ProblemDetailLine label={uiMessage(msgTracks)}>
            <ProblemChipList items={createTrackChips(row)} limit={8} wrap />
          </ProblemDetailLine>
        </dl>
      </section>
      <section className="min-w-0">
        <h3 className="m-0 pb-3 text-[length:var(--cp-title-font-size)] font-bold leading-tight text-foreground">
          {uiMessage(msgAnalyticsAndHistory)}
        </h3>
        <dl>
          <ProblemDetailLine label={uiMessage(msgStability)}>
            {row.state.stability === null
              ? formatMetric(null)
              : uiMessage(msgDays, {
                  count: Math.round(row.state.stability * 100) / 100,
                })}
          </ProblemDetailLine>
          <ProblemDetailLine label={uiMessage(msgDifficulty)}>
            {formatMetric(row.state.difficulty, ' / 10')}
          </ProblemDetailLine>
          <ProblemDetailLine
            label={uiMessage(msgRetrievability)}
            valueClassName={
              row.state.retrievability === null ? undefined : 'text-secondary'
            }
          >
            {formatPercentMetric(row.state.retrievability)}
          </ProblemDetailLine>
          <ProblemDetailLine label={uiMessage(msgReps)}>
            {displayNumber(row.state.reviewCount)}
          </ProblemDetailLine>
          <ProblemDetailLine label={uiMessage(msgLastReviewed)}>
            {formatDateCell(row.lastReviewedAt, uiMessage(msgNeverReviewed))}
          </ProblemDetailLine>
          <ProblemDetailLine label={uiMessage(msgLastSolved)}>
            {formatDateCell(row.lastSolvedAt, uiMessage(msgNeverSolved))}
          </ProblemDetailLine>
        </dl>
      </section>
      <div className="md:col-span-2">{actions}</div>
    </div>
  )
}

function createTrackChips(row: ProblemLibraryRow) {
  const tracksById = new Map<string, { id: string; label: string }>()

  for (const membership of row.trackMemberships) {
    tracksById.set(membership.trackId, {
      id: membership.trackId,
      label: membership.trackTitle,
    })
  }

  return [...tracksById.values()]
}

function ProblemDetailLine({
  children,
  label,
  valueClassName,
}: {
  children: ReactNode
  label: string
  valueClassName?: string | undefined
}) {
  return (
    <div className="grid gap-1 border-t border-border py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-center">
      <dt className="text-[length:var(--cp-badge-font-size)] font-bold uppercase text-muted-foreground">
        {label}
      </dt>
      <dd className={cn('m-0 min-w-0 text-foreground', valueClassName)}>
        {children}
      </dd>
    </div>
  )
}
