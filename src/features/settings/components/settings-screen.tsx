import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgAIConnection,
  msgFailedToLoadSettings,
  msgLoadingSettings,
  msgPrivacyAndData,
  msgPrivacyPolicy,
  msgRetry49ce3f,
  msgReviewTheLocalDataOptionalBackupsAndAIServices,
  msgSettingsPreferences,
} from '@/lib/i18n/messages'
import { RefreshCw } from 'lucide-react'
import type { FormEvent, ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { Surface } from '@/components/ui/surface'
import { DataManagementScreen } from '@/features/backup'
import { privacyPolicyUrl } from '@/lib/privacy-policy'

import { useSettingsDraft } from '../hooks/use-settings-draft'
import { useAiConnectionController } from '../hooks/use-ai-connection-controller'
import { useSettingsOperationGate } from '../hooks/use-settings-operation-gate'
import { AdvancedReviewSection } from './sections/advanced-review-section'
import { AiAssessmentSection } from './sections/ai-assessment-section'
import { AppearanceSection } from './sections/appearance-section'
import { DailyPracticeSection } from './sections/daily-practice-section'
import { LeetCodeOverlaySection } from './sections/leetcode-overlay-section'
import { RemindersSection } from './sections/reminders-section'
import { SettingsSaveDock } from './settings-save-bar'
import { SettingsToast } from './settings-toast'

export function SettingsScreen({
  driveBackupPanel,
}: {
  driveBackupPanel?: (localReplacementPending: boolean) => ReactNode
} = {}) {
  const gate = useSettingsOperationGate()
  const aiController = useAiConnectionController(gate)
  const controller = useSettingsDraft(gate, aiController.actions.reset)

  if (controller.isInitialLoading) {
    return (
      <Surface className="max-w-[64rem]">
        <InlineStatus>{uiMessage(msgLoadingSettings)}</InlineStatus>
      </Surface>
    )
  }

  if (controller.isError && !controller.draft) {
    return (
      <Surface className="grid max-w-[64rem] gap-3">
        <InlineStatus role="alert" tone="danger">
          {controller.loadError ?? uiMessage(msgFailedToLoadSettings)}
        </InlineStatus>
        <div>
          <Button
            onClick={controller.actions.retry}
            size="sm"
            variant="outline"
          >
            {uiMessageParts(msgRetry49ce3f, {
              refreshCw: <RefreshCw aria-hidden="true" />,
            })}
          </Button>
        </div>
      </Surface>
    )
  }

  if (!controller.draft) {
    return null
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (controller.hasValidationErrors) {
      focusFirstInvalidField(event.currentTarget)
      return
    }

    if (!controller.canSave) {
      return
    }

    void controller.actions.save()
  }

  return (
    <div className="grid min-w-0 w-full max-w-[64rem] gap-[var(--cp-surface-gap)]">
      <Surface aria-labelledby="privacy-policy-title" className="grid gap-2">
        <h2
          className="m-0 text-[length:var(--cp-title-font-size)] font-bold"
          id="privacy-policy-title"
        >
          {uiMessage(msgPrivacyAndData)}
        </h2>
        <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
          {uiMessageParts(msgReviewTheLocalDataOptionalBackupsAndAIServices, {
            a: (
              <a
                className="text-primary underline underline-offset-4"
                href={privacyPolicyUrl}
                rel="noopener noreferrer"
                target="_blank"
              >
                {uiMessage(msgPrivacyPolicy)}
              </a>
            ),
          })}
        </p>
      </Surface>
      <form
        aria-label={uiMessage(msgSettingsPreferences)}
        className="grid min-w-0 gap-[var(--cp-surface-gap)]"
        onSubmit={handleSubmit}
      >
        <Surface className="grid grid-cols-[minmax(0,1fr)] p-0">
          <fieldset
            className="min-w-0 border-0 px-1 pb-6 pt-4 sm:px-4 md:px-5 lg:px-7"
            disabled={
              gate.activeOperation === 'preferences' ||
              gate.activeOperation === 'reset'
            }
          >
            <AppearanceSection
              actions={controller.actions}
              draft={controller.draft}
            />
            <DailyPracticeSection
              actions={controller.actions}
              draft={controller.draft}
              fieldErrors={controller.fieldErrors}
              numberInputs={controller.numberInputs}
            />
            <LeetCodeOverlaySection
              actions={controller.actions}
              draft={controller.draft}
            />
            <RemindersSection
              actions={{
                setRemindersEnabled: controller.actions.setRemindersEnabled,
                setRemindersTime: controller.actions.setRemindersTime,
              }}
              draft={controller.draft}
            />
            <AdvancedReviewSection
              actions={controller.actions}
              draft={controller.draft}
              fieldErrors={controller.fieldErrors}
              numberInputs={controller.numberInputs}
            />
          </fieldset>
          <SettingsSaveDock
            canDiscard={controller.canDiscard}
            canResetDefaults={
              controller.canResetDefaults ||
              (aiController.hasChanges && !gate.activeOperation)
            }
            canSave={controller.canSave}
            hasChanges={controller.hasChanges}
            hasValidationErrors={controller.hasValidationErrors}
            isResettingDefaults={controller.isResettingDefaults}
            isSaving={controller.isSaving}
            onDiscard={controller.actions.discard}
            onResetDefaults={() => {
              void controller.actions.resetDefaults()
            }}
          />
        </Surface>
        <SettingsToast status={controller.status} />
      </form>
      <form
        aria-label={uiMessage(msgAIConnection)}
        onSubmit={(event) => {
          event.preventDefault()
          void aiController.actions.submit()
        }}
      >
        <Surface className="grid">
          <fieldset
            className="min-w-0 border-0 p-0"
            disabled={aiController.isBusy}
          >
            <AiAssessmentSection controller={aiController} />
          </fieldset>
        </Surface>
      </form>
      <DataManagementScreen driveBackupPanel={driveBackupPanel} />
    </div>
  )
}

function focusFirstInvalidField(form: HTMLFormElement) {
  const field = form.querySelector<HTMLElement>('[aria-invalid="true"]')
  field?.focus()
}
