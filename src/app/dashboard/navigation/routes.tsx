import { message as uiMessage } from '@/lib/i18n'
import {
  msgAnalyticsPage,
  msgCouldNotOpenThisPageReloadTheDashboardTo,
  msgDevSmokePage,
  msgEditProblemFromTracksModalPage,
  msgEditProblemModalPage,
  msgEditTrackModalPage,
  msgImportTracksModalPage,
  msgLibraryPage,
  msgLoadingPage,
  msgNewLibrarySelectionTrackModalPage,
  msgNewProblemModalPage,
  msgNewSlugProblemDetailsPage,
  msgNewTrackModalPage,
  msgProblemDetailsPage,
  msgReloadDashboard,
  msgSettingsPage,
  msgTracksPage,
} from '@/lib/i18n/messages'
import {
  RouterProvider,
  lazyRouteComponent,
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  defaultParseSearch,
  defaultStringifySearch,
  type RouterHistory,
  type SearchSchemaInput,
} from '@tanstack/react-router'

import { DashboardShell } from '../dashboard-shell'
import {
  dashboardHiddenRouteMeta,
  dashboardModalRouteMeta,
  dashboardPaths,
  dashboardProblemDetailsStaticData,
  dashboardRouteMeta,
} from './route-manifest'

import { parseAnalyticsHistorySelection } from '@/features/analytics/domain/analytics-history-window'

import { OverviewPage } from '../screens/overview-page'

import {
  dashboardProblemViewSchema,
  dashboardSubmissionIdSchema,
} from '@/platform/chrome/extension-pages'

export { dashboardPaths } from './route-manifest'

const AnalyticsPage = lazyRouteComponent(
  () => import('../screens/analytics-page'),
  uiMessage(msgAnalyticsPage),
)
const DevSmokePage = lazyRouteComponent(
  () => import('../screens/dev-smoke-page'),
  uiMessage(msgDevSmokePage),
)
const LibraryPage = lazyRouteComponent(
  () => import('../screens/library-page'),
  uiMessage(msgLibraryPage),
)
const SettingsPage = lazyRouteComponent(
  () => import('../screens/settings-page'),
  uiMessage(msgSettingsPage),
)
const TracksPage = lazyRouteComponent(
  () => import('../screens/tracks-page'),
  uiMessage(msgTracksPage),
)
const ProblemDetailsPage = lazyRouteComponent(
  () => import('../screens/problem-details-page'),
  uiMessage(msgProblemDetailsPage),
)
const NewSlugProblemDetailsPage = lazyRouteComponent(
  () => import('../screens/problem-details-page'),
  uiMessage(msgNewSlugProblemDetailsPage),
)
const EditProblemFromTracksModalPage = lazyRouteComponent(
  () => import('../screens/problem-modal-pages'),
  uiMessage(msgEditProblemFromTracksModalPage),
)
const EditProblemModalPage = lazyRouteComponent(
  () => import('../screens/problem-modal-pages'),
  uiMessage(msgEditProblemModalPage),
)
const NewProblemModalPage = lazyRouteComponent(
  () => import('../screens/problem-modal-pages'),
  uiMessage(msgNewProblemModalPage),
)
const EditTrackModalPage = lazyRouteComponent(
  () => import('../screens/track-modal-pages'),
  uiMessage(msgEditTrackModalPage),
)
const ImportTracksModalPage = lazyRouteComponent(
  () => import('../screens/track-modal-pages'),
  uiMessage(msgImportTracksModalPage),
)
const NewLibrarySelectionTrackModalPage = lazyRouteComponent(
  () => import('../screens/track-modal-pages'),
  uiMessage(msgNewLibrarySelectionTrackModalPage),
)
const NewTrackModalPage = lazyRouteComponent(
  () => import('../screens/track-modal-pages'),
  uiMessage(msgNewTrackModalPage),
)

const rootRoute = createRootRoute({
  component: DashboardShell,
})

const overviewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: OverviewPage,
  staticData: dashboardRouteMeta.overview.staticData,
})

const tracksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/tracks',
  component: TracksPage,
  staticData: dashboardRouteMeta.tracks.staticData,
})

const trackNewRoute = createRoute({
  getParentRoute: () => tracksRoute,
  path: dashboardModalRouteMeta.trackNew.relativePath,
  component: NewTrackModalPage,
  staticData: dashboardModalRouteMeta.trackNew.staticData,
})

const trackImportRoute = createRoute({
  getParentRoute: () => tracksRoute,
  path: dashboardModalRouteMeta.trackImport.relativePath,
  component: ImportTracksModalPage,
  staticData: dashboardModalRouteMeta.trackImport.staticData,
})

const trackEditRoute = createRoute({
  getParentRoute: () => tracksRoute,
  path: dashboardModalRouteMeta.trackEdit.relativePath,
  component: EditTrackModalPage,
  staticData: dashboardModalRouteMeta.trackEdit.staticData,
})

const trackProblemEditRoute = createRoute({
  getParentRoute: () => tracksRoute,
  path: dashboardModalRouteMeta.trackProblemEdit.relativePath,
  component: EditProblemFromTracksModalPage,
  staticData: dashboardModalRouteMeta.trackProblemEdit.staticData,
})

const libraryRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/library',
  component: LibraryPage,
  staticData: dashboardRouteMeta.library.staticData,
})

const problemNewRoute = createRoute({
  getParentRoute: () => libraryRoute,
  path: dashboardModalRouteMeta.problemNew.relativePath,
  component: NewProblemModalPage,
  staticData: dashboardModalRouteMeta.problemNew.staticData,
})

const libraryTrackNewRoute = createRoute({
  getParentRoute: () => libraryRoute,
  path: dashboardModalRouteMeta.libraryTrackNew.relativePath,
  component: NewLibrarySelectionTrackModalPage,
  validateSearch: (search: Record<string, unknown>) => ({
    draft: typeof search.draft === 'string' ? search.draft : undefined,
  }),
  staticData: dashboardModalRouteMeta.libraryTrackNew.staticData,
})

const problemEditRoute = createRoute({
  getParentRoute: () => libraryRoute,
  path: dashboardModalRouteMeta.problemEdit.relativePath,
  component: EditProblemModalPage,
  staticData: dashboardModalRouteMeta.problemEdit.staticData,
})

function validateProblemDetailsSearch(
  search: SearchSchemaInput & {
    view?: 'notes' | 'history'
    submissionId?: string | undefined
  },
) {
  const view = dashboardProblemViewSchema.safeParse(search.view)
  const submissionId = dashboardSubmissionIdSchema.safeParse(
    search.submissionId,
  )
  return {
    view: view.success ? view.data : ('notes' as const),
    submissionId: submissionId.success ? submissionId.data : undefined,
  }
}

const problemDetailsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: dashboardPaths.problemDetails,
  component: ProblemDetailsPage,
  validateSearch: validateProblemDetailsSearch,
  staticData: dashboardProblemDetailsStaticData,
})

const problemDetailsNewRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: dashboardPaths.problemDetailsNew,
  component: NewSlugProblemDetailsPage,
  validateSearch: validateProblemDetailsSearch,
  staticData: dashboardProblemDetailsStaticData,
})

const analyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/analytics',
  component: AnalyticsPage,
  validateSearch: (search: Record<string, unknown>) => {
    const context =
      typeof search.context === 'string' ? { context: search.context } : {}

    return { range: parseAnalyticsHistorySelection(search.range), ...context }
  },
  staticData: dashboardRouteMeta.analytics.staticData,
})

const settingsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/settings',
  component: SettingsPage,
  staticData: dashboardRouteMeta.settings.staticData,
})

const devSmokeRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: dashboardPaths.devSmoke,
  component: DevSmokePage,
  staticData: dashboardHiddenRouteMeta.devSmoke.staticData,
})

const routeTree = rootRoute.addChildren([
  overviewRoute,
  tracksRoute.addChildren([
    trackImportRoute,
    trackNewRoute,
    trackEditRoute,
    trackProblemEditRoute,
  ]),
  libraryRoute.addChildren([
    problemNewRoute,
    libraryTrackNewRoute,
    problemEditRoute,
  ]),
  problemDetailsRoute,
  problemDetailsNewRoute,
  analyticsRoute,
  settingsRoute,
  devSmokeRoute,
])

interface CreateDashboardRouterOptions {
  history?: RouterHistory
}

function parseDashboardSearch(raw: string): Record<string, unknown> {
  const parsed: Record<string, unknown> = defaultParseSearch(raw)
  // Archive IDs are opaque strings even when they look like JSON values.
  const submissionId = new URLSearchParams(raw).get('submissionId')
  return submissionId === null ? parsed : { ...parsed, submissionId }
}

function stringifyDashboardSearch(search: Record<string, unknown>) {
  const { submissionId, ...rest } = search
  const formatted = defaultStringifySearch(rest)
  if (typeof submissionId !== 'string') return formatted
  const selection = new URLSearchParams({ submissionId }).toString()
  return formatted ? `${formatted}&${selection}` : `?${selection}`
}

export function createDashboardRouter(
  options: CreateDashboardRouterOptions = {},
) {
  return createRouter({
    history: options.history ?? createHashHistory(),
    routeTree,
    defaultPendingMs: 100,
    defaultPendingMinMs: 0,
    defaultPendingComponent: () => (
      <p role="status">{uiMessage(msgLoadingPage)}</p>
    ),
    defaultErrorComponent: () => (
      <section role="alert">
        <p>{uiMessage(msgCouldNotOpenThisPageReloadTheDashboardTo)}</p>
        <button type="button" onClick={() => window.location.reload()}>
          {uiMessage(msgReloadDashboard)}
        </button>
      </section>
    ),
    parseSearch: parseDashboardSearch,
    stringifySearch: stringifyDashboardSearch,
  })
}

export const dashboardRouter = createDashboardRouter()
export type DashboardRouter = typeof dashboardRouter

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof dashboardRouter
  }
}

export function DashboardApp({
  router = dashboardRouter,
}: {
  router?: DashboardRouter
}) {
  return <RouterProvider router={router} />
}
