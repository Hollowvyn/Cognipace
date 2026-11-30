import { message as uiMessage } from '@/lib/i18n'
import {
  msgAIAssessmente109e5,
  msgAIConnection,
  msgAIConnectionFeedback,
  msgAPIKey,
  msgActiveProvider,
  msgAnthropic,
  msgAppCogniPaceProviderModel,
  msgCogniPaceAPIKey,
  msgConnectionActions,
  msgDataPolicies,
  msgDiscardConnectionChanges,
  msgEnterAModelToSaveTheConnectionTheSuggestion,
  msgEnterKey,
  msgFreeModelsAreChosenAutomaticallyQualityAndResponseTime,
  msgGemini,
  msgGetAKeyInGoogleAIStudio,
  msgGetAnOpenRouterAPIKey,
  msgHideEnteredAPIKey,
  msgLoadingActiveProvider,
  msgMakeActive,
  msgModel,
  msgNoActiveProvider,
  msgNotSet,
  msgOpenAI,
  msgOpenRouter,
  msgOpenRouterForwardsYourSubmissionCodeAndProblemContextTo,
  msgPrivacyPolicy,
  msgProvider,
  msgRemoveKey,
  msgRetrySavedKeys,
  msgSaveMakeActive,
  msgSaveOrMakeThisConnectionActiveBeforeTesting,
  msgSavedKeyEnterANewKeyToReplace,
  msgSavingConfiguration,
  msgSavingKey,
  msgShowEnteredAPIKey,
  msgStoredLocallyNotSyncedSentOnlyToTheSelected,
  msgTestConnection,
  msgTestConnectionSendsOneSmallRequestToTheActive,
  msgTestingConnection,
  msgTheActiveProviderHasNoSavedKey,
  msgThisProviderIsUsedWhenAIAssessmentIsOn,
  msgUseFreeModels,
  msgWaitForTheCurrentSettingsOperation,
  msgWhenOnCogniPaceAnalyzesCompletedLeetCodeSubmissionsForApproach,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import { useState } from 'react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import type { GenAiProviderId } from '@/features/genai'
import { PasswordManagerHelper } from '@/features/password-manager'
import { privacyPolicyUrl } from '@/lib/privacy-policy'

import {
  aiProviderLabels,
  aiProviderModelDefaults,
  type AiConnectionController,
} from '../../hooks/use-ai-connection-controller'
import { SegmentedControl, SwitchControl } from '../settings-controls'
import { readSettingsRowLabelId, SettingsRow } from '../settings-row'
import { SettingsSection } from '../settings-section'

const providerOptions: ReadonlyArray<{
  label: string
  value: GenAiProviderId
}> = [
  { label: uiMessage(msgOpenAI), value: 'openai' },
  { label: uiMessage(msgAnthropic), value: 'anthropic' },
  { label: uiMessage(msgGemini), value: 'gemini' },
  { label: uiMessage(msgOpenRouter), value: 'openrouter' },
]

const inputClassName =
  'w-full min-w-0 rounded-[var(--cp-control-radius)] border border-border bg-background px-3 py-2 text-[length:var(--cp-copy-font-size)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60'
const passwordManagerWebsites: Record<GenAiProviderId, string> = {
  openai: 'https://platform.openai.com',
  anthropic: 'https://console.anthropic.com',
  gemini: 'https://aistudio.google.com',
  openrouter: 'https://openrouter.ai',
}
const stepLabels = {
  'saving-key': uiMessage(msgSavingKey),
  'saving-settings': uiMessage(msgSavingConfiguration),
}

export function AiAssessmentSection({
  controller,
}: {
  controller: AiConnectionController
}) {
  const { provider, model, actions } = controller
  const [revealedProvider, setRevealedProvider] =
    useState<GenAiProviderId | null>(null)
  if (
    revealedProvider !== null &&
    (revealedProvider !== provider || !controller.keyInput)
  ) {
    setRevealedProvider(null)
  }
  const keyVisible =
    revealedProvider === provider && Boolean(controller.keyInput)
  return (
    <SettingsSection
      id="ai-assessment-settings"
      title={uiMessage(msgAIConnection)}
    >
      <SettingsRow
        controlClassName="w-full md:max-w-[34rem]"
        hint={uiMessage(msgThisProviderIsUsedWhenAIAssessmentIsOn)}
        id="ai-active-provider-row"
        label={uiMessage(msgActiveProvider)}
      >
        <div className="grid min-w-0 gap-1.5">
          <p
            aria-live="polite"
            className="m-0 text-[length:var(--cp-copy-font-size)] [overflow-wrap:anywhere]"
          >
            <bdi>
              {controller.activeConnectionPending
                ? uiMessage(msgLoadingActiveProvider)
                : controller.activeConnection
                  ? `${aiProviderLabels[controller.activeConnection.provider]} · ${controller.activeConnection.model}`
                  : uiMessage(msgNoActiveProvider)}
            </bdi>
          </p>
          {controller.activeKeyMissing ? (
            <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
              {uiMessage(msgTheActiveProviderHasNoSavedKey)}
            </p>
          ) : null}
        </div>
      </SettingsRow>
      <SettingsRow
        controlClassName="w-full md:max-w-[34rem]"
        id="ai-provider-row"
        label={uiMessage(msgProvider)}
      >
        <SegmentedControl
          ariaLabelledBy={readSettingsRowLabelId('ai-provider-row')}
          label={uiMessage(msgProvider)}
          name="ai-provider"
          onChange={actions.setProvider}
          options={providerOptions}
          value={provider}
        />
      </SettingsRow>
      <SettingsRow
        controlClassName="w-full md:max-w-[34rem]"
        id="ai-model-row"
        label={uiMessage(msgModel)}
        labelFor="ai-model"
      >
        <div className="grid gap-1.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <input
              className={`${inputClassName} flex-1 basis-48`}
              id="ai-model"
              maxLength={120}
              onChange={(event) => actions.setModel(event.currentTarget.value)}
              placeholder={aiProviderModelDefaults[provider]}
              spellCheck={false}
              type="text"
              value={model}
            />
            {provider === 'openrouter' ? (
              <Button
                disabled={controller.isBusy}
                onClick={() => actions.setModel('openrouter/free')}
                size="sm"
                type="button"
                variant="outline"
              >
                {uiMessage(msgUseFreeModels)}
              </Button>
            ) : null}
          </div>
          {model.trim() === '' ? (
            <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
              {uiMessage(msgEnterAModelToSaveTheConnectionTheSuggestion)}
            </p>
          ) : null}
          {provider === 'openrouter' ? (
            <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
              {uiMessage(
                msgFreeModelsAreChosenAutomaticallyQualityAndResponseTime,
              )}
            </p>
          ) : null}
        </div>
      </SettingsRow>
      <SettingsRow
        controlClassName="w-full md:max-w-[34rem]"
        hint={uiMessage(msgStoredLocallyNotSyncedSentOnlyToTheSelected)}
        id="ai-key-row"
        label={uiMessage(msgAPIKey, { value: aiProviderLabels[provider] })}
        labelFor="ai-key"
      >
        <div className="grid min-w-0 gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <input
              autoComplete="new-password"
              className={`${inputClassName} flex-1 basis-48`}
              id="ai-key"
              onChange={(event) =>
                actions.setKeyInput(event.currentTarget.value)
              }
              placeholder={
                controller.hasKey
                  ? uiMessage(msgSavedKeyEnterANewKeyToReplace)
                  : uiMessage(msgEnterKey)
              }
              spellCheck={false}
              type={keyVisible ? 'text' : 'password'}
              value={controller.keyInput}
            />
            <Button
              aria-controls="ai-key"
              aria-pressed={keyVisible}
              disabled={controller.isBusy || !controller.keyInput}
              onClick={() => setRevealedProvider(keyVisible ? null : provider)}
              size="sm"
              type="button"
              variant="outline"
            >
              {keyVisible
                ? uiMessage(msgHideEnteredAPIKey)
                : uiMessage(msgShowEnteredAPIKey)}
            </Button>
          </div>
          <PasswordManagerHelper
            key={provider}
            disabled={controller.isBusy}
            website={passwordManagerWebsites[provider]}
            username={uiMessage(msgCogniPaceAPIKey, {
              value: aiProviderLabels[provider],
            })}
            password={controller.keyInput}
            notes={uiMessage(msgAppCogniPaceProviderModel, {
              value: aiProviderLabels[provider],
              value2: model.trim() || uiMessage(msgNotSet),
            })}
          />
          {provider === 'gemini' ? (
            <a
              className="w-fit text-[length:var(--cp-copy-font-size)] text-primary underline underline-offset-4"
              href="https://aistudio.google.com/apikey"
              rel="noreferrer"
              target="_blank"
            >
              {uiMessage(msgGetAKeyInGoogleAIStudio)}
            </a>
          ) : null}
          {provider === 'openrouter' ? (
            <>
              <a
                className="w-fit text-[length:var(--cp-copy-font-size)] text-primary underline underline-offset-4"
                href="https://openrouter.ai/settings/keys"
                rel="noreferrer"
                target="_blank"
              >
                {uiMessage(msgGetAnOpenRouterAPIKey)}
              </a>
              <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
                {uiMessageParts(
                  msgOpenRouterForwardsYourSubmissionCodeAndProblemContextTo,
                  {
                    a: (
                      <a
                        className="text-primary underline underline-offset-4"
                        href="https://openrouter.ai/docs/guides/privacy/provider-logging"
                        rel="noreferrer"
                        target="_blank"
                      >
                        {uiMessage(msgDataPolicies)}
                      </a>
                    ),
                  },
                )}
              </p>
            </>
          ) : null}
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Badge>{controller.connectionStatus}</Badge>
            {controller.presenceError ? (
              <Button
                onClick={actions.retryPresence}
                size="sm"
                type="button"
                variant="outline"
              >
                {uiMessage(msgRetrySavedKeys)}
              </Button>
            ) : null}
            {controller.hasKey ? (
              <Button
                disabled={controller.isBusy}
                onClick={() => {
                  void actions.clearKey()
                }}
                size="sm"
                type="button"
                variant="outline"
              >
                {uiMessage(msgRemoveKey)}
              </Button>
            ) : null}
          </div>
        </div>
      </SettingsRow>
      <SettingsRow
        controlClassName="w-full md:max-w-[34rem]"
        id="ai-actions-row"
        label={uiMessage(msgConnectionActions)}
      >
        <div className="grid gap-2">
          <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
            {uiMessage(msgTestConnectionSendsOneSmallRequestToTheActive)}
          </p>
          <a
            className="w-fit text-[length:var(--cp-copy-font-size)] text-primary underline underline-offset-4"
            href={privacyPolicyUrl}
            rel="noopener noreferrer"
            target="_blank"
          >
            {uiMessage(msgPrivacyPolicy)}
          </a>
          <div className="flex min-w-0 flex-wrap gap-2">
            <Button
              disabled={!controller.canTestConnection}
              onClick={() => {
                void actions.testConnection()
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              {controller.step === 'testing'
                ? uiMessage(msgTestingConnection)
                : uiMessage(msgTestConnection)}
            </Button>
            <Button disabled={!controller.canSubmit} size="sm" type="submit">
              <bdi>
                {controller.step === 'saving-key' ||
                controller.step === 'saving-settings'
                  ? stepLabels[controller.step]
                  : controller.hasKey &&
                      !controller.keyInput.trim() &&
                      provider !== controller.activeConnection?.provider
                    ? uiMessage(msgMakeActive)
                    : uiMessage(msgSaveMakeActive)}
              </bdi>
            </Button>
            {controller.hasChanges ? (
              <Button
                disabled={controller.isBusy}
                onClick={actions.discard}
                size="sm"
                type="button"
                variant="ghost"
              >
                {uiMessage(msgDiscardConnectionChanges)}
              </Button>
            ) : null}
          </div>
          {controller.hasChanges && !controller.canTestConnection ? (
            <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
              {uiMessage(msgSaveOrMakeThisConnectionActiveBeforeTesting)}
            </p>
          ) : null}
          {controller.feedback ? (
            <InlineStatus
              aria-label={uiMessage(msgAIConnectionFeedback)}
              role={controller.feedback.tone === 'danger' ? 'alert' : 'status'}
              tone={controller.feedback.tone}
            >
              {controller.feedback.message}
            </InlineStatus>
          ) : null}
        </div>
      </SettingsRow>
      <SettingsRow
        controlClassName="w-full md:max-w-28"
        hint={uiMessage(
          msgWhenOnCogniPaceAnalyzesCompletedLeetCodeSubmissionsForApproach,
        )}
        id="ai-enabled-row"
        label={uiMessage(msgAIAssessmente109e5)}
        labelFor="ai-enabled"
      >
        <SwitchControl
          ariaLabelledBy={readSettingsRowLabelId('ai-enabled-row')}
          checked={controller.enabled}
          disabled={
            controller.isBusy ||
            (!controller.enabled && !controller.canEnableAssessment)
          }
          disabledReason={
            controller.isBusy
              ? uiMessage(msgWaitForTheCurrentSettingsOperation)
              : controller.assessmentDisabledReason
          }
          id="ai-enabled"
          onChange={(enabled) => {
            void actions.setAssessmentEnabled(enabled)
          }}
        />
      </SettingsRow>
    </SettingsSection>
  )
}
