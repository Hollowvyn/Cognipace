import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { runOverlayModuleBootstrap } from './overlay-startup-recovery'

const copy = {
  title: 'CogniPace',
  region: 'Study panel',
  message: 'The study panel could not open. Your saved data is unchanged.',
  reload: 'Reload this page',
}
const hostName = 'cognipace-overlay-startup-recovery'
const runtime = { id: 'disposable-extension' as string | undefined }
const location = {
  protocol: 'https:',
  host: 'leetcode.com',
  pathname: '/problems/two-sum/',
  reload: vi.fn(),
}
const start = (load: () => Promise<{ default?: unknown }>) =>
  runOverlayModuleBootstrap(runtime, document, location, copy, load)
const recovery = () => document.querySelector(hostName)
const reject = () =>
  Promise.reject(new Error('private token and internal stack'))

beforeEach(() => {
  document.body.replaceChildren()
  runtime.id = 'disposable-extension'
  location.pathname = '/problems/two-sum/'
  location.reload.mockClear()
  Reflect.deleteProperty(document, '__cognipaceOverlayBootstrapState')
})
afterEach(() => document.body.replaceChildren())

describe('packaged overlay bootstrap recovery', () => {
  it('waits for the actual module startup result and leaves a healthy host alone', async () => {
    const host = document.createElement('button')
    host.textContent = 'Host editor'
    document.body.append(host)
    host.focus()
    const initialized = vi.fn()
    await start(() =>
      Promise.resolve({ default: Promise.resolve().then(initialized) }),
    )
    expect(initialized).toHaveBeenCalledOnce()
    expect(recovery()).toBeNull()
    expect(document.activeElement).toBe(host)
  })

  it('shows a named, scoped, generic recovery without exposing exceptions or taking host focus', async () => {
    const host = document.createElement('button')
    document.body.append(host)
    host.focus()
    await start(reject)
    const root = recovery()?.shadowRoot
    expect(
      root?.querySelector('[role="complementary"]')?.getAttribute('aria-label'),
    ).toBe(copy.region)
    expect(root?.querySelector('[role="alert"]')?.textContent).toBe(
      copy.message,
    )
    expect(root?.querySelector('button')?.textContent).toBe(copy.reload)
    expect(root?.textContent).not.toMatch(/private token|internal stack/)
    expect(document.activeElement).toBe(host)
    expect(root?.querySelector('style')?.textContent).toContain('@media print')
  })

  it('reloads only on the explicit recovery action and never auto-retries a cached failed import', async () => {
    const load = vi.fn(reject)
    await start(load)
    expect(load).toHaveBeenCalledOnce()
    expect(location.reload).not.toHaveBeenCalled()
    recovery()?.shadowRoot?.querySelector('button')?.click()
    expect(location.reload).toHaveBeenCalledOnce()
    expect(recovery()).toBeNull()
    expect(load).toHaveBeenCalledOnce()
  })

  it('contains recovery keyboard events and removes only its own host on pagehide', async () => {
    const editor = document.createElement('input')
    document.body.append(editor)
    const hostShortcut = vi.fn()
    document.addEventListener('keydown', hostShortcut)
    try {
      await start(reject)
      recovery()
        ?.shadowRoot?.querySelector('button')
        ?.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'Tab',
            bubbles: true,
            composed: true,
          }),
        )
      expect(hostShortcut).not.toHaveBeenCalled()
      window.dispatchEvent(new Event('pagehide'))
      expect(recovery()).toBeNull()
      expect(editor.isConnected).toBe(true)
      expect(location.reload).not.toHaveBeenCalled()
    } finally {
      document.removeEventListener('keydown', hostShortcut)
    }
  })

  it('treats an asynchronous main failure or missing startup export as a controlled failure', async () => {
    await start(() =>
      Promise.resolve({ default: Promise.reject(new Error('internal main')) }),
    )
    expect(recovery()).not.toBeNull()
    await start(() => Promise.resolve({}))
    expect(document.querySelectorAll(hostName)).toHaveLength(1)
  })

  it('removes an old failure when a new bootstrap succeeds', async () => {
    await start(reject)
    await start(() => Promise.resolve({ default: Promise.resolve() }))
    expect(recovery()).toBeNull()
  })

  it('does not append late recovery after runtime invalidation', async () => {
    let fail: (error: Error) => void = () => undefined
    const task = start(
      () =>
        new Promise((_resolve, reject) => {
          fail = reject
        }),
    )
    runtime.id = undefined
    fail(new Error('stale failure'))
    await task
    expect(recovery()).toBeNull()
  })

  it('does not append late recovery after leaving the supported problem route', async () => {
    let fail: (error: Error) => void = () => undefined
    const task = start(
      () =>
        new Promise((_resolve, reject) => {
          fail = reject
        }),
    )
    location.pathname = '/discuss/'
    fail(new Error('stale failure'))
    await task
    expect(recovery()).toBeNull()
  })

  it('supersedes old in-flight loads and disposes old recovery actions', async () => {
    let fail: (error: Error) => void = () => undefined
    const stale = start(
      () =>
        new Promise((_resolve, reject) => {
          fail = reject
        }),
    )
    await start(() => Promise.resolve({ default: undefined }))
    fail(new Error('superseded'))
    await stale
    expect(recovery()).toBeNull()
    await start(reject)
    const oldButton = recovery()?.shadowRoot?.querySelector('button')
    await start(reject)
    expect(document.querySelectorAll(hostName)).toHaveLength(1)
    oldButton?.click()
    expect(location.reload).not.toHaveBeenCalled()
  })
})
