import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import { z } from 'zod'

import { fsrsCardStates, reviewRatings } from '@/lib/fsrs'

import {
  practicePhases,
  practiceStatuses,
  reviewModes,
  acceptedPracticeSaveCommandSchema,
  acceptedPracticeUpdateCommandSchema,
  practiceReceiptAcknowledgementSchema,
  practiceGenerationContextSchema,
} from '../domain'

export const practiceRuntimeSurfaceSchema = z.enum([
  'popup',
  'dashboard',
  'content-script',
])

export const practiceLogSnapshotSchema = z.object({
  interviewPattern: z.string().nullable(),
  timeComplexity: z.string().nullable(),
  spaceComplexity: z.string().nullable(),
  languages: z.string().nullable(),
  notes: z.string().nullable(),
})

export const practiceLogPatchSchema = practiceLogSnapshotSchema.partial()

const practiceSummarySchema = z.object({
  phase: z.enum(practicePhases),
  nextReviewAt: utcIsoDatetimeSchema.nullable(),
  eligibleOn: z.iso.date().nullable(),
  lastReviewedAt: utcIsoDatetimeSchema.nullable(),
  reviewCount: z.number().int().min(0),
  lapses: z.number().int().min(0),
  difficulty: z.number().nullable(),
  stability: z.number().nullable(),
  scheduledDays: z.number().int().min(0).nullable(),
  suspended: z.boolean(),
  isStarted: z.boolean(),
  isDue: z.boolean(),
  isOverdue: z.boolean(),
  overdueDays: z.number().int().min(0),
  retrievability: z.number().nullable(),
})

export const fsrsCardSnapshotSchema = z.object({
  dueAt: utcIsoDatetimeSchema,
  stability: z.number(),
  difficulty: z.number(),
  elapsedDays: z.number().int(),
  scheduledDays: z.number().int(),
  learningSteps: z.number().int(),
  reps: z.number().int().min(0),
  lapses: z.number().int().min(0),
  state: z.enum(fsrsCardStates),
  lastReviewAt: utcIsoDatetimeSchema.nullable(),
})

export const practiceStateSnapshotSchema = z.object({
  status: z.enum(practiceStatuses),
  lastReviewedAt: utcIsoDatetimeSchema.nullable(),
  attemptCount: z.number().int().min(0),
  solvedCount: z.number().int().min(0),
  isSuspended: z.boolean(),
  lastRating: z.enum(reviewRatings).nullable(),
  lastElapsedSeconds: z.number().int().positive().nullable(),
  bestElapsedSeconds: z.number().int().positive().nullable(),
  log: practiceLogSnapshotSchema,
})

export const practiceReviewAttemptSchema = z.object({
  id: z.string(),
  problemSlug: z.string(),
  cardId: z.string(),
  rating: z.enum(reviewRatings),
  reviewMode: z.enum(reviewModes),
  reviewedAt: utcIsoDatetimeSchema,
  elapsedSeconds: z.number().int().positive().nullable(),
  isCorrect: z.boolean().nullable(),
  log: practiceLogSnapshotSchema,
  createdAt: utcIsoDatetimeSchema,
  updatedAt: utcIsoDatetimeSchema,
})

export const normalizedPracticeStateSchema = z.object({
  problemSlug: z.string(),
  cardId: z.string(),
  status: z.enum(practiceStatuses),
  isSuspended: z.boolean(),
  phase: z.enum(practicePhases),
  isStarted: z.boolean(),
  isDue: z.boolean(),
  isOverdue: z.boolean(),
  overdueDays: z.number().int().min(0),
  dueAt: utcIsoDatetimeSchema.nullable(),
  eligibleOn: z.iso.date().nullable(),
  lastReviewedAt: utcIsoDatetimeSchema.nullable(),
  retrievability: z.number().nullable(),
  stability: z.number().nullable(),
  difficulty: z.number().nullable(),
  scheduledDays: z.number().int().min(0).nullable(),
  lapses: z.number().int().min(0),
  reviewCount: z.number().int().min(0),
  reviewHistory: z.array(practiceReviewAttemptSchema),
  recentAttempts: z.array(practiceReviewAttemptSchema),
  latestAttempt: practiceReviewAttemptSchema.nullable(),
})

export type SerializedNormalizedPracticeState = z.infer<
  typeof normalizedPracticeStateSchema
>

// Extends the normalized contract with overlay-session fields
export const practiceDetailsSchema = normalizedPracticeStateSchema.extend({
  practice: practiceStateSnapshotSchema.nullable(),
  card: fsrsCardSnapshotSchema.nullable(),
  currentLog: practiceLogSnapshotSchema,
  canOverrideLatestReview: z.boolean(),
  generation: z
    .object({
      localGenerationToken: z.string().min(1),
      problemGenerationToken: z.string().min(1).nullable(),
    })
    .nullable(),
  latestReview: z
    .object({
      reviewAttemptId: z.string().min(1),
      applicationSequence: z
        .number()
        .int()
        .positive()
        .refine(Number.isSafeInteger),
      revision: z.number().int().nonnegative().refine(Number.isSafeInteger),
      reviewedAt: utcIsoDatetimeSchema,
    })
    .nullable(),
})

export type SerializedPracticeDetails = z.infer<typeof practiceDetailsSchema>

// Shells and review acknowledgements do not display historical free-text logs.
// Full details remain available through the explicit practice.getDetails read.
export const practiceDisplaySummarySchema = z.strictObject({
  problemSlug: normalizedPracticeStateSchema.shape.problemSlug,
  phase: normalizedPracticeStateSchema.shape.phase,
  isStarted: normalizedPracticeStateSchema.shape.isStarted,
  isDue: normalizedPracticeStateSchema.shape.isDue,
  isOverdue: normalizedPracticeStateSchema.shape.isOverdue,
  dueAt: normalizedPracticeStateSchema.shape.dueAt,
  lastReviewedAt: normalizedPracticeStateSchema.shape.lastReviewedAt,
  generation: practiceDetailsSchema.shape.generation,
  latestAttempt: practiceReviewAttemptSchema
    .pick({
      id: true,
      rating: true,
      isCorrect: true,
      elapsedSeconds: true,
      reviewedAt: true,
    })
    .strict()
    .nullable(),
  practice: z
    .strictObject({
      lastRating: practiceStateSnapshotSchema.shape.lastRating,
      bestElapsedSeconds: practiceStateSnapshotSchema.shape.bestElapsedSeconds,
    })
    .nullable(),
})

export type SerializedPracticeDisplaySummary = z.infer<
  typeof practiceDisplaySummarySchema
>

export const practiceReviewResultSchema = z.object({
  problemSlug: z.string(),
  cardId: z.string(),
  reviewAttemptId: z.string(),
  rating: z.enum(reviewRatings),
  status: z.enum(practiceStatuses),
  dueAt: utcIsoDatetimeSchema,
  reviewedAt: utcIsoDatetimeSchema,
  summary: practiceSummarySchema,
})

export type SerializedReviewResult = z.infer<typeof practiceReviewResultSchema>

export const practiceDetailsRequestSchema = z.object({
  surface: practiceRuntimeSurfaceSchema,
  problemSlug: z.string(),
  at: utcIsoDatetimeSchema.optional(),
})

export type PracticeDetailsRequest = z.infer<
  typeof practiceDetailsRequestSchema
>

const practiceSubmitPreviewIdentitySchema = z.strictObject({
  mode: z.literal('submit'),
  problemSlug: z.string().min(1),
  generation: practiceGenerationContextSchema,
  previewedAt: utcIsoDatetimeSchema,
})
const practiceUpdatePreviewIdentitySchema = z.strictObject({
  mode: z.literal('update'),
  problemSlug: z.string().min(1),
  generation: practiceGenerationContextSchema,
  targetAttemptId: z.string().min(1),
  expectedRevision: z.number().int().nonnegative().refine(Number.isSafeInteger),
  reviewedAt: utcIsoDatetimeSchema,
})
export const practicePreviewIdentitySchema = z.discriminatedUnion('mode', [
  practiceSubmitPreviewIdentitySchema,
  practiceUpdatePreviewIdentitySchema,
])
export const practicePreviewRequestSchema = z.discriminatedUnion('mode', [
  practiceSubmitPreviewIdentitySchema.extend({
    surface: z.literal('content-script'),
  }),
  practiceUpdatePreviewIdentitySchema.extend({
    surface: z.literal('content-script'),
  }),
])
export type PracticePreviewRequest = z.infer<
  typeof practicePreviewRequestSchema
>

const practicePreviewRatingSchema = z.strictObject({
  dueAt: utcIsoDatetimeSchema,
  eligibleOn: z.iso.date(),
  studyDays: z.number().int().nonnegative(),
  scheduledDays: z.number().int().nonnegative(),
})
export const practicePreviewResponseSchema = z.discriminatedUnion('status', [
  z.strictObject({
    status: z.literal('ready'),
    identity: practicePreviewIdentitySchema,
    evidence: z.enum(['active', 'captured', 'legacy-derived']),
    ratings: z.record(z.enum(reviewRatings), practicePreviewRatingSchema),
  }),
  z.strictObject({
    status: z.literal('unavailable'),
    identity: practicePreviewIdentitySchema,
    reason: z.enum(['unsupported-legacy', 'missing-context']),
  }),
  z.strictObject({
    status: z.literal('conflict'),
    identity: practicePreviewIdentitySchema,
    reason: z.enum(['stale-generation', 'stale-review', 'backdated']),
  }),
])
export type PracticePreviewResponse = z.infer<
  typeof practicePreviewResponseSchema
>

export const practiceSaveReviewResultRequestSchema =
  acceptedPracticeSaveCommandSchema
    .omit({ operation: true })
    .extend({ surface: practiceRuntimeSurfaceSchema })
    .strict()
export type PracticeSaveReviewResultRequest = z.infer<
  typeof practiceSaveReviewResultRequestSchema
>
export const practiceOverrideLastReviewResultRequestSchema =
  acceptedPracticeUpdateCommandSchema
    .omit({ operation: true })
    .extend({ surface: practiceRuntimeSurfaceSchema })
    .strict()
export type PracticeOverrideLastReviewResultRequest = z.infer<
  typeof practiceOverrideLastReviewResultRequestSchema
>

export const practiceReviewCommandResultSchema = z.discriminatedUnion(
  'status',
  [
    z.strictObject({
      status: z.enum(['saved', 'persistence-pending']),
      acknowledgement: practiceReceiptAcknowledgementSchema,
      current: practiceDisplaySummarySchema,
    }),
    z.strictObject({
      status: z.literal('conflict'),
      reason: z.enum([
        'stale-review',
        'backdated',
        'unsupported-legacy',
        'stale-generation',
        'command-conflict',
      ]),
      message: z.string(),
      current: practiceDisplaySummarySchema,
    }),
  ],
)
export type PracticeReviewCommandResult = z.infer<
  typeof practiceReviewCommandResultSchema
>

export const practiceSetSuspendedRequestSchema = z.object({
  surface: practiceRuntimeSurfaceSchema,
  problemSlug: z.string(),
  suspended: z.boolean(),
})

export type PracticeSetSuspendedRequest = z.infer<
  typeof practiceSetSuspendedRequestSchema
>

export const practiceResetScheduleRequestSchema = z
  .object({
    commandId: z.string().trim().min(1).optional(),
    surface: practiceRuntimeSurfaceSchema,
    problemSlug: z.string(),
    keepLog: z.boolean().optional(),
  })
  .strict()

export type PracticeResetScheduleRequest = z.infer<
  typeof practiceResetScheduleRequestSchema
>
