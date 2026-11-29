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
  { label: 'OpenAI', value: 'openai' },
  { label: 'Anthropic', value: 'anthropic' },
  { label: 'Gemini', value: 'gemini' },
  { label: 'OpenRouter', value: 'openrouter' },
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
  'saving-key': 'Saving key…',
  'saving-settings': 'Saving configuration…',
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
    <SettingsSection id="ai-assessment-settings" title="AI connection">
      <SettingsRow
        controlClassName="w-full md:max-w-[34rem]"
        hint="This provider is used when AI assessment is on."
        id="ai-active-provider-row"
        label="Active provider"
      >
        <div className="grid min-w-0 gap-1.5">
          <p
            aria-live="polite"
            className="m-0 text-[length:var(--cp-copy-font-size)] [overflow-wrap:anywhere]"
          >
            {controller.activeConnectionPending
              ? 'Loading active provider…'
              : controller.activeConnection
                ? `${aiProviderLabels[controller.activeConnection.provider]} · ${controller.activeConnection.model}`
                : 'No active provider'}
          </p>
          {controller.activeKeyMissing ? (
            <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
              The active provider has no saved key.
            </p>
          ) : null}
        </div>
      </SettingsRow>
      <SettingsRow
        controlClassName="w-full md:max-w-[34rem]"
        id="ai-provider-row"
        label="Provider"
      >
        <SegmentedControl
          ariaLabelledBy={readSettingsRowLabelId('ai-provider-row')}
          label="Provider"
          name="ai-provider"
          onChange={actions.setProvider}
          options={providerOptions}
          value={provider}
        />
      </SettingsRow>
      <SettingsRow
        controlClassName="w-full md:max-w-[34rem]"
        id="ai-model-row"
        label="Model"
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
                Use free models
              </Button>
            ) : null}
          </div>
          {model.trim() === '' ? (
            <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
              Enter a model to save the connection. The suggestion is not saved.
            </p>
          ) : null}
          {provider === 'openrouter' ? (
            <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
              Free models are chosen automatically; quality and response time
              may vary. Usage limits apply. You can enter a specific free or
              paid model instead.
            </p>
          ) : null}
        </div>
      </SettingsRow>
      <SettingsRow
        controlClassName="w-full md:max-w-[34rem]"
        hint="Stored locally. Not synced. Sent only to the selected provider."
        id="ai-key-row"
        label={`${aiProviderLabels[provider]} API key`}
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
                  ? 'Saved key; enter a new key to replace'
                  : 'Enter key'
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
              {keyVisible ? 'Hide entered API key' : 'Show entered API key'}
            </Button>
          </div>
          <PasswordManagerHelper
            key={provider}
            disabled={controller.isBusy}
            website={passwordManagerWebsites[provider]}
            username={`CogniPace ${aiProviderLabels[provider]} API key`}
            password={controller.keyInput}
            notes={`App: CogniPace\nProvider: ${aiProviderLabels[provider]}\nModel: ${model.trim() || '(not set)'}`}
          />
          {provider === 'gemini' ? (
            <a
              className="w-fit text-[length:var(--cp-copy-font-size)] text-primary underline underline-offset-4"
              href="https://aistudio.google.com/apikey"
              rel="noreferrer"
              target="_blank"
            >
              Get a key in Google AI Studio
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
                Get an OpenRouter API key
              </a>
              <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
                OpenRouter forwards your submission code and problem context to
                a model provider. OpenRouter and provider{' '}
                <a
                  className="text-primary underline underline-offset-4"
                  href="https://openrouter.ai/docs/guides/privacy/provider-logging"
                  rel="noreferrer"
                  target="_blank"
                >
                  data policies
                </a>{' '}
                apply.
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
                Retry saved keys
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
                Remove key
              </Button>
            ) : null}
          </div>
        </div>
      </SettingsRow>
      <SettingsRow
        controlClassName="w-full md:max-w-[34rem]"
        id="ai-actions-row"
        label="Connection actions"
      >
        <div className="grid gap-2">
          <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
            Test connection sends one small request to the active provider and
            model. It does not save changes and works while AI assessment is
            off.
          </p>
          <a
            className="w-fit text-[length:var(--cp-copy-font-size)] text-primary underline underline-offset-4"
            href={privacyPolicyUrl}
            rel="noopener noreferrer"
            target="_blank"
          >
            Privacy policy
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
                ? 'Testing connection…'
                : 'Test connection'}
            </Button>
            <Button disabled={!controller.canSubmit} size="sm" type="submit">
              {controller.step === 'saving-key' ||
              controller.step === 'saving-settings'
                ? stepLabels[controller.step]
                : controller.hasKey &&
                    !controller.keyInput.trim() &&
                    provider !== controller.activeConnection?.provider
                  ? 'Make active'
                  : 'Save & make active'}
            </Button>
            {controller.hasChanges ? (
              <Button
                disabled={controller.isBusy}
                onClick={actions.discard}
                size="sm"
                type="button"
                variant="ghost"
              >
                Discard connection changes
              </Button>
            ) : null}
          </div>
          {controller.hasChanges && !controller.canTestConnection ? (
            <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
              Save or make this connection active before testing.
            </p>
          ) : null}
          {controller.feedback ? (
            <InlineStatus
              aria-label="AI connection feedback"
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
        hint="When on, CogniPace analyzes completed LeetCode submissions for approach, efficiency, and code style."
        id="ai-enabled-row"
        label="AI assessment"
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
              ? 'Wait for the current settings operation.'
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
