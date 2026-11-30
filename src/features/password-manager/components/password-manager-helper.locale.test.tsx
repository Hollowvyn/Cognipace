import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/i18n', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/i18n')>()
  return {
    ...actual,
    message: (
      definition: import('@/lib/i18n').MessageDefinition,
      values?: Parameters<typeof actual.message>[1],
    ) =>
      definition === 'Password' ? 'Clave' : actual.message(definition, values),
  }
})

import { PasswordManagerHelper } from './password-manager-helper'

describe('translated password manager labels', () => {
  it('keeps an entered secret concealed when the Password label is translated', () => {
    const secret = 'synthetic-private-token-12345'
    render(
      <PasswordManagerHelper
        website="https://example.test"
        username="test-user"
        password={secret}
        notes="test notes"
      />,
    )
    expect(screen.getByText('Clave')).toBeInTheDocument()
    expect(screen.getByText('Use the key entered above')).toBeInTheDocument()
    expect(document.body).not.toHaveTextContent(secret)
    expect(screen.getByRole('button', { name: 'Copy Clave' })).toBeEnabled()
  })
})
