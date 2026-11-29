import { Link } from '@tanstack/react-router'

import { Button } from '@/components/ui/button'
import { dashboardPaths } from '../navigation/route-manifest'

export function ProblemDetailsLink({
  problemSlug,
  title,
}: {
  problemSlug: string
  title: string
}) {
  const label = `View details for ${title}`
  return (
    <Button asChild size="sm" variant="ghost">
      {problemSlug === 'new' ? (
        <Link aria-label={label} to={dashboardPaths.problemDetailsNew}>
          View details
        </Link>
      ) : (
        <Link
          aria-label={label}
          params={{ problemSlug }}
          to={dashboardPaths.problemDetails}
        >
          View details
        </Link>
      )}
    </Button>
  )
}
