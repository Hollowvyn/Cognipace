import '@/platform/validation/configure-zod'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import '@/app/dashboard.css'
import { DashboardApp } from '@/app/dashboard/navigation/routes'
import { AppProviders } from '@/app/providers/app-providers'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders surface="dashboard">
      <DashboardApp />
    </AppProviders>
  </StrictMode>,
)
