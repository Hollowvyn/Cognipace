// @vitest-environment-options {"url":"https://leetcode.com/problems/two-sum/"}

import { ContentScriptContext } from 'wxt/utils/content-script-context'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import entry from '@/entrypoints/leetcode.content'

const fixture = vi.hoisted(
  (): {
    runtime: { id: string | undefined }
    prepare: ReturnType<typeof vi.fn>
    createRoot: ReturnType<typeof vi.fn>
  } => ({
    runtime: { id: 'disposable-extension' },
    prepare: vi.fn(),
    createRoot: vi.fn(),
  }),
)
vi.mock('wxt/browser', () => ({ browser: { runtime: fixture.runtime } }))
vi.mock('wxt/utils/content-script-ui/shadow-root', () => ({
  createShadowRootUi: fixture.prepare,
}))
vi.mock('react-dom/client', () => ({ createRoot: fixture.createRoot }))
vi.mock('@/app/overlay/overlay-app', () => ({ OverlayApp: () => null }))
vi.mock('@/app/providers/app-providers', () => ({
  AppProviders: () => null,
}))

const contexts: ContentScriptContext[] = []
beforeEach(() => {
  fixture.runtime.id = 'disposable-extension'
  fixture.prepare.mockReset()
  fixture.createRoot.mockReset()
  window.history.replaceState(null, '', '/problems/two-sum/')
  vi.useFakeTimers()
})
afterEach(() => {
  for (const ctx of contexts.splice(0)) ctx.abort('test complete')
  vi.useRealTimers()
  document.body.replaceChildren()
})

function context() {
  const ctx = new ContentScriptContext('leetcode', {
    noScriptStartedPostMessage: true,
  })
  contexts.push(ctx)
  return ctx
}

function preparation() {
  const ui = { mount: vi.fn(), remove: vi.fn() }
  let finish: (value: typeof ui) => void = () => undefined
  fixture.prepare.mockReturnValue(
    new Promise<typeof ui>((resolve) => {
      finish = resolve
    }),
  )
  return { ui, finish }
}

it('does not mount or render private UI when actual WXT invalidates during async preparation', async () => {
  const editor = document.createElement('textarea')
  editor.value = 'synthetic-host-draft'
  document.body.append(editor)
  const { ui, finish } = preparation()
  const ctx = context()
  const task = Promise.resolve<unknown>(entry.main(ctx))
  expect(fixture.prepare).toHaveBeenCalledOnce()
  fixture.runtime.id = undefined
  vi.advanceTimersByTime(250)
  expect(ctx.signal.aborted).toBe(true)
  finish(ui)
  await task
  expect(ui.mount).not.toHaveBeenCalled()
  expect(ui.remove).toHaveBeenCalledOnce()
  expect(fixture.createRoot).not.toHaveBeenCalled()
  expect(editor.value).toBe('synthetic-host-draft')
  expect(editor.isConnected).toBe(true)
})

it('mounts after preparation only while the real context and problem route remain valid', async () => {
  const { ui, finish } = preparation()
  const task = Promise.resolve<unknown>(entry.main(context()))
  finish(ui)
  await task
  expect(ui.mount).toHaveBeenCalledOnce()
  expect(ui.remove).not.toHaveBeenCalled()
})

it('does not mount a late UI after navigation leaves the supported problem route', async () => {
  const { ui, finish } = preparation()
  const task = Promise.resolve<unknown>(entry.main(context()))
  window.history.replaceState(null, '', '/discuss/')
  finish(ui)
  await task
  expect(ui.mount).not.toHaveBeenCalled()
  expect(ui.remove).toHaveBeenCalledOnce()
  expect(fixture.createRoot).not.toHaveBeenCalled()
})
