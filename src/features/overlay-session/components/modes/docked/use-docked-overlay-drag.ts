import { displayPercent, message as uiMessage } from '@/lib/i18n'
import {
  msgDockPositionBottom,
  msgDockPositionFromTop,
  msgDockPositionTop,
} from '@/lib/i18n/messages'
import {
  useCallback,
  useEffect,
  type PointerEvent,
  useRef,
  useState,
} from 'react'

const dockBottomOffsetPx = 24
const dockTopMarginPx = 16
const dragThresholdPx = 5
const positionStepPx = 48

export function useDockedOverlayDrag() {
  const dockRef = useRef<HTMLElement>(null)
  const boundsRef = useRef(readDockBounds(null))
  const activePointerIdRef = useRef<number | null>(null)
  const dockOffsetRef = useRef(0)
  const dragStartYRef = useRef(0)
  const dragStartOffsetRef = useRef(0)
  const suppressClickRef = useRef(false)
  const wasDraggedRef = useRef(false)
  const frameRef = useRef(0)
  const measureOnFrameRef = useRef(false)
  const [position, setPosition] = useState(() => ({
    offsetY: 0,
    ...readDockBounds(null),
  }))

  const commitFrame = useCallback(() => {
    frameRef.current = 0
    if (measureOnFrameRef.current) {
      boundsRef.current = readDockBounds(dockRef.current, dockOffsetRef.current)
      measureOnFrameRef.current = false
    }
    dockOffsetRef.current = clampDockOffset(
      dockOffsetRef.current,
      boundsRef.current.minOffsetY,
    )
    setPosition({ offsetY: dockOffsetRef.current, ...boundsRef.current })
  }, [])
  const scheduleFrame = useCallback(
    (measure = false) => {
      measureOnFrameRef.current ||= measure
      if (!frameRef.current)
        frameRef.current = window.requestAnimationFrame(commitFrame)
    },
    [commitFrame],
  )

  useEffect(() => {
    scheduleFrame(true)
    const resize = () => scheduleFrame(true)
    window.addEventListener('resize', resize)
    window.visualViewport?.addEventListener('resize', resize)
    return () => {
      window.cancelAnimationFrame(frameRef.current)
      window.removeEventListener('resize', resize)
      window.visualViewport?.removeEventListener('resize', resize)
    }
  }, [scheduleFrame])

  function shouldSuppressRestoreClick() {
    if (!suppressClickRef.current) return false
    suppressClickRef.current = false
    return true
  }

  function handlePointerDown(event: PointerEvent<HTMLElement>) {
    if (event.button !== 0) return
    boundsRef.current = readDockBounds(
      dockRef.current ?? event.currentTarget,
      dockOffsetRef.current,
    )
    measureOnFrameRef.current = false
    activePointerIdRef.current = event.pointerId
    dragStartYRef.current = event.clientY
    dragStartOffsetRef.current = dockOffsetRef.current
    wasDraggedRef.current = false
    event.currentTarget.setPointerCapture?.(event.pointerId)
  }

  function handlePointerMove(event: PointerEvent<HTMLElement>) {
    if (!isActivePointer(activePointerIdRef.current, event)) return
    const totalDeltaY = event.clientY - dragStartYRef.current
    if (!wasDraggedRef.current && Math.abs(totalDeltaY) < dragThresholdPx)
      return
    wasDraggedRef.current = true
    suppressClickRef.current = true
    dockOffsetRef.current = clampDockOffset(
      dragStartOffsetRef.current + totalDeltaY,
      boundsRef.current.minOffsetY,
    )
    scheduleFrame()
  }

  function handlePointerUp(event: PointerEvent<HTMLElement>) {
    if (!isActivePointer(activePointerIdRef.current, event)) return
    event.currentTarget.releasePointerCapture?.(event.pointerId)
    activePointerIdRef.current = null
    suppressClickRef.current = wasDraggedRef.current
    wasDraggedRef.current = false
  }

  function handlePointerCancel() {
    activePointerIdRef.current = null
    suppressClickRef.current = wasDraggedRef.current
    wasDraggedRef.current = false
  }

  function moveBy(delta: number) {
    boundsRef.current = readDockBounds(dockRef.current, dockOffsetRef.current)
    measureOnFrameRef.current = false
    dockOffsetRef.current = clampDockOffset(
      dockOffsetRef.current + delta,
      boundsRef.current.minOffsetY,
    )
    scheduleFrame()
  }

  const percent =
    position.minOffsetY === 0
      ? 100
      : Math.round(
          ((position.offsetY - position.minOffsetY) / -position.minOffsetY) *
            100,
        )
  return {
    dockRef,
    dockOffsetY: position.offsetY,
    canMoveUp: position.offsetY > position.minOffsetY,
    canMoveDown: position.offsetY < 0,
    positionDescription:
      position.offsetY === 0
        ? uiMessage(msgDockPositionBottom)
        : position.offsetY === position.minOffsetY
          ? uiMessage(msgDockPositionTop)
          : uiMessage(msgDockPositionFromTop, {
              percent: displayPercent(percent / 100, {
                maximumFractionDigits: 0,
              }),
            }),
    moveUp: () => moveBy(-positionStepPx),
    moveDown: () => moveBy(positionStepPx),
    handlePointerCancel,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    shouldSuppressRestoreClick,
  }
}

function readDockBounds(element: HTMLElement | null, offsetY = 0) {
  const rect = element?.getBoundingClientRect()
  if (element && rect?.height) {
    // Measure the rendered resting position, including rem-sized insets and
    // browser text enlargement; strip our current transform before clamping.
    const margin =
      Number.parseFloat(getComputedStyle(element).scrollMarginBlockStart) ||
      dockTopMarginPx
    return { minOffsetY: Math.min(0, margin - (rect.top - offsetY)) }
  }
  const height = 132
  const viewportHeight =
    globalThis.window?.visualViewport?.height ??
    globalThis.window?.innerHeight ??
    800
  return {
    minOffsetY: Math.min(
      0,
      dockTopMarginPx + height + dockBottomOffsetPx - viewportHeight,
    ),
  }
}

function clampDockOffset(offsetY: number, minOffsetY: number) {
  return Math.min(0, Math.max(minOffsetY, offsetY))
}

function isActivePointer(
  activePointerId: number | null,
  event: PointerEvent<HTMLElement>,
) {
  return activePointerId !== null && event.pointerId === activePointerId
}
