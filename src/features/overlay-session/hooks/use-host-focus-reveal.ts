import { useLayoutEffect, useState, type RefObject } from 'react'

import type { OverlaySessionState } from '../domain'

/** Reveal a fully covered host control without changing its keyboard focus. */
export function useHostFocusReveal(
  frameRef: RefObject<HTMLElement | null>,
  mode: OverlaySessionState['visualMode'],
) {
  const [obscured, setObscured] = useState(false)
  useLayoutEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const document = frame.ownerDocument
    let hostFocus =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    let pendingFrame = 0

    function measure() {
      const surface = frame?.querySelector<HTMLElement>(
        '[data-cp-overlay-mode]',
      )
      if (
        !frame ||
        !surface ||
        !hostFocus?.isConnected ||
        hostFocus === document.body ||
        frame.contains(hostFocus)
      ) {
        setObscured(false)
        return
      }
      const focused = hostFocus.getBoundingClientRect()
      const overlay = surface.getBoundingClientRect()
      setObscured(
        focused.width > 0 &&
          focused.height > 0 &&
          focused.left >= overlay.left &&
          focused.right <= overlay.right &&
          focused.top >= overlay.top &&
          focused.bottom <= overlay.bottom,
      )
    }
    function requestMeasure() {
      if (pendingFrame) return
      pendingFrame = window.requestAnimationFrame(() => {
        pendingFrame = 0
        measure()
      })
    }
    function onFocus(event: FocusEvent) {
      const path = event.composedPath()
      const target = path.find(
        (node): node is HTMLElement => node instanceof HTMLElement,
      )
      hostFocus =
        path.includes(frame!) || (target && frame?.contains(target))
          ? null
          : (target ?? null)
      measure()
    }
    function onBlur(event: FocusEvent) {
      if (event.relatedTarget === null) {
        hostFocus = null
        setObscured(false)
      }
    }
    measure()
    document.addEventListener('focusin', onFocus, true)
    document.addEventListener('focusout', onBlur, true)
    window.addEventListener('resize', requestMeasure)
    window.addEventListener('scroll', requestMeasure, {
      capture: true,
      passive: true,
    })
    window.visualViewport?.addEventListener('resize', requestMeasure)
    window.visualViewport?.addEventListener('scroll', requestMeasure, {
      passive: true,
    })
    return () => {
      window.cancelAnimationFrame(pendingFrame)
      document.removeEventListener('focusin', onFocus, true)
      document.removeEventListener('focusout', onBlur, true)
      window.removeEventListener('resize', requestMeasure)
      window.removeEventListener('scroll', requestMeasure, true)
      window.visualViewport?.removeEventListener('resize', requestMeasure)
      window.visualViewport?.removeEventListener('scroll', requestMeasure)
    }
  }, [frameRef, mode])
  return obscured
}
