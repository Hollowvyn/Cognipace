import { message as uiMessage, displayNumber, displayPercent } from '@/lib/i18n'
import {
  msgAwaitingReport,
  msgCompactMinutes,
  msgCompactSeconds,
  msgDaysWithRecordedPractice,
  msgHMf8d2b0,
  msgMetrice051f0,
  msgNoRecordedResultsYet,
  msgObservedCorrectness,
  msgOfAssessed,
  msgOfSuccessfulAttemptsTimed,
  msgQuestionsSolved,
  msgRecordedSeconds,
  msgRecordedSolveTime,
  msgReportUnavailable,
  msgReviewDays,
  msgReviewDays0152c4,
  msgSelectedPeriodSummary,
  msgUnavailable,
  msgUniqueQuestionsMarkedCorrect,
  msgUntimed,
} from '@/lib/i18n/messages'
import { Surface } from '@/components/ui/surface'
import type { SerializedAnalyticsSummary } from '../api/analytics-contracts'

export function AnalyticsMetricRow({
  summary,
  state = 'loading',
}: {
  summary?: SerializedAnalyticsSummary | undefined
  state?: 'loading' | 'error'
}) {
  const activity = summary?.activity
  const successKnown =
    activity !== undefined &&
    (activity.recordedAssessments === 0 ||
      activity.knownCorrectnessAssessments > 0)
  const metrics = [
    {
      label: uiMessage(msgReviewDays),
      accessibleLabel: uiMessage(msgReviewDays0152c4),
      value: activity?.assessmentDays ?? '—',
      caption: uiMessage(msgDaysWithRecordedPractice),
    },
    {
      label: uiMessage(msgQuestionsSolved),
      value: activity
        ? (activity.distinctSuccessfulProblems ?? uiMessage(msgUnavailable))
        : '—',
      caption: uiMessage(msgUniqueQuestionsMarkedCorrect),
    },
    {
      label: uiMessage(msgObservedCorrectness),
      value: !activity
        ? '—'
        : activity.observedCorrectness === null
          ? uiMessage(msgUnavailable)
          : displayPercent(activity.observedCorrectness, {
              maximumFractionDigits: 0,
            }),
      caption: activity?.knownCorrectnessAssessments
        ? uiMessage(msgOfAssessed, {
            successfulAssessments: activity.successfulAssessments,
            knownCorrectnessAssessments: activity.knownCorrectnessAssessments,
          })
        : uiMessage(msgNoRecordedResultsYet),
    },
    {
      label: uiMessage(msgRecordedSolveTime),
      value: !activity
        ? '—'
        : activity.successfulRecordedSeconds === null
          ? uiMessage(msgUnavailable)
          : formatSolveTime(activity.successfulRecordedSeconds),
      caption:
        activity && successKnown
          ? uiMessage(msgOfSuccessfulAttemptsTimed, {
              timedSuccessfulAssessments: activity.timedSuccessfulAssessments,
              successfulAssessments: activity.successfulAssessments,
              value: activity.untimedSuccessfulAssessments
                ? uiMessage(msgUntimed, {
                    untimedSuccessfulAssessments:
                      activity.untimedSuccessfulAssessments,
                  })
                : '',
            })
          : uiMessage(msgNoRecordedResultsYet),
      exactValue:
        activity && activity.successfulRecordedSeconds !== null
          ? uiMessage(msgRecordedSeconds, {
              successfulRecordedSeconds: activity.successfulRecordedSeconds,
            })
          : undefined,
    },
  ]

  return (
    <div
      className="cp-analytics-summary-grid"
      role="group"
      aria-label={uiMessage(msgSelectedPeriodSummary)}
    >
      {metrics.map((metric) => (
        <Surface
          key={metric.label}
          aria-label={uiMessage(msgMetrice051f0, {
            value: metric.accessibleLabel ?? metric.label,
          })}
          className="cp-analytics-summary-card"
        >
          <h2>{metric.label}</h2>
          <strong title={metric.exactValue}>
            {typeof metric.value === 'number'
              ? displayNumber(metric.value)
              : metric.value}
          </strong>
          <p>
            {activity
              ? metric.caption
              : state === 'error'
                ? uiMessage(msgReportUnavailable)
                : uiMessage(msgAwaitingReport)}
          </p>
        </Surface>
      ))}
    </div>
  )
}

function formatSolveTime(seconds: number): string {
  if (seconds > 0 && seconds < 60)
    return uiMessage(msgCompactSeconds, { seconds })
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  return hours
    ? uiMessage(msgHMf8d2b0, { hours: hours, value: minutes % 60 })
    : uiMessage(msgCompactMinutes, { minutes })
}
