import { message as uiMessage } from '@/lib/i18n'
import {
  msgSystem,
  msgCurrentTheme,
  msgCycleThemeModeCurrentTheme,
  msgDark,
  msgLight,
} from '@/lib/i18n/messages'
import { Monitor, Moon, Sun } from 'lucide-react'

import { IconButton } from '@/components/ui/icon-button'
import type { ThemeMode } from '@/features/settings'

interface ThemeModeButtonProps {
  isPending: boolean
  onCycleThemeMode: () => void
  themeMode: ThemeMode
}

const themeModeIcons = {
  system: Monitor,
  light: Sun,
  dark: Moon,
} satisfies Record<ThemeMode, typeof Monitor>

const themeModeLabels = {
  system: uiMessage(msgSystem),
  light: uiMessage(msgLight),
  dark: uiMessage(msgDark),
} satisfies Record<ThemeMode, string>

export function ThemeModeButton({
  isPending,
  onCycleThemeMode,
  themeMode,
}: ThemeModeButtonProps) {
  const ThemeIcon = themeModeIcons[themeMode]

  return (
    <IconButton
      disabled={isPending}
      label={uiMessage(msgCycleThemeModeCurrentTheme, {
        readThemeModeLabel: readThemeModeLabel(themeMode),
      })}
      onClick={onCycleThemeMode}
      tooltip={uiMessage(msgCurrentTheme, {
        readThemeModeLabel: readThemeModeLabel(themeMode),
      })}
      variant="ghost"
    >
      <ThemeIcon aria-hidden="true" />
    </IconButton>
  )
}

function readThemeModeLabel(themeMode: ThemeMode) {
  return themeModeLabels[themeMode]
}
