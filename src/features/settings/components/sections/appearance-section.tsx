import { message as uiMessage } from '@/lib/i18n'
import {
  msgAppearance,
  msgDark,
  msgLight,
  msgSystem,
  msgSystemFollowsYourBrowserColorSchemeLightAndDark,
  msgTheme,
} from '@/lib/i18n/messages'
import type { ThemeMode, UserSettings } from '../../domain'
import type { SettingsDraftActions } from '../../hooks/use-settings-draft'
import { SegmentedControl } from '../settings-controls'
import { readSettingsRowLabelId, SettingsRow } from '../settings-row'
import { SettingsSection } from '../settings-section'

const themeModeOptions: ReadonlyArray<{ label: string; value: ThemeMode }> = [
  { label: uiMessage(msgSystem), value: 'system' },
  { label: uiMessage(msgLight), value: 'light' },
  { label: uiMessage(msgDark), value: 'dark' },
]

interface AppearanceSectionProps {
  actions: Pick<SettingsDraftActions, 'setThemeMode'>
  draft: UserSettings
}

export function AppearanceSection({ actions, draft }: AppearanceSectionProps) {
  const themeModeHint = uiMessage(
    msgSystemFollowsYourBrowserColorSchemeLightAndDark,
  )

  return (
    <SettingsSection id="appearance-settings" title={uiMessage(msgAppearance)}>
      <SettingsRow
        controlClassName="w-full md:max-w-md"
        hint={themeModeHint}
        id="theme-mode"
        label={uiMessage(msgTheme)}
      >
        <SegmentedControl
          ariaLabelledBy={readSettingsRowLabelId('theme-mode')}
          label={uiMessage(msgTheme)}
          name="theme-mode"
          onChange={actions.setThemeMode}
          options={themeModeOptions}
          value={draft.appearance.themeMode}
        />
      </SettingsRow>
    </SettingsSection>
  )
}
