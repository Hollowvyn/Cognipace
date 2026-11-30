import { msgAdditionCount } from '@/lib/i18n/quantity-messages'
import { displayNumber, message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgPlannedItemTitle,
  msgAddition,
  msgAlreadyPresent,
  msgCompaniesAdded,
  msgCompany,
  msgImportPreview,
  msgNoPlannedItems,
  msgPlannedItem,
  msgPlannedItems,
  msgProblemCompanyLinksAdded,
  msgProblemTopicLinksAdded,
  msgProblemsAdded,
  msgQuestion,
  msgQuestionCompanyLink,
  msgQuestionTopicLink,
  msgTextc731f2,
  msgTopic,
  msgTopicsAdded,
  msgTrack,
  msgTrackGroup,
  msgTrackGroupsAdded,
  msgTrackQuestionLink,
  msgTrackQuestionLinksAdded,
  msgTracksAdded,
} from '@/lib/i18n/messages'
import { useState } from 'react'

import type { ImportPreviewResponse } from '@/features/imports/api/import-runtime-contracts'

import { ImportDiagnostics } from './import-diagnostics'
import { ImportPagination } from './import-pagination'

const additionLabels = {
  problems: uiMessage(msgProblemsAdded),
  topics: uiMessage(msgTopicsAdded),
  companies: uiMessage(msgCompaniesAdded),
  problemTopics: uiMessage(msgProblemTopicLinksAdded),
  problemCompanies: uiMessage(msgProblemCompanyLinksAdded),
  tracks: uiMessage(msgTracksAdded),
  groups: uiMessage(msgTrackGroupsAdded),
  memberships: uiMessage(msgTrackQuestionLinksAdded),
} as const

const itemKindLabels = {
  problems: uiMessage(msgQuestion),
  topics: uiMessage(msgTopic),
  companies: uiMessage(msgCompany),
  problemTopics: uiMessage(msgQuestionTopicLink),
  problemCompanies: uiMessage(msgQuestionCompanyLink),
  tracks: uiMessage(msgTrack),
  groups: uiMessage(msgTrackGroup),
  memberships: uiMessage(msgTrackQuestionLink),
} as const

const pageSize = 25

interface ImportPreviewViewProps {
  preview: ImportPreviewResponse
  headingLevel: 3 | 4
}

export function ImportPreviewView({
  preview,
  headingLevel,
}: ImportPreviewViewProps) {
  const Heading = headingLevel === 3 ? 'h3' : 'h4'
  const [itemPageState, setItemPageState] = useState<{
    items: ImportPreviewResponse['items']
    page: number
  }>({ items: preview.items, page: 0 })
  const itemPage =
    itemPageState.items === preview.items ? itemPageState.page : 0
  const totalAdditions = Object.values(preview.additions).reduce(
    (total, count) => total + count,
    0,
  )
  const start = itemPage * pageSize
  const visibleItems = preview.items.slice(start, start + pageSize)

  return (
    <section
      aria-label={uiMessage(msgImportPreview)}
      className="grid min-w-0 gap-3 rounded-[var(--cp-radius-md)] border border-border bg-muted/40 p-3"
    >
      <Heading className="m-0 text-[length:var(--cp-copy-font-size)] font-bold">
        {uiMessage(msgImportPreview)}
      </Heading>

      <div className="grid gap-2">
        <p className="m-0 font-semibold tabular-nums">
          {uiMessage(msgAdditionCount, { count: totalAdditions })}
        </p>
        <dl className="m-0 grid grid-cols-1 gap-x-4 gap-y-1 text-[length:var(--cp-copy-font-size)] sm:grid-cols-2">
          {Object.entries(additionLabels).map(([key, label]) => (
            <div className="flex min-w-0 justify-between gap-3" key={key}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="m-0 shrink-0 font-semibold tabular-nums">
                {displayNumber(
                  preview.additions[key as keyof typeof preview.additions],
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>

      <details className="grid min-w-0 gap-2 border-t border-border pt-2">
        <summary className="cursor-pointer text-[length:var(--cp-copy-font-size)] font-semibold">
          {uiMessage(msgPlannedItems, { length: preview.items.length })}
        </summary>
        {preview.items.length > 0 ? (
          <>
            <ul className="m-0 grid list-none gap-2 p-0">
              {visibleItems.map((item, index) => (
                <li
                  className="grid min-w-0 gap-0.5 border-b border-border/70 pb-2 text-[length:var(--cp-copy-font-size)] last:border-b-0"
                  key={`${item.path}-${item.kind}-${item.identity}-${start + index}`}
                >
                  <span className="font-semibold">
                    <span>
                      {uiMessageParts(msgTextc731f2, {
                        value: itemKindLabels[item.kind],
                      })}
                    </span>{' '}
                    <span>{item.label}</span>
                  </span>
                  <span className="text-muted-foreground">
                    {item.action === 'add'
                      ? uiMessage(msgAddition)
                      : uiMessage(msgAlreadyPresent)}
                  </span>
                  <code className="break-all text-muted-foreground">
                    {item.identity}
                  </code>
                  <code className="break-all text-muted-foreground">
                    {item.path}
                  </code>
                </li>
              ))}
            </ul>
            <ImportPagination
              currentPage={itemPage}
              titleLabel={uiMessage(msgPlannedItemTitle)}
              label={uiMessage(msgPlannedItem)}
              onGoToPage={(page) =>
                setItemPageState({ items: preview.items, page })
              }
              total={preview.items.length}
            />
          </>
        ) : (
          <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
            {uiMessage(msgNoPlannedItems)}
          </p>
        )}
      </details>

      <ImportDiagnostics diagnostics={preview.diagnostics} />
    </section>
  )
}
