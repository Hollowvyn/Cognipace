import { message as uiMessage } from '../../lib/i18n'
import {
  msgCogniPace,
  msgReloadPage,
  msgStudyPanel,
  msgTheStudyPanelCouldNotOpenYourSavedData,
} from '../../lib/i18n/messages'

/** Consumed by the build adapter; the generated classic script has no imports. */
export const overlayStartupRecoveryCopy = {
  title: uiMessage(msgCogniPace),
  region: uiMessage(msgStudyPanel),
  message: uiMessage(msgTheStudyPanelCouldNotOpenYourSavedData),
  reload: uiMessage(msgReloadPage),
}

type Runtime = { id?: string | undefined }
type Location = {
  protocol: string
  host: string
  pathname: string
  reload: () => void
}
type RecoveryCopy = {
  title: string
  region: string
  message: string
  reload: string
}
type BootstrapState = { dispose: () => void }
type OwnedDocument = Document & {
  __cognipaceOverlayBootstrapState?: BootstrapState
}

/**
 * Serialized into the generated classic entry. Keep this function self-contained:
 * all runtime inputs are explicit and no helper/import closure may be captured.
 */
export async function runOverlayModuleBootstrap(
  runtime: Runtime,
  document: OwnedDocument,
  location: Location,
  copy: RecoveryCopy,
  load: () => Promise<{ default?: unknown }>,
): Promise<void> {
  const runtimeId = runtime.id
  let host: HTMLElement | undefined
  let removePagehide: (() => void) | undefined
  const dispose = () => {
    host?.remove()
    host = undefined
    removePagehide?.()
    removePagehide = undefined
  }
  document.__cognipaceOverlayBootstrapState?.dispose()
  // A reloaded extension receives a fresh isolated realm while an old recovery
  // host may still exist in the shared document. Remove only our named host.
  for (const stale of document.querySelectorAll(
    'cognipace-overlay-startup-recovery',
  ))
    stale.remove()
  const state = { dispose }
  document.__cognipaceOverlayBootstrapState = state
  const current = () =>
    Boolean(
      runtimeId &&
      runtime.id === runtimeId &&
      document.__cognipaceOverlayBootstrapState === state &&
      location.protocol === 'https:' &&
      (location.host === 'leetcode.com' ||
        location.host === 'www.leetcode.com') &&
      /^\/problems\/[^/]+(?:\/|$)/.test(location.pathname),
    )

  function showRecovery() {
    if (!current() || !document.body) return
    dispose()
    host = document.createElement('cognipace-overlay-startup-recovery')
    host.setAttribute('lang', 'en')
    host.setAttribute('dir', 'ltr')
    const shadow = host.attachShadow({ mode: 'open' })
    const style = document.createElement('style')
    style.textContent = `:host{all:initial;position:fixed;inset-inline-end:8px;inset-block-end:8px;z-index:2147483000;display:block;box-sizing:border-box;inline-size:min(360px,calc(100vw - 16px));max-block-size:calc(100vh - 16px);overflow:auto;color:CanvasText;background:Canvas;font:1rem/1.5 system-ui,sans-serif}aside{padding:12px;border:1px solid CanvasText;border-radius:8px}h2{margin:0;font-size:1rem}p{margin-block:8px;overflow-wrap:anywhere}button{box-sizing:border-box;min-block-size:44px;max-inline-size:100%;padding:8px 12px;border:1px solid ButtonText;border-radius:6px;background:ButtonFace;color:ButtonText;font:inherit;white-space:normal;overflow-wrap:anywhere}button:focus-visible{outline:2px solid Highlight;outline-offset:2px}@media print{:host{display:none!important}}`
    const aside = document.createElement('aside')
    aside.setAttribute('role', 'complementary')
    aside.setAttribute('aria-label', copy.region)
    const title = document.createElement('h2')
    title.textContent = copy.title
    const message = document.createElement('p')
    message.setAttribute('role', 'alert')
    message.textContent = copy.message
    const reload = document.createElement('button')
    reload.type = 'button'
    reload.textContent = copy.reload
    reload.addEventListener('click', () => {
      const active = current()
      dispose()
      if (active) location.reload()
    })
    aside.append(title, message, reload)
    shadow.append(style, aside)
    shadow.addEventListener('keydown', (event) => event.stopPropagation())
    shadow.addEventListener('click', (event) => event.stopPropagation())
    document.body.append(host)
    const onPagehide = () => dispose()
    document.defaultView?.addEventListener('pagehide', onPagehide, {
      once: true,
    })
    removePagehide = () =>
      document.defaultView?.removeEventListener('pagehide', onPagehide)
  }

  try {
    if (!current()) return
    const module = await load()
    if (!Object.hasOwn(module, 'default')) {
      showRecovery()
      return
    }
    await module.default
    dispose()
    if (document.__cognipaceOverlayBootstrapState === state) {
      delete document.__cognipaceOverlayBootstrapState
    }
  } catch {
    // Failed module imports can be cached for this document. An explicit reload
    // starts a fresh module map; no raw error or automatic retry enters the host.
    showRecovery()
  }
}
