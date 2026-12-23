import { message as uiMessage } from '@/lib/i18n'
import {
  msgCogniPace,
  msgHistory,
  msgNotes,
  msgOverview,
  msgSubmission,
} from '@/lib/i18n/messages'
import { useRouter, useRouterState } from '@tanstack/react-router'
import { useEffect, useRef } from 'react'

/** Page navigation owns document context; modal cleanup owns launcher focus. */
export function DashboardRouteEffects() {
  const router = useRouter()
  const route = useRouterState({
    select: (state) => ({
      location: state.resolvedLocation ?? state.location,
      status: state.status,
      metadata: state.matches.at(-1)?.staticData,
    }),
  })
  const previous = useRef({ path: '', presentation: '', section: '' })

  useEffect(() => {
    if (route.status !== 'idle') return
    const main = document.getElementById('dashboard-main')
    if (!main) return
    const presentation = route.metadata?.presentation ?? 'page'
    const section = route.metadata?.section ?? ''
    const returningFromModal =
      previous.current.presentation.startsWith('modal') &&
      previous.current.section === section &&
      (route.location.pathname === '/tracks' ||
        route.location.pathname === '/library')
    let focusPending =
      presentation === 'page' &&
      previous.current.path !== '' &&
      previous.current.path !== route.location.pathname &&
      !returningFromModal
    previous.current = { path: route.location.pathname, presentation, section }
    let focusedHeading: HTMLElement | null = null
    let ownsHeadingFocus = false
    function observeFocus(event: FocusEvent) {
      if (event.target !== focusedHeading) ownsHeadingFocus = false
    }
    document.addEventListener('focusin', observeFocus)

    function updateContext() {
      const heading = main!.querySelector<HTMLElement>('h1')
      const dialogHeading = document.querySelector<HTMLElement>(
        '[role="dialog"][aria-modal="true"] h2',
      )
      const title = presentation.startsWith('modal')
        ? dialogHeading?.textContent?.trim() || route.metadata?.title
        : heading?.textContent?.trim() || route.metadata?.title
      const detail =
        route.metadata?.title === 'Problem details'
          ? route.location.search.submissionId
            ? uiMessage(msgSubmission)
            : route.location.search.view === 'history'
              ? uiMessage(msgHistory)
              : uiMessage(msgNotes)
          : null
      document.title = [
        title || uiMessage(msgOverview),
        detail,
        uiMessage(msgCogniPace),
      ]
        .filter(Boolean)
        .join(' · ')
      const replacedOwnedHeading =
        ownsHeadingFocus &&
        focusedHeading &&
        !focusedHeading.isConnected &&
        document.activeElement === document.body
      if ((focusPending || replacedOwnedHeading) && heading) {
        heading.tabIndex = -1
        focusedHeading = heading
        heading.focus({ preventScroll: true })
        ownsHeadingFocus = true
        focusPending = false
      }
    }
    updateContext()
    // Details can replace their pending heading after their local query resolves.
    const observer = new MutationObserver(updateContext)
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    })
    return () => {
      observer.disconnect()
      document.removeEventListener('focusin', observeFocus)
    }
  }, [
    route.status,
    route.location.href,
    route.location.pathname,
    route.location.search.submissionId,
    route.location.search.view,
    route.metadata?.presentation,
    route.metadata?.section,
    route.metadata?.title,
  ])

  useEffect(() => {
    const motion = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    function updateMotion() {
      router.update({
        defaultViewTransition:
          typeof document.startViewTransition === 'function' &&
          Boolean(motion && !motion.matches),
      })
    }
    updateMotion()
    motion?.addEventListener('change', updateMotion)
    return () => motion?.removeEventListener('change', updateMotion)
  }, [router])
  return null
}
