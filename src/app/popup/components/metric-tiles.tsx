import { message as uiMessage } from '@/lib/i18n'
import { msgPracticeMetrics } from '@/lib/i18n/messages'
import { Surface } from '@/components/ui/surface'
import type { PopupAppShellData } from '@/features/app-shell'

export function MetricTiles({
  metrics,
}: {
  metrics: PopupAppShellData['metrics']
}) {
  return (
    <section
      aria-label={uiMessage(msgPracticeMetrics)}
      data-cp-popup-metrics=""
      className="grid grid-cols-2 gap-[var(--cp-space-2)]"
    >
      {metrics.slice(0, 2).map((metric) => (
        <Surface
          className="row-span-2 grid grid-rows-subgrid [--cp-panel-padding:var(--cp-space-3)]"
          key={metric.label}
        >
          <dl className="contents">
            <dt className="m-0 text-[0.75rem] font-bold uppercase leading-snug text-muted-foreground">
              {metric.label}
            </dt>
            <dd className="m-0 mt-1.5 min-w-0 break-words text-[1.125rem] font-extrabold leading-snug text-foreground tabular-nums">
              {metric.value}
            </dd>
          </dl>
        </Surface>
      ))}
    </section>
  )
}
