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
        aria-label="Map zoom"
      >
        <Button
          aria-label="Zoom in"
          className="cp-analytics-card-control"
          onClick={() => onViewport(zoomViewport(viewport, full, 1.5))}
          size="sm"
          variant={variant}
        >
          +
        </Button>
        <Button
          aria-label="Zoom out"
          className="cp-analytics-card-control"
          onClick={() => onViewport(zoomViewport(viewport, full, 1 / 1.5))}
          size="sm"
          variant={variant}
        >
          −
        </Button>
        <Button
          className="cp-analytics-card-control"
          onClick={() => onViewport(full)}
          size="sm"
          variant={variant}
        >
          Reset view
        </Button>
      </div>
      <div
        className="cp-retention-pan-actions"
        role="group"
        aria-label="Pan map"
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
              aria-label={`Pan map ${direction}`}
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
        aria-live="polite"
        aria-label="Retention map viewport"
      >
        Durability {formatDuration(viewport.duration[0])} to{' '}
        {formatDuration(viewport.duration[1])}; estimated recall{' '}
        {formatPercent(viewport.recall[0])} to{' '}
        {formatPercent(viewport.recall[1])}.
      </p>
    </div>
  )
}
