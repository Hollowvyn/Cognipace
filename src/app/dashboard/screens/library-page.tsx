import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgEdit,
  msgEdit530164,
  msgInspectEveryTrackedProblemReviewStateAndMetadata,
  msgMakeTrack,
  msgNewProblem,
} from '@/lib/i18n/messages'
import { Link, Outlet, useNavigate } from '@tanstack/react-router'
import { MapPlus, Plus } from 'lucide-react'

import {
  DashboardPage,
  DashboardPageBody,
  DashboardPageHeader,
} from '@/app/dashboard/layout/dashboard-page'
import { useDashboardChrome } from '@/app/dashboard/dashboard-shell'
import { ProblemDetailsLink } from '@/app/dashboard/components/problem-details-link'
import { Button } from '@/components/ui/button'
import { ProblemLibraryScreen } from '@/features/problems'
import { createLibrarySelectionTrackDraft } from '@/features/tracks'

import {
  dashboardPaths,
  dashboardRouteMeta,
} from '@/app/dashboard/navigation/route-manifest'

export function LibraryPage() {
  const navigate = useNavigate()
  const { headerActions } = useDashboardChrome()

  return (
    <DashboardPage className="mx-auto w-full max-w-[64rem]">
      <DashboardPageHeader
        actions={headerActions}
        title={dashboardRouteMeta.library.staticData.title}
      >
        {uiMessage(msgInspectEveryTrackedProblemReviewStateAndMetadata)}
      </DashboardPageHeader>
      <DashboardPageBody>
        <ProblemLibraryScreen
          newProblemAction={
            <Button asChild size="sm">
              <Link to={dashboardPaths.problemNew}>
                {uiMessageParts(msgNewProblem, {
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
                to={dashboardPaths.problemEdit}
              >
                {uiMessage(msgEdit530164)}
              </Link>
            </Button>
          )}
          renderViewProblemAction={(problem) => (
            <ProblemDetailsLink
              problemSlug={problem.slug}
              title={problem.title}
            />
          )}
          renderSelectedRowsAction={(selectedRows, { disabled }) => (
            <Button
              disabled={disabled}
              onClick={() => {
                const draft = createLibrarySelectionTrackDraft(
                  selectedRows.map((row) => row.problem.slug),
                )

                void navigate({
                  search: { draft: draft.id },
                  to: dashboardPaths.libraryTrackNew,
                })
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              {uiMessageParts(msgMakeTrack, {
                mapPlus: <MapPlus aria-hidden="true" />,
              })}
            </Button>
          )}
        />
      </DashboardPageBody>
      <Outlet />
    </DashboardPage>
  )
}
