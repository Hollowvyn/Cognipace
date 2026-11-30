import { ContentScriptContext } from 'wxt/utils/content-script-context'
import { createShadowRootUi } from 'wxt/utils/content-script-ui/shadow-root'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { installOverlayContextDisposal } from './install-overlay-context-disposal'

const runtime = vi.hoisted(
  (): {
    id: string | undefined
    sendMessage: () => void
    connect: () => void
  } => ({
    id: 'test-extension',
    sendMessage: vi.fn(),
    connect: vi.fn(),
  }),
)
vi.mock('wxt/browser', () => ({ browser: { runtime } }))
const contexts: ContentScriptContext[] = []

beforeEach(() => {
  runtime.id = 'test-extension'
  vi.useFakeTimers()
})
afterEach(() => {
  for (const ctx of contexts.splice(0)) ctx.abort('test complete')
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.replaceChildren()
})

async function mountedOverlay() {
  const ctx = new ContentScriptContext('erasure-disposal', {
    noScriptStartedPostMessage: true,
  })
  contexts.push(ctx)
  installOverlayContextDisposal(ctx)
  const removed = vi.fn()
  const ui = await createShadowRootUi(ctx, {
    name: 'cognipace-disposal-test',
    position: 'overlay',
    anchor: 'body',
    onMount(container) {
      container.innerHTML =
        '<p>synthetic-private-note</p><textarea>synthetic-private-draft</textarea>'
    },
    onRemove: removed,
  })
  ui.mount()
  expect(ui.shadowHost.isConnected).toBe(true)
  expect(ui.uiContainer.textContent).toContain('synthetic-private-note')
  return { ctx, ui, removed }
}

it('activates actual WXT invalidation within 250ms without a runtime event or worker call', async () => {
  const { ctx, ui, removed } = await mountedOverlay()
  runtime.id = undefined
  vi.advanceTimersByTime(249)
  expect(ui.shadowHost.isConnected).toBe(true)
  vi.advanceTimersByTime(1)
  expect(ctx.signal.aborted).toBe(true)
  expect(ui.shadowHost.isConnected).toBe(false)
  expect(ui.uiContainer.textContent).toBe('')
  expect(removed).toHaveBeenCalledOnce()
  expect(runtime.sendMessage).not.toHaveBeenCalled()
  expect(runtime.connect).not.toHaveBeenCalled()
})

it.each(['visibilitychange', 'focus', 'pageshow'] as const)(
  'checks validity on %s before a throttled interval',
  async (name) => {
    const { ctx, ui } = await mountedOverlay()
    runtime.id = undefined
    ;(name === 'visibilitychange' ? document : window).dispatchEvent(
      new Event(name),
    )
    expect(ctx.signal.aborted).toBe(true)
    expect(ui.shadowHost.isConnected).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  },
)

it('owns all interval and lifecycle listeners until WXT invalidates', async () => {
  const { ctx, ui } = await mountedOverlay()
  const reads = vi.spyOn(ctx, 'isInvalid', 'get')
  expect(vi.getTimerCount()).toBe(1)
  ctx.abort('extension teardown')
  expect(ui.shadowHost.isConnected).toBe(false)
  const count = reads.mock.calls.length
  for (const name of ['visibilitychange', 'focus', 'pageshow'])
    (name === 'visibilitychange' ? document : window).dispatchEvent(
      new Event(name),
    )
  vi.advanceTimersByTime(1000)
  expect(reads).toHaveBeenCalledTimes(count)
  expect(vi.getTimerCount()).toBe(0)
})

it('leaves host Web Storage and editor values untouched when removing the extension UI', async () => {
  localStorage.setItem('host-editor', 'synthetic-host-persisted')
  sessionStorage.setItem('host-draft', 'synthetic-host-session')
  const editor = document.createElement('textarea')
  editor.value = 'synthetic-host-code'
  document.body.append(editor)
  const { ui } = await mountedOverlay()
  runtime.id = undefined
  window.dispatchEvent(new Event('focus'))
  expect(ui.shadowHost.isConnected).toBe(false)
  expect(editor.isConnected).toBe(true)
  expect(editor.value).toBe('synthetic-host-code')
  expect(localStorage.getItem('host-editor')).toBe('synthetic-host-persisted')
  expect(sessionStorage.getItem('host-draft')).toBe('synthetic-host-session')
})

it('does not register work for an already invalid context', () => {
  const ctx = new ContentScriptContext('erasure-disposal', {
    noScriptStartedPostMessage: true,
  })
  contexts.push(ctx)
  runtime.id = undefined
  installOverlayContextDisposal(ctx)
  expect(ctx.signal.aborted).toBe(true)
  expect(vi.getTimerCount()).toBe(0)
})
