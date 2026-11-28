import { browser } from 'wxt/browser'
import { z } from 'zod'

export const dashboardProblemDetailsPath = '/library/problems/$problemSlug'
export const dashboardNewProblemDetailsPath = '/library/problems/new/details'

export const dashboardProblemSlugSchema = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
export const dashboardProblemViewSchema = z.enum(['notes', 'history'])
export const dashboardSubmissionIdSchema = z
  .string()
  .min(1)
  .max(160)
  .regex(/\S/)

export const dashboardProblemRouteSchema = z.strictObject({
  kind: z.literal('problem'),
  problemSlug: dashboardProblemSlugSchema,
  view: dashboardProblemViewSchema.optional(),
  submissionId: dashboardSubmissionIdSchema.optional(),
})

export const dashboardRouteSchema = z.union([
  z.enum(['settings', 'tracks']),
  dashboardProblemRouteSchema,
])

export type DashboardRoute = z.infer<typeof dashboardRouteSchema>

export function getDashboardUrl(route?: DashboardRoute) {
  const url = browser.runtime.getURL('/dashboard.html')
  if (route === undefined) return url
  const destination = dashboardRouteSchema.parse(route)
  if (typeof destination === 'string') return `${url}#/${destination}`

  const { problemSlug, view, submissionId } = destination
  const path =
    problemSlug === 'new'
      ? dashboardNewProblemDetailsPath
      : dashboardProblemDetailsPath.replace('$problemSlug', problemSlug)
  const search = new URLSearchParams()
  if (view) search.set('view', view)
  if (submissionId) search.set('submissionId', submissionId)
  const query = search.toString()
  return `${url}#${path}${query ? `?${query}` : ''}`
}
