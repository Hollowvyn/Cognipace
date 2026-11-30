import { message as uiMessage } from '@/lib/i18n'
import { messageParts as uiMessageParts } from '@/lib/i18n/react'
import {
  msgArchivedSubmissions,
  msgCodeUnavailable,
  msgCompleteCapture,
  msgLoadMoreSubmissions,
  msgLoadingSubmissionHistory,
  msgLoadingSubmissions,
  msgMoreSubmissionsCouldNotBeLoaded,
  msgNoSubmissionsHaveBeenArchivedYetFutureCapturedResults,
  msgOpenCurrentArchive,
  msgPartialCapture,
  msgRefreshHistory,
  msgRetryHistory,
  msgRetryLoadingMore,
  msgSubmissionHistoryCouldNotBeLoaded,
  msgText092dbf,
  msgTheProblemArchiveChanged,
  msgWaitingForTheProblemArchive,
} from '@/lib/i18n/messages'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'
import type { NotesScope, SubmissionRecord } from '../domain/notes-records'
import {
  formatSubmissionDate,
  formatSubmissionStatus,
} from '../domain/submission-display'
import { useSubmissionHistory } from '../hooks/use-submission-history'
import { SubmissionDetail } from './submission-detail'
import { SubmissionIdentityReview } from './submission-identity-review'

const captureLabels: Record<SubmissionRecord['completeness'], string> = {
  complete: uiMessage(msgCompleteCapture),
  partial: uiMessage(msgPartialCapture),
  missing: uiMessage(msgCodeUnavailable),
}

export function SubmissionHistory({
  problemSlug,
  scope,
  submissionId,
  enabled,
  onSelect,
  onRetryScope,
  onRefreshScope,
  archiveReset = false,
}: {
  problemSlug: string
  scope: NotesScope | null
  submissionId: string | null
  enabled: boolean
  onSelect: (id: string) => void
  onRetryScope?: (() => void) | undefined
  onRefreshScope?: (() => void) | undefined
  archiveReset?: boolean
}) {
  const history = useSubmissionHistory({ problemSlug, scope, enabled })
  return (
    <div hidden={!enabled}>
      <div className="grid min-w-0 gap-4">
        <SubmissionIdentityReview
          problemSlug={problemSlug}
          scope={scope}
          enabled={enabled}
          onResolved={onSelect}
        />
        <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(15rem,0.8fr)_minmax(0,1.4fr)]">
          <section
            aria-label={uiMessage(msgArchivedSubmissions)}
            className="grid min-w-0 content-start gap-3 rounded-lg border border-border p-3 sm:p-4"
          >
            <h2 className="font-semibold">
              {uiMessage(msgArchivedSubmissions)}
            </h2>
            {history.status === 'unavailable' ? (
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-base text-muted-foreground">
                <span>
                  {archiveReset
                    ? uiMessage(msgTheProblemArchiveChanged)
                    : onRetryScope
                      ? uiMessage(msgSubmissionHistoryCouldNotBeLoaded)
                      : uiMessage(msgWaitingForTheProblemArchive)}
                </span>
                {onRetryScope ? (
                  <Button size="sm" variant="outline" onClick={onRetryScope}>
                    {archiveReset
                      ? uiMessage(msgOpenCurrentArchive)
                      : uiMessage(msgRetryHistory)}
                  </Button>
                ) : null}
              </div>
            ) : null}
            {history.status === 'loading' && enabled ? (
              <p role="status" className="text-base">
                {uiMessage(msgLoadingSubmissionHistory)}
              </p>
            ) : null}
            {history.status === 'error' ? (
              <div
                role="alert"
                className="flex min-w-0 flex-wrap items-center gap-2 text-base"
              >
                <span>{uiMessage(msgSubmissionHistoryCouldNotBeLoaded)}</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void history.reload()}
                >
                  {uiMessage(msgRetryHistory)}
                </Button>
              </div>
            ) : null}
            {history.status === 'stale-scope' ? (
              <div
                role="alert"
                className="flex flex-wrap items-center gap-2 text-base"
              >
                <span>{uiMessage(msgTheProblemArchiveChanged)}</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onRefreshScope ?? (() => void history.reload())}
                >
                  {uiMessage(msgRefreshHistory)}
                </Button>
              </div>
            ) : null}
            {history.status === 'ready' && history.items.length === 0 ? (
              <p className="text-base text-muted-foreground">
                {uiMessage(
                  msgNoSubmissionsHaveBeenArchivedYetFutureCapturedResults,
                )}
              </p>
            ) : null}
            {history.items.length ? (
              <ol className="grid min-w-0 gap-2">
                {history.items.map((submission) => (
                  <li key={submission.id} className="min-w-0">
                    <button
                      type="button"
                      aria-current={submissionId === submission.id || undefined}
                      className={cn(
                        'grid w-full min-w-0 gap-1 break-words rounded-md border border-border p-2 text-start text-base hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        submissionId === submission.id &&
                          'border-primary bg-muted',
                      )}
                      onClick={() => onSelect(submission.id)}
                    >
                      <span className="font-medium">
                        {submission.statusText ||
                          formatSubmissionStatus(submission.status)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {uiMessageParts(msgText092dbf, {
                          time: (
                            <time dateTime={submission.submittedAt}>
                              {formatSubmissionDate(submission.submittedAt)}
                            </time>
                          ),
                          value: submission.language
                            ? ` · ${submission.language}`
                            : null,
                          value2: captureLabels[submission.completeness],
                        })}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : null}
            {history.hasMore || history.pageError ? (
              <div className="grid gap-2">
                {history.pageError ? (
                  <p role="alert" className="text-base">
                    {uiMessage(msgMoreSubmissionsCouldNotBeLoaded)}
                  </p>
                ) : null}
                <div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={history.fetching}
                    onClick={() => void history.loadMore()}
                  >
                    {history.loadingMore
                      ? uiMessage(msgLoadingSubmissions)
                      : history.pageError
                        ? uiMessage(msgRetryLoadingMore)
                        : uiMessage(msgLoadMoreSubmissions)}
                  </Button>
                </div>
              </div>
            ) : null}
          </section>
          <SubmissionDetail
            problemSlug={problemSlug}
            scope={scope}
            submissionId={submissionId}
            enabled={enabled}
            onRefreshScope={onRefreshScope}
          />
        </div>
      </div>
    </div>
  )
}
