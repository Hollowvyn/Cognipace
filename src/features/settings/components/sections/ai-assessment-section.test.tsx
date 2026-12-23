import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { sendMessage } from '@/extension/runtime-client'
import type { AiProviderSecretPresence } from '@/features/genai'
import {
  clearAiProviderSecretRequestSchema,
  setAiProviderSecretRequestSchema,
  testAiConnectionRequestSchema,
} from '@/features/genai/api'
import { createQueryTestHarness } from '@/testing/query-test-harness'

import { settingsUpdateRequestSchema } from '../../api/settings-contracts'
import {
  defaultUserSettings,
  mergeUserSettings,
  type UserSettings,
} from '../../domain'
import { useAiConnectionController } from '../../hooks/use-ai-connection-controller'
import { useSettingsOperationGate } from '../../hooks/use-settings-operation-gate'
import { AiAssessmentSection } from './ai-assessment-section'

vi.mock('@/extension/runtime-client', () => ({ sendMessage: vi.fn() }))

function renderSection(
  overrides: Partial<UserSettings['aiAssessment']> = {},
  presenceState: 'ready' | 'loading' | 'error' = 'ready',
  presenceOverrides: Partial<AiProviderSecretPresence> = {},
) {
  let stored: UserSettings = {
    ...defaultUserSettings,
    aiAssessment: { ...defaultUserSettings.aiAssessment, ...overrides },
  }
  let presence: AiProviderSecretPresence = {
    openai: false,
    anthropic: false,
    gemini: false,
    openrouter: false,
    ...presenceOverrides,
  }
  vi.mocked(sendMessage).mockImplementation((method, payload) => {
    if (method === 'settings.getSettings') return Promise.resolve(stored)
    if (method === 'genai.getAiProviderSecretPresence') {
      if (presenceState === 'loading') return new Promise(() => undefined)
      if (presenceState === 'error')
        return Promise.reject(new Error('worker unavailable'))
      return Promise.resolve(presence)
    }
    if (method === 'genai.setAiProviderSecret') {
      const request = setAiProviderSecretRequestSchema.parse(payload)
      presence = { ...presence, [request.provider]: true }
      return Promise.resolve(presence)
    }
    if (method === 'genai.clearAiProviderSecret') {
      const request = clearAiProviderSecretRequestSchema.parse(payload)
      presence = { ...presence, [request.provider]: false }
      return Promise.resolve(presence)
    }
    if (method === 'settings.updateSettings') {
      stored = mergeUserSettings(
        stored,
        settingsUpdateRequestSchema.parse(payload).patch,
      )
      return Promise.resolve(stored)
    }
    if (method === 'genai.testConnection') {
      const request = testAiConnectionRequestSchema.parse(payload)
      return Promise.resolve({
        status: 'success',
        provider: request.provider,
        model: request.model,
        durationMs: 1,
      })
    }
    return Promise.reject(new Error(`Unexpected method ${method}`))
  })
  const { wrapper } = createQueryTestHarness()
  function Fixture() {
    const controller = useAiConnectionController(useSettingsOperationGate())
    return (
      <form
        aria-label="AI connection"
        onSubmit={(event) => {
          event.preventDefault()
          void controller.actions.submit()
        }}
      >
        <fieldset disabled={controller.isBusy}>
          <AiAssessmentSection controller={controller} />
        </fieldset>
      </form>
    )
  }
  return render(<Fixture />, { wrapper })
}

beforeEach(() => vi.clearAllMocks())

describe('AiAssessmentSection', () => {
  it('shows a newly entered key by keyboard and masks it when changing providers or saving', async () => {
    const user = userEvent.setup()
    renderSection({ model: 'saved-model' })
    await screen.findByText('OpenAI · saved-model')
    const key = screen.getByLabelText('OpenAI API key')
    await user.type(key, 'synthetic-draft-key')
    const show = screen.getByRole('button', { name: 'Show entered API key' })
    show.focus()
    await user.keyboard(' ')
    expect(key).toHaveAttribute('type', 'text')
    expect(show).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('radio', { name: 'Gemini' }))
    expect(screen.getByLabelText('Gemini API key')).toHaveAttribute(
      'type',
      'password',
    )
    await user.type(
      screen.getByLabelText('Gemini API key'),
      'synthetic-new-key',
    )
    await user.click(
      screen.getByRole('button', { name: 'Show entered API key' }),
    )
    await user.click(screen.getByRole('button', { name: 'Save & make active' }))
    await waitFor(() =>
      expect(screen.getByLabelText('Gemini API key')).toHaveValue(''),
    )
    expect(screen.getByLabelText('Gemini API key')).toHaveAttribute(
      'type',
      'password',
    )
  })

  it('links the published privacy policy beside the AI data-sharing controls', async () => {
    renderSection()
    const policy = await screen.findByRole('link', { name: 'Privacy policy' })
    expect(policy).toHaveAttribute(
      'href',
      'https://github.com/Hollowvyn/CogniPace/blob/main/PRIVACY.md',
    )
    expect(policy).toHaveAttribute('rel', 'noopener noreferrer')
  })
  it.each([
    ['OpenAI', 'https://platform.openai.com'],
    ['Anthropic', 'https://console.anthropic.com'],
    ['Gemini', 'https://aistudio.google.com'],
    ['OpenRouter', 'https://openrouter.ai'],
  ])(
    'prepares %s key and model properties without saving or testing a connection',
    async (providerLabel, website) => {
      const user = userEvent.setup()
      const writeText = vi.spyOn(navigator.clipboard, 'writeText')
      renderSection({ model: 'saved-model' })
      await screen.findByText('OpenAI · saved-model')
      await user.click(screen.getByRole('radio', { name: providerLabel }))
      const modelInput = screen.getByRole('textbox', { name: 'Model' })
      await user.clear(modelInput)
      await user.type(modelInput, 'test-model')
      await user.type(
        screen.getByLabelText(`${providerLabel} API key`),
        'test-only-key',
      )
      vi.mocked(sendMessage).mockClear()
      await user.click(screen.getByText('Save in your password manager'))
      await user.click(screen.getByRole('button', { name: 'Copy Website' }))
      expect(writeText).toHaveBeenLastCalledWith(website)
      await user.click(screen.getByRole('button', { name: 'Copy Password' }))
      expect(writeText).toHaveBeenLastCalledWith('test-only-key')
      await user.click(screen.getByRole('button', { name: 'Copy Notes' }))
      expect(writeText).toHaveBeenLastCalledWith(
        `App: CogniPace\nProvider: ${providerLabel}\nModel: test-model`,
      )
      expect(sendMessage).not.toHaveBeenCalled()
      await user.click(
        screen.getByRole('radio', {
          name: providerLabel === 'OpenAI' ? 'Gemini' : 'OpenAI',
        }),
      )
      await user.click(screen.getByText('Save in your password manager'))
      expect(
        screen.getByRole('button', { name: 'Copy Password' }),
      ).toBeDisabled()
    },
  )

  it('keeps the active summary while browsing saved keys and makes activation independent of testing', async () => {
    renderSection({ model: 'custom-openai' }, 'ready', {
      openai: true,
      openrouter: true,
    })
    await screen.findByText('OpenAI · custom-openai')
    const user = userEvent.setup()
    expect(
      screen.getByRole('button', { name: 'Save & make active' }),
    ).toBeDisabled()
    await user.click(screen.getByRole('radio', { name: 'OpenRouter' }))
    expect(screen.getByText('OpenAI · custom-openai')).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Test connection' }),
    ).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Make active' }))
    await screen.findByText('OpenRouter · openrouter/free')
    expect(sendMessage).not.toHaveBeenCalledWith(
      'genai.testConnection',
      expect.anything(),
    )
    expect(sendMessage).not.toHaveBeenCalledWith(
      'genai.setAiProviderSecret',
      expect.anything(),
    )
    expect(
      screen.getByRole('button', { name: 'Save & make active' }),
    ).toBeDisabled()
    vi.mocked(sendMessage).mockClear()
    await user.click(screen.getByRole('button', { name: 'Test connection' }))
    await screen.findByText('Connected to OpenRouter · openrouter/free.')
    expect(sendMessage).not.toHaveBeenCalledWith(
      'settings.updateSettings',
      expect.anything(),
    )
    expect(
      screen.getByRole('switch', { name: 'AI assessment' }),
    ).not.toBeChecked()
  })

  it('describes automatic code analysis independently of connection testing', async () => {
    renderSection()
    await screen.findByText('No saved key')
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'AI assessment details' }))
    expect(
      screen.getByText(
        'When on, CogniPace analyzes completed LeetCode submissions for approach, efficiency, and code style.',
      ),
    ).toBeVisible()
    expect(
      screen.getByRole('switch', { name: 'AI assessment' }),
    ).not.toBeChecked()
  })

  it('renders all providers with a focused connection form', async () => {
    renderSection()
    expect(screen.getByRole('heading', { name: 'AI connection' })).toBeVisible()
    expect(screen.getByRole('radio', { name: 'OpenAI' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Anthropic' })).toBeVisible()
    expect(screen.getByRole('radio', { name: 'Gemini' })).toBeVisible()
    expect(screen.getByRole('radio', { name: 'OpenRouter' })).toBeVisible()
    await screen.findByText('No saved key')
    expect(screen.getByText('No active provider')).toBeVisible()
  })

  it('leaves the initial blank model blank and explains the unsaved suggestion', async () => {
    renderSection()
    await screen.findByText('No saved key')
    expect(screen.getByLabelText('Model')).toHaveValue('')
    expect(screen.getByLabelText('Model')).toHaveAttribute(
      'placeholder',
      'gpt-5.4-mini',
    )
    expect(
      screen.getByText(
        'Enter a model to save the connection. The suggestion is not saved.',
      ),
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Test connection' }),
    ).toBeDisabled()
  })

  it('shows loading independently of a missing key', () => {
    renderSection({ model: 'custom-model' }, 'loading')
    expect(screen.getByText('Loading saved key…')).toBeVisible()
    expect(screen.queryByText('No saved key')).toBeNull()
    expect(
      screen.queryByText('The active provider has no saved key.'),
    ).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Test connection' }),
    ).toBeDisabled()
  })

  it('shows a recoverable presence error independently of a missing key', async () => {
    renderSection({ model: 'custom-model' }, 'error')
    await screen.findByText('Could not load saved keys.')
    expect(screen.queryByText('No saved key')).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Retry saved keys' }),
    ).toBeEnabled()
    expect(
      screen.getByRole('button', { name: 'Test connection' }),
    ).toBeDisabled()
  })

  it('saves a masked key and model, then verifies it with the separate test action', async () => {
    renderSection({ model: 'custom-model' })
    await screen.findByText('No saved key')
    const user = userEvent.setup()
    const input = screen.getByLabelText('OpenAI API key')
    expect(input).toHaveAttribute('type', 'password')
    await user.type(input, 'local-key')
    await user.click(screen.getByRole('button', { name: 'Save & make active' }))
    await screen.findByText('Active provider: OpenAI · custom-model.')
    expect(sendMessage).not.toHaveBeenCalledWith(
      'genai.testConnection',
      expect.anything(),
    )
    await user.click(screen.getByRole('button', { name: 'Test connection' }))
    await screen.findByText('Connected to OpenAI · custom-model.')
    expect(sendMessage).toHaveBeenCalledWith('genai.setAiProviderSecret', {
      surface: 'dashboard',
      provider: 'openai',
      secret: { apiKey: 'local-key' },
    })
    expect(input).toHaveValue('')
    expect(
      screen.getByRole('button', { name: 'Test connection' }),
    ).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Remove key' }))
    await screen.findByText('OpenAI key removed.')
    expect(screen.getByText('OpenAI · custom-model')).toBeVisible()
    expect(
      screen.getByText('The active provider has no saved key.'),
    ).toBeVisible()
    expect(screen.queryByText('Connected to OpenAI · custom-model.')).toBeNull()
    expect(
      screen.getByRole('switch', { name: 'AI assessment' }),
    ).toHaveAttribute('aria-disabled', 'true')
  })

  it('provider switching clears typed keys, changes the model, and links Gemini key setup', async () => {
    renderSection({ model: 'custom-model' })
    await screen.findByText('No saved key')
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('OpenAI API key'), 'temporary-key')
    await user.click(screen.getByRole('radio', { name: 'Gemini' }))
    expect(screen.getByLabelText('Gemini API key')).toHaveValue('')
    expect(screen.getByLabelText('Model')).toHaveValue('gemini-3.5-flash-lite')
    expect(
      screen.getByRole('link', { name: 'Get a key in Google AI Studio' }),
    ).toHaveAttribute('href', 'https://aistudio.google.com/apikey')
    await user.click(
      screen.getByRole('button', { name: 'Discard connection changes' }),
    )
    expect(screen.getByLabelText('Model')).toHaveValue('custom-model')
    expect(screen.getByRole('radio', { name: 'OpenAI' })).toBeChecked()
  })

  it('keeps edited fields after a save failure and only shows safe feedback', async () => {
    renderSection({ model: 'custom-model' })
    await screen.findByText('No saved key')
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('OpenAI API key'), 'local-key')
    vi.mocked(sendMessage).mockRejectedValueOnce(
      new Error('private provider details'),
    )
    await user.click(screen.getByRole('button', { name: 'Save & make active' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save the connection. Your changes are ready to retry.',
    )
    expect(screen.getByLabelText('OpenAI API key')).toHaveValue('local-key')
  })

  it('suggests the free OpenRouter route, clears an unsaved key, and shows bounded model and routing guidance', async () => {
    renderSection({ model: 'custom-model' })
    await screen.findByText('No saved key')
    const user = userEvent.setup()
    await user.type(screen.getByLabelText('OpenAI API key'), 'unsaved-key')
    await user.click(screen.getByRole('radio', { name: 'OpenRouter' }))
    const model = screen.getByLabelText('Model')
    expect(model).toHaveValue('openrouter/free')
    expect(model).toHaveAttribute('maxLength', '120')
    expect(model).toBeEnabled()
    expect(screen.getByLabelText('OpenRouter API key')).toHaveAttribute(
      'type',
      'password',
    )
    expect(screen.getByLabelText('OpenRouter API key')).toHaveValue('')
    expect(
      screen.getByText(
        'Free models are chosen automatically; quality and response time may vary. Usage limits apply. You can enter a specific free or paid model instead.',
      ),
    ).toBeVisible()
    const keyLink = screen.getByRole('link', {
      name: 'Get an OpenRouter API key',
    })
    expect(keyLink).toHaveAttribute(
      'href',
      'https://openrouter.ai/settings/keys',
    )
    expect(keyLink).toHaveAttribute('target', '_blank')
    expect(keyLink).toHaveAttribute('rel', 'noreferrer')
    const policyLink = screen.getByRole('link', { name: 'data policies' })
    expect(policyLink).toHaveAttribute(
      'href',
      'https://openrouter.ai/docs/guides/privacy/provider-logging',
    )
    expect(policyLink).toHaveAttribute('target', '_blank')
    expect(policyLink).toHaveAttribute('rel', 'noreferrer')
    expect(policyLink.parentElement).toHaveTextContent(
      'OpenRouter forwards your submission code and problem context to a model provider. OpenRouter and provider data policies apply.',
    )
    expect(sendMessage).not.toHaveBeenCalledWith(
      'genai.testConnection',
      expect.anything(),
    )
    expect(
      screen.getByRole('switch', { name: 'AI assessment' }),
    ).not.toBeChecked()
    await user.click(screen.getByRole('radio', { name: 'Gemini' }))
    expect(screen.queryByRole('button', { name: 'Use free models' })).toBeNull()
    expect(
      screen.queryByRole('link', { name: 'Get an OpenRouter API key' }),
    ).toBeNull()
    expect(screen.queryByRole('link', { name: 'data policies' })).toBeNull()
  })

  it('restores a custom OpenRouter connection and changes only its draft when Use free models is clicked', async () => {
    renderSection(
      { provider: 'openrouter', model: 'vendor/custom-model:free' },
      'ready',
      { openrouter: true },
    )
    await screen.findByText('Saved key · not tested')
    const user = userEvent.setup()
    expect(screen.getByLabelText('Model')).toHaveValue(
      'vendor/custom-model:free',
    )
    expect(screen.getByLabelText('OpenRouter API key')).toHaveValue('')
    await user.click(screen.getByRole('button', { name: 'Test connection' }))
    await screen.findByText(
      'Connected to OpenRouter · vendor/custom-model:free.',
    )
    vi.mocked(sendMessage).mockClear()
    await user.click(screen.getByRole('button', { name: 'Use free models' }))
    expect(screen.getByLabelText('Model')).toHaveValue('openrouter/free')
    expect(
      screen.queryByText('Connected to OpenRouter · vendor/custom-model:free.'),
    ).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Save & make active' }),
    ).toBeEnabled()
    expect(
      screen.getByRole('switch', { name: 'AI assessment' }),
    ).not.toBeChecked()
    expect(sendMessage).not.toHaveBeenCalled()
    await user.click(
      screen.getByRole('button', { name: 'Discard connection changes' }),
    )
    expect(screen.getByLabelText('Model')).toHaveValue(
      'vendor/custom-model:free',
    )
    expect(sendMessage).not.toHaveBeenCalled()
  })

  it('freezes every AI control during key persistence and leaves the captured custom model intact', async () => {
    renderSection({ provider: 'openrouter', model: 'vendor/custom-model' })
    await screen.findByText('No saved key')
    const user = userEvent.setup()
    await user.type(
      screen.getByLabelText('OpenRouter API key'),
      'private-openrouter-key',
    )
    let finish: (() => void) | undefined
    const original = vi.mocked(sendMessage).getMockImplementation()!
    vi.mocked(sendMessage).mockImplementationOnce(
      (method, payload) =>
        new Promise((resolve) => {
          finish = () => resolve(original(method, payload))
        }),
    )
    fireEvent.submit(screen.getByRole('form', { name: 'AI connection' }))
    await screen.findByRole('button', { name: 'Saving key…' })
    expect(screen.getByLabelText('Model')).toBeDisabled()
    expect(screen.getByLabelText('OpenRouter API key')).toBeDisabled()
    expect(screen.getByRole('radio', { name: 'Gemini' })).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Discard connection changes' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Use free models' }),
    ).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Use free models' }))
    expect(screen.getByLabelText('Model')).toHaveValue('vendor/custom-model')
    finish?.()
    await screen.findByText(
      'Active provider: OpenRouter · vendor/custom-model.',
    )
    expect(sendMessage).not.toHaveBeenCalledWith(
      'genai.testConnection',
      expect.anything(),
    )
    await user.click(screen.getByRole('button', { name: 'Test connection' }))
    await screen.findByText('Connected to OpenRouter · vendor/custom-model.')
    expect(
      screen.getByRole('button', { name: 'Use free models' }),
    ).toBeEnabled()
  })
})
