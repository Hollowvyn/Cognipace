import { render, within } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { expect, it, vi } from 'vitest'
import { ExpandedOverlayEntry } from './expanded-overlay-entry'

const checks = vi.hoisted(() => ({ styledBeforeLayout: false }))
vi.mock('./expanded-overlay', async () => {
  const { useLayoutEffect, useRef } = await import('react')
  return {
    ExpandedOverlay: () => {
      const frame = useRef<HTMLElement>(null)
      useLayoutEffect(() => {
        const root = frame.current?.getRootNode() as ShadowRoot | undefined
        checks.styledBeforeLayout = Boolean(
          root?.querySelector('[data-cp-expanded-styles]'),
        )
      }, [])
      return (
        <aside data-cp-overlay-mode="expanded" ref={frame}>
          <button aria-label="Collapse Overlay">Collapse</button>
        </aside>
      )
    },
  }
})

it.each([true, false])(
  'installs owned shadow styles before layout and respects pending focus ownership: %s',
  (ownsFocus) => {
    const host = document.createElement('div')
    const shadow = host.attachShadow({ mode: 'open' })
    const mount = document.createElement('div')
    shadow.append(mount)
    const hostButton = document.createElement('button')
    document.body.append(host, hostButton)
    hostButton.focus()
    const props = {
      takePendingFocus: () => ownsFocus,
    } as unknown as ComponentProps<typeof ExpandedOverlayEntry>
    const view = render(<ExpandedOverlayEntry {...props} />, {
      container: mount,
    })
    expect(checks.styledBeforeLayout).toBe(true)
    expect(document.head.querySelector('[data-cp-expanded-styles]')).toBeNull()
    const collapse = within(mount).getByRole('button', {
      name: 'Collapse Overlay',
    })
    if (ownsFocus) expect(shadow.activeElement).toBe(collapse)
    else expect(hostButton).toHaveFocus()
    view.unmount()
    expect(shadow.querySelector('[data-cp-expanded-styles]')).toBeNull()
    host.remove()
    hostButton.remove()
  },
)
