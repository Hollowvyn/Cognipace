// Maintained regression cases from the independently reproduced I23/I53 consumer audit.
import { render, screen, within, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { createSerializedAnalyticsSummary } from './analytics-fixtures'
import { createDashboardAppShellData } from './app-shell-fixtures'
import { createDashboardOverviewView } from '@/features/app-shell/domain/dashboard-overview'
import { PracticeCard } from '@/features/analytics/components/cards/practice-card'
import { MemoryStrengthCard } from '@/features/analytics/components/cards/memory-strength-card'
import { BacklogCard } from '@/features/analytics/components/cards/backlog-card'
import { UpcomingCard } from '@/features/analytics/components/cards/upcoming-card'
import { UpcomingLoadChart } from '@/features/analytics/components/workload-views'
import { AnalyticsReadinessState } from '@/features/analytics/components/analytics-readiness-state'
import { AssessmentReportView } from '@/features/leetcode-review-assistant/components/assessment-report-view'
import { makeValidFeedback } from '@/features/leetcode-review-assistant/testing/code-analysis-fixtures'
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
function locale(value: string) {
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue([value])
}
it.each([
  [0, '٠m'],
  [30, '<١m'],
  [60, '١m'],
  [3600, '١h'],
  [3660, '١h ١m'],
] as const)(
  'localizes the actual Overview Time Today value for %i seconds',
  (seconds, expected) => {
    locale('ar-EG')
    const data = createDashboardAppShellData()
    data.overview.practiceProgress.recordedSecondsToday = seconds
    expect(
      createDashboardOverviewView(data).metrics.find(
        (v) => v.label === 'Time Today',
      )?.value,
    ).toBe(expected)
  },
)
it.each(['de-DE', 'ar-EG'])(
  'localizes actual Practice exact-table composed counts for %s',
  async (code) => {
    locale(code)
    const summary = createSerializedAnalyticsSummary()
    const interval = {
      id: 'independent-review',
      bucketStart: '2026-05-01',
      bucketEnd: '2026-05-03',
      isPartial: false,
    }
    render(
      <PracticeCard
        view={{
          ...summary.views.practiceRhythm,
          rows: [
            {
              ...interval,
              completedReviews: 24690,
              goodEasy: 12345,
              validRatings: 24690,
              reviewSuccess: 0.5,
              evidence: 'measured',
            },
          ],
        }}
        ratingsView={{
          ...summary.views.ratingsMix,
          rows: [
            {
              ...interval,
              easy: 12345,
              good: 0,
              hard: 12345,
              again: 0,
              easyShare: 0.5,
              goodShare: 0,
              hardShare: 0.5,
              againShare: 0,
              validRatings: 24690,
              challengingReviews: 12345,
              evidence: 'measured',
            },
          ],
          selectedValidRatings: 24690,
          selectedHardAgain: 12345,
        }}
        targets={{
          targetRecall: 0.87,
          targetReviewSuccess: 0.9,
          targetFirstAttemptSuccess: 0.9,
          targetFirstAttemptGoodEasy: 0.9,
        }}
        timeFrame={summary.timeFrame}
      />,
    )
    await userEvent.click(
      screen.getByRole('button', { name: 'Practice Details' }),
    )
    await userEvent.selectOptions(
      screen.getByLabelText('Practice detail section'),
      'intervals',
    )
    const table = screen.getByRole('table', {
        name: 'Practice Intervals exact values',
      }),
      values = new Map<string, string>()
    while (true) {
      const headers = within(table).getAllByRole('columnheader').slice(1),
        cells = within(table).getAllByRole('cell')
      headers.forEach((h, i) =>
        values.set(h.textContent ?? '', cells[i]?.textContent ?? ''),
      )
      const next = screen.getByRole('button', {
        name: 'Next Practice Intervals exact values fields',
      })
      if (next.hasAttribute('disabled')) break
      await userEvent.click(next)
    }
    const fmt = new Intl.NumberFormat(code)
    expect
      .soft(values.get('Easy'))
      .toMatch(
        new RegExp(
          '^' + fmt.format(12345).replace(/[.*+?^$()|[\]\\]/g, '\\$&') + ' \\(',
        ),
      )
    expect
      .soft(values.get('Good + Easy'))
      .toBe(`${fmt.format(12345)} / ${fmt.format(24690)}`)
  },
)
it('localizes the actual Analytics readiness accessible window value', () => {
  locale('ar-EG')
  const summary = createSerializedAnalyticsSummary()
  render(
    <AnalyticsReadinessState
      readiness={summary.historicalReadiness.requested}
      recommendedRange={null}
    />,
  )
  expect(screen.getByRole('status').getAttribute('aria-label')).toContain('٣٠')
})
it('localizes the actual dashboard/overlay AI assessment score badge', () => {
  locale('ar-EG')
  const report = makeValidFeedback()
  report.approach.score = 3
  render(<AssessmentReportView report={report} />)
  expect(screen.getByText(/^Approach /).textContent).toContain('٣/')
})

it.each([0, 1, 2])(
  'uses complete Memory Strength review-count grammar for %i reviews',
  (count) => {
    const summary = createSerializedAnalyticsSummary()
    render(
      <MemoryStrengthCard
        view={{
          ...summary.views.memoryStrength,
          rows: [
            {
              id: 'count-regression',
              bucketStart: '2026-05-01',
              bucketEnd: '2026-05-03',
              isPartial: false,
              medianStrengthDays: 6,
              q1: 4,
              q3: 8,
              eligibleReviews: count,
              observedReviews: count,
              modelProvenance: 'captured',
              medianChangeDays: 2,
              provenance: 'reconstructed',
              evidence: 'measured',
            },
          ],
        }}
        timeFrame={summary.timeFrame}
      />,
    )
    expect(
      screen.getByText(
        `${count} ${count === 1 ? 'review' : 'reviews'} · latest median`,
      ),
    ).toBeVisible()
  },
)

it.each(['de-DE', 'ar-EG'])(
  'measures and displays the same localized due-only outside label for %s',
  (code) => {
    locale(code)
    const { container } = render(
      <UpcomingLoadChart
        view={{
          rows: Array.from({ length: 14 }, (_, index) => ({
            date: `2026-05-${String(index + 1).padStart(2, '0')}`,
            dueCount: index === 0 ? 12345 : 0,
            overdueCount: 0,
            today: index === 0,
          })),
          scale: { domain: [0, 20000], ticks: [0, 10000, 20000] },
        }}
      />,
    )
    const label = container.querySelector(
      '[data-count-label="outside"][data-date="2026-05-01"]',
    )
    expect(label).toHaveTextContent(new Intl.NumberFormat(code).format(12345))
    expect(label).toHaveAttribute('data-date', '2026-05-01')
  },
)

it.each(['de-DE', 'ar-EG'])(
  'localizes both workload Summary tick lists for %s',
  async (code) => {
    locale(code)
    const summary = createSerializedAnalyticsSummary()
    const ticks = [0, 12345, 24690]
    const expected = new Intl.ListFormat(code, {
      type: 'unit',
      style: 'long',
    }).format(ticks.map((value) => new Intl.NumberFormat(code).format(value)))
    for (const kind of ['backlog', 'upcoming'] as const) {
      const ui =
        kind === 'backlog' ? (
          <BacklogCard
            view={{
              ...summary.views.overdueBacklog,
              scale: { domain: [0, 24690], ticks },
            }}
          />
        ) : (
          <UpcomingCard
            view={{
              ...summary.views.upcomingReviewLoad,
              scale: { domain: [0, 24690], ticks },
            }}
            reportContext={summary.timeFrame}
          />
        )
      render(ui)
      await userEvent.click(
        screen.getByRole('button', {
          name: kind === 'backlog' ? 'Backlog Details' : 'Upcoming Details',
        }),
      )
      await userEvent.selectOptions(
        screen.getByLabelText(
          kind === 'backlog'
            ? 'Backlog detail section'
            : 'Upcoming detail section',
        ),
        'summary',
      )
      let observed: string | undefined
      for (let page = 0; page < 20; page++) {
        const header = screen.queryByRole('rowheader', {
          name: 'Y ticks',
        })
        if (header) {
          observed =
            within(header.closest('tr')!).getByRole('cell').textContent ??
            undefined
          break
        }
        const next = screen.getByRole('button', {
          name: kind === 'backlog' ? 'Next Backlog rows' : 'Next Upcoming rows',
        })
        if (next.hasAttribute('disabled')) break
        await userEvent.click(next)
      }
      expect(observed).toBe(expected)
      cleanup()
    }
  },
)
