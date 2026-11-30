/** Browser event-to-visible-result timing excludes automation/CDP round trips. */
export function observeInteraction(
  targetExpression,
  settledExpression,
  rootExpression = 'document',
) {
  return `(() => {
    const target = (${targetExpression});
    if (!target) throw Error('Missing measured interaction target');
    const scope = (${rootExpression});
    const state = globalThis.__cpInteraction = { started: null, elapsed: null };
    const check = () => {
      if (state.started === null || state.elapsed !== null || !(${settledExpression})) return;
      state.elapsed = performance.now() - state.started;
      observer.disconnect();
      scope.removeEventListener('focusin', check, true);
    };
    const observer = new MutationObserver(check);
    observer.observe(scope, { subtree: true, childList: true, attributes: true, characterData: true });
    scope.addEventListener('focusin', check, true);
    target.addEventListener('click', () => { state.started = performance.now(); queueMicrotask(check); }, { capture: true, once: true });
  })()`
}
