import { message as uiMessage } from '@/lib/i18n'
import {
  msgATargetIsShownOnlyWhenTheCurrentFSRS,
  msgAnalyticsCharts,
  msgAnalyticsTrends,
  msgAreHardAndAgainRatingsBecomingLessCommon,
  msgAssociationNotCausation,
  msgCorrect,
  msgDays5548ae,
  msgEstimatedRetrievability,
  msgFSRSStabilityTheApproximateNumberOfDaysTheModel,
  msgHardAgain,
  msgHowDidPracticeVolumeAndObservedCorrectnessMoveTogether,
  msgHowIsYourObservedRecallComparingWithTheFSRS,
  msgIsTheTimeYourMemoriesRemainDurableGettingLonger,
  msgMemoryStrength,
  msgNoRatingsWereRecordedInThisPeriod,
  msgNoValidPostReviewFSRSStabilityRecordsAreAvailable,
  msgNoValidReviewHistoryIsAvailableToEstimateRetrievability,
  msgNotEnoughAssessedReviewsAcrossTheSelectedAdaptiveTime,
  msgNotEnoughAssessedReviewsYetReviewsWithoutAPersisted,
  msgNotEnoughValidReviewHistoryToDrawTheSelected,
  msgObservedCorrectness,
  msgObservedCorrectnessForTheSelectedPeriod,
  msgOfRatings,
  msgPracticeRhythm,
  msgPredictedRecall,
  msgProportionsOfAgainHardGoodAndEasyRatingsAcross,
  msgRatingProportionsAppearAfterTheNextReview,
  msgRatingsMix,
  msgRecallQuality,
  msgRecallQualityIsHiddenUntilEnoughAssessmentsExist,
  msgReviewTrendsForTheSelectedPeriod,
  msgReviewVolumePerSelectedAdaptiveTimeBucketAndObserved,
  msgReviewsPerAdaptiveBucket,
  msgTargetRetention,
  msgTargetRetrievability,
  msgTheFSRSModelEstimateOfRetrievabilityImmediatelyBeforeA,
  msgTheSelectedPeriodShareOfRatingsThatSignalFriction,
  msgTheShareOfPersistedReviewAssessmentsMarkedCorrectThe,
  msgTopicsAreRankedByObservedCorrectnessSoLowerPerforming,
  msgTopicsNeedLabeledReviewsWithPersistedCorrectnessObservations,
  msgWhatCanYourReviewHistoryShow,
  msgWhereToFocus,
  msgWhichTopicsHaveTheWeakestObservedRecall,
  msgYourConfiguredFSRSSchedulingTargetNotAGradeOr,
} from '@/lib/i18n/messages'
export interface AnalyticsMetricDefinition {
  label: string
  question?: string
  explanation: string
  warning?: string
  unit: string
  lowSampleOrEmptyState: string
}

export const metricDefinitions = {
  analyticsCharts: {
    label: uiMessage(msgAnalyticsCharts),
    question: uiMessage(msgWhatCanYourReviewHistoryShow),
    explanation: uiMessage(msgReviewTrendsForTheSelectedPeriod),
    unit: uiMessage(msgAnalyticsTrends),
    lowSampleOrEmptyState: uiMessage(
      msgNotEnoughValidReviewHistoryToDrawTheSelected,
    ),
  },
  observedCorrectness: {
    label: uiMessage(msgObservedCorrectness),
    explanation: uiMessage(
      msgTheShareOfPersistedReviewAssessmentsMarkedCorrectThe,
    ),
    unit: uiMessage(msgCorrect),
    lowSampleOrEmptyState: uiMessage(
      msgNotEnoughAssessedReviewsYetReviewsWithoutAPersisted,
    ),
  },
  predictedRecall: {
    label: uiMessage(msgPredictedRecall),
    explanation: uiMessage(
      msgTheFSRSModelEstimateOfRetrievabilityImmediatelyBeforeA,
    ),
    unit: uiMessage(msgEstimatedRetrievability),
    lowSampleOrEmptyState: uiMessage(
      msgNoValidReviewHistoryIsAvailableToEstimateRetrievability,
    ),
  },
  recallQuality: {
    label: uiMessage(msgRecallQuality),
    question: uiMessage(msgHowIsYourObservedRecallComparingWithTheFSRS),
    explanation: uiMessage(msgObservedCorrectnessForTheSelectedPeriod),
    unit: uiMessage(msgCorrect),
    lowSampleOrEmptyState: uiMessage(
      msgRecallQualityIsHiddenUntilEnoughAssessmentsExist,
    ),
    warning: uiMessage(
      msgTheFSRSModelEstimateOfRetrievabilityImmediatelyBeforeA,
    ),
  },
  memoryStrength: {
    label: uiMessage(msgMemoryStrength),
    question: uiMessage(msgIsTheTimeYourMemoriesRemainDurableGettingLonger),
    explanation: uiMessage(msgFSRSStabilityTheApproximateNumberOfDaysTheModel),
    unit: uiMessage(msgDays5548ae),
    lowSampleOrEmptyState: uiMessage(
      msgNoValidPostReviewFSRSStabilityRecordsAreAvailable,
    ),
  },
  hardAgain: {
    label: uiMessage(msgHardAgain),
    explanation: uiMessage(
      msgTheSelectedPeriodShareOfRatingsThatSignalFriction,
    ),
    unit: uiMessage(msgOfRatings),
    lowSampleOrEmptyState: uiMessage(msgNoRatingsWereRecordedInThisPeriod),
  },
  practiceRhythm: {
    label: uiMessage(msgPracticeRhythm),
    question: uiMessage(
      msgHowDidPracticeVolumeAndObservedCorrectnessMoveTogether,
    ),
    explanation: uiMessage(
      msgReviewVolumePerSelectedAdaptiveTimeBucketAndObserved,
    ),
    unit: uiMessage(msgReviewsPerAdaptiveBucket),
    lowSampleOrEmptyState: uiMessage(
      msgNotEnoughAssessedReviewsAcrossTheSelectedAdaptiveTime,
    ),
    warning: uiMessage(msgAssociationNotCausation),
  },
  ratingsMix: {
    label: uiMessage(msgRatingsMix),
    question: uiMessage(msgAreHardAndAgainRatingsBecomingLessCommon),
    explanation: uiMessage(msgProportionsOfAgainHardGoodAndEasyRatingsAcross),
    unit: uiMessage(msgOfRatings),
    lowSampleOrEmptyState: uiMessage(
      msgRatingProportionsAppearAfterTheNextReview,
    ),
  },
  weakestTopics: {
    label: uiMessage(msgWhereToFocus),
    question: uiMessage(msgWhichTopicsHaveTheWeakestObservedRecall),
    explanation: uiMessage(
      msgTopicsAreRankedByObservedCorrectnessSoLowerPerforming,
    ),
    unit: uiMessage(msgCorrect),
    lowSampleOrEmptyState: uiMessage(
      msgTopicsNeedLabeledReviewsWithPersistedCorrectnessObservations,
    ),
  },
  targetRetention: {
    label: uiMessage(msgTargetRetention),
    explanation: uiMessage(msgYourConfiguredFSRSSchedulingTargetNotAGradeOr),
    unit: uiMessage(msgTargetRetrievability),
    lowSampleOrEmptyState: uiMessage(msgATargetIsShownOnlyWhenTheCurrentFSRS),
  },
} satisfies Record<string, AnalyticsMetricDefinition>

export type MetricDefinitionKey = keyof typeof metricDefinitions
