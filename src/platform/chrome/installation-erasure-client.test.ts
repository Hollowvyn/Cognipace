import { describe, expect, it, vi } from 'vitest'
import {
  clearErasedSurfaceStorage,
  eraseEpochSessionKey,
} from './installation-erasure-client'

describe('owned draft erasure', () => {
  it('clears extension Web Storage and records only the nonpersonal epoch', () => {
    const local = { clear: vi.fn() }
    const session = { clear: vi.fn(), setItem: vi.fn() }
    clearErasedSurfaceStorage(
      { extensionPage: true, localStorage: local, sessionStorage: session },
      'fresh-epoch',
    )
    expect(local.clear).toHaveBeenCalledTimes(1)
    expect(session.clear).toHaveBeenCalledTimes(1)
    expect(session.setItem).toHaveBeenCalledExactlyOnceWith(
      eraseEpochSessionKey,
      'fresh-epoch',
    )
  })
  it('never touches a content script host page storage', () => {
    const local = { clear: vi.fn() }
    const session = { clear: vi.fn(), setItem: vi.fn() }
    clearErasedSurfaceStorage(
      { extensionPage: false, localStorage: local, sessionStorage: session },
      'fresh-epoch',
    )
    expect(local.clear).not.toHaveBeenCalled()
    expect(session.clear).not.toHaveBeenCalled()
  })
  it('surfaces a failed draft removal instead of acknowledging completion', () => {
    const local = {
      clear: () => {
        throw new Error('synthetic unavailable storage')
      },
    }
    const session = { clear: vi.fn(), setItem: vi.fn() }
    expect(() =>
      clearErasedSurfaceStorage(
        { extensionPage: true, localStorage: local, sessionStorage: session },
        'fresh-epoch',
      ),
    ).toThrow()
    expect(session.setItem).not.toHaveBeenCalled()
  })
})
