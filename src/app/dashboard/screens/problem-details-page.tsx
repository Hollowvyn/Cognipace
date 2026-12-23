import { displayDate, displayNumber, message as uiMessage } from '@/lib/i18n'
import {
  msgBackToLibrary,
  msgCouldNotLoadProblem,
  msgCouldNotLoadProblemDetails,
  msgDifficulty,
  msgEditMetadata,
  msgLastReviewed,
  msgLoadingProblemDetails,
  msgNever,
  msgPractice,
  msgPracticeDetailsAreUnavailable,
  msgProblemDetails,
  msgProblemNotFound,
  msgResetProblem,
  msgRetry,
  msgReviews,
  msgThisAddressDoesNotIdentifyALibraryProblem,
  msgThisProblemIsNoLongerInYourLibrary,
} from '@/lib/i18n/messages'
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
import { readPublicRuntimeErrorCode } from '@/platform/errors/public-runtime-error'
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
    <ProblemDetailsStatus title={uiMessage(msgProblemNotFound)}>
      {uiMessage(msgThisAddressDoesNotIdentifyALibraryProblem)}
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
      <ProblemDetailsStatus title={uiMessage(msgProblemDetails)}>
        <p role="status">{uiMessage(msgLoadingProblemDetails)}</p>
      </ProblemDetailsStatus>
    )
  }
  if (problem.isError) {
    const message = readErrorMessage(
      problem.error,
      uiMessage(msgCouldNotLoadProblemDetails),
    )
    if (readPublicRuntimeErrorCode(problem.error) === 'CP_PROBLEM_NOT_FOUND') {
      return (
        <ProblemDetailsStatus title={uiMessage(msgProblemNotFound)}>
          {uiMessage(msgThisProblemIsNoLongerInYourLibrary)}
        </ProblemDetailsStatus>
      )
    }
    return (
      <ProblemDetailsStatus title={uiMessage(msgCouldNotLoadProblem)}>
        <p role="alert">{message}</p>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void problem.refetch()}
        >
          {uiMessage(msgRetry)}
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
        <div className="text-base text-muted-foreground">{children}</div>
        <div>
          <Button asChild size="sm" variant="outline">
            <Link to={dashboardPaths.library}>
              {uiMessage(msgBackToLibrary)}
            </Link>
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
      <h2 className="text-base font-semibold">{uiMessage(msgPractice)}</h2>
      <dl className="flex flex-wrap gap-x-6 gap-y-3 text-base">
        <div>
          <dt className="text-muted-foreground">{uiMessage(msgDifficulty)}</dt>
          <dd>
            <ProblemDifficultyBadge difficulty={problem.difficulty} />
          </dd>
        </div>
        {practice.data ? (
          <>
            <div>
              <dt className="text-muted-foreground">{uiMessage(msgReviews)}</dt>
              <dd>{displayNumber(practice.data.reviewCount)}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">
                {uiMessage(msgLastReviewed)}
              </dt>
              <dd>
                {lastReviewed
                  ? displayDate(lastReviewed, { dateStyle: 'medium' })
                  : uiMessage(msgNever)}
              </dd>
            </div>
          </>
        ) : null}
      </dl>
      {practice.isError ? (
        <p className="text-base text-muted-foreground">
          {uiMessage(msgPracticeDetailsAreUnavailable)}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant="outline">
          <Link to={dashboardPaths.library}>{uiMessage(msgBackToLibrary)}</Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link
            to={dashboardPaths.problemEdit}
            params={{ problemSlug: problem.slug }}
          >
            {uiMessage(msgEditMetadata)}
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
          {uiMessage(msgResetProblem)}
        </Button>
      </div>
      {confirmation.dialog}
    </section>
  )
}
