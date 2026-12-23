import { displayEnumLabel } from '@/lib/i18n/enum-labels'
import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgDurabilityToEstimatedRecallTo,
  msgMapZoom,
  msgPanMap,
  msgPanMap88e847,
  msgResetView,
  msgRetentionMapViewport,
  msgText6a4e6e,
  msgTexta979ef,
  msgZoomIn,
  msgZoomOut,
} from '@/lib/i18n/messages'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { formatPercent } from './charts/chart-shared'
import {
  formatDuration,
  panViewport,
  zoomViewport,
  type RetentionViewport,
} from './retention-map-model'

export function RetentionMapControls({
  full,
  viewport,
  onViewport,
  compact = false,
}: {
  full: RetentionViewport
  viewport: RetentionViewport
  onViewport: (value: RetentionViewport) => void
  compact?: boolean
}) {
  const panActions = [
    ['left', -0.25, 0, ArrowLeft],
    ['right', 0.25, 0, ArrowRight],
    ['up', 0, 0.25, ArrowUp],
    ['down', 0, -0.25, ArrowDown],
  ] as const
  const variant = compact ? 'ghost' : 'outline'

  return (
    <div className="cp-retention-map-controls">
      <div
        className="cp-retention-zoom-actions"
        role="group"
        aria-label={uiMessage(msgMapZoom)}
      >
        <Button
          aria-label={uiMessage(msgZoomIn)}
          className="cp-analytics-card-control"
          onClick={() => onViewport(zoomViewport(viewport, full, 1.5))}
          size="sm"
          variant={variant}
        >
          {uiMessage(msgTexta979ef)}
        </Button>
        <Button
          aria-label={uiMessage(msgZoomOut)}
          className="cp-analytics-card-control"
          onClick={() => onViewport(zoomViewport(viewport, full, 1 / 1.5))}
          size="sm"
          variant={variant}
        >
          {uiMessage(msgText6a4e6e)}
        </Button>
        <Button
          className="cp-analytics-card-control"
          onClick={() => onViewport(full)}
          size="sm"
          variant={variant}
        >
          {uiMessage(msgResetView)}
        </Button>
      </div>
      <div
        className="cp-retention-pan-actions"
        role="group"
        aria-label={uiMessage(msgPanMap)}
      >
        {panActions.map(([direction, dx, dy, Icon]) => {
          const next = panViewport(viewport, full, dx, dy)
          const unchanged =
            next.duration.every(
              (value, index) =>
                Math.abs(value - viewport.duration[index]!) < 1e-10,
            ) &&
            next.recall.every(
              (value, index) =>
                Math.abs(value - viewport.recall[index]!) < 1e-10,
            )
          return (
            <Button
              aria-label={uiMessage(msgPanMap88e847, {
                direction: displayEnumLabel(direction),
              })}
              className="cp-analytics-card-control"
              disabled={unchanged}
              key={direction}
              onClick={() => onViewport(next)}
              size="sm"
              variant={variant}
            >
              <Icon aria-hidden="true" />
            </Button>
          )
        })}
      </div>
      <p
        className="sr-only"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        aria-label={uiMessage(msgRetentionMapViewport)}
      >
        {uiMessageParts(msgDurabilityToEstimatedRecallTo, {
          duration: formatDuration(viewport.duration[0]),
          duration2: formatDuration(viewport.duration[1]),
          percent: formatPercent(viewport.recall[0]),
          percent2: formatPercent(viewport.recall[1]),
        })}
      </p>
    </div>
  )
}
