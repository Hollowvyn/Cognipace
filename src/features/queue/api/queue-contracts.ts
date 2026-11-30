import { z } from 'zod'
import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import {
  problemSlugSchema,
  problemDifficultySchema,
} from '@/features/problems/api/problem-identity-contracts'

export const queueItemSchema = z.strictObject({
  problemSlug: problemSlugSchema,
  title: z.string(),
  difficulty: problemDifficultySchema,
  isPremium: z.boolean(),
})

export const todayQueueSchema = z.object({
  generatedAt: utcIsoDatetimeSchema,
  items: z.array(queueItemSchema).max(5),
  topRecommendation: queueItemSchema.nullable(),
})

export type SerializedTodayQueue = z.infer<typeof todayQueueSchema>

export const queueRequestSchema = z.object({
  surface: z.enum(['popup', 'dashboard']),
  at: utcIsoDatetimeSchema.optional(),
  intent: z.enum(['automatic', 'extra-practice']).default('automatic'),
})

export type QueueRequest = z.input<typeof queueRequestSchema>
