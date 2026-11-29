import { useInfiniteQuery } from '@tanstack/react-query'
import {
  listNotesSubmissionsViaRuntime,
  notesQueryKeys,
} from '../api/notes-api'
import {
  isStaleNotesRead,
  matchesNotesReadScope,
  staleNotesReadMessage,
  type NotesResult,
} from '../api/notes-contracts'
import type { NotesScope } from '../domain/notes-records'

type Page = NotesResult<'notes.listSubmissions'>
export type SubmissionHistoryItem = Page['items'][number]

export function useSubmissionHistory({
  problemSlug,
  scope,
  enabled,
}: {
  problemSlug: string
  scope: NotesScope | null
  enabled: boolean
}) {
  const query = useInfiniteQuery({
    queryKey: [
      ...notesQueryKeys.submissions('dashboard', problemSlug, 50),
      scope,
    ],
    enabled: enabled && scope !== null,
    initialPageParam: null as Page['nextCursor'],
    queryFn: async ({ pageParam }) => {
      if (!scope) throw new Error(staleNotesReadMessage)
      const page = await listNotesSubmissionsViaRuntime({
        surface: 'dashboard',
        problemSlug,
        limit: 50,
        expectedScope: scope,
        ...(pageParam ? { cursor: pageParam } : {}),
      })
      const cursor = page.nextCursor
      if (
        cursor &&
        (cursor.problemSlug !== problemSlug ||
          !matchesNotesReadScope(cursor.scope, scope))
      )
        throw new Error(staleNotesReadMessage)
      return page
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  })
  const stale = isStaleNotesRead(query.error)

  return {
    items: stale ? [] : (query.data?.pages.flatMap((page) => page.items) ?? []),
    status: !scope
      ? 'unavailable'
      : stale
        ? 'stale-scope'
        : query.data
          ? 'ready'
          : query.status === 'error'
            ? 'error'
            : 'loading',
    hasMore: !stale && query.hasNextPage,
    fetching: query.isFetching,
    loadingMore: query.isFetchingNextPage,
    pageError: !stale && query.isFetchNextPageError,
    reload: () => query.refetch(),
    loadMore: () => query.fetchNextPage({ cancelRefetch: false }),
  } as const
}
