import { displayNumber, message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgNextPage,
  msgOf,
  msgPreviousPage,
  msgRowsPerPage,
  msgRowsPerPageaf2f9c,
  msgRowsPerPagefcf9f3,
  msgTablePagination,
} from '@/lib/i18n/messages'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Table } from '@tanstack/react-table'

import { Button } from './button'

export function TablePagination<TData>({
  bulkActions,
  table,
  pageSizeOptions,
  label = uiMessage(msgTablePagination),
}: {
  bulkActions?: ReactNode
  table: Table<TData>
  pageSizeOptions?: readonly number[]
  label?: string
}) {
  const filteredCount = table.getFilteredRowModel().rows.length
  const { pageIndex, pageSize } = table.getState().pagination
  const firstRow = filteredCount === 0 ? 0 : pageIndex * pageSize + 1
  const lastRow = Math.min(filteredCount, (pageIndex + 1) * pageSize)

  if (filteredCount === 0) {
    return null
  }

  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-3 border-t border-border bg-card px-4 py-2 text-[length:var(--cp-copy-font-size)] text-muted-foreground md:px-5">
      <div className="min-w-0 flex-1">{bulkActions}</div>
      <nav
        aria-label={label}
        className="flex min-w-0 max-w-full flex-wrap items-center justify-end gap-3"
      >
        {pageSizeOptions ? (
          <label className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-2 [overflow-wrap:anywhere]">
            <span>{uiMessage(msgRowsPerPage)}</span>
            <select
              aria-label={uiMessage(msgRowsPerPageaf2f9c)}
              className="h-8 min-w-0 max-w-full rounded-[var(--cp-control-radius)] border border-border bg-background px-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
              onChange={(event) => {
                table.setPageSize(Number(event.target.value))
              }}
              value={pageSize}
            >
              {pageSizeOptions.map((option) => (
                <option key={option} value={option}>
                  {displayNumber(option)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <span>
            {uiMessageParts(msgRowsPerPagefcf9f3, { pageSize: pageSize })}
          </span>
        )}
        <span
          aria-atomic="true"
          aria-live="polite"
          className="min-w-[min(7rem,100%)] max-w-full text-end tabular-nums [overflow-wrap:anywhere]"
          role="status"
        >
          {uiMessageParts(msgOf, {
            firstRow: firstRow,
            lastRow: lastRow,
            filteredCount: filteredCount,
          })}
        </span>
        {table.getPageCount() > 1 ? (
          <div className="inline-flex min-w-0 max-w-full flex-wrap items-center gap-1">
            <Button
              aria-label={uiMessage(msgPreviousPage)}
              disabled={!table.getCanPreviousPage()}
              onClick={() => table.previousPage()}
              size="icon"
              variant="ghost"
            >
              <ChevronLeft aria-hidden="true" />
            </Button>
            <Button
              aria-label={uiMessage(msgNextPage)}
              disabled={!table.getCanNextPage()}
              onClick={() => table.nextPage()}
              size="icon"
              variant="ghost"
            >
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        ) : null}
      </nav>
    </div>
  )
}
