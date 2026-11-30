import { z } from 'zod'
import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import { cacheInvalidationTags } from '@/platform/query/cache-invalidation'
import { problemSlugSchema } from '@/features/problems/api/problem-identity-contracts'

export const extensionSurfaceSchema = z.enum([
  'background',
  'popup',
  'dashboard',
  'content-script',
])
export type ExtensionSurface = z.infer<typeof extensionSurfaceSchema>
export const uiSurfaceSchema = z.enum(['popup', 'dashboard', 'content-script'])
export type UiSurface = z.infer<typeof uiSurfaceSchema>
export const cacheInvalidationReasonSchema = z.enum([
  'notes-updated',
  'submissions-updated',
  'practice-updated',
  'problem-catalog-updated',
  'settings-updated',
  'genai-updated',
  'sync-updated',
  'tracks-updated',
])
export const cacheInvalidationEventSchema = z.object({
  emittedAt: utcIsoDatetimeSchema,
  problemSlug: problemSlugSchema.optional(),
  reason: cacheInvalidationReasonSchema,
  source: uiSurfaceSchema,
  tags: z.array(z.enum(cacheInvalidationTags)).min(1),
})
export type CacheInvalidationEvent = z.infer<
  typeof cacheInvalidationEventSchema
>
