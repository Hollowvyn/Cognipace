import { QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'

import type { UiSurface } from '@/extension/runtime-client'

import { ErrorBoundary } from './error-boundary'
import { CacheInvalidationListener } from './cache-invalidation-listener'
import { createAppQueryClient } from './query-client'
import { SyncOpenCheck } from './sync-open-check'
import { InstallationErasureBoundary } from './installation-erasure-boundary'

type AppProvidersProps = {
  children: ReactNode
  surface: UiSurface
}

export function AppProviders({ children, surface }: AppProvidersProps) {
  const [queryClient] = useState(createAppQueryClient)

  useEffect(
    () => () => {
      void queryClient.cancelQueries()
      queryClient.clear()
    },
    [queryClient],
  )

  return (
    <ErrorBoundary surface={surface === 'content-script' ? 'overlay' : surface}>
      <QueryClientProvider client={queryClient}>
        <InstallationErasureBoundary surface={surface}>
          <CacheInvalidationListener />
          <SyncOpenCheck surface={surface} />
          {children}
        </InstallationErasureBoundary>
      </QueryClientProvider>
    </ErrorBoundary>
  )
}
