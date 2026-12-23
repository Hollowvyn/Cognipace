import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msg1StartWithATemplate,
  msgCombinedContent,
  msgCompanies,
  msgCompaniesAreLabelsLinkedToQuestionsNotTracks,
  msgDetailedQuestions,
  msgDownloadTheExampleThenAddYourTrackNameOrdered,
  msgDownloadTrackTemplate,
  msgHowImportingWorks,
  msgImportsAddMissingCatalogEntriesAndRelationshipsWhilePreserving,
  msgJSONSchema,
  msgMinimalQuestions,
  msgOptionalSectionsCanBeOmittedOrCombinedInThe,
  msgPackagedImportFiles,
  msgStartWithATemplate,
  msgTopics,
  msgTracks,
  msgUseStableQuestionSlugsOrLeetCodeURLsTopicAnd,
  msgVersion1AcceptsThePackagedJSONFormatAndSupported,
} from '@/lib/i18n/messages'
import { Download } from 'lucide-react'
import { useId } from 'react'
import { browser } from 'wxt/browser'

import { Button } from '@/components/ui/button'

const exampleFiles = [
  { label: uiMessage(msgMinimalQuestions), filename: 'minimal-problems.json' },
  {
    label: uiMessage(msgDetailedQuestions),
    filename: 'detailed-problems.json',
  },
  { label: uiMessage(msgCompanies), filename: 'companies.json' },
  { label: uiMessage(msgTopics), filename: 'topics.json' },
  { label: uiMessage(msgTracks), filename: 'track-only.json' },
  { label: uiMessage(msgCombinedContent), filename: 'combined.json' },
] as const

const schemaPath = '/import/cognipace-content-v1.schema.json'

export function ImportTemplates({
  variant = 'content',
}: {
  variant?: 'content' | 'tracks'
}) {
  const titleId = useId()
  if (variant === 'tracks') {
    return (
      <section
        aria-labelledby={titleId}
        className="grid gap-3 rounded-[var(--cp-control-radius)] border border-border bg-muted/30 p-4"
      >
        <h3
          className="m-0 text-[length:var(--cp-copy-font-size)] font-bold"
          id={titleId}
        >
          {uiMessage(msg1StartWithATemplate)}
        </h3>
        <p className="m-0 text-[length:var(--cp-copy-font-size)] text-muted-foreground">
          {uiMessage(msgDownloadTheExampleThenAddYourTrackNameOrdered)}
        </p>
        <div>
          <Button asChild size="sm" variant="outline">
            <a
              download="track-only.json"
              href={browser.runtime.getURL('/import/examples/track-only.json')}
            >
              {uiMessageParts(msgDownloadTrackTemplate, {
                download: <Download aria-hidden="true" />,
              })}
            </a>
          </Button>
        </div>
      </section>
    )
  }
  return (
    <section aria-labelledby={titleId} className="grid gap-2">
      <h4
        className="m-0 text-[length:var(--cp-copy-font-size)] font-semibold"
        id={titleId}
      >
        {uiMessage(msgStartWithATemplate)}
      </h4>
      <nav
        aria-label={uiMessage(msgPackagedImportFiles)}
        className="flex flex-wrap gap-x-3 gap-y-1"
      >
        {exampleFiles.map(({ filename, label }) => (
          <a
            className="text-[length:var(--cp-copy-font-size)] text-primary underline underline-offset-2 hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            download={filename}
            href={browser.runtime.getURL(`/import/examples/${filename}`)}
            key={filename}
          >
            {label}
          </a>
        ))}
        <a
          className="text-[length:var(--cp-copy-font-size)] text-primary underline underline-offset-2 hover:text-primary/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          download="cognipace-content-v1.schema.json"
          href={browser.runtime.getURL(schemaPath)}
        >
          {uiMessage(msgJSONSchema)}
        </a>
      </nav>
      <details className="text-[length:var(--cp-copy-font-size)]">
        <summary className="cursor-pointer font-semibold">
          {uiMessage(msgHowImportingWorks)}
        </summary>
        <ul className="m-0 grid gap-1 ps-5 pt-2 text-muted-foreground">
          <li>{uiMessage(msgUseStableQuestionSlugsOrLeetCodeURLsTopicAnd)}</li>
          <li>{uiMessage(msgOptionalSectionsCanBeOmittedOrCombinedInThe)}</li>
          <li>
            {uiMessage(
              msgImportsAddMissingCatalogEntriesAndRelationshipsWhilePreserving,
            )}
          </li>
          <li>
            {uiMessage(msgVersion1AcceptsThePackagedJSONFormatAndSupported)}
          </li>
          <li>{uiMessage(msgCompaniesAreLabelsLinkedToQuestionsNotTracks)}</li>
        </ul>
      </details>
    </section>
  )
}
