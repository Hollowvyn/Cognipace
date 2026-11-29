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
  complete: 'Complete capture',
  partial: 'Partial capture',
  missing: 'Code unavailable',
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
            aria-label="Archived submissions"
            className="grid min-w-0 content-start gap-3 rounded-lg border border-border p-3 sm:p-4"
          >
            <h2 className="font-semibold">Archived submissions</h2>
            {history.status === 'unavailable' ? (
              <div className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>
                  {archiveReset
                    ? 'The problem archive changed.'
                    : onRetryScope
                      ? 'Submission history could not be loaded.'
                      : 'Waiting for the problem archive…'}
                </span>
                {onRetryScope ? (
                  <Button size="sm" variant="outline" onClick={onRetryScope}>
                    {archiveReset ? 'Open current archive' : 'Retry history'}
                  </Button>
                ) : null}
              </div>
            ) : null}
            {history.status === 'loading' && enabled ? (
              <p role="status" className="text-sm">
                Loading submission history…
              </p>
            ) : null}
            {history.status === 'error' ? (
              <div
                role="alert"
                className="flex min-w-0 flex-wrap items-center gap-2 text-sm"
              >
                <span>Submission history could not be loaded.</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => void history.reload()}
                >
                  Retry history
                </Button>
              </div>
            ) : null}
            {history.status === 'stale-scope' ? (
              <div
                role="alert"
                className="flex flex-wrap items-center gap-2 text-sm"
              >
                <span>The problem archive changed.</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onRefreshScope ?? (() => void history.reload())}
                >
                  Refresh history
                </Button>
              </div>
            ) : null}
            {history.status === 'ready' && history.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No submissions have been archived yet. Future captured results
                for this problem will appear here.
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
                        'grid w-full min-w-0 gap-1 break-words rounded-md border border-border p-2 text-left text-sm hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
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
                        <time dateTime={submission.submittedAt}>
                          {formatSubmissionDate(submission.submittedAt)}
                        </time>
                        {submission.language
                          ? ` · ${submission.language}`
                          : null}
                        {' · '}
                        {captureLabels[submission.completeness]}
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            ) : null}
            {history.hasMore || history.pageError ? (
              <div className="grid gap-2">
                {history.pageError ? (
                  <p role="alert" className="text-sm">
                    More submissions could not be loaded.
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
                      ? 'Loading submissions…'
                      : history.pageError
                        ? 'Retry loading more'
                        : 'Load more submissions'}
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
