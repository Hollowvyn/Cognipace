import { message as uiMessage } from '@/lib/i18n'
import {
  msgCompany,
  msgDifficulty,
  msgEasy,
  msgHard,
  msgMain,
  msgMedium,
  msgNoCompany,
  msgNoTopic,
  msgNone,
  msgTopic,
  msgUnknown,
} from '@/lib/i18n/messages'
import type { ProblemLibraryRow } from '@/features/problems'

import type { TrackFormGroupState } from './use-track-form'

export type TrackFormGroupBy = 'none' | 'difficulty' | 'topic' | 'company'

export const trackFormGroupByOptions = [
  { label: uiMessage(msgNone), value: 'none' },
  { label: uiMessage(msgDifficulty), value: 'difficulty' },
  { label: uiMessage(msgTopic), value: 'topic' },
  { label: uiMessage(msgCompany), value: 'company' },
] as const satisfies ReadonlyArray<{
  label: string
  value: TrackFormGroupBy
}>

export interface TrackFormInitialDraft {
  id: string
  problemRows: readonly ProblemLibraryRow[]
  selectedCount: number
  source: 'library-selection'
}

export function createGroupsFromInitialDraftRows(
  problemRows: readonly ProblemLibraryRow[],
  groupBy: TrackFormGroupBy,
): TrackFormGroupState[] {
  if (groupBy === 'none') {
    return [
      {
        key: 'draft-group-1',
        problemSlugs: problemRows.map((row) => row.problem.slug),
        title: uiMessage(msgMain),
      },
    ]
  }

  if (groupBy === 'difficulty') {
    return createGroupsFromBuckets(problemRows, [
      { key: 'easy', title: uiMessage(msgEasy) },
      { key: 'medium', title: uiMessage(msgMedium) },
      { key: 'hard', title: uiMessage(msgHard) },
      { key: 'unknown', title: uiMessage(msgUnknown) },
    ])
  }

  const fallbackTitle =
    groupBy === 'topic' ? uiMessage(msgNoTopic) : uiMessage(msgNoCompany)

  return createGroupsFromRows(problemRows, (row) =>
    groupBy === 'topic'
      ? (row.topics[0]?.label ?? fallbackTitle)
      : (row.companies[0]?.label ?? fallbackTitle),
  )
}

function createGroupsFromBuckets(
  problemRows: readonly ProblemLibraryRow[],
  buckets: ReadonlyArray<{ key: string; title: string }>,
) {
  const problemSlugsByKey = new Map<string, string[]>(
    buckets.map((bucket) => [bucket.key, []]),
  )

  for (const row of problemRows) {
    const difficulty = problemSlugsByKey.has(row.problem.difficulty)
      ? row.problem.difficulty
      : 'unknown'
    problemSlugsByKey.get(difficulty)?.push(row.problem.slug)
  }

  return buckets
    .map((bucket) => ({
      problemSlugs: problemSlugsByKey.get(bucket.key) ?? [],
      title: bucket.title,
    }))
    .filter((group) => group.problemSlugs.length > 0)
    .map(addDraftGroupKey)
}

function createGroupsFromRows(
  problemRows: readonly ProblemLibraryRow[],
  getTitle: (row: ProblemLibraryRow) => string,
) {
  const problemSlugsByTitle = new Map<string, string[]>()

  for (const row of problemRows) {
    const title = getTitle(row)
    const problemSlugs = problemSlugsByTitle.get(title) ?? []
    problemSlugs.push(row.problem.slug)
    problemSlugsByTitle.set(title, problemSlugs)
  }

  return Array.from(problemSlugsByTitle, ([title, problemSlugs]) => ({
    problemSlugs,
    title,
  })).map(addDraftGroupKey)
}

function addDraftGroupKey(
  group: Pick<TrackFormGroupState, 'problemSlugs' | 'title'>,
  index: number,
): TrackFormGroupState {
  return {
    key: `draft-group-${index + 1}`,
    problemSlugs: group.problemSlugs,
    title: group.title,
  }
}
