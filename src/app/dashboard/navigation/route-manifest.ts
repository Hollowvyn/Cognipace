import { message as uiMessage } from '@/lib/i18n'
import {
  msgAddAStudyPathFromAJSONFile,
  msgAnalytics,
  msgCreateACustomTrackFromExistingLibraryProblems,
  msgCreateALeetCodeProblemInYourLibrary,
  msgCreateATrackFromSelectedLibraryProblems,
  msgDevSmoke,
  msgEditProblem,
  msgEditThisProblemSCoreLibraryMetadata,
  msgEditThisProblemSCoreLibraryMetadataFromTracks,
  msgEditThisTrackSMetadataGroupsAndOrderedProblems,
  msgEditTrack,
  msgImportTracks,
  msgLibrary,
  msgNewProblem3baf03,
  msgNewTrack,
  msgOverview,
  msgProblemDetails,
  msgSettings,
  msgTracks,
} from '@/lib/i18n/messages'
import {
  dashboardNewProblemDetailsPath,
  dashboardProblemDetailsPath,
} from '@/platform/chrome/extension-pages'

export type DashboardSection =
  | 'overview'
  | 'tracks'
  | 'library'
  | 'analytics'
  | 'settings'

export type DashboardRoutePresentation = 'page' | 'modal' | 'modal-placeholder'

export interface DashboardRouteStaticData {
  navLabel?: string
  presentation: DashboardRoutePresentation
  section: DashboardSection
  title: string
}

declare module '@tanstack/router-core' {
  interface StaticDataRouteOption {
    navLabel?: string
    presentation?: DashboardRoutePresentation
    section?: DashboardSection
    title?: string
  }
}

export const dashboardPaths = {
  overview: '/',
  tracks: '/tracks',
  library: '/library',
  analytics: '/analytics',
  settings: '/settings',
  devSmoke: '/dev/smoke',
  trackNew: '/tracks/new',
  trackImport: '/tracks/import',
  trackEdit: '/tracks/$trackId/edit',
  trackProblemEdit: '/tracks/problems/$problemSlug/edit',
  libraryTrackNew: '/library/tracks/new',
  problemNew: '/library/problems/new',
  problemEdit: '/library/problems/$problemSlug/edit',
  problemDetails: dashboardProblemDetailsPath,
  problemDetailsNew: dashboardNewProblemDetailsPath,
} as const satisfies Record<string, string>

export const dashboardProblemDetailsStaticData = {
  presentation: 'page',
  section: 'library',
  title: uiMessage(msgProblemDetails),
} as const satisfies DashboardRouteStaticData

export type DashboardTopLevelPath =
  | typeof dashboardPaths.overview
  | typeof dashboardPaths.tracks
  | typeof dashboardPaths.library
  | typeof dashboardPaths.analytics
  | typeof dashboardPaths.settings

export type DashboardModalClosePath =
  | typeof dashboardPaths.tracks
  | typeof dashboardPaths.library

export interface DashboardTopLevelRoute {
  activeExact?: boolean
  path: DashboardTopLevelPath
  staticData: DashboardRouteStaticData & {
    navLabel: string
    presentation: 'page'
  }
}

interface DashboardModalRoute {
  closeTo: DashboardModalClosePath
  description: string
  relativePath: string
  staticData: DashboardRouteStaticData & {
    presentation: 'modal' | 'modal-placeholder'
  }
}

export const dashboardRouteMeta = {
  overview: {
    activeExact: true,
    path: dashboardPaths.overview,
    staticData: {
      navLabel: uiMessage(msgOverview),
      presentation: 'page',
      section: 'overview',
      title: uiMessage(msgOverview),
    },
  },
  tracks: {
    path: dashboardPaths.tracks,
    staticData: {
      navLabel: uiMessage(msgTracks),
      presentation: 'page',
      section: 'tracks',
      title: uiMessage(msgTracks),
    },
  },
  library: {
    path: dashboardPaths.library,
    staticData: {
      navLabel: uiMessage(msgLibrary),
      presentation: 'page',
      section: 'library',
      title: uiMessage(msgLibrary),
    },
  },
  analytics: {
    path: dashboardPaths.analytics,
    staticData: {
      navLabel: uiMessage(msgAnalytics),
      presentation: 'page',
      section: 'analytics',
      title: uiMessage(msgAnalytics),
    },
  },
  settings: {
    path: dashboardPaths.settings,
    staticData: {
      navLabel: uiMessage(msgSettings),
      presentation: 'page',
      section: 'settings',
      title: uiMessage(msgSettings),
    },
  },
} as const satisfies Record<DashboardSection, DashboardTopLevelRoute>

export const dashboardTopLevelRoutes = [
  dashboardRouteMeta.overview,
  dashboardRouteMeta.tracks,
  dashboardRouteMeta.library,
  dashboardRouteMeta.analytics,
  dashboardRouteMeta.settings,
] as const satisfies readonly DashboardTopLevelRoute[]

export const dashboardHiddenRouteMeta = {
  devSmoke: {
    path: dashboardPaths.devSmoke,
    staticData: {
      presentation: 'page',
      section: 'settings',
      title: uiMessage(msgDevSmoke),
    },
  },
} as const satisfies Record<
  string,
  {
    path: string
    staticData: DashboardRouteStaticData & { presentation: 'page' }
  }
>

export const dashboardModalRouteMeta = {
  trackImport: {
    closeTo: dashboardPaths.tracks,
    description: uiMessage(msgAddAStudyPathFromAJSONFile),
    relativePath: 'import',
    staticData: {
      presentation: 'modal',
      section: 'tracks',
      title: uiMessage(msgImportTracks),
    },
  },
  trackNew: {
    closeTo: dashboardPaths.tracks,
    description: uiMessage(msgCreateACustomTrackFromExistingLibraryProblems),
    relativePath: 'new',
    staticData: {
      presentation: 'modal',
      section: 'tracks',
      title: uiMessage(msgNewTrack),
    },
  },
  trackEdit: {
    closeTo: dashboardPaths.tracks,
    description: uiMessage(msgEditThisTrackSMetadataGroupsAndOrderedProblems),
    relativePath: '$trackId/edit',
    staticData: {
      presentation: 'modal',
      section: 'tracks',
      title: uiMessage(msgEditTrack),
    },
  },
  trackProblemEdit: {
    closeTo: dashboardPaths.tracks,
    description: uiMessage(msgEditThisProblemSCoreLibraryMetadataFromTracks),
    relativePath: 'problems/$problemSlug/edit',
    staticData: {
      presentation: 'modal',
      section: 'tracks',
      title: uiMessage(msgEditProblem),
    },
  },
  libraryTrackNew: {
    closeTo: dashboardPaths.library,
    description: uiMessage(msgCreateATrackFromSelectedLibraryProblems),
    relativePath: 'tracks/new',
    staticData: {
      presentation: 'modal',
      section: 'library',
      title: uiMessage(msgNewTrack),
    },
  },
  problemNew: {
    closeTo: dashboardPaths.library,
    description: uiMessage(msgCreateALeetCodeProblemInYourLibrary),
    relativePath: 'problems/new',
    staticData: {
      presentation: 'modal',
      section: 'library',
      title: uiMessage(msgNewProblem3baf03),
    },
  },
  problemEdit: {
    closeTo: dashboardPaths.library,
    description: uiMessage(msgEditThisProblemSCoreLibraryMetadata),
    relativePath: 'problems/$problemSlug/edit',
    staticData: {
      presentation: 'modal',
      section: 'library',
      title: uiMessage(msgEditProblem),
    },
  },
} as const satisfies Record<string, DashboardModalRoute>
