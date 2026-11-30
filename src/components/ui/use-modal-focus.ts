import { useEffect, useRef, type KeyboardEvent, type RefObject } from 'react'

const focusableSelector =
  'a[href],button,input,select,textarea,summary,[tabindex]'

/** Shared keyboard and background mechanics for an already-rendered modal. */
export function useModalFocus({
  dialogRef,
  initialFocusRef,
  onDismiss,
  dismissDisabled = false,
  fallbackFocus,
}: {
  dialogRef: RefObject<HTMLElement | null>
  initialFocusRef?: RefObject<HTMLElement | null>
  onDismiss: () => void
  dismissDisabled?: boolean
  fallbackFocus?: () => HTMLElement | null
}) {
  const fallbackFocusRef = useRef(fallbackFocus)
  useEffect(() => {
    fallbackFocusRef.current = fallbackFocus
  }, [fallbackFocus])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    const ownerDocument = dialog.ownerDocument
    const launcher = ownerDocument.activeElement
    const bodyOverflow = ownerDocument.body.style.overflow
    const background = new Map<HTMLElement, string | null>()

    // Inert sibling branches, never an ancestor containing the dialog itself.
    let branch: HTMLElement = dialog
    while (branch.parentElement) {
      const parent = branch.parentElement
      for (const sibling of parent.children) {
        if (sibling !== branch && sibling instanceof HTMLElement) {
          background.set(sibling, sibling.getAttribute('inert'))
          sibling.setAttribute('inert', '')
        }
      }
      if (parent === ownerDocument.body) break
      branch = parent
    }
    ownerDocument.body.style.overflow = 'hidden'

    const initial = initialFocusRef?.current
    ;(initial && isFocusable(initial)
      ? initial
      : (getFocusableElements(dialog)[0] ?? dialog)
    ).focus()

    function containFocus(event: FocusEvent) {
      if (event.target instanceof Node && !dialog!.contains(event.target)) {
        ;(getFocusableElements(dialog!)[0] ?? dialog!).focus()
      }
    }
    ownerDocument.addEventListener('focusin', containFocus)

    return () => {
      ownerDocument.removeEventListener('focusin', containFocus)
      for (const [element, inert] of background) {
        if (inert === null) element.removeAttribute('inert')
        else element.setAttribute('inert', inert)
      }
      ownerDocument.body.style.overflow = bodyOverflow
      const target =
        launcher instanceof HTMLElement && launcher.isConnected
          ? launcher
          : fallbackFocusRef.current?.()
      if (target && !target.closest('[inert]')) target.focus()
    }
    // Re-rendering a dialog must not replace its original launcher.
  }, [dialogRef, initialFocusRef])

  useEffect(() => {
    const dialog = dialogRef.current
    if (
      dialog &&
      dialog.contains(dialog.ownerDocument.activeElement) &&
      dialog.ownerDocument.activeElement instanceof HTMLElement &&
      dialog.ownerDocument.activeElement.matches(':disabled')
    ) {
      dialog.focus()
    }
  })

  return function handleModalKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.defaultPrevented) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      if (!dismissDisabled) onDismiss()
      return
    }
    if (event.key !== 'Tab') return
    const dialog = dialogRef.current
    if (!dialog) return
    const elements = getFocusableElements(dialog)
    const first = elements[0]
    const last = elements.at(-1)
    const active = dialog.ownerDocument.activeElement
    if (!first || !last) {
      event.preventDefault()
      dialog.focus()
    } else if (event.shiftKey && (active === first || active === dialog)) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && (active === last || active === dialog)) {
      event.preventDefault()
      first.focus()
    }
  }
}

function getFocusableElements(dialog: HTMLElement) {
  return Array.from(
    dialog.querySelectorAll<HTMLElement>(focusableSelector),
  ).filter(isFocusable)
}

function isFocusable(element: HTMLElement) {
  if (
    element.tabIndex < 0 ||
    element.matches(':disabled') ||
    element.closest('[hidden],[inert],[aria-hidden="true"]')
  ) {
    return false
  }
  for (
    let ancestor: HTMLElement | null = element;
    ancestor;
    ancestor = ancestor.parentElement
  ) {
    const style = getComputedStyle(ancestor)
    if (style.display === 'none' || style.visibility === 'hidden') return false
    if (
      ancestor !== element &&
      ancestor.tagName === 'DETAILS' &&
      !ancestor.hasAttribute('open')
    ) {
      const summary = Array.from(ancestor.children).find(
        (child) => child.tagName === 'SUMMARY',
      )
      if (!summary?.contains(element)) return false
    }
  }
  return true
}
