import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import {
  DashboardPage,
  DashboardPageBody,
  DashboardPageHeader,
} from '@/app/dashboard/layout/dashboard-page'
import { dashboardPaths } from '@/app/dashboard/navigation/route-manifest'
import { Button } from '@/components/ui/button'
import { ProblemDetailsScreen } from '@/features/notes'
import { usePracticeDetails } from '@/features/practice'
import {
  ProblemDifficultyBadge,
  useProblemDataConfirmation,
  useProblemForEdit,
  type SerializedProblem,
} from '@/features/problems'
import { createLeetCodeProblemUrl } from '@/lib/leetcode'
import { dashboardProblemSlugSchema } from '@/platform/chrome/extension-pages'
import { readErrorMessage } from '@/utils/errors'

type ProblemDetailsSelection = {
  view: 'notes' | 'history'
  submissionId: string | undefined
}

export function ProblemDetailsPage() {
  const { problemSlug } = useParams({ from: dashboardPaths.problemDetails })
  const search = useSearch({ from: dashboardPaths.problemDetails })
  const slug = dashboardProblemSlugSchema.safeParse(problemSlug)
  return slug.success ? (
    <ProblemDetailsRoute problemSlug={slug.data} search={search} />
  ) : (
    <ProblemDetailsStatus title="Problem not found">
      This address does not identify a Library problem.
    </ProblemDetailsStatus>
  )
}

export function NewSlugProblemDetailsPage() {
  const search = useSearch({ from: dashboardPaths.problemDetailsNew })
  return <ProblemDetailsRoute problemSlug="new" search={search} />
}

function ProblemDetailsRoute({
  problemSlug,
  search,
}: {
  problemSlug: string
  search: ProblemDetailsSelection
}) {
  const navigate = useNavigate()
  const problem = useProblemForEdit({ surface: 'dashboard', problemSlug })

  if (problem.isPending) {
    return (
      <ProblemDetailsStatus title="Problem details">
        <p role="status">Loading problem details…</p>
      </ProblemDetailsStatus>
    )
  }
  if (problem.isError) {
    const message = readErrorMessage(
      problem.error,
      'Could not load problem details.',
    )
    if (message.includes(`Problem "${problemSlug}" was not found`)) {
      return (
        <ProblemDetailsStatus title="Problem not found">
          This problem is no longer in your Library.
        </ProblemDetailsStatus>
      )
    }
    return (
      <ProblemDetailsStatus title="Could not load problem">
        <p role="alert">{message}</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void problem.refetch()}
        >
          Retry
        </Button>
      </ProblemDetailsStatus>
    )
  }

  const data = problem.data.problem
  return (
    <DashboardPage className="mx-auto w-full max-w-[70rem]">
      <ProblemDetailsScreen
        problemSlug={data.slug}
        title={data.title}
        leetcodeUrl={createLeetCodeProblemUrl(data.slug)}
        view={search.view}
        submissionId={search.submissionId ?? null}
        onNavigate={({ view, submissionId }) => {
          const next = { view, submissionId }
          if (problemSlug === 'new') {
            void navigate({
              to: dashboardPaths.problemDetailsNew,
              search: next,
            })
          } else {
            void navigate({
              to: dashboardPaths.problemDetails,
              params: { problemSlug },
              search: next,
            })
          }
        }}
        secondary={<ProblemDetailsPractice problem={data} />}
      />
    </DashboardPage>
  )
}

function ProblemDetailsStatus({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <DashboardPage className="mx-auto w-full max-w-[70rem]">
      <DashboardPageHeader title={title} />
      <DashboardPageBody>
        <div className="text-sm text-muted-foreground">{children}</div>
        <div>
          <Button asChild size="sm" variant="outline">
            <Link to={dashboardPaths.library}>Back to Library</Link>
          </Button>
        </div>
      </DashboardPageBody>
    </DashboardPage>
  )
}

function ProblemDetailsPractice({ problem }: { problem: SerializedProblem }) {
  const practice = usePracticeDetails({
    surface: 'dashboard',
    problemSlug: problem.slug,
  })
  const confirmation = useProblemDataConfirmation()
  const lastReviewed = practice.data?.lastReviewedAt
  return (
    <section className="grid gap-3 rounded-[var(--cp-radius-md)] border border-border bg-card p-4">
      <h2 className="text-base font-semibold">Practice</h2>
      <dl className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
        <div>
          <dt className="text-muted-foreground">Difficulty</dt>
          <dd>
            <ProblemDifficultyBadge difficulty={problem.difficulty} />
          </dd>
        </div>
        {practice.data ? (
          <>
            <div>
              <dt className="text-muted-foreground">Reviews</dt>
              <dd>{practice.data.reviewCount}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Last reviewed</dt>
              <dd>
                {lastReviewed
                  ? new Date(lastReviewed).toLocaleDateString(undefined, {
                      dateStyle: 'medium',
                    })
                  : 'Never'}
              </dd>
            </div>
          </>
        ) : null}
      </dl>
      {practice.isError ? (
        <p className="text-sm text-muted-foreground">
          Practice details are unavailable.
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant="outline">
          <Link to={dashboardPaths.library}>Back to Library</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link
            to={dashboardPaths.problemEdit}
            params={{ problemSlug: problem.slug }}
          >
            Edit metadata
          </Link>
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          disabled={confirmation.pending}
          onClick={() =>
            confirmation.begin({ kind: 'reset', problemSlugs: [problem.slug] })
          }
        >
          Reset problem
        </Button>
      </div>
      {confirmation.dialog}
    </section>
  )
}
