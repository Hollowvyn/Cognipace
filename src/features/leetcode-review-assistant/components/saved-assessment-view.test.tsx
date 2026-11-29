import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import {
  makeValidAnalysis,
  makeValidFeedback,
} from '../testing/code-analysis-fixtures'
import { SavedAssessmentView } from './saved-assessment-view'

it('reads saved feedback and code without exposing generation controls', () => {
  const feedback = makeValidFeedback()
  const implementation = {
    version: 'leetcode-code-implementation-v1',
    status: 'ready',
    implementation: makeValidAnalysis().suggestedImplementation!,
  } as const
  const { container } = render(
    <SavedAssessmentView feedback={feedback} implementation={implementation} />,
  )
  expect(screen.getByText(feedback.summary)).toBeInTheDocument()
  expect(screen.getByText('AI-generated · Untested')).toBeInTheDocument()
  expect(container.querySelector('pre code')?.textContent).toBe(
    implementation.implementation.code,
  )
  expect(
    screen.queryByRole('button', { name: /generate|retry/i }),
  ).not.toBeInTheDocument()
})
