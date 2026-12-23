import { z } from 'zod'

// This small contract is safe for dashboard chrome to load before Preferences.
export const settingsAppearanceRequestSchema = z.strictObject({
  surface: z.literal('dashboard'),
})
export const settingsAppearanceSchema = z.strictObject({
  themeMode: z.enum(['system', 'light', 'dark']),
})
export type SettingsAppearanceRequest = z.infer<
  typeof settingsAppearanceRequestSchema
>
export type SettingsAppearance = z.infer<typeof settingsAppearanceSchema>
