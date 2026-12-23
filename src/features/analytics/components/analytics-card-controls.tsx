import { message as uiMessage } from '@/lib/i18n'
import {
  msgClose,
  msgNexta3270f,
  msgNextbc9819,
  msgOf5ba42a,
  msgPrevious,
  msgPreviousc841d9,
  msgText,
} from '@/lib/i18n/messages'

import { messageParts as uiMessageParts } from '@/lib/i18n/react'

import type { RefObject } from 'react'

import { Button } from '@/components/ui/button'

export interface AnalyticsCardControlsProps<Value extends string> {
  label: string
  value: Value
  options: readonly { value: Value; label: string; disabled?: boolean }[]
  onChange: (value: Value) => void
}

export function AnalyticsCardControls<Value extends string>({
  label,
  value,
  options,
  onChange,
}: AnalyticsCardControlsProps<Value>) {
  return (
    <div aria-label={label} className="cp-analytics-card-controls" role="group">
      {options.map((option) => (
        <Button
          aria-label={uiMessage(msgText, {
            label: label,
            label2: option.label,
          })}
          aria-pressed={option.value === value}
          className="cp-analytics-card-control"
          disabled={option.disabled}
          key={option.value}
          onClick={() => onChange(option.value)}
          size="sm"
          variant={option.value === value ? 'secondary' : 'ghost'}
        >
          {option.label}
        </Button>
      ))}
    </div>
  )
}

export function clampAnalyticsPage(
  page: number,
  rowCount: number,
  pageSize: number,
) {
  return Math.max(0, Math.min(page, Math.ceil(rowCount / pageSize) - 1))
}

export interface AnalyticsCardPagerProps {
  label: string
  page: number
  pageSize: number
  rowCount: number
  onPageChange: (page: number) => void
}

export function AnalyticsCardPager({
  label,
  page,
  pageSize,
  rowCount,
  onPageChange,
}: AnalyticsCardPagerProps) {
  const size = Math.max(1, Math.floor(pageSize))
  const currentPage = clampAnalyticsPage(page, rowCount, size)
  const start = rowCount === 0 ? 0 : currentPage * size + 1
  const end = Math.min(rowCount, (currentPage + 1) * size)
  return (
    <nav aria-label={label} className="cp-analytics-card-pager">
      <Button
        aria-label={uiMessage(msgPreviousc841d9, { label: label })}
        className="cp-analytics-card-control"
        disabled={currentPage === 0}
        onClick={() => onPageChange(currentPage - 1)}
        size="sm"
        variant="ghost"
      >
        {uiMessage(msgPrevious)}
      </Button>
      <span aria-live="polite">
        {uiMessageParts(msgOf5ba42a, {
          start: start,
          end: end,
          rowCount: rowCount,
        })}
      </span>
      <Button
        aria-label={uiMessage(msgNexta3270f, { label: label })}
        className="cp-analytics-card-control"
        disabled={end >= rowCount}
        onClick={() => onPageChange(currentPage + 1)}
        size="sm"
        variant="ghost"
      >
        {uiMessage(msgNextbc9819)}
      </Button>
    </nav>
  )
}

export interface AnalyticsCardCloseButtonProps {
  label: string
  onClose: () => void
  returnFocusRef: RefObject<HTMLElement | null>
}

export function AnalyticsCardCloseButton({
  label,
  onClose,
  returnFocusRef,
}: AnalyticsCardCloseButtonProps) {
  const close = () => {
    onClose()
    requestAnimationFrame(() => returnFocusRef.current?.focus())
  }
  return (
    <Button
      aria-label={label}
      className="cp-analytics-card-control"
      onClick={close}
      size="sm"
      variant="ghost"
    >
      {uiMessage(msgClose)}
    </Button>
  )
}
