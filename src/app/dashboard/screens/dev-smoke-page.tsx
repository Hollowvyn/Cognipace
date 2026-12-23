import { message as uiMessage } from '@/lib/i18n'
import { msgDashboardRuntimeChecksForExtensionDevelopment } from '@/lib/i18n/messages'
import {
  DashboardPage,
  DashboardPageBody,
  DashboardPageHeader,
} from '@/app/dashboard/layout/dashboard-page'
import { useDashboardChrome } from '@/app/dashboard/dashboard-shell'
import { dashboardHiddenRouteMeta } from '@/app/dashboard/navigation/route-manifest'
import { DevSmokeScreen } from '@/features/dev-smoke'

export function DevSmokePage() {
  const { headerActions } = useDashboardChrome()

  return (
    <DashboardPage className="mx-auto w-full max-w-[64rem]">
      <DashboardPageHeader
        actions={headerActions}
        title={dashboardHiddenRouteMeta.devSmoke.staticData.title}
      >
        {uiMessage(msgDashboardRuntimeChecksForExtensionDevelopment)}
      </DashboardPageHeader>
      <DashboardPageBody>
        <DevSmokeScreen />
      </DashboardPageBody>
    </DashboardPage>
  )
}
