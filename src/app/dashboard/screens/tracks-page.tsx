import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgEdit,
  msgEdit790d37,
  msgEditTrack,
  msgImportTracks,
  msgManageTheActiveCurriculumGroupsAndOrderedPracticePath,
  msgNewTrack05c8d3,
} from '@/lib/i18n/messages'
import { Link, Outlet } from '@tanstack/react-router'
import { Pencil, Plus, Upload } from 'lucide-react'

import {
  DashboardPage,
  DashboardPageBody,
  DashboardPageHeader,
} from '@/app/dashboard/layout/dashboard-page'
import { useDashboardChrome } from '@/app/dashboard/dashboard-shell'
import { ProblemDetailsLink } from '@/app/dashboard/components/problem-details-link'
import {
  dashboardPaths,
  dashboardRouteMeta,
} from '@/app/dashboard/navigation/route-manifest'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { TracksScreen } from '@/features/tracks'

export function TracksPage() {
  const { headerActions } = useDashboardChrome()

  return (
    <DashboardPage className="mx-auto w-full max-w-[64rem]">
      <DashboardPageHeader
        actions={headerActions}
        title={dashboardRouteMeta.tracks.staticData.title}
      >
        {uiMessage(msgManageTheActiveCurriculumGroupsAndOrderedPracticePath)}
      </DashboardPageHeader>
      <DashboardPageBody>
        <TracksScreen
          importTrackAction={
            <IconButton
              asChild
              label={uiMessage(msgImportTracks)}
              tooltip={uiMessage(msgImportTracks)}
              variant="outline"
            >
              <Link to={dashboardPaths.trackImport}>
                <Upload aria-hidden="true" />
              </Link>
            </IconButton>
          }
          newTrackAction={
            <Button asChild size="sm">
              <Link to={dashboardPaths.trackNew}>
                {uiMessageParts(msgNewTrack05c8d3, {
                  plus: <Plus aria-hidden="true" />,
                })}
              </Link>
            </Button>
          }
          renderEditProblemAction={(problem) => (
            <Button asChild size="sm" variant="ghost">
              <Link
                aria-label={uiMessage(msgEdit, { title: problem.title })}
                params={{ problemSlug: problem.slug }}
                to={dashboardPaths.trackProblemEdit}
              >
                {uiMessageParts(msgEdit790d37, {
                  pencil: <Pencil aria-hidden="true" />,
                })}
              </Link>
            </Button>
          )}
          renderViewProblemAction={(problem) => (
            <ProblemDetailsLink
              problemSlug={problem.slug}
              title={problem.title}
            />
          )}
          renderEditTrackAction={(track) => (
            <IconButton
              asChild
              label={uiMessage(msgEdit, { title: track.title })}
              tooltip={uiMessage(msgEditTrack)}
              variant="ghost"
            >
              <Link
                params={{ trackId: track.id }}
                to={dashboardPaths.trackEdit}
              >
                <Pencil aria-hidden="true" />
              </Link>
            </IconButton>
          )}
        />
      </DashboardPageBody>
      <Outlet />
    </DashboardPage>
  )
}
