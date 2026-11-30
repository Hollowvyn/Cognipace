import { message as uiMessage } from '@/lib/i18n'
import { msgViewDetails, msgViewDetailsFor } from '@/lib/i18n/messages'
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
  const label = uiMessage(msgViewDetailsFor, { title: title })
  return (
    <Button asChild size="sm" variant="ghost">
      {problemSlug === 'new' ? (
        <Link aria-label={label} to={dashboardPaths.problemDetailsNew}>
          {uiMessage(msgViewDetails)}
        </Link>
      ) : (
        <Link
          aria-label={label}
          params={{ problemSlug }}
          to={dashboardPaths.problemDetails}
        >
          {uiMessage(msgViewDetails)}
        </Link>
      )}
    </Button>
  )
}
