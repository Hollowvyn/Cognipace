import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Pencil, Plus } from 'lucide-react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/ui/icon-button'
import { sendMessage } from '@/extension/runtime-client'
import type { SerializedProblem } from '@/features/problems'
import {
  createSerializedTrack,
  createSerializedTrackGroup,
  createTrackForEditResponse,
  createTrackProblemRow,
  createTrackWorkspaceResponse,
} from '@/testing/track-fixtures'
import { createQueryTestHarness } from '@/testing/query-test-harness'

import { tracksQueryKeys } from '../api/tracks-api'
import { OtherTracksAccordion } from './other-tracks-accordion'
import { TracksScreen } from './tracks-screen'

vi.mock('@/extension/runtime-client', () => ({
  sendMessage: vi.fn(),
}))

describe('TracksScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('keeps disclosure references valid in every collection state and exposes a track list', async () => {
    const user = userEvent.setup()
    mockWorkspaceAndTrackPreview()
    renderTracksScreen()
    await screen.findByRole('button', { name: 'Preview Grind 75' })
    const list = screen.getByRole('list', { name: 'Track collection' })
    expect(within(list).getAllByRole('listitem')).toHaveLength(2)
    function checkReferences() {
      for (const control of document.querySelectorAll('[aria-controls]')) {
        for (const id of control.getAttribute('aria-controls')!.split(/\s+/)) {
          expect(document.getElementById(id)).not.toBeNull()
        }
      }
      const ids = Array.from(
        document.querySelectorAll('[id]'),
        (element) => element.id,
      )
      expect(new Set(ids).size).toBe(ids.length)
    }
    checkReferences()
    await user.click(screen.getByRole('button', { name: 'Preview Grind 75' }))
    await screen.findByRole('region', { name: 'Grind 75 preview' })
    checkReferences()
    await user.click(screen.getByRole('button', { name: 'All tracks' }))
    checkReferences()
    await user.click(screen.getByRole('button', { name: 'All tracks' }))
    checkReferences()
  })

  it('renders the loading state', () => {
    vi.mocked(sendMessage).mockReturnValueOnce(new Promise(() => undefined))
    renderTracksScreen()

    expect(screen.getByText('Loading tracks…')).toBeVisible()
  })

  it('renders the error state with Retry', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage)
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(createTrackWorkspaceResponse())

    renderTracksScreen()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Failed to load tracks.',
    )

    await user.click(screen.getByRole('button', { name: 'Retry' }))

    expect(sendMessage).toHaveBeenCalledTimes(2)
  })

  it('renders the no tracks empty state', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(
      createTrackWorkspaceResponse({
        activeTrack: null,
        activeTrackGroups: [],
        activeTrackRows: [],
        tracks: [],
      }),
    )

    renderTracksScreen()

    expect(await screen.findByText('No tracks yet.')).toBeVisible()
    expect(screen.getByRole('link', { name: 'New Track' })).toHaveAttribute(
      'href',
      '#/tracks/new',
    )
  })

  it('renders all tracks expanded when no active track is selected', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(
      createTrackWorkspaceResponse({
        activeTrack: null,
        activeTrackGroups: [],
        activeTrackRows: [],
        tracks: [
          {
            track: createSerializedTrack({
              id: 'grind-75',
              slug: 'grind-75',
              title: 'Grind 75',
            }),
            progress: {
              completedCount: 10,
              totalCount: 75,
              percent: 13,
            },
          },
        ],
      }),
    )

    renderTracksScreen()

    expect(await screen.findByText('No active track selected.')).toBeVisible()
    expect(screen.getByRole('region', { name: 'All tracks' })).toBeVisible()
    expect(screen.getByText('All tracks')).toBeVisible()
    expect(screen.getByText('Grind 75')).toBeVisible()

    const allTracksActions = screen.getByLabelText('All tracks actions')

    expect(
      within(allTracksActions).getByRole('link', { name: 'New Track' }),
    ).toHaveAttribute('href', '#/tracks/new')
    expect(screen.getByRole('button', { name: 'All tracks' })).toBeEnabled()
  })

  it('renders the active workspace title, summaries, metrics, groups, and active rows', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(twoGroupWorkspace)
    renderTracksScreen()

    expect(
      await screen.findByRole('heading', { name: 'LeetCode 75', level: 2 }),
    ).toBeVisible()
    expect(screen.getAllByText('Core interview practice.')[0]).toBeVisible()
    const progressSummary = screen.getByLabelText('Track progress summary')
    expect(within(progressSummary).getByText('Progress')).toBeVisible()
    expect(within(progressSummary).getByText('1 of 3')).toBeVisible()
    expect(within(progressSummary).getByText('2 problems left')).toBeVisible()
    expect(within(progressSummary).getByLabelText('33% complete')).toBeVisible()
    expect(screen.queryByLabelText('Progress metric')).not.toBeInTheDocument()
    expect(
      screen.queryByLabelText('Track target summary'),
    ).not.toBeInTheDocument()
    const dueMetric = screen.getByLabelText('Reviews due metric')
    expect(within(dueMetric).getByText('Reviews Due')).toBeVisible()
    expect(within(dueMetric).queryByText('Due Reviews')).not.toBeInTheDocument()
    expect(dueMetric).toHaveTextContent('2')
    expect(screen.getByText('Next')).toBeVisible()
    expect(screen.getAllByRole('link', { name: 'Two Sum' })[0]).toHaveAttribute(
      'href',
      'https://leetcode.com/problems/two-sum/',
    )
    expect(
      screen.queryByRole('link', { name: 'Open Next' }),
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole('tab', {
        name: 'Arrays and Hashing, 1 of 2 completed',
      }),
    ).toHaveAttribute('aria-selected', 'true')
    expect(
      screen.getByRole('tab', {
        name: 'Dynamic Programming, 0 of 1 completed',
      }),
    ).toBeVisible()
    expect(screen.getByRole('tablist', { name: 'Track groups' })).toBeVisible()
    expect(getTrackProblemRow('Two Sum')).toBeVisible()
    expect(getTrackProblemRow('Binary Search')).toBeVisible()
    expect(queryTrackProblemRow('Maximum Subarray')).not.toBeInTheDocument()
  })

  it('renders track completion separately from review status', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(twoGroupWorkspace)
    renderTracksScreen()

    expect(
      await screen.findByRole('columnheader', { name: 'Completed' }),
    ).toBeVisible()
    expect(screen.getByRole('columnheader', { name: 'Review' })).toBeVisible()
    expect(screen.queryByRole('columnheader', { name: 'Track' })).toBeNull()
    expect(screen.queryByRole('columnheader', { name: 'Status' })).toBeNull()

    const incompleteBadge = within(getTrackProblemRow('Two Sum')).getByText(
      'No',
    )

    expect(incompleteBadge).toBeVisible()
    expect(incompleteBadge).toHaveAttribute('data-cp-track-completed', 'false')
    expect(incompleteBadge).toHaveAttribute('data-cp-tone', 'danger')
    expect(
      within(getTrackProblemRow('Two Sum')).getByText('Due today'),
    ).toBeVisible()
    const completedBadge = within(
      getTrackProblemRow('Binary Search'),
    ).getByText('Yes')

    expect(completedBadge).toBeVisible()
    expect(completedBadge).toHaveAttribute('data-cp-track-completed', 'true')
    expect(completedBadge).toHaveAttribute('data-cp-tone', 'success')
    expect(
      within(getTrackProblemRow('Binary Search')).getByText('Scheduled'),
    ).toBeVisible()
  })

  it('uses the shared New label for unstarted Track problem review badges', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce({
      ...twoGroupWorkspace,
      activeTrackRows: twoGroupWorkspace.activeTrackRows.map((row) =>
        row.problem.title === 'Binary Search'
          ? { ...row, status: 'not-started' as const }
          : row,
      ),
    })

    renderTracksScreen()

    await screen.findByRole('row', { name: /Binary Search/i })
    expect(
      within(getTrackProblemRow('Binary Search')).getByText('New'),
    ).toBeVisible()
  })

  it('keeps New Track reachable from the active workspace', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(twoGroupWorkspace)
    renderTracksScreen()

    expect(
      await screen.findByRole('heading', { name: 'LeetCode 75', level: 2 }),
    ).toBeVisible()
    const allTracksActions = screen.getByLabelText('All tracks actions')

    expect(
      within(allTracksActions).getByRole('link', { name: 'New Track' }),
    ).toHaveAttribute('href', '#/tracks/new')
    expect(screen.getByRole('button', { name: 'All tracks' })).toBeVisible()
  })

  it('formats target summary and catalog metadata without local timezone drift', async () => {
    const dueAt = '2026-06-15T00:00:00.000Z'
    const activeTrack = twoGroupWorkspace.activeTrack

    if (!activeTrack) {
      throw new Error('Expected active track fixture.')
    }

    vi.mocked(sendMessage).mockResolvedValueOnce({
      ...twoGroupWorkspace,
      generatedAt: '2026-06-01T12:00:00.000Z',
      activeTrack: {
        ...activeTrack,
        track: {
          ...activeTrack.track,
          dueAt,
        },
      },
      tracks: twoGroupWorkspace.tracks.map((row) =>
        row.track.id === 'grind-75'
          ? {
              ...row,
              track: {
                ...row.track,
                dueAt,
              },
            }
          : row,
      ),
    })
    renderTracksScreen()

    const targetSummary = await screen.findByLabelText('Track target summary')

    expect(within(targetSummary).getByText('Target')).toBeVisible()
    expect(within(targetSummary).getByText('Jun 15, 2026')).toBeVisible()
    expect(within(targetSummary).getByText('14 days left')).toBeVisible()
    expect(targetSummary).toHaveAttribute('data-cp-tone', 'success')
    expect(screen.queryByText('Due Jun 15, 2026')).not.toBeInTheDocument()

    expect(screen.getAllByText('Target Jun 15 · 14 days left')).toHaveLength(1)
  })

  it('labels the aggregate as reviews due instead of the track target date', async () => {
    const activeTrack = twoGroupWorkspace.activeTrack

    if (!activeTrack) {
      throw new Error('Expected active track fixture.')
    }

    vi.mocked(sendMessage).mockResolvedValueOnce({
      ...twoGroupWorkspace,
      generatedAt: '2026-06-01T12:00:00.000Z',
      dueCount: 0,
      activeTrack: {
        ...activeTrack,
        track: {
          ...activeTrack.track,
          dueAt: '2026-06-15T00:00:00.000Z',
        },
      },
    })
    renderTracksScreen()

    const dueMetric = await screen.findByLabelText('Reviews due metric')

    expect(within(dueMetric).getByText('Reviews Due')).toBeVisible()
    expect(within(dueMetric).queryByText('Due Reviews')).not.toBeInTheDocument()
    expect(dueMetric).toHaveTextContent('0')
    expect(
      within(dueMetric).queryByText('Jun 15, 2026'),
    ).not.toBeInTheDocument()
    expect(screen.getByLabelText('Track target summary')).toHaveTextContent(
      'Jun 15, 2026',
    )
  })

  it('marks overdue track targets without making the row an error state', async () => {
    const activeTrack = twoGroupWorkspace.activeTrack

    if (!activeTrack) {
      throw new Error('Expected active track fixture.')
    }

    vi.mocked(sendMessage).mockResolvedValueOnce({
      ...twoGroupWorkspace,
      generatedAt: '2026-06-01T12:00:00.000Z',
      activeTrack: {
        ...activeTrack,
        track: {
          ...activeTrack.track,
          dueAt: '2026-05-21T00:00:00.000Z',
        },
      },
      tracks: twoGroupWorkspace.tracks.map((row) => ({
        ...row,
        track: {
          ...row.track,
          dueAt: '2026-05-21T00:00:00.000Z',
        },
      })),
    })
    renderTracksScreen()

    const targetSummary = await screen.findByLabelText('Track target summary')

    expect(targetSummary).toHaveAttribute('data-cp-tone', 'danger')
    expect(within(targetSummary).getByText('Overdue')).toBeVisible()
    expect(within(targetSummary).getByText('11 days late')).toBeVisible()

    const overdueMetadata = screen.getAllByText(
      'Target May 21 · Overdue · 11 days late',
    )
    expect(overdueMetadata).toHaveLength(2)
    for (const metadata of overdueMetadata) {
      expect(metadata).toHaveAttribute('data-cp-tone', 'danger')
    }
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('renders active groups as a single horizontally scrollable tab row', async () => {
    const activeTrack = twoGroupWorkspace.activeTrack

    if (!activeTrack) {
      throw new Error('Expected active track fixture.')
    }

    vi.mocked(sendMessage).mockResolvedValueOnce({
      ...twoGroupWorkspace,
      activeTrackGroups: [
        createSerializedTrackGroup({
          id: 'leetcode-75:arrays-hashing',
          title: 'Arrays and Hashing',
          position: 1,
        }),
        createSerializedTrackGroup({
          id: 'leetcode-75:dynamic-programming',
          title: 'Dynamic Programming',
          position: 2,
        }),
        createSerializedTrackGroup({
          id: 'leetcode-75:graphs',
          title: 'Graphs',
          position: 3,
        }),
        createSerializedTrackGroup({
          id: 'leetcode-75:binary-search',
          title: 'Binary Search',
          position: 4,
        }),
      ],
    })
    renderTracksScreen()

    const tabList = await screen.findByRole('tablist', {
      name: 'Track groups',
    })
    const tabs = within(tabList).getAllByRole('tab')

    expect(tabs).toHaveLength(4)
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true')
    expect(tabs[0]).toHaveTextContent('1/2')
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false')
    expect(tabs[1]).toHaveTextContent('0/1')
  })

  it('reveals a restored active group later in the overflowing tab row', async () => {
    const { mock: scrollIntoView, restore: restoreScrollIntoView } =
      mockElementScrollIntoView(() => {
        expect(
          screen.getByRole('tablist', { name: 'Track groups' }),
        ).toHaveClass('px-9')
      })
    const restoreScrollMetrics = mockTrackGroupTabScrollMetrics({
      clientWidth: 320,
      scrollLeft: 0,
      scrollWidth: 960,
    })

    try {
      vi.mocked(sendMessage).mockResolvedValueOnce(
        createFourGroupWorkspace('leetcode-75:binary-search'),
      )
      renderTracksScreen()

      const activeTab = await screen.findByRole('tab', {
        name: /Binary Search/,
      })

      expect(scrollIntoView).toHaveBeenCalledWith({
        behavior: 'auto',
        block: 'nearest',
        inline: 'nearest',
      })
      expect(scrollIntoView.mock.instances[0]).toBe(activeTab)
      expect(activeTab).toHaveClass('scroll-mx-14')
    } finally {
      restoreScrollIntoView()
      restoreScrollMetrics.restore()
    }
  })

  it('reveals the locally selected group without mutating the session', async () => {
    const user = userEvent.setup()
    const { mock: scrollIntoView, restore: restoreScrollIntoView } =
      mockElementScrollIntoView()

    try {
      const initialWorkspace = createFourGroupWorkspace(
        'leetcode-75:arrays-hashing',
      )
      vi.mocked(sendMessage).mockResolvedValue(initialWorkspace)
      renderTracksScreen()

      await screen.findByRole('tab', {
        name: 'Arrays and Hashing, 1 of 2 completed',
      })
      scrollIntoView.mockClear()

      await user.click(
        screen.getByRole('tab', {
          name: 'Dynamic Programming, 0 of 1 completed',
        }),
      )

      await waitFor(() => {
        expect(
          screen.getByRole('tab', {
            name: 'Dynamic Programming, 0 of 1 completed',
          }),
        ).toHaveAttribute('aria-selected', 'true')
      })
      expect(scrollIntoView).toHaveBeenCalledWith({
        behavior: 'auto',
        block: 'nearest',
        inline: 'nearest',
      })
      expect(scrollIntoView.mock.instances[0]).toBe(
        screen.getByRole('tab', {
          name: 'Dynamic Programming, 0 of 1 completed',
        }),
      )
      expect(sendMessage).toHaveBeenCalledTimes(1)
    } finally {
      restoreScrollIntoView()
    }
  })

  it('shows group scroll indicators as the tab row scrolls', async () => {
    const restoreScrollMetrics = mockTrackGroupTabScrollMetrics({
      clientWidth: 320,
      scrollLeft: 0,
      scrollWidth: 960,
    })

    try {
      vi.mocked(sendMessage).mockResolvedValueOnce({
        ...twoGroupWorkspace,
        activeTrackGroups: [
          createSerializedTrackGroup({
            id: 'leetcode-75:arrays-hashing',
            title: 'Arrays and Hashing',
            position: 1,
          }),
          createSerializedTrackGroup({
            id: 'leetcode-75:dynamic-programming',
            title: 'Dynamic Programming',
            position: 2,
          }),
          createSerializedTrackGroup({
            id: 'leetcode-75:graphs',
            title: 'Graphs',
            position: 3,
          }),
          createSerializedTrackGroup({
            id: 'leetcode-75:binary-search',
            title: 'Binary Search',
            position: 4,
          }),
        ],
      })
      renderTracksScreen()

      const tabList = await screen.findByRole('tablist', {
        name: 'Track groups',
      })

      expect(
        await screen.findByRole('button', {
          name: 'Scroll track groups right',
        }),
      ).toBeVisible()
      expect(
        screen.queryByRole('button', {
          name: 'Scroll track groups left',
        }),
      ).not.toBeInTheDocument()

      restoreScrollMetrics.metrics.scrollLeft = 320
      fireEvent.scroll(tabList)

      expect(
        await screen.findByRole('button', {
          name: 'Scroll track groups left',
        }),
      ).toBeVisible()
      expect(
        screen.getByRole('button', {
          name: 'Scroll track groups right',
        }),
      ).toBeVisible()

      restoreScrollMetrics.metrics.scrollLeft = 640
      fireEvent.scroll(tabList)

      await waitFor(() => {
        expect(
          screen.queryByRole('button', {
            name: 'Scroll track groups right',
          }),
        ).not.toBeInTheDocument()
      })
      expect(
        screen.getByRole('button', {
          name: 'Scroll track groups left',
        }),
      ).toBeVisible()
    } finally {
      restoreScrollMetrics.restore()
    }
  })

  it('uses instant group-strip scrolling when reduced motion is requested', async () => {
    const user = userEvent.setup()
    const previousMatchMedia = Object.getOwnPropertyDescriptor(
      window,
      'matchMedia',
    )
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: vi.fn().mockReturnValue({ matches: true }),
    })
    const previousScrollBy = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      'scrollBy',
    )
    const scrollBy = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollBy', {
      configurable: true,
      value: scrollBy,
    })
    const metrics = mockTrackGroupTabScrollMetrics({
      clientWidth: 320,
      scrollLeft: 0,
      scrollWidth: 960,
    })
    try {
      vi.mocked(sendMessage).mockResolvedValueOnce(
        createFourGroupWorkspace('leetcode-75:arrays-hashing'),
      )
      renderTracksScreen()
      await user.click(
        await screen.findByRole('button', {
          name: 'Scroll track groups right',
        }),
      )
      expect(scrollBy).toHaveBeenCalledWith(
        expect.objectContaining({ behavior: 'instant' }),
      )
    } finally {
      metrics.restore()
      if (previousMatchMedia)
        Object.defineProperty(window, 'matchMedia', previousMatchMedia)
      else Reflect.deleteProperty(window, 'matchMedia')
      if (previousScrollBy)
        Object.defineProperty(
          HTMLElement.prototype,
          'scrollBy',
          previousScrollBy,
        )
      else Reflect.deleteProperty(HTMLElement.prototype, 'scrollBy')
    }
  })

  it('hides group tabs for a single-group track', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(createTrackWorkspaceResponse())
    renderTracksScreen()

    expect(await getTrackProblemRowAsync('Two Sum')).toBeVisible()
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
  })

  it('browses groups locally and reopens on the next question group', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockResolvedValue(twoGroupWorkspace)

    const view = renderTracksScreen()

    await user.click(
      await screen.findByRole('tab', {
        name: 'Dynamic Programming, 0 of 1 completed',
      }),
    )

    expect(getTrackProblemRow('Maximum Subarray')).toBeVisible()
    expect(queryTrackProblemRow('Two Sum')).toBeNull()
    expect(screen.getByText('Two Sum')).toBeVisible()
    expect(sendMessage).toHaveBeenCalledTimes(1)

    view.unmount()
    renderTracksScreen()

    expect(await getTrackProblemRowAsync('Two Sum')).toBeVisible()
    expect(
      screen.getByRole('tab', { name: /Arrays and Hashing/ }),
    ).toHaveAttribute('aria-selected', 'true')
  })

  it('preserves the initial browsing group when Next advances on refetch', async () => {
    let workspace = twoGroupWorkspace
    vi.mocked(sendMessage).mockImplementation(() => Promise.resolve(workspace))
    const { queryClient } = renderTracksScreen()
    expect(await getTrackProblemRowAsync('Two Sum')).toBeVisible()

    workspace = {
      ...twoGroupWorkspace,
      activeTrack: {
        ...twoGroupWorkspace.activeTrack!,
        activeGroup: twoGroupWorkspace.activeTrackGroups[1]!,
        nextProblem: twoGroupWorkspace.activeTrackRows[2]!.problem,
      },
    }
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: tracksQueryKeys.workspace(),
      })
    })
    expect(
      (await screen.findAllByRole('link', { name: 'Maximum Subarray' }))[0],
    ).toBeVisible()
    expect(
      screen.getByRole('tab', { name: /Arrays and Hashing/ }),
    ).toHaveAttribute('aria-selected', 'true')
    expect(getTrackProblemRow('Two Sum')).toBeVisible()
  })

  it.each(['fresh', 'invalidated'] as const)(
    'reopens on the new Next group using the same %s workspace cache',
    async (cacheState) => {
      let workspace = twoGroupWorkspace
      vi.mocked(sendMessage).mockImplementation(() =>
        Promise.resolve(workspace),
      )
      const harness = createQueryTestHarness()
      harness.queryClient.setQueryDefaults(tracksQueryKeys.workspace(), {
        staleTime: 30_000,
      })
      const view = renderTracksScreen(harness)
      expect(await getTrackProblemRowAsync('Two Sum')).toBeVisible()
      view.unmount()

      workspace = {
        ...twoGroupWorkspace,
        activeTrack: {
          ...twoGroupWorkspace.activeTrack!,
          activeGroup: twoGroupWorkspace.activeTrackGroups[1]!,
          nextProblem: twoGroupWorkspace.activeTrackRows[2]!.problem,
        },
      }
      if (cacheState === 'invalidated') {
        await act(async () => {
          await harness.queryClient.invalidateQueries({
            queryKey: tracksQueryKeys.workspace(),
          })
        })
      }

      renderTracksScreen(harness)

      await waitFor(() => {
        expect(
          screen.getByRole('tab', { name: /Dynamic Programming/ }),
        ).toHaveAttribute('aria-selected', 'true')
      })
      expect(getTrackProblemRow('Maximum Subarray')).toBeVisible()
      expect(queryTrackProblemRow('Two Sum')).toBeNull()
      expect(
        within(screen.getByLabelText('Next metric')).getByRole('link', {
          name: 'Maximum Subarray',
        }),
      ).toBeVisible()
    },
  )

  it('preserves browsing on refetch and falls back when that group is removed', async () => {
    const user = userEvent.setup()
    let workspace = twoGroupWorkspace
    vi.mocked(sendMessage).mockImplementation(() => Promise.resolve(workspace))
    const { queryClient } = renderTracksScreen()
    await user.click(
      await screen.findByRole('tab', { name: /Dynamic Programming/ }),
    )

    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: tracksQueryKeys.workspace(),
      })
    })
    expect(getTrackProblemRow('Maximum Subarray')).toBeVisible()
    expect(
      screen.getByRole('tab', { name: /Dynamic Programming/ }),
    ).toHaveAttribute('aria-selected', 'true')

    workspace = {
      ...twoGroupWorkspace,
      activeTrackGroups: twoGroupWorkspace.activeTrackGroups.slice(0, 1),
      activeTrackRows: twoGroupWorkspace.activeTrackRows.slice(0, 2),
    }
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: tracksQueryKeys.workspace(),
      })
    })
    expect(await getTrackProblemRowAsync('Two Sum')).toBeVisible()
    expect(queryTrackProblemRow('Maximum Subarray')).toBeNull()
  })

  it('preserves the fallback browsing group when Next advances after group removal', async () => {
    const user = userEvent.setup()
    const graphGroup = createSerializedTrackGroup({
      id: 'leetcode-75:graphs',
      title: 'Graphs',
      position: 3,
    })
    const graphRow = createTrackProblemRow({
      problem: twoGroupWorkspace.activeTrackRows[1]!.problem,
      membership: {
        trackId: 'leetcode-75',
        groupId: graphGroup.id,
        groupTitle: graphGroup.title,
        groupPosition: graphGroup.position,
        problemPosition: 1,
        completion: { status: 'incomplete', reviewAttemptId: null },
      },
    })
    let workspace = {
      ...twoGroupWorkspace,
      activeTrackGroups: [...twoGroupWorkspace.activeTrackGroups, graphGroup],
      activeTrackRows: [
        twoGroupWorkspace.activeTrackRows[0]!,
        twoGroupWorkspace.activeTrackRows[2]!,
        graphRow,
      ],
    }
    vi.mocked(sendMessage).mockImplementation(() => Promise.resolve(workspace))
    const { queryClient } = renderTracksScreen()
    await user.click(
      await screen.findByRole('tab', { name: /Dynamic Programming/ }),
    )
    expect(getTrackProblemRow('Maximum Subarray')).toBeVisible()

    workspace = {
      ...workspace,
      activeTrackGroups: [twoGroupWorkspace.activeTrackGroups[0]!, graphGroup],
      activeTrackRows: [twoGroupWorkspace.activeTrackRows[0]!, graphRow],
    }
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: tracksQueryKeys.workspace(),
      })
    })
    expect(await getTrackProblemRowAsync('Two Sum')).toBeVisible()
    expect(
      screen.getByRole('tab', { name: /Arrays and Hashing/ }),
    ).toHaveAttribute('aria-selected', 'true')

    workspace = {
      ...workspace,
      activeTrack: {
        ...workspace.activeTrack!,
        activeGroup: graphGroup,
        nextProblem: graphRow.problem,
      },
    }
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: tracksQueryKeys.workspace(),
      })
    })
    expect(
      await within(screen.getByLabelText('Next metric')).findByRole('link', {
        name: 'Binary Search',
      }),
    ).toBeVisible()
    expect(
      screen.getByRole('tab', { name: /Arrays and Hashing/ }),
    ).toHaveAttribute('aria-selected', 'true')
    expect(getTrackProblemRow('Two Sum')).toBeVisible()
    expect(queryTrackProblemRow('Binary Search')).toBeNull()
  })

  it('resets browsing when the active track changes and changes back', async () => {
    const user = userEvent.setup()
    let workspace = twoGroupWorkspace
    vi.mocked(sendMessage).mockImplementation(() => Promise.resolve(workspace))
    const { queryClient } = renderTracksScreen()
    await user.click(
      await screen.findByRole('tab', { name: /Dynamic Programming/ }),
    )
    expect(getTrackProblemRow('Maximum Subarray')).toBeVisible()

    const otherGroup = createSerializedTrackGroup({
      id: 'other:main',
      trackId: 'other',
    })
    workspace = createTrackWorkspaceResponse({
      activeTrack: {
        track: createSerializedTrack({
          id: 'other',
          slug: 'other',
          title: 'Other track',
        }),
        activeGroup: otherGroup,
        nextProblem: null,
        progress: { completedCount: 0, totalCount: 0, percent: 0 },
      },
      activeTrackGroups: [otherGroup],
      activeTrackRows: [],
    })
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: tracksQueryKeys.workspace(),
      })
    })
    expect(
      await screen.findByRole('heading', { name: 'Other track', level: 2 }),
    ).toBeVisible()
    workspace = twoGroupWorkspace
    await act(async () => {
      await queryClient.invalidateQueries({
        queryKey: tracksQueryKeys.workspace(),
      })
    })
    expect(await getTrackProblemRowAsync('Two Sum')).toBeVisible()
    expect(
      screen.getByRole('tab', { name: /Arrays and Hashing/ }),
    ).toHaveAttribute('aria-selected', 'true')
  })

  it('shows the complete collection by default and can collapse it', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockResolvedValueOnce(twoGroupWorkspace)
    renderTracksScreen()

    const collection = await screen.findByRole('region', { name: 'All tracks' })
    expect(
      within(collection).getByRole('heading', { name: 'All tracks' }),
    ).toBeVisible()
    expect(within(collection).getByText('2 tracks')).toBeVisible()
    expect(
      within(collection).getByText('Your complete study collection'),
    ).toBeVisible()
    const activeRow = within(collection).getByRole('article', {
      name: 'LeetCode 75',
    })
    expect(within(activeRow).getByText('Active')).toBeVisible()
    expect(
      within(activeRow).getByRole('link', { name: 'Edit Track' }),
    ).toHaveAttribute('href', '#/tracks/leetcode-75/edit')
    const otherRow = within(collection).getByRole('article', {
      name: 'Grind 75',
    })
    expect(
      within(otherRow).getByRole('button', { name: 'Set active: Grind 75' }),
    ).toHaveTextContent('Set active')
    expect(
      within(otherRow).getByRole('progressbar', {
        name: 'Grind 75 completion',
      }),
    ).toHaveAttribute('aria-valuenow', '13')
    const toggle = within(collection).getByRole('button', {
      name: 'All tracks',
    })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(
      screen.getByRole('button', { name: 'Hide all tracks' }),
    ).toHaveAttribute('aria-expanded', 'true')
    expect(
      document.getElementById(toggle.getAttribute('aria-controls') ?? ''),
    ).toContainElement(otherRow)
    await user.click(toggle)
    expect(screen.queryByText('Grind 75')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Show all tracks' }),
    ).toHaveAttribute('aria-expanded', 'false')
    await user.click(screen.getByRole('button', { name: 'All tracks' }))
    expect(screen.getByText('Grind 75')).toBeVisible()
  })

  it('reopens a collapsed collection when a track is added', async () => {
    const activeTrackRow = twoGroupWorkspace.tracks.find(
      (row) => row.track.id === 'leetcode-75',
    )

    if (!activeTrackRow) {
      throw new Error('Expected active track catalog row fixture.')
    }

    const initialTracks = [activeTrackRow]
    const addedTrack = {
      track: createSerializedTrack({
        id: 'fresh-track',
        slug: 'fresh-track',
        title: 'Fresh Track',
      }),
      progress: {
        completedCount: 0,
        totalCount: 0,
        percent: 0,
      },
    }

    const { rerender } = renderOtherTracksAccordion(initialTracks)
    await userEvent.click(screen.getByRole('button', { name: 'All tracks' }))

    expect(screen.queryByText('Fresh Track')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All tracks' })).toHaveAttribute(
      'aria-expanded',
      'false',
    )

    rerender(createOtherTracksAccordionElement([...initialTracks, addedTrack]))

    expect(screen.getByText('Fresh Track')).toBeVisible()
    expect(screen.getByRole('button', { name: 'All tracks' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it('does not toggle all tracks when New Track is clicked', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockResolvedValueOnce(twoGroupWorkspace)
    renderTracksScreen()

    const allTracksActions = await screen.findByLabelText('All tracks actions')

    await user.click(
      within(allTracksActions).getByRole('link', { name: 'New Track' }),
    )

    expect(screen.getByText('Grind 75')).toBeVisible()
    expect(screen.getByRole('button', { name: 'All tracks' })).toBeVisible()
  })

  it('allows heading and chevron collapse without an active track and keyboard reopening', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockResolvedValueOnce({
      ...twoGroupWorkspace,
      activeTrack: null,
      activeTrackGroups: [],
      activeTrackRows: [],
    })
    renderTracksScreen()

    expect(await screen.findByText('No active track selected.')).toBeVisible()
    expect(screen.getByText('Grind 75')).toBeVisible()

    await user.click(screen.getByText('All tracks'))

    expect(screen.queryByText('Grind 75')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'All tracks' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByText('Grind 75')).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'Hide all tracks' }))
    expect(screen.queryByText('Grind 75')).not.toBeInTheDocument()
    await user.keyboard(' ')
    expect(screen.getByText('Grind 75')).toBeVisible()
  })

  it('lazily previews ordered groups, questions, and topics without activating a track', async () => {
    const user = userEvent.setup()
    mockWorkspaceAndTrackPreview()
    renderTracksScreen()
    const toggle = await screen.findByRole('button', {
      name: 'Preview Grind 75',
    })
    const card = screen.getByRole('article', { name: 'Grind 75' })
    expect(within(card).queryByText('Preview')).not.toBeInTheDocument()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(sendMessage).not.toHaveBeenCalledWith(
      'tracks.getTrackForEdit',
      expect.anything(),
    )
    await user.click(toggle)
    expect(toggle).toHaveFocus()
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const preview = screen.getByRole('region', { name: 'Grind 75 preview' })
    expect(within(card).getByRole('region', { name: 'Grind 75 preview' })).toBe(
      preview,
    )
    expect(
      document.getElementById(toggle.getAttribute('aria-controls') ?? ''),
    ).toBe(preview)
    expect(await within(preview).findByText('Arrays and Hashing')).toBeVisible()
    expect(within(preview).getByText('Dynamic Programming')).toBeVisible()
    const arrays = within(preview).getByLabelText('Arrays and Hashing group')
    expect(
      within(arrays)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual([
      expect.stringContaining('Binary Search'),
      expect.stringContaining('Two Sum'),
    ])
    expect(within(arrays).getByText('Array')).toBeVisible()
    expect(within(arrays).getByText('Hash Table')).toBeVisible()
    const dp = within(preview).getByLabelText('Dynamic Programming group')
    expect(dp).not.toHaveAttribute('open')
    await user.click(within(dp).getByText('Dynamic Programming'))
    expect(within(dp).getByText('Maximum Subarray')).toBeVisible()
    expect(sendMessage).toHaveBeenCalledWith('tracks.getTrackForEdit', {
      surface: 'dashboard',
      trackId: 'grind-75',
    })
    expect(sendMessage).not.toHaveBeenCalledWith(
      'tracks.setActiveTrack',
      expect.anything(),
    )
    toggle.focus()
    await user.keyboard(' ')
    expect(
      screen.queryByRole('region', { name: 'Grind 75 preview' }),
    ).not.toBeInTheDocument()
    expect(toggle).toHaveFocus()
  })

  it('opens only one track preview at a time without activating it', async () => {
    const user = userEvent.setup()
    mockWorkspaceAndTrackPreview()
    renderTracksScreen()
    const grindToggle = await screen.findByRole('button', {
      name: 'Preview Grind 75',
    })
    const leetcodeToggle = screen.getByRole('button', {
      name: 'Preview LeetCode 75',
    })

    await user.click(grindToggle)
    expect(
      screen.getByRole('region', { name: 'Grind 75 preview' }),
    ).toBeVisible()
    await user.click(leetcodeToggle)
    expect(
      screen.queryByRole('region', { name: 'Grind 75 preview' }),
    ).not.toBeInTheDocument()
    expect(grindToggle).toHaveAttribute('aria-expanded', 'false')
    expect(leetcodeToggle).toHaveAttribute('aria-expanded', 'true')
    expect(leetcodeToggle).toHaveFocus()
    expect(
      screen.getByRole('region', { name: 'LeetCode 75 preview' }),
    ).toBeVisible()

    await user.keyboard(' ')
    expect(leetcodeToggle).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.queryByRole('region', { name: 'LeetCode 75 preview' }),
    ).not.toBeInTheDocument()
    expect(leetcodeToggle).toHaveFocus()
    expect(sendMessage).not.toHaveBeenCalledWith(
      'tracks.setActiveTrack',
      expect.anything(),
    )
  })

  it('closes a track preview when the collection collapses', async () => {
    const user = userEvent.setup()
    mockWorkspaceAndTrackPreview()
    renderTracksScreen()
    await user.click(
      await screen.findByRole('button', { name: 'Preview Grind 75' }),
    )
    expect(
      screen.getByRole('region', { name: 'Grind 75 preview' }),
    ).toBeVisible()
    await user.click(screen.getByRole('button', { name: 'All tracks' }))
    expect(
      screen.queryByRole('region', { name: 'Grind 75 preview' }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'All tracks' }))
    expect(
      screen.getByRole('button', { name: 'Preview Grind 75' }),
    ).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.queryByRole('region', { name: 'Grind 75 preview' }),
    ).not.toBeInTheDocument()
  })

  it('keeps every catalog action usable without toggling an open preview', async () => {
    const user = userEvent.setup()
    mockWorkspaceAndTrackPreview()
    renderTracksScreen()
    await user.click(
      await screen.findByRole('button', { name: 'Preview Grind 75' }),
    )
    const preview = screen.getByRole('region', { name: 'Grind 75 preview' })
    await within(preview).findByText('Arrays and Hashing')
    const actions = screen.getByLabelText('Grind 75 catalog actions')
    await user.click(
      within(actions).getByRole('button', { name: 'Set active: Grind 75' }),
    )
    expect(sendMessage).toHaveBeenCalledWith('tracks.setActiveTrack', {
      surface: 'dashboard',
      trackId: 'grind-75',
    })
    await user.click(within(actions).getByRole('link', { name: 'Edit Track' }))
    for (const name of ['Reset Progress', 'Delete Track']) {
      await user.click(within(actions).getByRole('button', { name }))
      const dialog = screen.getByRole('dialog')
      expect(preview).toBeInTheDocument()
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
      expect(preview).toBeVisible()
    }
    expect(
      screen.getByRole('button', { name: 'Preview Grind 75' }),
    ).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows preview read failures and retries without writing', async () => {
    const user = userEvent.setup()
    let previewReads = 0
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace')
        return Promise.resolve(twoGroupWorkspace)
      if (method === 'tracks.getTrackForEdit') {
        previewReads += 1
        return previewReads === 1
          ? Promise.reject(new Error('offline'))
          : Promise.resolve(trackPreview)
      }
      return Promise.resolve(null)
    })
    renderTracksScreen()
    await user.click(
      await screen.findByRole('button', { name: 'Preview Grind 75' }),
    )
    const preview = screen.getByRole('region', { name: 'Grind 75 preview' })
    expect(await within(preview).findByRole('alert')).toHaveTextContent(
      'Failed to load track preview.',
    )
    await user.click(
      within(preview).getByRole('button', { name: 'Retry preview' }),
    )
    expect(await within(preview).findByText('Arrays and Hashing')).toBeVisible()
    expect(previewReads).toBe(2)
    expect(sendMessage).not.toHaveBeenCalledWith(
      'tracks.updateTrack',
      expect.anything(),
    )
  })

  it('allows a loading preview to close without affecting collection controls', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace')
        return Promise.resolve(twoGroupWorkspace)
      return new Promise(() => undefined)
    })
    renderTracksScreen()
    const toggle = await screen.findByRole('button', {
      name: 'Preview Grind 75',
    })
    await user.click(toggle)
    expect(screen.getByText('Loading track preview…')).toBeVisible()
    await user.click(toggle)
    expect(screen.queryByText('Loading track preview…')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'All tracks' }))
    expect(screen.queryByText('Grind 75')).not.toBeInTheDocument()
  })

  it('previews empty groups and falls back to stored slugs for unavailable question metadata', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace')
        return Promise.resolve(twoGroupWorkspace)
      return Promise.resolve(
        createTrackForEditResponse({
          groups: [
            { title: 'Empty group', position: 1, problemSlugs: [] },
            {
              title: 'References',
              position: 2,
              problemSlugs: ['missing-question'],
            },
          ],
          problemRows: [],
        }),
      )
    })
    renderTracksScreen()
    await user.click(
      await screen.findByRole('button', { name: 'Preview Grind 75' }),
    )
    const preview = screen.getByRole('region', { name: 'Grind 75 preview' })
    expect(
      await within(preview).findByText('No problems in this group.'),
    ).toBeVisible()
    await user.click(within(preview).getByText('References'))
    expect(within(preview).getByText('missing-question')).toBeVisible()
  })

  it('keeps all tracks actions available when expanded', async () => {
    vi.mocked(sendMessage).mockResolvedValueOnce(twoGroupWorkspace)
    renderTracksScreen()

    await screen.findByText('All tracks')
    const activeRowActions = screen.getByLabelText(
      'LeetCode 75 catalog actions',
    )

    expect(
      within(activeRowActions).getByRole('button', { name: 'Reset Progress' }),
    ).toBeVisible()
    expect(
      within(activeRowActions).getByRole('button', { name: 'Delete Track' }),
    ).toBeVisible()
    expect(
      within(activeRowActions).queryByRole('button', {
        name: 'Set active: LeetCode 75',
      }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('Grind 75')).toBeVisible()
    expect(screen.getByText('10 of 75 completed')).toBeVisible()
    expect(screen.getByLabelText('Grind 75 progress: 10 of 75')).toBeVisible()
    expect(
      screen.getByRole('button', { name: 'Set active: Grind 75' }),
    ).toBeVisible()
    expect(
      queryTrackProblemRow('Container With Most Water'),
    ).not.toBeInTheDocument()
  })

  it('sets another track active without rendering inactive track tables', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(twoGroupWorkspace)
      }

      return Promise.resolve(null)
    })

    renderTracksScreen()

    await screen.findByRole('button', { name: 'All tracks' })
    await user.click(
      screen.getByRole('button', { name: 'Set active: Grind 75' }),
    )

    expect(sendMessage).toHaveBeenCalledWith('tracks.setActiveTrack', {
      surface: 'dashboard',
      trackId: 'grind-75',
    })
    expect(
      queryTrackProblemRow('Container With Most Water'),
    ).not.toBeInTheDocument()
  })

  it('clears the active track from the active workspace header', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(twoGroupWorkspace)
      }

      return Promise.resolve(null)
    })

    renderTracksScreen()

    await screen.findByRole('heading', { name: 'LeetCode 75', level: 2 })
    const clearActiveButton = within(
      screen.getByLabelText('LeetCode 75 track actions'),
    ).getByRole('button', { name: 'Clear Active' })
    const activeHeaderActions = screen.getByLabelText(
      'LeetCode 75 track actions',
    )

    expect(
      within(activeHeaderActions).getByRole('link', { name: 'Edit Track' }),
    ).toHaveAttribute('href', '#/tracks/leetcode-75/edit')
    expect(
      within(activeHeaderActions).getByRole('button', {
        name: 'Reset Progress',
      }),
    ).toBeVisible()
    expect(
      within(activeHeaderActions).getByRole('button', { name: 'Delete Track' }),
    ).toBeVisible()

    await user.click(clearActiveButton)

    expect(sendMessage).toHaveBeenCalledWith('tracks.clearActiveTrack', {
      surface: 'dashboard',
    })
  })

  it('renders universal management actions for inactive track rows', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(twoGroupWorkspace)
      }

      return Promise.resolve(null)
    })

    renderTracksScreen()

    await screen.findByRole('button', { name: 'All tracks' })

    const actions = screen.getByLabelText('Grind 75 catalog actions')

    const setActiveButton = within(actions).getByRole('button', {
      name: 'Set active: Grind 75',
    })
    const editLink = within(actions).getByRole('link', { name: 'Edit Track' })
    const resetButton = within(actions).getByRole('button', {
      name: 'Reset Progress',
    })
    const deleteButton = within(actions).getByRole('button', {
      name: 'Delete Track',
    })

    expect(setActiveButton).toBeVisible()
    expect(editLink).toHaveAttribute('href', '#/tracks/grind-75/edit')

    await user.click(resetButton)
    const resetDialog = screen.getByRole('dialog', {
      name: 'Reset track progress?',
    })
    await user.click(
      within(resetDialog).getByRole('button', { name: 'Reset Progress' }),
    )
    expect(sendMessage).toHaveBeenCalledWith('tracks.resetTrackProgress', {
      surface: 'dashboard',
      trackId: 'grind-75',
    })

    await user.click(deleteButton)
    const deleteDialog = screen.getByRole('dialog', { name: 'Delete track?' })
    await user.click(
      within(deleteDialog).getByRole('button', { name: 'Delete Track' }),
    )
    expect(sendMessage).toHaveBeenCalledWith('tracks.deleteTrack', {
      surface: 'dashboard',
      trackId: 'grind-75',
    })
  })

  it('uses local confirmation dialogs for Delete and Reset Progress', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(twoGroupWorkspace)
      }

      return Promise.resolve(null)
    })

    renderTracksScreen()

    await screen.findByRole('heading', { name: 'LeetCode 75', level: 2 })

    await user.click(
      within(screen.getByLabelText('LeetCode 75 track actions')).getByRole(
        'button',
        { name: 'Reset Progress' },
      ),
    )
    const resetDialog = screen.getByRole('dialog', {
      name: 'Reset track progress?',
    })
    expect(resetDialog).toBeVisible()
    await user.click(
      within(resetDialog).getByRole('button', { name: 'Reset Progress' }),
    )
    expect(sendMessage).toHaveBeenCalledWith('tracks.resetTrackProgress', {
      surface: 'dashboard',
      trackId: 'leetcode-75',
    })

    await user.click(
      within(screen.getByLabelText('LeetCode 75 track actions')).getByRole(
        'button',
        { name: 'Delete Track' },
      ),
    )
    const deleteDialog = screen.getByRole('dialog', { name: 'Delete track?' })
    expect(deleteDialog).toBeVisible()
    await user.click(
      within(deleteDialog).getByRole('button', { name: 'Delete Track' }),
    )
    expect(sendMessage).toHaveBeenCalledWith('tracks.deleteTrack', {
      surface: 'dashboard',
      trackId: 'leetcode-75',
    })
  })

  it('shows delete and reset rejection errors inside the confirmation dialog', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(twoGroupWorkspace)
      }

      if (method === 'tracks.resetTrackProgress') {
        return Promise.reject(new Error('Reset failed'))
      }

      if (method === 'tracks.deleteTrack') {
        return Promise.reject(new Error('Delete failed'))
      }

      return Promise.resolve(null)
    })

    renderTracksScreen()

    await screen.findByRole('heading', { name: 'LeetCode 75', level: 2 })

    await user.click(
      within(screen.getByLabelText('LeetCode 75 track actions')).getByRole(
        'button',
        { name: 'Reset Progress' },
      ),
    )
    const resetDialog = screen.getByRole('dialog', {
      name: 'Reset track progress?',
    })
    await user.click(
      within(resetDialog).getByRole('button', { name: 'Reset Progress' }),
    )
    expect(await within(resetDialog).findByRole('alert')).toHaveTextContent(
      'Reset failed',
    )
    await user.click(
      within(resetDialog).getByRole('button', { name: 'Cancel' }),
    )

    await user.click(
      within(screen.getByLabelText('LeetCode 75 track actions')).getByRole(
        'button',
        { name: 'Delete Track' },
      ),
    )
    const deleteDialog = screen.getByRole('dialog', { name: 'Delete track?' })
    await user.click(
      within(deleteDialog).getByRole('button', { name: 'Delete Track' }),
    )
    expect(await within(deleteDialog).findByRole('alert')).toHaveTextContent(
      'Delete failed',
    )
  })

  it('traps confirmation focus, closes with Escape, and restores focus', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(twoGroupWorkspace)
      }

      return Promise.resolve(null)
    })

    renderTracksScreen()

    await screen.findByRole('heading', { name: 'LeetCode 75', level: 2 })
    const resetButton = within(
      screen.getByLabelText('LeetCode 75 track actions'),
    ).getByRole('button', { name: 'Reset Progress' })

    await user.click(resetButton)
    const resetDialog = screen.getByRole('dialog', {
      name: 'Reset track progress?',
    })
    const cancelButton = within(resetDialog).getByRole('button', {
      name: 'Cancel',
    })
    const confirmButton = within(resetDialog).getByRole('button', {
      name: 'Reset Progress',
    })

    expect(cancelButton).toHaveFocus()

    await user.tab()
    expect(confirmButton).toHaveFocus()

    await user.tab()
    expect(cancelButton).toHaveFocus()

    await user.tab({ shift: true })
    expect(confirmButton).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(
      screen.queryByRole('dialog', { name: 'Reset track progress?' }),
    ).not.toBeInTheDocument()
    expect(resetButton).toHaveFocus()
  })

  it('closes confirmation when the backdrop is clicked', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(twoGroupWorkspace)
      }

      return Promise.resolve(null)
    })

    renderTracksScreen()

    await screen.findByRole('heading', { name: 'LeetCode 75', level: 2 })
    const resetButton = within(
      screen.getByLabelText('LeetCode 75 track actions'),
    ).getByRole('button', { name: 'Reset Progress' })

    await user.click(resetButton)

    const resetDialog = screen.getByRole('dialog', {
      name: 'Reset track progress?',
    })
    const backdrop = resetDialog.parentElement

    expect(backdrop).not.toBeNull()
    await user.click(backdrop as HTMLElement)

    expect(
      screen.queryByRole('dialog', { name: 'Reset track progress?' }),
    ).not.toBeInTheDocument()
    expect(resetButton).toHaveFocus()
  })

  it('keeps confirmation focus stable while an action is pending', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(twoGroupWorkspace)
      }

      if (method === 'tracks.resetTrackProgress') {
        return new Promise(() => undefined)
      }

      return Promise.resolve(null)
    })

    renderTracksScreen()

    await screen.findByRole('heading', { name: 'LeetCode 75', level: 2 })
    await user.click(
      within(screen.getByLabelText('LeetCode 75 track actions')).getByRole(
        'button',
        { name: 'Reset Progress' },
      ),
    )

    const resetDialog = screen.getByRole('dialog', {
      name: 'Reset track progress?',
    })
    await user.click(
      within(resetDialog).getByRole('button', { name: 'Reset Progress' }),
    )

    await waitFor(() => {
      expect(resetDialog).toHaveAttribute('aria-busy', 'true')
    })
    expect(resetDialog).toHaveFocus()
    expect(
      within(resetDialog).getByRole('button', { name: 'Reset Progress' }),
    ).toBeDisabled()
  })

  it('removes a problem from its current track and refreshes the workspace', async () => {
    const user = userEvent.setup()
    let removed = false
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(
          removed
            ? {
                ...twoGroupWorkspace,
                activeTrackRows: twoGroupWorkspace.activeTrackRows.filter(
                  (row) => row.problem.slug !== 'two-sum',
                ),
              }
            : twoGroupWorkspace,
        )
      }
      if (method === 'tracks.removeProblem') removed = true
      return Promise.resolve(null)
    })
    renderTracksScreen()
    await user.click(
      await screen.findByRole('button', { name: 'Expand Two Sum' }),
    )
    await user.click(screen.getByRole('button', { name: 'Remove from track' }))
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Collapse Two Sum' }),
      ).toBeNull(),
    )
    expect(sendMessage).toHaveBeenCalledWith('tracks.removeProblem', {
      surface: 'dashboard',
      trackId: 'leetcode-75',
      problemSlug: 'two-sum',
    })
  })

  it('disables removal while pending and lets the user retry a failed removal', async () => {
    const user = userEvent.setup()
    let rejectRemoval: (error: Error) => void = () => undefined
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace')
        return Promise.resolve(twoGroupWorkspace)
      if (method === 'tracks.removeProblem')
        return new Promise((_, reject) => {
          rejectRemoval = reject
        })
      return Promise.resolve(null)
    })
    renderTracksScreen()
    await user.click(
      await screen.findByRole('button', { name: 'Expand Two Sum' }),
    )
    const remove = screen.getByRole('button', { name: 'Remove from track' })
    await user.click(remove)
    expect(remove).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Suspend' })).toBeDisabled()
    rejectRemoval(new Error('Could not save track.'))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save track.',
    )
    expect(remove).toBeEnabled()
    expect(
      screen.getByRole('button', { name: 'Collapse Two Sum' }),
    ).toBeVisible()
    await user.click(remove)
    expect(remove).toBeDisabled()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('clears removal pending state if the row is collapsed while saving', async () => {
    const user = userEvent.setup()
    let finishRemoval: () => void = () => undefined
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace')
        return Promise.resolve(twoGroupWorkspace)
      if (method === 'tracks.removeProblem')
        return new Promise<null>((resolve) => {
          finishRemoval = () => resolve(null)
        })
      return Promise.resolve(null)
    })
    renderTracksScreen()
    await user.click(
      await screen.findByRole('button', { name: 'Expand Two Sum' }),
    )
    await user.click(screen.getByRole('button', { name: 'Remove from track' }))
    await user.click(screen.getByRole('button', { name: 'Collapse Two Sum' }))
    finishRemoval()
    await waitFor(() => expect(sendMessage).toHaveBeenCalledTimes(3))
    await user.click(screen.getByRole('button', { name: 'Expand Two Sum' }))
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Remove from track' }),
      ).toBeEnabled(),
    )
    expect(screen.getByRole('button', { name: 'Suspend' })).toBeEnabled()
  })

  it('expands problem rows with reusable practice actions and no global Delete', async () => {
    const user = userEvent.setup()
    vi.mocked(sendMessage).mockImplementation((method) => {
      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(twoGroupWorkspace)
      }

      return Promise.resolve(null)
    })

    renderTracksScreen()

    await user.click(
      await screen.findByRole('button', { name: 'Expand Two Sum' }),
    )

    expect(screen.getByRole('heading', { name: 'Details' })).toBeVisible()
    expect(
      screen.getByRole('heading', { name: 'Analytics and history' }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      '#/library/problems/two-sum/edit',
    )
    expect(screen.getByRole('button', { name: 'Suspend' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Reset problem' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
  })
})

function mockWorkspaceAndTrackPreview() {
  vi.mocked(sendMessage).mockImplementation((method) => {
    if (method === 'tracks.getWorkspace')
      return Promise.resolve(twoGroupWorkspace)
    if (method === 'tracks.getTrackForEdit')
      return Promise.resolve(trackPreview)
    return Promise.resolve(null)
  })
}

function renderTracksScreen(harness = createQueryTestHarness()) {
  const { queryClient, wrapper } = harness

  const view = render(
    <TracksScreen
      newTrackAction={
        <Button asChild size="sm">
          <a href="#/tracks/new">
            <Plus aria-hidden="true" />
            New Track
          </a>
        </Button>
      }
      renderEditProblemAction={(problem: SerializedProblem) => (
        <Button asChild size="sm" variant="ghost">
          <a href={`#/library/problems/${problem.slug}/edit`}>Edit</a>
        </Button>
      )}
      renderEditTrackAction={(track) => (
        <IconButton
          asChild
          label="Edit Track"
          size="sm"
          tooltip="Edit Track"
          variant="ghost"
        >
          <a href={`#/tracks/${track.id}/edit`}>
            <Pencil aria-hidden="true" />
          </a>
        </IconButton>
      )}
    />,
    { wrapper },
  )

  return { ...view, queryClient }
}

const trackPreview = createTrackForEditResponse({
  groups: [
    {
      title: 'Dynamic Programming',
      position: 2,
      problemSlugs: ['maximum-subarray'],
    },
    {
      title: 'Arrays and Hashing',
      position: 1,
      problemSlugs: ['binary-search', 'two-sum'],
    },
  ],
  problemRows: [
    createTrackProblemRow({
      problem: {
        ...createTrackProblemRow().problem,
        slug: 'two-sum',
        title: 'Two Sum',
      },
      topics: [
        { id: 'array', label: 'Array', parentTopics: [] },
        { id: 'hash-table', label: 'Hash Table', parentTopics: [] },
      ],
    }),
    createTrackProblemRow({
      problem: {
        ...createTrackProblemRow().problem,
        slug: 'binary-search',
        title: 'Binary Search',
      },
    }),
    createTrackProblemRow({
      problem: {
        ...createTrackProblemRow().problem,
        slug: 'maximum-subarray',
        title: 'Maximum Subarray',
      },
    }),
  ],
})

function renderOtherTracksAccordion(
  tracks: React.ComponentProps<typeof OtherTracksAccordion>['tracks'],
) {
  const { wrapper } = createQueryTestHarness()

  return render(createOtherTracksAccordionElement(tracks), { wrapper })
}

function mockElementScrollIntoView(implementation?: () => void) {
  const descriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'scrollIntoView',
  )
  const mock = vi.fn(implementation)

  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: mock,
  })

  return {
    mock,
    restore: () => restoreHTMLElementProperty('scrollIntoView', descriptor),
  }
}

function createOtherTracksAccordionElement(
  tracks: React.ComponentProps<typeof OtherTracksAccordion>['tracks'],
) {
  return (
    <OtherTracksAccordion
      activeTrackId="leetcode-75"
      generatedAt="2026-06-01T12:00:00.000Z"
      newTrackAction={<a href="#/tracks/new">New Track</a>}
      renderEditTrackAction={(track) => (
        <a href={`#/tracks/${track.id}/edit`}>Edit Track</a>
      )}
      tracks={tracks}
    />
  )
}

function mockTrackGroupTabScrollMetrics(metrics: {
  clientWidth: number
  scrollLeft: number
  scrollWidth: number
}) {
  const clientWidthDescriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'clientWidth',
  )
  const scrollLeftDescriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'scrollLeft',
  )
  const scrollWidthDescriptor = Object.getOwnPropertyDescriptor(
    HTMLElement.prototype,
    'scrollWidth',
  )

  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get(this: HTMLElement) {
      if (isTrackGroupTabList(this)) {
        return metrics.clientWidth
      }

      return readNumericHTMLElementProperty(clientWidthDescriptor, this)
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'scrollLeft', {
    configurable: true,
    get(this: HTMLElement) {
      if (isTrackGroupTabList(this)) {
        return metrics.scrollLeft
      }

      return readNumericHTMLElementProperty(scrollLeftDescriptor, this)
    },
    set(this: HTMLElement, value: number) {
      if (isTrackGroupTabList(this)) {
        metrics.scrollLeft = value
        return
      }

      scrollLeftDescriptor?.set?.call(this, value)
    },
  })
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
    configurable: true,
    get(this: HTMLElement) {
      if (isTrackGroupTabList(this)) {
        return metrics.scrollWidth
      }

      return readNumericHTMLElementProperty(scrollWidthDescriptor, this)
    },
  })

  return {
    metrics,
    restore: () => {
      restoreHTMLElementProperty('clientWidth', clientWidthDescriptor)
      restoreHTMLElementProperty('scrollLeft', scrollLeftDescriptor)
      restoreHTMLElementProperty('scrollWidth', scrollWidthDescriptor)
    },
  }
}

function isTrackGroupTabList(element: HTMLElement) {
  return element.getAttribute('aria-label') === 'Track groups'
}

function readNumericHTMLElementProperty(
  descriptor: PropertyDescriptor | undefined,
  element: HTMLElement,
) {
  const value: unknown = descriptor?.get?.call(element)

  return typeof value === 'number' ? value : 0
}

function restoreHTMLElementProperty(
  propertyName: 'clientWidth' | 'scrollLeft' | 'scrollWidth' | 'scrollIntoView',
  descriptor: PropertyDescriptor | undefined,
) {
  if (descriptor) {
    Object.defineProperty(HTMLElement.prototype, propertyName, descriptor)
    return
  }

  delete (HTMLElement.prototype as unknown as Record<string, unknown>)[
    propertyName
  ]
}

function getTrackProblemRow(title: string) {
  return screen.getByRole('row', { name: new RegExp(title, 'i') })
}

function queryTrackProblemRow(title: string) {
  return screen.queryByRole('row', { name: new RegExp(title, 'i') })
}

async function getTrackProblemRowAsync(title: string) {
  await waitFor(() => {
    expect(getTrackProblemRow(title)).toBeVisible()
  })

  return getTrackProblemRow(title)
}

const twoGroupWorkspace = createTrackWorkspaceResponse({
  activeTrack: {
    track: createSerializedTrack({
      description: 'Core interview practice.',
      id: 'leetcode-75',
      slug: 'leetcode-75',
      title: 'LeetCode 75',
    }),
    activeGroup: createSerializedTrackGroup({
      id: 'leetcode-75:arrays-hashing',
      title: 'Arrays and Hashing',
    }),
    progress: {
      completedCount: 1,
      totalCount: 3,
      percent: 33,
    },
    nextProblem: {
      slug: 'two-sum',
      title: 'Two Sum',
      difficulty: 'easy',
      isPremium: false,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    },
  },
  activeTrackGroups: [
    createSerializedTrackGroup({
      id: 'leetcode-75:arrays-hashing',
      title: 'Arrays and Hashing',
      position: 1,
    }),
    createSerializedTrackGroup({
      id: 'leetcode-75:dynamic-programming',
      title: 'Dynamic Programming',
      position: 2,
    }),
  ],
  activeTrackRows: [
    createTrackProblemRow({
      problem: {
        slug: 'two-sum',
        title: 'Two Sum',
        difficulty: 'easy',
        isPremium: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      status: 'due',
      nextReviewAt: '2026-01-02T00:00:00.000Z',
      lastReviewedAt: '2026-01-01T00:00:00.000Z',
      membership: {
        trackId: 'leetcode-75',
        groupId: 'leetcode-75:arrays-hashing',
        groupTitle: 'Arrays and Hashing',
        groupPosition: 1,
        problemPosition: 1,
        completion: { status: 'incomplete', reviewAttemptId: null },
      },
      trackMemberships: [
        {
          trackId: 'leetcode-75',
          trackSlug: 'leetcode-75',
          trackTitle: 'LeetCode 75',
          groupId: 'leetcode-75:arrays-hashing',
          groupTitle: 'Arrays and Hashing',
          groupPosition: 1,
          problemPosition: 1,
        },
      ],
    }),
    createTrackProblemRow({
      problem: {
        slug: 'binary-search',
        title: 'Binary Search',
        difficulty: 'easy',
        isPremium: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      status: 'scheduled',
      membership: {
        trackId: 'leetcode-75',
        groupId: 'leetcode-75:arrays-hashing',
        groupTitle: 'Arrays and Hashing',
        groupPosition: 1,
        problemPosition: 2,
        completion: {
          status: 'completed',
          completedAt: '2026-01-01T00:00:00.000Z',
          completedRating: 'good',
          reviewAttemptId: 'review-two-sum-1',
        },
      },
    }),
    createTrackProblemRow({
      problem: {
        slug: 'maximum-subarray',
        title: 'Maximum Subarray',
        difficulty: 'medium',
        isPremium: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
      status: 'not-started',
      membership: {
        trackId: 'leetcode-75',
        groupId: 'leetcode-75:dynamic-programming',
        groupTitle: 'Dynamic Programming',
        groupPosition: 2,
        problemPosition: 1,
        completion: { status: 'incomplete', reviewAttemptId: null },
      },
    }),
  ],
  dueCount: 2,
  tracks: [
    {
      track: createSerializedTrack({
        id: 'leetcode-75',
        slug: 'leetcode-75',
        title: 'LeetCode 75',
      }),
      progress: {
        completedCount: 1,
        totalCount: 3,
        percent: 33,
      },
    },
    {
      track: createSerializedTrack({
        id: 'grind-75',
        slug: 'grind-75',
        title: 'Grind 75',
      }),
      progress: {
        completedCount: 10,
        totalCount: 75,
        percent: 13,
      },
    },
  ],
})

function createFourGroupWorkspace(activeGroupId: string) {
  const activeTrack = twoGroupWorkspace.activeTrack

  if (!activeTrack) {
    throw new Error('Expected active track fixture.')
  }

  const groups = [
    createSerializedTrackGroup({
      id: 'leetcode-75:arrays-hashing',
      title: 'Arrays and Hashing',
      position: 1,
    }),
    createSerializedTrackGroup({
      id: 'leetcode-75:dynamic-programming',
      title: 'Dynamic Programming',
      position: 2,
    }),
    createSerializedTrackGroup({
      id: 'leetcode-75:graphs',
      title: 'Graphs',
      position: 3,
    }),
    createSerializedTrackGroup({
      id: 'leetcode-75:binary-search',
      title: 'Binary Search',
      position: 4,
    }),
  ]

  return {
    ...twoGroupWorkspace,
    activeTrack: {
      ...activeTrack,
      activeGroup: groups.find((group) => group.id === activeGroupId) ?? null,
    },
    activeTrackGroups: groups,
  }
}
