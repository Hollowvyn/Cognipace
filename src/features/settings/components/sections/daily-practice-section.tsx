import { message as uiMessage } from '@/lib/i18n'
import {
  msgDailyGoal,
  msgExcludesPremiumOnlyProblemsFromGeneratedPractice,
  msgFreePractice,
  msgHowManyProblemsCogniPaceQueuesEachDay,
  msgPracticeDefaults,
  msgSkipPremiumProblems,
  msgStudyMode,
  msgStudyPlan,
  msgStudyPlanFollowsTheActiveTrackFreePracticeUses,
} from '@/lib/i18n/messages'
import type { StudyMode, UserSettings } from '../../domain'
import type {
  SettingsDraftActions,
  SettingsFieldErrors,
  SettingsNumberInputs,
} from '../../hooks/use-settings-draft'
import {
  NumberControl,
  SegmentedControl,
  SwitchControl,
} from '../settings-controls'
import {
  readSettingsRowErrorId,
  readSettingsRowLabelId,
  SettingsRow,
} from '../settings-row'
import { SettingsSection } from '../settings-section'

const studyModeOptions: ReadonlyArray<{ label: string; value: StudyMode }> = [
  { label: uiMessage(msgStudyPlan), value: 'studyPlan' },
  { label: uiMessage(msgFreePractice), value: 'freePractice' },
]

interface DailyPracticeSectionProps {
  actions: Pick<
    SettingsDraftActions,
    'setNumberInput' | 'setSkipPremium' | 'setStudyMode'
  >
  draft: UserSettings
  fieldErrors: SettingsFieldErrors
  numberInputs: SettingsNumberInputs
}

export function DailyPracticeSection({
  actions,
  draft,
  fieldErrors,
  numberInputs,
}: DailyPracticeSectionProps) {
  const studyModeHint = uiMessage(
    msgStudyPlanFollowsTheActiveTrackFreePracticeUses,
  )
  const dailyGoalHint = uiMessage(msgHowManyProblemsCogniPaceQueuesEachDay)
  const skipPremiumHint = uiMessage(
    msgExcludesPremiumOnlyProblemsFromGeneratedPractice,
  )

  return (
    <SettingsSection
      id="daily-practice-settings"
      title={uiMessage(msgPracticeDefaults)}
    >
      <SettingsRow
        controlClassName="w-full md:max-w-sm"
        hint={studyModeHint}
        id="study-mode"
        label={uiMessage(msgStudyMode)}
      >
        <SegmentedControl
          ariaLabelledBy={readSettingsRowLabelId('study-mode')}
          label={uiMessage(msgStudyMode)}
          name="study-mode"
          onChange={actions.setStudyMode}
          options={studyModeOptions}
          value={draft.practice.mode}
        />
      </SettingsRow>
      <SettingsRow
        controlClassName="w-fit max-w-full"
        hint={dailyGoalHint}
        id="daily-goal-row"
        label={uiMessage(msgDailyGoal)}
        labelFor="daily-goal"
      >
        <NumberControl
          error={fieldErrors.dailyGoal}
          errorMessageId={readSettingsRowErrorId('daily-goal-row')}
          id="daily-goal"
          max={100}
          min={1}
          onChange={(value) => {
            actions.setNumberInput('dailyGoal', value)
          }}
          value={numberInputs.dailyGoal}
        />
      </SettingsRow>
      <SettingsRow
        controlClassName="w-full md:max-w-28"
        hint={skipPremiumHint}
        id="skip-premium-row"
        label={uiMessage(msgSkipPremiumProblems)}
        labelFor="skip-premium"
      >
        <SwitchControl
          ariaLabelledBy={readSettingsRowLabelId('skip-premium-row')}
          checked={draft.practice.problemFilters.skipPremium}
          id="skip-premium"
          onChange={actions.setSkipPremium}
        />
      </SettingsRow>
    </SettingsSection>
  )
}
