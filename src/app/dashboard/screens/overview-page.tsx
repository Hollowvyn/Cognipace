import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgOpenLibrary,
  msgOpenTracks,
  msgWhatShouldIPracticeNow,
} from '@/lib/i18n/messages'
import { Link } from '@tanstack/react-router'
import { BookOpen, Map } from 'lucide-react'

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
import { OverviewScreen } from '@/features/app-shell'

export function OverviewPage() {
  const { headerActions } = useDashboardChrome()

  return (
    <DashboardPage className="mx-auto w-full max-w-[64rem]">
      <DashboardPageHeader
        actions={headerActions}
        title={dashboardRouteMeta.overview.staticData.title}
      >
        {uiMessage(msgWhatShouldIPracticeNow)}
      </DashboardPageHeader>
      <DashboardPageBody>
        <OverviewScreen
          libraryAction={
            <Link to={dashboardPaths.library}>
              {uiMessageParts(msgOpenLibrary, {
                bookOpen: <BookOpen aria-hidden="true" />,
              })}
            </Link>
          }
          renderViewProblemAction={(problem) => (
            <ProblemDetailsLink
              problemSlug={problem.problemSlug}
              title={problem.title}
            />
          )}
          tracksAction={
            <Link to={dashboardPaths.tracks}>
              {uiMessageParts(msgOpenTracks, {
                map: <Map aria-hidden="true" />,
              })}
            </Link>
          }
        />
      </DashboardPageBody>
    </DashboardPage>
  )
}
