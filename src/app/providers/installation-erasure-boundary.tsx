import { message as uiMessage } from '@/lib/i18n'
import {
  msgCheckingInstallationData,
  msgDraftCleanupFailed,
  msgErasedReloadPage,
  msgReloadPage,
} from '@/lib/i18n/messages'
import { installationErasedEventSchema } from '@/features/backup/api/installation-erasure-contracts'
import { useQueryClient } from '@tanstack/react-query'
import { browser } from 'wxt/browser'
import { z } from 'zod'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { onMessage, type UiSurface } from '@/extension/runtime-client'
import {
  clearErasedSurfaceStorage,
  eraseEpochSessionKey,
} from '@/platform/chrome/installation-erasure-client'
import { erasureEpochKey } from '@/platform/storage/installation-erasure-state'

const backgroundSenderSchema = z
  .object({ id: z.string(), tab: z.unknown().optional() })
  .passthrough()

export function InstallationErasureBoundary({
  children,
  surface,
}: {
  children: ReactNode
  surface: UiSurface
}) {
  const extensionPage =
    surface !== 'content-script' &&
    window.location.protocol === 'chrome-extension:'
  const [state, setState] = useState<'checking' | 'ready' | 'erased' | 'error'>(
    extensionPage ? 'checking' : 'ready',
  )
  const erased = useRef(false)
  const queryClient = useQueryClient()

  useEffect(() => {
    let active = true
    function clearDrafts(epoch: string) {
      if (!extensionPage) return
      clearErasedSurfaceStorage(
        {
          extensionPage,
          localStorage: window.localStorage,
          sessionStorage: window.sessionStorage,
        },
        epoch,
      )
    }
    const unsubscribe = onMessage('installation.erased', ({ data, sender }) => {
      const source = backgroundSenderSchema.safeParse(sender)
      if (
        !source.success ||
        source.data.id !== browser.runtime.id ||
        source.data.tab !== undefined
      )
        return null
      const event = installationErasedEventSchema.parse(data)
      clearDrafts(event.epoch)
      erased.current = true
      void queryClient.cancelQueries()
      queryClient.clear()
      setState('erased')
      return null
    })
    if (extensionPage) {
      void chrome.storage.local
        .get([erasureEpochKey])
        .then((values) => {
          const epoch: unknown = values[erasureEpochKey]
          if (
            typeof epoch === 'string' &&
            epoch &&
            window.sessionStorage.getItem(eraseEpochSessionKey) !== epoch
          )
            clearDrafts(epoch)
          if (active && !erased.current) setState('ready')
        })
        .catch(() => {
          if (active && !erased.current) setState('error')
        })
    }
    return () => {
      active = false
      unsubscribe()
    }
  }, [extensionPage, queryClient])

  if (state === 'ready') return children
  return (
    <div
      className="grid gap-3 p-4 text-[length:var(--cp-copy-font-size)]"
      role={state === 'error' ? 'alert' : 'status'}
    >
      <p className="m-0">
        {state === 'checking'
          ? uiMessage(msgCheckingInstallationData)
          : state === 'error'
            ? uiMessage(msgDraftCleanupFailed)
            : uiMessage(msgErasedReloadPage)}
      </p>
      {state !== 'checking' ? (
        <Button
          onClick={() => window.location.reload()}
          size="sm"
          variant="outline"
        >
          {uiMessage(msgReloadPage)}
        </Button>
      ) : null}
    </div>
  )
}
