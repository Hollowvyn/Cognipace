import type { CodeFeedbackReport } from '../domain/code-feedback-schema'
import type { CodeImplementationReport } from '../domain/code-implementation-schema'
import {
  AssessmentReportView,
  SuggestedImplementationView,
} from './assessment-report-view'

export function SavedAssessmentView({
  feedback,
  implementation,
}: {
  feedback: CodeFeedbackReport
  implementation: CodeImplementationReport | null
}) {
  return (
    <AssessmentReportView
      report={feedback}
      suggestedImplementation={
        implementation?.status === 'ready' ? (
          <SuggestedImplementationView
            implementation={implementation.implementation}
          />
        ) : null
      }
    />
  )
}
