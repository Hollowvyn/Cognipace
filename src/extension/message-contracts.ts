import { z } from 'zod'
import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import { cacheInvalidationTags } from '@/platform/query/cache-invalidation'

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
  // This wire envelope needs the same trimmed, nonempty identity string; it
  // does not need the problem feature's backup and practice read models.
  problemSlug: z.string().trim().min(1).optional(),
  reason: cacheInvalidationReasonSchema,
  source: uiSurfaceSchema,
  tags: z.array(z.enum(cacheInvalidationTags)).min(1),
})
export type CacheInvalidationEvent = z.infer<
  typeof cacheInvalidationEventSchema
>
