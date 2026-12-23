import { message as uiMessage } from '@/lib/i18n'
import {
  msgCogniPaceDockedOverlay,
  msgMoveDockDown,
  msgMoveDockUp,
  msgShowOverlay,
} from '@/lib/i18n/messages'
import { ArrowDown, ArrowUp, PanelRightOpen } from 'lucide-react'

import { SurfaceRoot } from '@/components/ui/surface'
import type { ThemeMode } from '@/features/settings'
import { IconButton } from '@/components/ui/icon-button'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

import { useDockedOverlayDrag } from './use-docked-overlay-drag'

type DockedOverlayProps = {
  onRestore: () => void
  themeMode: ThemeMode
}

export function DockedOverlay({ onRestore, themeMode }: DockedOverlayProps) {
  const {
    dockRef,
    dockOffsetY,
    canMoveUp,
    canMoveDown,
    positionDescription,
    moveUp,
    moveDown,
    handlePointerCancel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    shouldSuppressRestoreClick,
  } = useDockedOverlayDrag()

  return (
    <SurfaceRoot
      asChild
      data-cp-overlay-mode="docked"
      style={{ transform: `translateY(${dockOffsetY}px)` }}
      surface="overlay"
      theme={themeMode}
    >
      <aside aria-label={uiMessage(msgCogniPaceDockedOverlay)} ref={dockRef}>
        <TooltipProvider delayDuration={250}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                aria-label={uiMessage(msgShowOverlay)}
                className="flex min-h-11 w-full touch-none select-none items-center justify-center bg-card text-primary transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                onClick={() => {
                  if (shouldSuppressRestoreClick()) {
                    return
                  }

                  onRestore()
                }}
                onPointerCancel={handlePointerCancel}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                type="button"
              >
                <PanelRightOpen aria-hidden="true" className="size-5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="left">
              {uiMessage(msgShowOverlay)}
            </TooltipContent>
          </Tooltip>
          <IconButton
            className="min-h-11 w-full rounded-none"
            disabled={!canMoveUp}
            label={uiMessage(msgMoveDockUp)}
            onClick={moveUp}
            tooltip={uiMessage(msgMoveDockUp)}
            variant="ghost"
          >
            <ArrowUp aria-hidden="true" />
          </IconButton>
          <IconButton
            className="min-h-11 w-full rounded-none"
            disabled={!canMoveDown}
            label={uiMessage(msgMoveDockDown)}
            onClick={moveDown}
            tooltip={uiMessage(msgMoveDockDown)}
            variant="ghost"
          >
            <ArrowDown aria-hidden="true" />
          </IconButton>
          <span
            aria-atomic="true"
            aria-live="polite"
            className="sr-only"
            role="status"
          >
            <bdi>{positionDescription}</bdi>
          </span>
        </TooltipProvider>
      </aside>
    </SurfaceRoot>
  )
}
