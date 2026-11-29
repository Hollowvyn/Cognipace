import { z } from 'zod'
import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import {
  problemSlugSchema,
  problemDifficultySchema,
} from '@/features/problems/api/problems-contracts'
import { normalizedPracticeStateSchema } from '@/features/practice/api/practice-contracts'

export const queueItemSchema = z.object({
  category: z.enum(['due', 'new', 'reinforcement']),
  problemSlug: problemSlugSchema,
  title: z.string(),
  difficulty: problemDifficultySchema,
  isPremium: z.boolean(),
  state: normalizedPracticeStateSchema,
  reason: z.enum(['overdue', 'due-today', 'reinforcement', 'new-problem']),
})

export const todayQueueSchema = z.object({
  generatedAt: utcIsoDatetimeSchema,
  dueCount: z.number().int().min(0),
  dueToday: z.number().int().min(0),
  newCount: z.number().int().min(0),
  newAvailable: z.number().int().min(0),
  queueLoad: z.number().int().min(0),
  reinforcementCount: z.number().int().min(0),
  excludedCount: z.number().int().min(0),
  recommendationReason: z
    .enum(['overdue', 'due-today', 'reinforcement', 'new-problem'])
    .nullable(),
  items: z.array(queueItemSchema),
  topRecommendation: queueItemSchema.nullable(),
})

export type SerializedTodayQueue = z.infer<typeof todayQueueSchema>

export const queueRequestSchema = z.object({
  surface: z.enum(['popup', 'dashboard']),
  at: utcIsoDatetimeSchema.optional(),
  intent: z.enum(['automatic', 'extra-practice']).default('automatic'),
})

export type QueueRequest = z.input<typeof queueRequestSchema>
