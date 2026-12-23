import type { ContentScriptContext } from 'wxt/utils/content-script-context'

type DisposalContext = Pick<
  ContentScriptContext,
  'isInvalid' | 'setInterval' | 'addEventListener'
>

/** Detect completion/reload locally even when a runtime notification is missed. */
export function installOverlayContextDisposal(ctx: DisposalContext): void {
  if (ctx.isInvalid) return
  const checkValidity = () => {
    void ctx.isInvalid
  }
  // WXT checks isValid before invoking interval callbacks. That getter itself
  // invalidates the context and removes its shadow UI; the callback need not run.
  ctx.setInterval(checkValidity, 250)
  ctx.addEventListener(document, 'visibilitychange', checkValidity)
  ctx.addEventListener(window, 'focus', checkValidity)
  ctx.addEventListener(window, 'pageshow', checkValidity)
}
