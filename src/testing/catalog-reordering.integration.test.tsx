import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { flexRender } from '@tanstack/react-table'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/i18n', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/i18n')>()
  const reordered: Record<string, string> = {
    'Expand {title}': '{title}: expand',
    'Collapse {title}': '{title}: collapse',
    'Q1: {duration}': '{duration}: first quartile',
    'Q3: {duration}': '{duration}: third quartile',
    '{bucket} (in progress)': 'In progress: {bucket}',
    '{date}. {observation}. {provenance}. In progress':
      'In progress — {provenance} — {observation} — {date}',
  }
  return {
    ...actual,
    message: (
      definition: import('@/lib/i18n').MessageDefinition,
      values?: Parameters<typeof actual.message>[1],
    ) =>
      actual.message(
        typeof definition === 'string'
          ? (reordered[definition] ?? definition)
          : definition,
        values,
      ),
  }
})

import { useProblemLibraryTable } from '@/features/problems/components/library/use-problem-library-table'
import { TrackProblemTable } from '@/features/tracks/components/track-problem-table'
import { MemoryStrengthView } from '@/features/analytics/components/memory-practice-views'
import { ObservedRecallVsFsrsView } from '@/features/analytics/components/recall-ratings-views'
import { RecentOverdueBacklogView } from '@/features/analytics/components/workload-views'
import { createProblemLibraryResponse } from './problem-fixtures'
import { createTrackProblemRow } from './track-fixtures'
import { createSerializedAnalyticsSummary } from './analytics-fixtures'
import { createQueryTestHarness } from './query-test-harness'

function LibraryDisclosure() {
  const { table } = useProblemLibraryTable([
    createProblemLibraryResponse().rows[0]!,
  ])
  const cell = table.getRowModel().rows[0]!.getVisibleCells()[0]!
  return flexRender(cell.column.columnDef.cell, cell.getContext())
}

const summary = createSerializedAnalyticsSummary()
const frame = {
  asOf: '2026-10-02T06:44:00.000Z',
  timeZone: 'America/New_York',
  requestedDays: 30,
}
const bucket = {
  id: 'partial-bucket',
  bucketStart: '2026-09-30',
  bucketEnd: '2026-10-02',
  isPartial: true,
  modelProvenance: 'captured' as const,
  provenance: 'reconstructed' as const,
  evidence: 'measured' as const,
}

describe('complete messages at actual catalog consumers', () => {
  it('reorders the Library disclosure title and action for both states', async () => {
    render(<LibraryDisclosure />)
    const title = createProblemLibraryResponse().rows[0]!.problem.title
    await userEvent.click(
      screen.getByRole('button', { name: `${title}: expand` }),
    )
    expect(
      screen.getByRole('button', { name: `${title}: collapse` }),
    ).toHaveAttribute('aria-expanded', 'true')
  })

  it('reorders the Tracks disclosure title and action for both states', async () => {
    const { wrapper } = createQueryTestHarness()
    const row = createTrackProblemRow()
    render(
      <TrackProblemTable
        confirmation={{ pending: false, begin: vi.fn(), dialog: null }}
        renderEditProblemAction={() => null}
        rows={[row]}
      />,
      { wrapper },
    )
    await userEvent.click(
      screen.getByRole('button', { name: `${row.problem.title}: expand` }),
    )
    expect(
      screen.getByRole('button', { name: `${row.problem.title}: collapse` }),
    ).toHaveAttribute('aria-expanded', 'true')
  })

  it('reorders Memory Strength quartile labels and the partial bucket status', async () => {
    render(
      <MemoryStrengthView
        timeFrame={frame}
        view={{
          ...summary.views.memoryStrength,
          rows: [
            {
              ...bucket,
              medianStrengthDays: 6,
              q1: 4,
              q3: 8,
              eligibleReviews: 4,
              observedReviews: 4,
              medianChangeDays: 2,
            },
          ],
        }}
      />,
    )
    fireEvent.focus(
      screen.getByRole('button', { name: 'Inspect Memory Strength chart' }),
    )
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      '4.0d: first quartile',
    )
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      '8.0d: third quartile',
    )
    await userEvent.click(screen.getByRole('tab', { name: 'Table' }))
    expect(
      screen.getByRole('rowheader', { name: /^In progress: / }),
    ).toHaveTextContent('09/30–10/02')
  })

  it('reorders the Recall partial bucket status before the date range', async () => {
    render(
      <ObservedRecallVsFsrsView
        timeFrame={frame}
        view={{
          ...summary.views.observedRecallVsFsrs,
          rows: [
            {
              ...bucket,
              recalledCount: 5,
              pairedReviews: 6,
              observedRecall: 5 / 6,
              fsrsEstimate: 0.9,
              difference: -0.0664,
              modelSampleSize: 6,
            },
          ],
        }}
      />,
    )
    await userEvent.click(screen.getByRole('tab', { name: 'Table' }))
    expect(
      screen.getByRole('rowheader', { name: /^In progress: / }),
    ).toHaveTextContent('09/30–10/02')
  })

  it('reorders a complete Backlog live announcement without losing observation or provenance', () => {
    render(
      <RecentOverdueBacklogView
        view={{
          ...summary.views.overdueBacklog,
          knownDays: 1,
          rows: [
            {
              date: '2026-10-02',
              overdueCount: 7,
              inProgress: true,
              schedulingProvenance: 'captured',
            },
          ],
        }}
      />,
    )
    fireEvent.keyDown(
      screen.getByRole('button', {
        name: 'Inspect Recent Overdue Backlog chart',
      }),
      { key: 'Home' },
    )
    expect(screen.getByRole('status')).toHaveTextContent(
      /^In progress — Recorded scheduling evidence — 7 overdue problems/,
    )
    expect(screen.getByRole('status')).toHaveTextContent('10/02')
  })
})
