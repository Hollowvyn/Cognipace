import { msgProblemsMatchingFilters } from '@/lib/i18n/quantity-messages'
import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msg0ProblemsAreTracked,
  msg0ProblemsMatchTheseFilters,
  msgFailedToLoadTheLibrary,
  msgLibraryResults,
  msgLoadingLibrary,
  msgNoProblemsAreTrackedYet,
  msgNoProblemsMatchTheseFilters,
  msgRetry49ce3f,
} from '@/lib/i18n/messages'
import {
  useProblemDataConfirmation,
  type ProblemDataConfirmation,
} from '../problem-row/use-problem-data-confirmation'
import { RefreshCw } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'

import { Button } from '@/components/ui/button'
import { InlineStatus } from '@/components/ui/inline-status'
import { Surface } from '@/components/ui/surface'

import { useProblemLibrary } from '../../api/problems-api'
import type { SerializedProblem } from '../../api/problems-contracts'
import type { RenderProblemAction } from '../problem-row/problem-row-actions'
import { ProblemLibraryHeader } from './problem-library-header'
import {
  getFilteredOriginalRows,
  summarizeVisibleLibraryRows,
} from './problem-library-filtering'
import type { RenderSelectedRowsAction } from './problem-bulk-action-bar'
import { ProblemLibraryTable } from './problem-library-table'
import { ProblemLibraryToolbar } from './problem-library-toolbar'
import { useProblemLibraryTable } from './use-problem-library-table'

function ProblemLibraryScreenContent({
  confirmation,
  newProblemAction,
  renderEditProblemAction,
  renderViewProblemAction,
  renderSelectedRowsAction,
}: {
  confirmation: ProblemDataConfirmation
  newProblemAction: ReactNode
  renderEditProblemAction: (problem: SerializedProblem) => ReactNode
  renderViewProblemAction?: RenderProblemAction | undefined
  renderSelectedRowsAction?: RenderSelectedRowsAction | undefined
}) {
  const libraryQuery = useProblemLibrary({ surface: 'dashboard' })
  const library = libraryQuery.data
  const tableModel = useProblemLibraryTable(library?.rows ?? [])
  const table = tableModel.table
  const filteredRows = getFilteredOriginalRows(table.getFilteredRowModel().rows)
  const summary = library
    ? summarizeVisibleLibraryRows(library, filteredRows)
    : {
        totalCount: 0,
        filteredCount: 0,
        dueCount: 0,
        suspendedCount: 0,
      }
  const resultMessage = !library
    ? ''
    : library.rows.length === 0
      ? uiMessage(msg0ProblemsAreTracked)
      : summary.filteredCount === 0
        ? uiMessage(msg0ProblemsMatchTheseFilters)
        : uiMessage(msgProblemsMatchingFilters, {
            count: summary.filteredCount,
          })
  const [resultAnnouncement, setResultAnnouncement] = useState('')
  useEffect(() => {
    const timer = window.setTimeout(
      () => setResultAnnouncement(resultMessage),
      200,
    )
    return () => window.clearTimeout(timer)
  }, [resultMessage])

  if (libraryQuery.isPending) {
    return (
      <ProblemLibraryFrame>
        <Surface className="w-full">
          <InlineStatus>{uiMessage(msgLoadingLibrary)}</InlineStatus>
        </Surface>
      </ProblemLibraryFrame>
    )
  }

  if (libraryQuery.isError || !library) {
    return (
      <ProblemLibraryFrame>
        <Surface className="grid w-full gap-3">
          <InlineStatus role="alert" tone="danger">
            {uiMessage(msgFailedToLoadTheLibrary)}
          </InlineStatus>
          <div>
            <Button
              onClick={() => {
                void libraryQuery.refetch()
              }}
              size="sm"
              variant="outline"
            >
              {uiMessageParts(msgRetry49ce3f, {
                refreshCw: <RefreshCw aria-hidden="true" />,
              })}
            </Button>
          </div>
        </Surface>
      </ProblemLibraryFrame>
    )
  }

  return (
    <ProblemLibraryFrame>
      <Surface className="grid w-full grid-cols-[minmax(0,1fr)] overflow-visible p-0">
        <p
          aria-atomic="true"
          aria-label={uiMessage(msgLibraryResults)}
          aria-live="polite"
          className="sr-only"
          role="status"
        >
          {resultAnnouncement}
        </p>
        <ProblemLibraryHeader
          newProblemAction={newProblemAction}
          summary={summary}
        />
        {library.rows.length === 0 ? (
          <ProblemLibraryEmptyState />
        ) : (
          <>
            <ProblemLibraryToolbar
              filters={tableModel.filters}
              library={library}
              onChange={tableModel.setFilters}
            />
            {filteredRows.length === 0 ? (
              <ProblemLibraryNoResults />
            ) : (
              <ProblemLibraryTable
                options={library.options}
                confirmation={confirmation}
                renderEditProblemAction={renderEditProblemAction}
                renderViewProblemAction={renderViewProblemAction}
                renderSelectedRowsAction={renderSelectedRowsAction}
                table={table}
              />
            )}
          </>
        )}
      </Surface>
    </ProblemLibraryFrame>
  )
}

function ProblemLibraryFrame({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-w-0 gap-[var(--cp-surface-gap)]">{children}</div>
  )
}

function ProblemLibraryEmptyState() {
  return (
    <div className="border-t border-border px-4 py-5 md:px-5">
      <InlineStatus>{uiMessage(msgNoProblemsAreTrackedYet)}</InlineStatus>
    </div>
  )
}

function ProblemLibraryNoResults() {
  return (
    <div className="border-t border-border px-4 py-5 md:px-5">
      <p className="m-0">{uiMessage(msgNoProblemsMatchTheseFilters)}</p>
    </div>
  )
}

export function ProblemLibraryScreen(
  props: Omit<
    Parameters<typeof ProblemLibraryScreenContent>[0],
    'confirmation'
  >,
) {
  const confirmation = useProblemDataConfirmation()
  return (
    <>
      <ProblemLibraryScreenContent {...props} confirmation={confirmation} />
      {confirmation.dialog}
    </>
  )
}
