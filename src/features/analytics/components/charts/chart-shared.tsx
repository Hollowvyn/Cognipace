import { displayNumber, displayPercent, message as uiMessage } from '@/lib/i18n'
import {
  msgDashedLineCrossesAPeriodWithNoEligibleEvidence,
  msgNotEnoughDataForATrendYet,
} from '@/lib/i18n/messages'
export const DASHED_LINE_EVIDENCE_LABEL = uiMessage(
  msgDashedLineCrossesAPeriodWithNoEligibleEvidence,
)

export function ChartTrendNote({ pointCount }: { pointCount: number }) {
  return pointCount === 1 ? (
    <p className="m-0 text-[length:var(--cp-copy-font-size)] leading-snug text-muted-foreground">
      {uiMessage(msgNotEnoughDataForATrendYet)}
    </p>
  ) : null
}

export function formatCount(value: number): string {
  return displayNumber(value)
}

export function formatPercent(value: number | null | undefined): string {
  return value === null || value === undefined
    ? '—'
    : displayPercent(value, { maximumFractionDigits: 0 })
}

export function formatDays(value: number | null | undefined): string {
  return value === null || value === undefined
    ? '—'
    : displayNumber(value, {
        style: 'unit',
        unit: 'day',
        unitDisplay: 'narrow',
        minimumFractionDigits: value >= 10 ? 0 : 1,
        maximumFractionDigits: value >= 10 ? 0 : 1,
      })
}
