import {
  DashboardPage,
  DashboardPageBody,
  DashboardPageHeader,
} from '@/app/dashboard/layout/dashboard-page'
import { useDashboardChrome } from '@/app/dashboard/dashboard-shell'
import { dashboardRouteMeta } from '@/app/dashboard/navigation/route-manifest'
import { BackupConfirmationDialog } from '@/features/backup'
import { SettingsScreen } from '@/features/settings'
import { DriveBackupPanel } from '@/features/sync'

export function SettingsPage() {
  const { headerActions } = useDashboardChrome()

  return (
    <DashboardPage className="mx-auto w-full max-w-[64rem]">
      <DashboardPageHeader
        actions={headerActions}
        title={dashboardRouteMeta.settings.staticData.title}
      >
        Configure practice, overlay, review, and timing.
      </DashboardPageHeader>
      <DashboardPageBody>
        <SettingsScreen
          driveBackupPanel={(localReplacementPending) => (
            <DriveBackupPanel
              ConfirmationDialog={BackupConfirmationDialog}
              localReplacementPending={localReplacementPending}
            />
          )}
        />
      </DashboardPageBody>
    </DashboardPage>
  )
}
