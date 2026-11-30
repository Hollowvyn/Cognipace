import { message as uiMessage } from '@/lib/i18n'
import {
  msgAutoDetectSolvedSubmissions,
  msgDetectAcceptedLeetCodeSubmissionsWhenPossible,
  msgOverlaySubmissionsRequireARecordedTimerValue,
  msgRequireSolveTime,
  msgSolvingOverlay,
} from '@/lib/i18n/messages'
import type { UserSettings } from '../../domain'
import type { SettingsDraftActions } from '../../hooks/use-settings-draft'
import { SwitchControl } from '../settings-controls'
import { readSettingsRowLabelId, SettingsRow } from '../settings-row'
import { SettingsSection } from '../settings-section'

interface LeetCodeOverlaySectionProps {
  actions: Pick<
    SettingsDraftActions,
    'setAutoDetectSolved' | 'setRequireSolveTime'
  >
  draft: UserSettings
}

export function LeetCodeOverlaySection({
  actions,
  draft,
}: LeetCodeOverlaySectionProps) {
  const autoDetectHint = uiMessage(
    msgDetectAcceptedLeetCodeSubmissionsWhenPossible,
  )
  const requireSolveTimeDescription = uiMessage(
    msgOverlaySubmissionsRequireARecordedTimerValue,
  )

  return (
    <SettingsSection
      id="leetcode-overlay-settings"
      title={uiMessage(msgSolvingOverlay)}
    >
      <SettingsRow
        controlClassName="w-full md:max-w-28"
        hint={autoDetectHint}
        id="auto-detect-solved-row"
        label={uiMessage(msgAutoDetectSolvedSubmissions)}
        labelFor="auto-detect-solved"
      >
        <SwitchControl
          ariaLabelledBy={readSettingsRowLabelId('auto-detect-solved-row')}
          checked={draft.overlay.autoDetectSolved}
          id="auto-detect-solved"
          onChange={actions.setAutoDetectSolved}
        />
      </SettingsRow>
      <SettingsRow
        controlClassName="w-full md:max-w-28"
        hint={requireSolveTimeDescription}
        id="require-solve-time-row"
        label={uiMessage(msgRequireSolveTime)}
        labelFor="require-solve-time"
      >
        <SwitchControl
          ariaLabelledBy={readSettingsRowLabelId('require-solve-time-row')}
          checked={draft.assessment.requireSolveTime}
          id="require-solve-time"
          onChange={actions.setRequireSolveTime}
        />
      </SettingsRow>
    </SettingsSection>
  )
}
