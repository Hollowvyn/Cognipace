import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

vi.mock('@/lib/i18n/messages', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/i18n/messages')>()),
  msgAssessmentScoreBadge: '{score}: {label}',
  msgGood: 'Catalog good',
  msgExcellent: 'Catalog excellent',
}))

import { makeValidFeedback } from '../testing/code-analysis-fixtures'
import { AssessmentReportView } from './assessment-report-view'

it.each(['dashboard', 'overlay'])(
  'consumes complete score badges and quality labels while retaining generated text in %s',
  async (surface) => {
    const report = makeValidFeedback()
    report.summary = 'Good is authored AI prose, not a quality enum here.'
    report.codeStyle.readability = 'Good'
    report.codeStyle.structure = 'Excellent'
    render(
      <div data-cp-surface={surface}>
        <AssessmentReportView report={report} />
      </div>,
    )
    expect(screen.getByText(/^[0-5]\/5: Approach$/)).toBeVisible()
    await userEvent.click(
      screen.getByText(/^Code style$/i, { selector: 'summary' }),
    )
    expect(screen.getByText('Catalog good')).toBeVisible()
    expect(screen.getByText('Catalog excellent')).toBeVisible()
    expect(screen.getByText(report.summary)).toBeVisible()
  },
)
