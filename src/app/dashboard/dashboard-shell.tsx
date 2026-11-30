import { message as uiMessage } from '@/lib/i18n'
import {
  msgCogniPace,
  msgCogniPaceOpenOverview,
  msgFailedToUpdateTheme,
  msgSkipToContent,
  msgUseDashboardChromeMustBeUsedWithinDashboardShell,
} from '@/lib/i18n/messages'
import { Link, Outlet } from '@tanstack/react-router'
import { createContext, useContext, useState, type ReactNode } from 'react'

import { dashboardPaths } from '@/app/dashboard/navigation/route-manifest'
import { SurfaceRoot } from '@/components/ui/surface'
import { DashboardRouteEffects } from '@/app/dashboard/navigation/dashboard-route-effects'
import { DashboardNav } from '@/app/dashboard/navigation/dashboard-nav'
import { DashboardHeaderActions } from '@/app/dashboard/components/dashboard-header-actions'
import { DashboardNotesDraftProvider } from '@/features/notes/drafts'
import {
  useCycleThemeMode,
  useAppearance,
  type ThemeMode,
} from '@/features/settings/client'
import { readErrorMessage } from '@/utils/errors'

interface DashboardChromeContextValue {
  headerActions: ReactNode
  themeMode: ThemeMode
}

const DashboardChromeContext =
  createContext<DashboardChromeContextValue | null>(null)

export function useDashboardChrome() {
  const context = useContext(DashboardChromeContext)

  if (!context) {
    throw new Error(
      uiMessage(msgUseDashboardChromeMustBeUsedWithinDashboardShell),
    )
  }

  return context
}

export function DashboardShell() {
  const [themeError, setThemeError] = useState<string | null>(null)
  const appearance = useAppearance()
  const cycleThemeMode = useCycleThemeMode()
  const themeMode = appearance.data?.themeMode ?? 'system'

  function handleSkipToContent() {
    document.getElementById('dashboard-main')?.focus()
  }

  function handleCycleThemeMode() {
    setThemeError(null)

    void cycleThemeMode
      .mutateAsync({ surface: 'dashboard' })
      .catch((error: unknown) => {
        setThemeError(
          readErrorMessage(error, uiMessage(msgFailedToUpdateTheme)),
        )
      })
  }

  const headerActions = (
    <DashboardHeaderActions
      isThemePending={cycleThemeMode.isPending}
      onCycleThemeMode={handleCycleThemeMode}
      themeMode={themeMode}
    />
  )

  return (
    <DashboardChromeContext.Provider value={{ headerActions, themeMode }}>
      <DashboardRouteEffects />
      <SurfaceRoot asChild surface="dashboard" theme={themeMode}>
        <div className="flex min-h-screen flex-col bg-background text-foreground lg:flex-row">
          <button
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[var(--cp-z-tooltip)] focus:rounded-[var(--cp-radius-md)] focus:bg-card focus:px-3 focus:py-2 focus:text-base focus:font-semibold focus:text-foreground focus:shadow-overlay"
            onClick={handleSkipToContent}
            type="button"
          >
            {uiMessage(msgSkipToContent)}
          </button>
          {themeError ? (
            <p className="sr-only" role="alert">
              {themeError}
            </p>
          ) : null}
          <aside
            data-cp-dashboard-navigation
            className="sticky top-0 z-20 min-w-0 border-b border-border bg-card/95 px-4 py-3 text-card-foreground backdrop-blur lg:h-screen lg:w-[220px] lg:shrink-0 lg:border-b-0 lg:border-e lg:bg-card lg:p-5"
          >
            <div className="flex min-w-0 flex-wrap items-center gap-3 lg:block">
              <div className="flex min-w-0 shrink-0 items-center gap-2">
                <div className="m-0 text-[1rem] font-extrabold leading-tight text-foreground lg:text-[length:var(--cp-title-font-size)]">
                  <Link
                    aria-label={uiMessage(msgCogniPaceOpenOverview)}
                    className="inline-flex min-w-0 items-center gap-2 rounded-[var(--cp-radius-md)] transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                    to={dashboardPaths.overview}
                  >
                    <span
                      aria-hidden="true"
                      className="grid size-7 shrink-0 place-items-center rounded-[var(--cp-radius-md)] bg-primary text-[0.8125rem] font-extrabold leading-none text-primary-foreground"
                    >
                      <svg
                        aria-hidden="true"
                        focusable="false"
                        viewBox="0 0 24 24"
                        className="size-5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      >
                        <path d="M16 6a7 7 0 1 0 0 12" />
                      </svg>
                    </span>
                    <span className="hidden truncate min-[360px]:inline">
                      {uiMessage(msgCogniPace)}
                    </span>
                  </Link>
                </div>
              </div>
              <div className="min-w-0 flex-[1_1_12rem] lg:mt-6">
                <DashboardNav />
              </div>
            </div>
          </aside>
          <main
            className="min-w-0 flex-1 p-[var(--cp-surface-padding)]"
            id="dashboard-main"
            tabIndex={-1}
          >
            <DashboardNotesDraftProvider>
              <Outlet />
            </DashboardNotesDraftProvider>
          </main>
        </div>
      </SurfaceRoot>
    </DashboardChromeContext.Provider>
  )
}
