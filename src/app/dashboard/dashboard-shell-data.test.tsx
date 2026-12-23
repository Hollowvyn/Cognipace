import { act, render, screen, waitFor } from '@testing-library/react'
import { createMemoryHistory } from '@tanstack/react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { browser } from 'wxt/browser'

import { sendMessage } from '@/extension/runtime-client'
import { defaultUserSettings } from '@/features/settings/domain'
import { createDashboardAppShellData } from '@/testing/app-shell-fixtures'
import { createQueryTestHarness } from '@/testing/query-test-harness'

import { DashboardApp, createDashboardRouter } from './navigation/routes'

vi.mock('@/extension/runtime-client', () => ({ sendMessage: vi.fn() }))

const marker = 'unused-overview-ai-model-marker'
const responses: { method: string; response: unknown }[] = []
beforeEach(() => {
  vi.clearAllMocks()
  responses.length = 0
  vi.spyOn(browser.runtime, 'getManifest').mockReturnValue({
    name: 'CogniPace disposable test',
    version: '0.0.0',
    manifest_version: 3,
  })
  vi.mocked(sendMessage).mockImplementation((method) => {
    let response: unknown
    switch (method) {
      case 'app.getShellData':
        response = createDashboardAppShellData()
        break
      case 'settings.getAppearance':
        response = { themeMode: 'dark' }
        break
      case 'settings.getSettings':
        response = {
          ...defaultUserSettings,
          aiAssessment: { ...defaultUserSettings.aiAssessment, model: marker },
        }
        break
      case 'sync.getStatus':
        response = { configured: false }
        break
      case 'genai.getAiProviderSecretPresence':
        response = {
          openai: false,
          anthropic: false,
          gemini: false,
          openrouter: false,
        }
        break
      case 'backup.getPendingReplacement':
        response = { status: 'idle' }
        break
      case 'backup.getInstallationErasureState':
        response = { pending: false }
        break
      case 'driveBackup.getStatus':
        response = {
          mode: 'disconnected',
          pending: false,
          cleanupPending: false,
          restoreTakeoverPending: false,
          lastVerified: null,
          failure: null,
        }
        break
      default:
        throw new Error(`Unexpected dashboard method: ${method}`)
    }
    responses.push({ method, response })
    return Promise.resolve(response) as never
  })
})
afterEach(() => vi.restoreAllMocks())

it('loads actual Overview with only appearance and requests full preferences only in Settings', async () => {
  const router = createDashboardRouter({
    history: createMemoryHistory({ initialEntries: ['/'] }),
  })
  const { wrapper } = createQueryTestHarness()
  render(<DashboardApp router={router} />, { wrapper })
  await screen.findByRole('heading', { name: 'Add Binary' })
  await waitFor(() =>
    expect(responses.some((x) => x.method === 'settings.getAppearance')).toBe(
      true,
    ),
  )
  expect(responses.map((x) => x.method).sort()).toEqual([
    'app.getShellData',
    'settings.getAppearance',
    'sync.getStatus',
  ])
  expect(JSON.stringify(responses)).not.toContain(marker)
  expect(
    document.querySelector('[data-cp-surface="dashboard"]'),
  ).toHaveAttribute('data-cp-theme', 'dark')
  await act(async () => {
    await router.navigate({ to: '/settings' })
  })
  await screen.findByRole('region', { name: 'Data Management' })
  expect(responses.some((x) => x.method === 'settings.getSettings')).toBe(true)
})
