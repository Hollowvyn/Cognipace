import { utcIsoDatetimeSchema } from '@/lib/utc-iso-datetime'
import { z } from 'zod'

export const githubUserSchema = z
  .strictObject({
    login: z.string().min(1),
  })
  .passthrough()

const gistFileSchema = z
  .object({
    filename: z.string().optional(),
    content: z.string().optional(),
    truncated: z.boolean().optional(),
    raw_url: z.string().url().optional(),
    size: z.number().int().nonnegative().optional(),
  })
  .passthrough()

const gistHistoryEntrySchema = z
  .object({
    version: z.string().min(1),
    committed_at: utcIsoDatetimeSchema.optional(),
  })
  .passthrough()

export const githubGistSchema = z
  .object({
    id: z.string().min(1),
    public: z.boolean().optional(),
    html_url: z.string().url().optional(),
    updated_at: utcIsoDatetimeSchema,
    truncated: z.boolean().optional(),
    files: z.record(z.string(), gistFileSchema),
    history: z.array(gistHistoryEntrySchema).optional(),
  })
  .passthrough()

export type GitHubUser = z.infer<typeof githubUserSchema>
export type GitHubGist = z.infer<typeof githubGistSchema>

export const cognipaceGistFileName = 'cognipace-sync.json'
// Creating a destination must never send the local archive before privacy is verified.
export const pendingGistContent = JSON.stringify({
  app: 'cognipace',
  status: 'awaiting-first-backup',
})

export type GitHubGistSummary = {
  id: string
  public: boolean | null
  htmlUrl: string | null
  updatedAt: string
  remoteVersion: string | null
  content: string | null
  contentTruncated: boolean
  rawUrl: string | null
  rawSize?: number
}
