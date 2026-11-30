import { displayNumber, message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msg7d,
  msgChooseANearbyMemory,
  msgClose,
  msgCloseMemoryDetails,
  msgCloseNearbyMemories,
  msgDifficulty,
  msgDoubleClickResetsTheFullLandscapeEscapeCancelsA,
  msgDragABoxToMagnifyDoubleClickToReset,
  msgDragABoxToMagnifyShiftDragOrThefb262c,
  msgDue,
  msgDurabilityBenchmark,
  msgEstimatedRecallDurabilityClickOrPressEnterForDetails,
  msgEstimatedRecallNow,
  msgEstimatedRecallNow313dd6,
  msgFSRSSchedulingTarget,
  msgFSRSSchedulingTargetc2ecd8,
  msgInViewMatchingEligible,
  msgInspectQuestions,
  msgInspectRetentionMapArrowKeysHomeAndEndSelect,
  msgInteractiveScatterPlot,
  msgLapses,
  msgLastReviewed,
  msgMemoriesNearThisPoint,
  msgMemoryDetails,
  msgMemoryDurability,
  msgMemoryDurabilityDaysLog,
  msgModelEstimatedRecallNowAndTotalModeledDurabilityFrome84a82,
  msgModelEvidence,
  msgRetentionMapChart,
  msgRetentionMapScopeAndControls,
  msgScopeActiveNonSuspendedReviewedProblemsWithEligibleCurrent,
  msgStatus,
  msgTargetGap,
  msgTexte8a7b5,
  msgTheWatchBandSpans10PercentagePointsBelowTarget275b66,
  msgUseArrowsHomeAndEndToInspectEveryFiltered,
  msgUseZoomButtonsForTheMapWheelAndPinch,
} from '@/lib/i18n/messages'
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import { createPortal } from 'react-dom'
import {
  CartesianGrid,
  ScatterChart,
  XAxis,
  YAxis,
  usePlotArea,
  useXAxisScale,
  useYAxisScale,
  useXAxisInverseScale,
  useYAxisInverseScale,
} from 'recharts'

import { Button } from '@/components/ui/button'
import { ChartContainer } from '@/components/ui/chart'
import { RetentionMapControls } from './retention-map-controls'
import { createLeetCodeProblemUrl } from '@/lib/leetcode'

import type { AnalyticsViews } from '../api/analytics-contracts'
import { formatCount, formatPercent } from './charts/chart-shared'
import {
  boxViewport,
  containsRow,
  durationTicks,
  formatDate,
  formatDuration,
  formatGap,
  fullViewport,
  panViewport,
  recallTicks,
  retentionModelProvenance,
  revealRow,
  statusColor,
  statusLabel,
  type PlotPoint,
  type RetentionRow,
  type RetentionViewport,
} from './retention-map-model'

type Selection = { slug: string; candidates: string[] } | null

export function useRetentionMapController({
  rows,
  view,
  deferPointerSelection = false,
  contextKey = '',
  fallbackFocusRef,
}: {
  rows: RetentionRow[]
  view: AnalyticsViews['retentionMap']
  deferPointerSelection?: boolean
  contextKey?: string
  fallbackFocusRef?: RefObject<HTMLElement | null>
}) {
  const full = useMemo(() => fullViewport(view), [view])
  const domainKey = `${full.duration.join(',')}:${full.recall.join(',')}`
  const [storedViewport, setViewport] = useState({
    key: domainKey,
    value: full,
  })
  const viewport =
    storedViewport.key === domainKey ? storedViewport.value : full
  const [activeSlug, setActiveSlug] = useState<string | null>(null)
  const [hoverSlug, setHoverSlug] = useState<string | null>(null)
  const [selection, setSelection] = useState<Selection>(null)
  const inspectionRef = useRef<HTMLButtonElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const regionRef = useRef<HTMLDivElement>(null)
  const cancelGestureRef = useRef<(() => boolean) | null>(null)
  const beforeClick = useRef<Selection>(null)
  const [selectionOpen, setSelectionOpen] = useState(false)
  const handoff = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingFocus = useRef(false)
  const [focusRequested, setFocusRequested] = useState(0)
  const consumedFocusRequest = useRef(0)
  const cancelHandoff = useCallback(() => {
    if (handoff.current !== null) clearTimeout(handoff.current)
    handoff.current = null
  }, [])
  const onInspectorMounted = useCallback(
    (control: HTMLButtonElement | null) => {
      if (control && pendingFocus.current && !control.disabled) {
        pendingFocus.current = false
        control.focus({ preventScroll: true })
      }
    },
    [],
  )
  const summaryId = useId()
  const detailsId = useId()
  const activeIndex = Math.max(
    0,
    rows.findIndex((row) => row.slug === activeSlug),
  )
  const pinned = rows.find((row) => row.slug === selection?.slug)
  const candidates = rows.filter((row) =>
    selection?.candidates.includes(row.slug),
  )
  const preview = !selection
    ? rows.find((row) => row.slug === hoverSlug)
    : undefined
  const visibleCount = rows.filter((row) => containsRow(viewport, row)).length
  const updateViewport = (value: RetentionViewport) =>
    setViewport({ key: domainKey, value })

  const dismiss = useCallback(() => {
    cancelHandoff()
    setSelection(null)
    setSelectionOpen(false)
    setHoverSlug(null)
    pendingFocus.current = true
    const control = inspectionRef.current
    if (control && !control.disabled && !control.closest('[hidden]')) {
      pendingFocus.current = false
      control.focus({ preventScroll: true })
    }
  }, [cancelHandoff])

  const rowKey = rows.map((row) => row.slug).join('|')
  // Reconcile against the full filtered cohort, including chooser membership.
  if (selection) {
    if (!pinned) {
      setSelection(null)
      setSelectionOpen(false)
      setFocusRequested((value) => value + 1)
    } else if (
      selection.candidates.length &&
      candidates.length !== selection.candidates.length
    ) {
      setSelection({
        slug: pinned.slug,
        candidates:
          candidates.length > 1 ? candidates.map((row) => row.slug) : [],
      })
    }
  }
  useEffect(() => {
    if (focusRequested === consumedFocusRequest.current) return
    consumedFocusRequest.current = focusRequested
    pendingFocus.current = true
    const control = inspectionRef.current
    if (control && !control.disabled && !control.closest('[hidden]')) {
      pendingFocus.current = false
      control.focus({ preventScroll: true })
    } else if (rows.length === 0) {
      pendingFocus.current = false
      fallbackFocusRef?.current?.focus({ preventScroll: true })
    }
  }, [focusRequested, rows.length, fallbackFocusRef])
  useEffect(() => {
    cancelHandoff()
    return cancelHandoff
  }, [rowKey, domainKey, contextKey, cancelHandoff])
  useEffect(() => {
    window.addEventListener('blur', cancelHandoff)
    return () => window.removeEventListener('blur', cancelHandoff)
  }, [cancelHandoff])
  useEffect(() => {
    if (selection && (selectionOpen || !deferPointerSelection))
      closeRef.current?.focus({ preventScroll: true })
  }, [selection, selectionOpen, deferPointerSelection])

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      cancelHandoff()
      if (cancelGestureRef.current?.()) {
        event.preventDefault()
        return
      }
      if (selection || hoverSlug) dismiss()
    }
    const outside = (event: PointerEvent) => {
      const scope =
        regionRef.current?.closest('.cp-retention-map') ?? regionRef.current
      if (
        selection &&
        event.target instanceof Node &&
        !scope?.contains(event.target)
      )
        dismiss()
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', outside, true)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', outside, true)
    }
  }, [selection, hoverSlug, dismiss, cancelHandoff])

  function select(index: number) {
    const row = rows[index]
    if (!row) return
    setActiveSlug(row.slug)
    setHoverSlug(row.slug)
    updateViewport(revealRow(viewport, full, row))
  }

  function pin(slugs: string[], clickDetail?: number, pointerType?: string) {
    if (clickDetail !== undefined && clickDetail !== 2)
      beforeClick.current = selection
    cancelHandoff()
    if (!slugs[0] || clickDetail === 2) return
    const slug = slugs[0]
    const next =
      selection?.slug === slug && slugs.length === 1
        ? null
        : { slug, candidates: slugs.length > 1 ? slugs : [] }
    setActiveSlug(slug)
    setHoverSlug(null)
    setSelection(next)
    if (deferPointerSelection && clickDetail && pointerType !== 'touch') {
      // Preserve the same native hit target for fast and slower browser
      // double-clicks. The mark/pin changes immediately; only the surface
      // handoff waits up to 1,000ms. Keyboard, touch and chooser are immediate.
      handoff.current = setTimeout(() => {
        handoff.current = null
        setSelectionOpen(!!next)
      }, 1000)
    } else setSelectionOpen(!!next)
  }
  function resetFromDoubleClick() {
    cancelHandoff()
    updateViewport(full)
    const previous = beforeClick.current
    const valid =
      previous && rows.some((row) => row.slug === previous.slug)
        ? {
            ...previous,
            candidates: previous.candidates.filter((slug) =>
              rows.some((row) => row.slug === slug),
            ),
          }
        : null
    setSelection(valid)
    setSelectionOpen(false)
  }
  function returnToMap(restoreFocus = false) {
    cancelHandoff()
    setSelectionOpen(false)
    if (restoreFocus) setFocusRequested((value) => value + 1)
  }
  function choose(slug: string) {
    cancelHandoff()
    setActiveSlug(slug)
    setSelection({ slug, candidates: [] })
    setSelectionOpen(true)
  }
  function hover(slug: string | null) {
    if (!selection) {
      setHoverSlug(slug)
      if (slug) setActiveSlug(slug)
    }
  }
  return {
    activeIndex,
    candidates,
    closeRef,
    detailsId,
    dismiss,
    full,
    hover,
    inspectionRef,
    onInspectorMounted,
    pin,
    pinned,
    preview,
    regionRef,
    resetFromDoubleClick,
    returnToMap,
    select,
    selection,
    selectionOpen,
    setSelectionOpen,
    summaryId,
    updateViewport,
    viewport,
    visibleCount,
    cancelGestureRef,
    cancelHandoff,
    choose,
    activeSlug: selection?.slug ?? hoverSlug,
  }
}

export type RetentionMapController = ReturnType<
  typeof useRetentionMapController
>

export function RetentionMapChart({
  rows,
  timeZone,
  view,
}: {
  rows: RetentionRow[]
  timeZone: string
  view: AnalyticsViews['retentionMap']
}) {
  const controller = useRetentionMapController({ rows, view })
  const {
    candidates,
    closeRef,
    detailsId,
    dismiss,
    full,
    pinned,
    preview,
    regionRef,
    summaryId,
    updateViewport,
    viewport,
    visibleCount,
  } = controller
  return (
    <div className="grid min-w-0 gap-3" ref={regionRef}>
      <div className="cp-retention-references">
        <span>
          {uiMessageParts(msgFSRSSchedulingTargetc2ecd8, {
            strong: <strong>{formatPercent(view.targetRetention)}</strong>,
          })}
        </span>
        <span>
          {uiMessageParts(msgDurabilityBenchmark, {
            strong: <strong>{uiMessage(msg7d)}</strong>,
          })}
        </span>
      </div>
      <p className="sr-only" id={summaryId}>
        {uiMessage(
          msgModelEstimatedRecallNowAndTotalModeledDurabilityFrome84a82,
        )}
      </p>
      <ul
        className="sr-only"
        aria-label={uiMessage(msgRetentionMapScopeAndControls)}
      >
        <li>
          {uiMessage(
            msgScopeActiveNonSuspendedReviewedProblemsWithEligibleCurrent,
          )}
        </li>
        <li>
          {uiMessage(msgTheWatchBandSpans10PercentagePointsBelowTarget275b66)}
        </li>
        <li>{uiMessage(msgUseArrowsHomeAndEndToInspectEveryFiltered)}</li>
        <li>{uiMessage(msgDragABoxToMagnifyShiftDragOrThefb262c)}</li>
        <li>{uiMessage(msgUseZoomButtonsForTheMapWheelAndPinch)}</li>
        <li>{uiMessage(msgDoubleClickResetsTheFullLandscapeEscapeCancelsA)}</li>
      </ul>
      <RetentionMapCanvas controller={controller} rows={rows} view={view} />
      <div className="cp-retention-view-controls">
        <p className="m-0 text-base text-muted-foreground">
          {uiMessageParts(msgInViewMatchingEligible, {
            count: formatCount(visibleCount),
            count2: formatCount(rows.length),
            count3: formatCount(view.totalEligible),
          })}
        </p>
        <RetentionMapControls
          full={full}
          viewport={viewport}
          onViewport={updateViewport}
        />
      </div>
      <p className="m-0 text-base text-muted-foreground">
        {uiMessage(msgDragABoxToMagnifyDoubleClickToReset)}
      </p>
      {candidates.length > 1 ? (
        <div
          aria-label={uiMessage(msgChooseANearbyMemory)}
          className="cp-retention-details"
          id={detailsId}
          role="dialog"
        >
          <div className="flex items-start justify-between gap-2">
            <strong>
              {uiMessageParts(msgMemoriesNearThisPoint, {
                count: formatCount(candidates.length),
              })}
            </strong>
            <Button
              aria-label={uiMessage(msgCloseNearbyMemories)}
              onClick={dismiss}
              ref={closeRef}
              size="sm"
              variant="ghost"
            >
              {uiMessage(msgClose)}
            </Button>
          </div>
          <div className="cp-retention-candidates">
            {candidates.map((row) => (
              <Button
                key={row.slug}
                onClick={() => controller.choose(row.slug)}
                variant="outline"
              >
                <span className="min-w-0 text-start">
                  <bdi>{row.title}</bdi>
                  <span className="block text-xs text-muted-foreground">
                    {uiMessageParts(msgTexte8a7b5, {
                      statusLabel: statusLabel(row.status),
                      percent: formatPercent(row.retrievability),
                      duration: formatDuration(row.targetDurationDays),
                    })}
                  </span>
                </span>
              </Button>
            ))}
          </div>
        </div>
      ) : pinned ? (
        <div
          aria-label={uiMessage(msgMemoryDetails, { title: pinned.title })}
          className="cp-retention-details"
          id={detailsId}
          role="dialog"
        >
          <div className="flex items-start justify-between gap-2">
            <a
              className="break-words font-semibold text-primary hover:underline"
              href={createLeetCodeProblemUrl(pinned.slug)}
              rel="noopener noreferrer"
              target="_blank"
            >
              <bdi>{pinned.title}</bdi>
            </a>
            <Button
              aria-label={uiMessage(msgCloseMemoryDetails, {
                title: pinned.title,
              })}
              onClick={dismiss}
              ref={closeRef}
              size="sm"
              variant="ghost"
            >
              {uiMessage(msgClose)}
            </Button>
          </div>
          <RetentionDetails row={pinned} timeZone={timeZone} />
        </div>
      ) : preview ? (
        <div aria-live="polite" className="cp-retention-preview" role="status">
          {uiMessageParts(
            msgEstimatedRecallDurabilityClickOrPressEnterForDetails,
            {
              strong: (
                <strong>
                  <bdi>{preview.title}</bdi>
                </strong>
              ),
              statusLabel: statusLabel(preview.status),
              percent: formatPercent(preview.retrievability),
              duration: formatDuration(preview.targetDurationDays),
            },
          )}
        </div>
      ) : null}
    </div>
  )
}

export function RetentionMapCanvas({
  controller,
  rows,
  view,
  height = 320,
}: {
  controller: RetentionMapController
  rows: RetentionRow[]
  view: AnalyticsViews['retentionMap']
  height?: number
}) {
  const [host, setHost] = useState<HTMLDivElement | null>(null)
  const {
    activeSlug,
    cancelGestureRef,
    cancelHandoff,
    detailsId,
    full,
    hover,
    inspectionRef,
    onInspectorMounted,
    pin,
    resetFromDoubleClick,
    select,
    selection,
    summaryId,
    updateViewport,
    viewport,
    activeIndex,
  } = controller
  return (
    <div className="cp-retention-plot-host" ref={setHost}>
      <p className="cp-retention-y-title">
        {uiMessage(msgEstimatedRecallNow313dd6)}
      </p>
      <ChartContainer
        accessibleName={uiMessage(msgRetentionMapChart)}
        aria-describedby={summaryId}
        aria-label={uiMessage(msgRetentionMapChart)}
        aria-roledescription={uiMessage(msgInteractiveScatterPlot)}
        className="aspect-auto min-h-0 [&_.recharts-responsive-container]:min-h-0!"
        style={{ height }}
        config={{}}
        initialDimension={{ width: 640, height }}
        role="region"
      >
        <ScatterChart
          accessibilityLayer={false}
          margin={{ left: 0, right: 12, top: 12, bottom: 12 }}
        >
          <CartesianGrid
            stroke="var(--color-border)"
            strokeOpacity={0.45}
            vertical={false}
          />
          <XAxis
            allowDataOverflow
            axisLine={false}
            dataKey="targetDurationDays"
            domain={viewport.duration}
            padding={{ left: 8, right: 8 }}
            scale="log"
            tickFormatter={formatDuration}
            tickLine={false}
            ticks={durationTicks(viewport.duration)}
            type="number"
          />
          <YAxis
            allowDataOverflow
            axisLine={false}
            dataKey="retrievability"
            domain={viewport.recall}
            padding={{ top: 8, bottom: 8 }}
            tickFormatter={formatPercent}
            tickLine={false}
            ticks={recallTicks(viewport.recall)}
            type="number"
            width="auto"
          />
          <RetentionPlot
            activeSlug={activeSlug}
            cancelGestureRef={cancelGestureRef}
            onCancelGesture={cancelHandoff}
            controlRef={inspectionRef}
            onControlMounted={onInspectorMounted}
            detailsId={detailsId}
            full={full}
            host={host}
            onHover={hover}
            onPin={pin}
            onReset={resetFromDoubleClick}
            onSelect={select}
            onViewport={updateViewport}
            pinned={!!selection}
            rows={rows}
            selectedIndex={activeIndex}
            summaryId={summaryId}
            target={view.targetRetention}
            viewport={viewport}
          />
        </ScatterChart>
      </ChartContainer>
      <p className="cp-retention-x-title">
        {uiMessage(msgMemoryDurabilityDaysLog)}
      </p>
    </div>
  )
}

interface PlotProps {
  activeSlug: string | null | undefined
  cancelGestureRef: RefObject<(() => boolean) | null>
  controlRef: RefObject<HTMLButtonElement | null>
  onControlMounted: (control: HTMLButtonElement | null) => void
  onCancelGesture: () => void
  detailsId: string
  full: RetentionViewport
  host: HTMLDivElement | null
  onHover: (slug: string | null) => void
  onPin: (slugs: string[], clickDetail?: number, pointerType?: string) => void
  onReset: () => void
  onSelect: (index: number) => void
  onViewport: (viewport: RetentionViewport) => void
  pinned: boolean
  rows: RetentionRow[]
  selectedIndex: number
  summaryId: string
  target: number
  viewport: RetentionViewport
}

function RetentionPlot({
  activeSlug,
  cancelGestureRef,
  controlRef,
  onControlMounted,
  onCancelGesture,
  detailsId,
  full,
  host,
  onHover,
  onPin,
  onReset,
  onSelect,
  onViewport,
  pinned,
  rows,
  selectedIndex,
  summaryId,
  target,
  viewport,
}: PlotProps) {
  const plot = usePlotArea()
  const xScale = useXAxisScale()
  const yScale = useYAxisScale()
  const inverseX = useXAxisInverseScale()
  const inverseY = useYAxisInverseScale()
  const clipId = useId()
  const lastPointerType = useRef('mouse')
  const captured = useRef(new Set<number>())
  const mountedControl = useCallback(
    (node: HTMLButtonElement | null) => {
      controlRef.current = node
      onControlMounted(node)
    },
    [controlRef, onControlMounted],
  )
  const [box, setBox] = useState<{ start: PlotPoint; end: PlotPoint } | null>(
    null,
  )
  const gesture = useRef<{
    mode: 'box' | 'pan'
    start: PlotPoint
    viewport: RetentionViewport
    moved: boolean
  } | null>(null)
  const touchStarts = useRef(new Map<number, PlotPoint>())
  const suppressClick = useRef(false)
  const pointerFocusRef = useRef(false)
  const cancel = useCallback(() => {
    onCancelGesture()
    const wasActive = gesture.current !== null
    gesture.current = null
    touchStarts.current.clear()
    for (const pointerId of captured.current) {
      if (controlRef.current?.hasPointerCapture?.(pointerId))
        controlRef.current.releasePointerCapture?.(pointerId)
    }
    captured.current.clear()
    pointerFocusRef.current = false
    setBox(null)
    if (wasActive) suppressClick.current = true
    return wasActive
  }, [controlRef, onCancelGesture])

  useEffect(() => {
    cancelGestureRef.current = cancel
    window.addEventListener('blur', cancel)
    return () => {
      cancel()
      cancelGestureRef.current = null
      window.removeEventListener('blur', cancel)
    }
  }, [cancel, cancelGestureRef])

  useEffect(() => {
    if (!host) return
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => cancel())
    observer?.observe(host)
    window.addEventListener('resize', cancel)
    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', cancel)
    }
  }, [host, cancel])

  if (!plot || !xScale || !yScale || !inverseX || !inverseY) return null
  const dataWidth = Math.abs(
    (xScale(viewport.duration[1]) ?? plot.x + plot.width) -
      (xScale(viewport.duration[0]) ?? plot.x),
  )
  const dataHeight = Math.abs(
    (yScale(viewport.recall[1]) ?? plot.y) -
      (yScale(viewport.recall[0]) ?? plot.y + plot.height),
  )
  const points = rows
    .filter((row) => containsRow(viewport, row))
    .flatMap((row) => {
      const x = xScale(row.targetDurationDays),
        y = yScale(row.retrievability)
      return x === undefined || y === undefined ? [] : [{ row, x, y }]
    })
  const ordered = points.toSorted((a, b) => {
    const priority = (row: RetentionRow) =>
      row.slug === activeSlug
        ? 3
        : row.status === 'on-target'
          ? 0
          : row.status === 'watch'
            ? 1
            : 2
    return priority(a.row) - priority(b.row)
  })
  const pointAt = (clientX: number, clientY: number): PlotPoint => {
    const rect = controlRef.current?.getBoundingClientRect()
    return {
      x:
        plot.x +
        Math.max(
          0,
          Math.min(
            plot.width,
            ((clientX - (rect?.left ?? 0)) * plot.width) /
              (rect?.width || plot.width),
          ),
        ),
      y:
        plot.y +
        Math.max(
          0,
          Math.min(
            plot.height,
            ((clientY - (rect?.top ?? 0)) * plot.height) /
              (rect?.height || plot.height),
          ),
        ),
    }
  }
  const nearby = (point: PlotPoint) =>
    points
      .map((item) => ({
        ...item,
        distance: Math.hypot(item.x - point.x, item.y - point.y),
      }))
      .toSorted((a, b) => a.distance - b.distance || a.row.rank - b.row.rank)
  const clampY = (value: number) =>
    Math.max(plot.y, Math.min(plot.y + plot.height, yScale(value) ?? plot.y))
  const bands = [
    {
      lower: viewport.recall[0],
      upper: Math.min(viewport.recall[1], Math.max(0, target - 0.1)),
      status: 'needs-attention' as const,
    },
    {
      lower: Math.max(viewport.recall[0], Math.max(0, target - 0.1)),
      upper: Math.min(viewport.recall[1], target),
      status: 'watch' as const,
    },
    {
      lower: Math.max(viewport.recall[0], target),
      upper: viewport.recall[1],
      status: 'on-target' as const,
    },
  ]

  return (
    <>
      <defs>
        <clipPath id={clipId}>
          <rect height={plot.height} width={plot.width} x={plot.x} y={plot.y} />
        </clipPath>
      </defs>
      <g aria-hidden="true" clipPath={`url(#${clipId})`}>
        {bands
          .filter((band) => band.upper > band.lower)
          .map((band) => (
            <rect
              fill={statusColor(band.status)}
              fillOpacity={0.055}
              height={clampY(band.lower) - clampY(band.upper)}
              key={band.status}
              width={plot.width}
              x={plot.x}
              y={clampY(band.upper)}
            />
          ))}
        {target >= viewport.recall[0] && target <= viewport.recall[1] ? (
          <line
            stroke="var(--cp-analytics-target)"
            strokeDasharray="5 5"
            x1={plot.x}
            x2={plot.x + plot.width}
            y1={yScale(target)}
            y2={yScale(target)}
          />
        ) : null}
        {7 >= viewport.duration[0] && 7 <= viewport.duration[1] ? (
          <line
            stroke="var(--cp-analytics-target)"
            strokeDasharray="3 5"
            strokeOpacity={0.7}
            x1={xScale(7)}
            x2={xScale(7)}
            y1={plot.y}
            y2={plot.y + plot.height}
          />
        ) : null}
        {ordered.map(({ row, x, y }) => (
          <g
            data-retention-map-point={row.slug}
            data-status={row.status}
            key={row.slug}
            opacity={
              row.status === 'on-target' && row.slug !== activeSlug ? 0.5 : 1
            }
          >
            <PointMark row={row} x={x} y={y} />
            {row.slug === activeSlug ? (
              <circle
                cx={x}
                cy={y}
                fill="none"
                r={9}
                stroke="var(--color-foreground)"
                strokeWidth={1.5}
              />
            ) : null}
          </g>
        ))}
        {box ? (
          <rect
            fill="var(--color-primary)"
            fillOpacity={0.1}
            height={Math.abs(box.end.y - box.start.y)}
            stroke="var(--color-primary)"
            strokeDasharray="4 3"
            width={Math.abs(box.end.x - box.start.x)}
            x={Math.min(box.start.x, box.end.x)}
            y={Math.min(box.start.y, box.end.y)}
          />
        ) : null}
      </g>
      {host
        ? createPortal(
            <button
              aria-controls={detailsId}
              aria-describedby={summaryId}
              aria-expanded={pinned}
              aria-label={uiMessage(
                msgInspectRetentionMapArrowKeysHomeAndEndSelect,
              )}
              className="cp-retention-inspection"
              disabled={rows.length === 0}
              onBlur={cancel}
              onClick={(event) => {
                if (suppressClick.current) {
                  suppressClick.current = false
                  return
                }
                const items = nearby(
                  pointAt(event.clientX, event.clientY),
                ).filter((item) => item.distance <= 18)
                onPin(
                  items.map((item) => item.row.slug),
                  event.detail,
                  lastPointerType.current,
                )
              }}
              onDoubleClick={(event) => {
                event.preventDefault()
                cancel()
                suppressClick.current = false
                onReset()
              }}
              onFocus={() => {
                if (!pointerFocusRef.current) onSelect(selectedIndex)
              }}
              onKeyDown={(event) => {
                let index = selectedIndex
                if (event.key === 'ArrowRight' || event.key === 'ArrowDown')
                  index = Math.min(rows.length - 1, index + 1)
                else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
                  index = Math.max(0, index - 1)
                else if (event.key === 'Home') index = 0
                else if (event.key === 'End') index = rows.length - 1
                else if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  const row = rows[index]
                  if (row) onPin([row.slug])
                  return
                } else return
                event.preventDefault()
                onSelect(index)
              }}
              onLostPointerCapture={cancel}
              onPointerCancel={cancel}
              onPointerDown={(event) => {
                lastPointerType.current = event.pointerType
                if (event.pointerType === 'touch') {
                  // Observe only enough to suppress a trailing click after a
                  // page gesture. Never capture or cancel native touch input.
                  touchStarts.current.set(event.pointerId, {
                    x: event.clientX,
                    y: event.clientY,
                  })
                  suppressClick.current = touchStarts.current.size > 1
                  return
                }
                if (event.button !== 0) return
                onCancelGesture()
                pointerFocusRef.current = true
                captured.current.add(event.pointerId)
                const point = pointAt(event.clientX, event.clientY)
                suppressClick.current = false
                event.currentTarget.setPointerCapture?.(event.pointerId)
                gesture.current = {
                  mode: event.shiftKey ? 'pan' : 'box',
                  start: point,
                  viewport,
                  moved: false,
                }
                onHover(null)
              }}
              onPointerLeave={() => {
                if (!gesture.current) onHover(null)
              }}
              onPointerMove={(event) => {
                if (event.pointerType === 'touch') {
                  const start = touchStarts.current.get(event.pointerId)
                  if (
                    start &&
                    Math.hypot(
                      event.clientX - start.x,
                      event.clientY - start.y,
                    ) > 4
                  )
                    suppressClick.current = true
                  return
                }
                const point = pointAt(event.clientX, event.clientY),
                  current = gesture.current
                if (!current) {
                  onHover(nearby(point)[0]?.row.slug ?? null)
                  return
                }
                const dx = point.x - current.start.x,
                  dy = point.y - current.start.y
                current.moved ||= Math.hypot(dx, dy) > 4
                if (current.mode === 'box') {
                  if (current.moved)
                    setBox({ start: current.start, end: point })
                  return
                }
                if (!current.moved) return
                onViewport(
                  panViewport(
                    current.viewport,
                    full,
                    -dx / dataWidth,
                    dy / dataHeight,
                  ),
                )
              }}
              onPointerUp={(event) => {
                if (event.pointerType === 'touch') {
                  touchStarts.current.delete(event.pointerId)
                  return
                }
                const current = gesture.current
                if (!current) return
                const point = pointAt(event.clientX, event.clientY)
                if (current.mode === 'box' && current.moved) {
                  const fitted = boxViewport(
                    current.viewport,
                    full,
                    plot.width,
                    plot.height,
                    current.start,
                    point,
                    inverseX,
                    inverseY,
                  )
                  if (fitted) onViewport(fitted)
                }
                suppressClick.current = current.moved
                pointerFocusRef.current = false
                gesture.current = null
                setBox(null)
                captured.current.delete(event.pointerId)
                event.currentTarget.releasePointerCapture?.(event.pointerId)
              }}
              ref={mountedControl}
              style={{
                left: plot.x,
                top: plot.y + 24,
                width: plot.width,
                height: plot.height,
              }}
              type="button"
            >
              <span className="sr-only">{uiMessage(msgInspectQuestions)}</span>
            </button>,
            host,
          )
        : null}
    </>
  )
}

function PointMark({ row, x, y }: { row: RetentionRow; x: number; y: number }) {
  const fill = statusColor(row.status)
  return row.status === 'watch' ? (
    <polygon
      fill={fill}
      points={`${x},${y - 5} ${x + 5},${y} ${x},${y + 5} ${x - 5},${y}`}
    />
  ) : row.status === 'needs-attention' ? (
    <polygon
      fill={fill}
      points={`${x},${y - 6} ${x + 6},${y + 5} ${x - 6},${y + 5}`}
    />
  ) : (
    <circle cx={x} cy={y} fill={fill} r={4.5} />
  )
}

function RetentionDetails({
  row,
  timeZone,
}: {
  row: RetentionRow
  timeZone: string
}) {
  const details = [
    [uiMessage(msgStatus), statusLabel(row.status)],
    [uiMessage(msgEstimatedRecallNow), formatPercent(row.retrievability)],
    [uiMessage(msgModelEvidence), retentionModelProvenance(row)],
    [uiMessage(msgFSRSSchedulingTarget), formatPercent(row.targetRetention)],
    [uiMessage(msgTargetGap), formatGap(row.targetGap)],
    [uiMessage(msgMemoryDurability), formatDuration(row.targetDurationDays)],
    [uiMessage(msgLastReviewed), formatDate(row.lastReviewedAt, timeZone)],
    [uiMessage(msgDue), formatDate(row.dueAt, timeZone)],
    [
      uiMessage(msgDifficulty),
      displayNumber(row.difficulty, {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1,
      }),
    ],
    [uiMessage(msgLapses), formatCount(row.lapseCount)],
  ]
  return (
    <dl className="cp-retention-detail-values">
      {details.map(([label, value]) => (
        <div key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="m-0 tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  )
}
