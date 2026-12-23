import {
  useCallback,
  useLayoutEffect,
  useRef,
  type ComponentProps,
} from 'react'
import expandedStyles from '../../../styles/expanded.css?inline'
import { ExpandedOverlay } from './expanded-overlay'

export type ExpandedOverlayEntryProps = ComponentProps<
  typeof ExpandedOverlay
> & {
  takePendingFocus: () => boolean
}

export function ExpandedOverlayEntry({
  takePendingFocus,
  ...props
}: ExpandedOverlayEntryProps) {
  const anchor = useRef<HTMLSpanElement>(null)
  const attachStyles = useCallback((node: HTMLSpanElement | null) => {
    anchor.current = node
    if (!node) return
    const root = node.getRootNode()
    const style = node.ownerDocument.createElement('style')
    style.dataset.cpExpandedStyles = ''
    style.textContent = expandedStyles
    const target = root instanceof ShadowRoot ? root : node.ownerDocument.head
    // The ref runs during commit, before child layout effects measure panels.
    // Keep packaged CSS inside the owned shadow tree, never the host document.
    target.append(style)
    return () => style.remove()
  }, [])
  useLayoutEffect(() => {
    if (!takePendingFocus() || anchor.current?.closest('[inert]')) return
    const root = anchor.current?.parentElement
    root
      ?.querySelector<HTMLButtonElement>(
        '[data-cp-overlay-mode="expanded"] button[aria-label="Collapse Overlay"]',
      )
      ?.focus()
  }, [takePendingFocus])
  return (
    <>
      <span aria-hidden="true" hidden ref={attachStyles} />
      <ExpandedOverlay {...props} />
    </>
  )
}
