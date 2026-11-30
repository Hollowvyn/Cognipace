import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ProblemDifficultyBadge } from '@/features/problems/components/problem-difficulty-badge'
import { AnalyticsExactTable } from '@/features/analytics/components/analytics-exact-table'
import { StudyModeCard } from '@/app/popup/components/study-mode-card'
import { PracticeCard } from '@/features/analytics/components/cards/practice-card'
import { createAppShellMetrics } from '@/features/app-shell/domain/app-shell-metrics'
import { OverlayAssessmentRail } from '@/features/overlay-session/components/modes/expanded/overlay-assessment-rail'
import { getTrackTargetStatus } from '@/features/tracks/domain/track-target-status'
import { createSerializedAnalyticsSummary } from '@/testing/analytics-fixtures'

afterEach(() => vi.restoreAllMocks())

describe('messages consumed by actual audited surfaces', () => {
  it.each([0, 1, 2])(
    'renders correct dashboard review grammar for %i reviews',
    (count) => {
      const summary = createSerializedAnalyticsSummary()
      render(
        <PracticeCard
          view={{
            ...summary.views.practiceRhythm,
            rows: [
              {
                id: 'one-day',
                bucketStart: '2026-01-01',
                bucketEnd: '2026-01-01',
                isPartial: false,
                completedReviews: count,
                goodEasy: count,
                validRatings: count,
                reviewSuccess: count ? 1 : 0,
                evidence: 'measured',
              },
            ],
          }}
          ratingsView={summary.views.ratingsMix}
          targets={{
            targetRecall: 0.87,
            targetReviewSuccess: 0.9,
            targetFirstAttemptSuccess: 0.9,
            targetFirstAttemptGoodEasy: 0.9,
          }}
          timeFrame={summary.timeFrame}
        />,
      )
      expect(
        screen.getByText(count === 1 ? '1 review' : `${count} reviews`, {
          selector: 'strong',
        }),
      ).toBeVisible()
    },
  )

  it.each([0, 1, 2])(
    'renders correct popup streak grammar for %i days',
    (count) => {
      expect(
        createAppShellMetrics({
          dueCount: count,
          practiceProgress: { currentStreak: count },
        })[1]?.value,
      ).toBe(count === 1 ? '1 day' : `${count} days`)
    },
  )

  it.each([0, 1, 2])(
    'renders complete overlay date descriptions for %i study days',
    (count) => {
      const rating = {
        dueAt: '2026-01-03T10:00:00.000Z',
        eligibleOn: '2026-01-03',
        studyDays: count,
        scheduledDays: count,
      }
      render(
        <OverlayAssessmentRail
          lockReason={null}
          selectedRating="good"
          onSelectRating={vi.fn()}
          preview={{
            status: 'ready',
            result: {
              status: 'ready',
              evidence: 'active',
              identity: {
                mode: 'submit',
                problemSlug: 'two-sum',
                generation: {
                  localGenerationToken: 'local',
                  problemGenerationToken: 'problem',
                },
                previewedAt: '2026-01-01T10:00:00.000Z',
              },
              ratings: {
                again: rating,
                hard: rating,
                good: rating,
                easy: rating,
              },
            },
          }}
        />,
      )
      expect(
        screen.getByRole('button', { name: /Easy Fast/ }),
      ).toHaveAccessibleDescription(
        new RegExp(
          `${count} ${count === 1 ? 'day' : 'days'} after this preview\\.`,
        ),
      )
    },
  )

  it.each([
    ['easy', 'Easy'],
    ['medium', 'Medium'],
    ['hard', 'Hard'],
    ['unknown', 'Unknown'],
    ['unexpected-protocol-value', 'Unknown'],
  ])('renders the catalog difficulty label for %s', (difficulty, label) => {
    render(<ProblemDifficultyBadge difficulty={difficulty} />)
    expect(screen.getByText(label)).toBeVisible()
  })

  it('formats numeric values in the dashboard exact table using the browser preference', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-DE'])
    render(
      <AnalyticsExactTable
        label="Practice exact values"
        rows={[{ id: 'one', count: 1234.5 }]}
        rowKey={(row) => row.id}
        rowLabel={() => 'Review'}
        rowLabelHeading="Rating"
        fields={[{ key: 'Count', label: 'Count', value: (row) => row.count }]}
        width={400}
        page={0}
        pageSize={1}
        onPageChange={vi.fn()}
      />,
    )
    expect(screen.getByRole('cell', { name: '1.234,5' })).toBeVisible()
    expect(screen.getByRole('columnheader', { name: 'Count' })).toBeVisible()
  })

  it('uses preferred locale values and isolates user titles without reversing English controls', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-DE'])
    const title = 'خطة שלום — Two Sum'
    const target = getTrackTargetStatus({
      dueAt: '2026-01-03',
      generatedAt: '2026-01-01',
      progress: { completedCount: 0, totalCount: 2, percent: 0 },
    })
    expect(target.dateLabel).toBe('3. Jan. 2026')
    expect(
      createAppShellMetrics({
        dueCount: 1234,
        practiceProgress: { currentStreak: 1234 },
      })[0]?.value,
    ).toBe('1.234')
    render(
      <StudyModeCard
        isModeActionDisabled={false}
        onOpenProblem={vi.fn()}
        onOpenTracks={vi.fn()}
        onToggleStudyMode={vi.fn()}
        status={null}
        view={{
          kind: 'studyPlan',
          title,
          body: 'שלום practice notes',
          groupTitle: 'مجموعة A',
          progressPercent: 62.5,
          targetStatus: { label: target.popupLabel!, tone: target.tone },
          nextProblem: {
            problemSlug: 'two-sum',
            title: 'שלום Two Sum',
            difficulty: 'easy',
            isPremium: false,
          },
          modeActionLabel: 'Start freestyle mode',
        }}
      />,
    )
    expect(
      screen.getByRole('heading', { name: title }).querySelector('bdi'),
    ).toHaveTextContent(title)
    expect(screen.getByText('مجموعة A').tagName).toBe('BDI')
    expect(screen.getByText('שלום Two Sum').tagName).toBe('BDI')
    expect(
      screen.getByText('Track progress: 62,5 % complete'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Start freestyle mode' }),
    ).toBeEnabled()
    cleanup()
  })
})
