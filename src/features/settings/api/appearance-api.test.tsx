import { act, renderHook, waitFor } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'

import { sendMessage } from '@/extension/runtime-client'
import { defaultUserSettings } from '../domain/settings'
import { createQueryTestHarness } from '@/testing/query-test-harness'
import { useAppearance } from './appearance-api'
import {
  settingsAppearanceRequestSchema,
  settingsAppearanceSchema,
} from './appearance-contracts'
import { useCycleThemeMode, useSettings } from './settings-api'

vi.mock('@/extension/runtime-client', () => ({ sendMessage: vi.fn() }))
beforeEach(() => vi.clearAllMocks())

it('accepts only dashboard requests and a strict appearance result', () => {
  expect(
    settingsAppearanceRequestSchema.parse({ surface: 'dashboard' }),
  ).toEqual({ surface: 'dashboard' })
  for (const surface of ['popup', 'content-script', 'background'])
    expect(() => settingsAppearanceRequestSchema.parse({ surface })).toThrow()
  expect(() =>
    settingsAppearanceSchema.parse({
      themeMode: 'dark',
      model: 'unused-model-marker',
    }),
  ).toThrow()
})

it('refreshes both active appearance and Preferences queries after a theme cycle', async () => {
  let themeMode: 'system' | 'light' = 'system'
  vi.mocked(sendMessage).mockImplementation((method) => {
    if (method === 'settings.getAppearance')
      return Promise.resolve({ themeMode })
    if (method === 'settings.getSettings')
      return Promise.resolve({
        ...defaultUserSettings,
        appearance: { themeMode },
      })
    if (method === 'settings.cycleThemeMode') {
      themeMode = 'light'
      return Promise.resolve(null)
    }
    throw new Error(`Unexpected settings method: ${method}`)
  })
  const { wrapper } = createQueryTestHarness()
  const { result } = renderHook(
    () => ({
      appearance: useAppearance(),
      preferences: useSettings(),
      cycle: useCycleThemeMode(),
    }),
    { wrapper },
  )
  await waitFor(() =>
    expect(result.current.appearance.data?.themeMode).toBe('system'),
  )
  await waitFor(() =>
    expect(result.current.preferences.data?.appearance.themeMode).toBe(
      'system',
    ),
  )
  await act(async () => {
    await result.current.cycle.mutateAsync({ surface: 'dashboard' })
  })
  await waitFor(() =>
    expect(result.current.appearance.data?.themeMode).toBe('light'),
  )
  await waitFor(() =>
    expect(result.current.preferences.data?.appearance.themeMode).toBe('light'),
  )
  expect(
    vi
      .mocked(sendMessage)
      .mock.calls.filter(([method]) => method === 'settings.getAppearance'),
  ).toHaveLength(2)
  expect(
    vi
      .mocked(sendMessage)
      .mock.calls.filter(([method]) => method === 'settings.getSettings'),
  ).toHaveLength(2)
})
