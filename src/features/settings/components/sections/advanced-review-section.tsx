import { message as uiMessage } from '@/lib/i18n'
import {
  msgEasy,
  msgEnableRequireSolveTimeBeforeUsingStrictTiming,
  msgHard,
  msgMedium,
  msgRequiresSolveTimeOverTimeAcceptedSolutionsAreSaved,
  msgReviewTiming,
  msgSetTargetMinutesByDifficultyKeepEasyBelowMedium,
  msgStrictTiming,
  msgTargetRetention,
  msgThisIsAnFSRSModelTargetNotAGuarantee,
  msgTimingTargets,
} from '@/lib/i18n/messages'
import type { UserSettings } from '../../domain'
import type {
  SettingsDraftActions,
  SettingsFieldErrors,
  SettingsNumberInputs,
} from '../../hooks/use-settings-draft'
import {
  NumberControl,
  RetentionSlider,
  SwitchControl,
} from '../settings-controls'
import { readSettingsRowLabelId, SettingsRow } from '../settings-row'
import { SettingsSection } from '../settings-section'

interface AdvancedReviewSectionProps {
  actions: Pick<
    SettingsDraftActions,
    'setNumberInput' | 'setStrictTiming' | 'setTargetRetention'
  >
  draft: UserSettings
  fieldErrors: SettingsFieldErrors
  numberInputs: SettingsNumberInputs
}

export function AdvancedReviewSection({
  actions,
  draft,
  fieldErrors,
  numberInputs,
}: AdvancedReviewSectionProps) {
  const isStrictTimingDisabled = !draft.assessment.requireSolveTime
  const targetRetentionHint = uiMessage(msgThisIsAnFSRSModelTargetNotAGuarantee)
  const strictTimingHint = uiMessage(
    msgRequiresSolveTimeOverTimeAcceptedSolutionsAreSaved,
  )
  const timingTargetsHint = uiMessage(
    msgSetTargetMinutesByDifficultyKeepEasyBelowMedium,
  )

  return (
    <SettingsSection
      id="advanced-review-settings"
      title={uiMessage(msgReviewTiming)}
    >
      <SettingsRow
        controlClassName="w-full md:max-w-[34rem]"
        hint={targetRetentionHint}
        id="target-retention-row"
        label={uiMessage(msgTargetRetention)}
        labelFor="target-retention"
      >
        <RetentionSlider
          id="target-retention"
          onChange={actions.setTargetRetention}
          value={draft.review.targetRetention}
        />
      </SettingsRow>
      <SettingsRow
        controlClassName="w-full md:max-w-28"
        hint={strictTimingHint}
        id="strict-timing-row"
        label={uiMessage(msgStrictTiming)}
        labelFor="strict-timing"
      >
        <SwitchControl
          ariaLabelledBy={readSettingsRowLabelId('strict-timing-row')}
          checked={draft.assessment.strictTiming}
          disabled={isStrictTimingDisabled}
          disabledReason={uiMessage(
            msgEnableRequireSolveTimeBeforeUsingStrictTiming,
          )}
          id="strict-timing"
          onChange={actions.setStrictTiming}
        />
      </SettingsRow>
      <SettingsRow
        controlClassName="w-fit max-w-full"
        hint={timingTargetsHint}
        id="timing-targets-row"
        label={uiMessage(msgTimingTargets)}
      >
        <TimingTargetsControl
          actions={actions}
          fieldErrors={fieldErrors}
          numberInputs={numberInputs}
        />
      </SettingsRow>
    </SettingsSection>
  )
}

const timingTargetFields = [
  {
    errorKey: 'easyTargetMinutes',
    id: 'easy-target-minutes',
    label: uiMessage(msgEasy),
  },
  {
    errorKey: 'mediumTargetMinutes',
    id: 'medium-target-minutes',
    label: uiMessage(msgMedium),
  },
  {
    errorKey: 'hardTargetMinutes',
    id: 'hard-target-minutes',
    label: uiMessage(msgHard),
  },
] as const

interface TimingTargetsControlProps {
  actions: Pick<SettingsDraftActions, 'setNumberInput'>
  fieldErrors: SettingsFieldErrors
  numberInputs: SettingsNumberInputs
}

function TimingTargetsControl({
  actions,
  fieldErrors,
  numberInputs,
}: TimingTargetsControlProps) {
  return (
    <div className="flex min-w-0 w-fit max-w-full flex-wrap gap-2 sm:gap-3">
      {timingTargetFields.map((field) => {
        const error = fieldErrors[field.errorKey]
        const errorId = `${field.id}-error`

        return (
          <NumberControl
            className="w-20 max-w-full md:w-20"
            error={error}
            errorMessageId={errorId}
            id={field.id}
            key={field.id}
            label={field.label}
            max={60}
            min={10}
            onChange={(value) => {
              actions.setNumberInput(field.errorKey, value)
            }}
            value={numberInputs[field.errorKey]}
          />
        )
      })}
    </div>
  )
}
