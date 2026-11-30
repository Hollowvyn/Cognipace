import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryHistory } from '@tanstack/react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { browser } from 'wxt/browser'

import { sendMessage, type ProtocolMap } from '@/extension/runtime-client'
import {
  readyPreview,
  validTwoQuestionTrackFileText,
} from '@/features/imports/testing/import-fixtures'
import { defaultUserSettings } from '@/features/settings/domain'
import type { SyncActionResult } from '@/features/sync'
import { driveOAuthScope } from '@/platform/google/drive-configuration'
import { createLibrarySelectionTrackDraft } from '@/features/tracks'
import { createDashboardAppShellData } from '@/testing/app-shell-fixtures'
import { createSerializedAnalyticsSummary } from '@/testing/analytics-fixtures'
import type { ReadinessFailure } from '@/features/analytics/api/analytics-contracts'
import { buildAnalyticsTimeFrame } from '@/features/analytics/domain/analytics-time'
import {
  createProblemForEditResponse,
  createProblemLibraryResponse,
  createSerializedProblem,
} from '@/testing/problem-fixtures'
import { createQueryTestHarness } from '@/testing/query-test-harness'
import { createSerializedPracticeDetails } from '@/testing/practice-fixtures'
import {
  createSerializedTrack,
  createTrackForEditResponse,
  createTrackProblemRow,
  createTrackWorkspaceResponse,
} from '@/testing/track-fixtures'

import {
  DashboardApp,
  createDashboardRouter,
  dashboardPaths,
} from './navigation/routes'
import { dashboardModalRouteMeta } from './navigation/route-manifest'

vi.mock('@/extension/runtime-client', () => ({
  sendMessage: vi.fn(),
}))

let analyticsSummary: ReturnType<ProtocolMap['analytics.getSummary']> =
  createSerializedAnalyticsSummary()
const dashboardShellFixture: ReturnType<ProtocolMap['app.getShellData']> =
  createDashboardAppShellData()
const settingsFixture: ReturnType<ProtocolMap['settings.getSettings']> =
  defaultUserSettings
const unexpectedMethods: string[] = []

function fixtureResponse<M extends keyof ProtocolMap>(
  _method: M,
  value: ReturnType<ProtocolMap[M]>,
) {
  return Promise.resolve(value)
}
const manifest = {
  name: 'CogniPace test extension',
  version: '0.0.0',
  manifest_version: 3,
} as const
const analyticsTimeZone =
  Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

function createTrackImportFile(text = validTwoQuestionTrackFileText) {
  const file = new File([text], 'my-track.json', { type: 'application/json' })
  Object.defineProperty(file, 'text', {
    value: () => Promise.resolve(text),
  })
  return file
}

function renderDashboard(initialEntry = '/') {
  const router = createDashboardRouter({
    history: createMemoryHistory({ initialEntries: [initialEntry] }),
  })
  const { wrapper } = createQueryTestHarness()

  render(<DashboardApp router={router} />, { wrapper })

  return {
    router,
    user: userEvent.setup(),
  }
}

describe('dashboard routes', () => {
  it('uses the route topic as its only H1', async () => {
    renderDashboard('/library')
    const heading = await screen.findByRole('heading', {
      name: 'Library',
      level: 1,
    })
    expect(screen.getAllByRole('heading', { level: 1 })).toEqual([heading])
  })

  it('retains one Settings H1 after data-management sections finish loading', async () => {
    renderDashboard('/settings')
    await screen.findByRole('region', { name: 'Data Management' })
    expect(screen.getAllByRole('heading', { level: 1 })).toEqual([
      screen.getByRole('heading', { name: 'Settings', level: 1 }),
    ])
    expect(
      screen.getByRole('heading', { name: 'Data Management', level: 2 }),
    ).toBeVisible()
    expect(
      screen.getByRole('heading', {
        name: 'Erase installation data',
        level: 3,
      }),
    ).toBeVisible()
  })

  it('moves navigation focus to the destination heading and updates the document title', async () => {
    const { user } = renderDashboard('/')
    await screen.findByRole('heading', { name: 'Overview' })
    await user.click(screen.getByRole('link', { name: 'Library' }))
    const heading = await screen.findByRole('heading', { name: 'Library' })
    await waitFor(() => expect(heading).toHaveFocus())
    expect(document.title).toBe('Library · CogniPace')
  })

  it('names a loaded problem and selected History view in the browser title', async () => {
    renderDashboard('/library/problems/two-sum?view=history')
    await screen.findByRole('heading', { name: 'Two Sum', level: 1 })
    await waitFor(() =>
      expect(document.title).toBe('Two Sum · History · CogniPace'),
    )
  })

  it.each([
    ['/library/problems/two-sum/edit', 'Edit: Two Sum'],
    ['/tracks/leetcode-75/edit', 'Edit: LeetCode 75'],
  ])(
    'names the loaded edited record in the browser title for %s',
    async (path, title) => {
      renderDashboard(path)
      await screen.findByRole('dialog', { name: title })
      await waitFor(() => expect(document.title).toBe(`${title} · CogniPace`))
    },
  )

  it.each([false, true])(
    'hands off a replaced pending heading without taking focus back from the user: %s',
    async (moveFocus) => {
      const bridge = vi.mocked(sendMessage)
      const defaultResponse = bridge.getMockImplementation()!
      let finish!: () => void
      const delayed = new Promise<void>((resolve) => {
        finish = resolve
      })
      bridge.mockImplementation((method, request) => {
        if (method === 'problems.getProblemForEdit')
          return delayed.then(() => defaultResponse(method, request))
        return defaultResponse(method, request)
      })
      const { router } = renderDashboard('/library')
      await screen.findByRole('heading', { name: 'Library', level: 1 })
      await act(async () => {
        await router.navigate({
          to: '/library/problems/$problemSlug',
          params: { problemSlug: 'two-sum' },
        })
      })
      const pending = await screen.findByRole('heading', {
        name: 'Problem details',
        level: 1,
      })
      await waitFor(() => expect(pending).toHaveFocus())
      const other = screen.getByRole('link', { name: 'Tracks' })
      if (moveFocus) act(() => other.focus())
      await act(async () => {
        finish()
        await delayed
      })
      const final = await screen.findByRole('heading', {
        name: 'Two Sum',
        level: 1,
      })
      await waitFor(() => expect(moveFocus ? other : final).toHaveFocus())
    },
  )

  it('enables route transitions only with browser support and the current motion preference', async () => {
    let preferenceChanged = () => {}
    const preference = {
      matches: true,
      addEventListener: (_event: string, callback: () => void) => {
        preferenceChanged = callback
      },
      removeEventListener: vi.fn(),
    }
    const previousTransition = Object.getOwnPropertyDescriptor(
      document,
      'startViewTransition',
    )
    vi.stubGlobal('matchMedia', () => preference)
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: vi.fn(),
    })
    try {
      const { router } = renderDashboard('/library')
      await screen.findByRole('heading', { name: 'Library' })
      expect(router.options.defaultViewTransition).toBe(false)
      act(() => {
        preference.matches = false
        preferenceChanged()
      })
      expect(router.options.defaultViewTransition).toBe(true)
      Object.defineProperty(document, 'startViewTransition', {
        configurable: true,
        value: undefined,
      })
      act(() => preferenceChanged())
      expect(router.options.defaultViewTransition).toBe(false)
    } finally {
      vi.unstubAllGlobals()
      if (previousTransition)
        Object.defineProperty(
          document,
          'startViewTransition',
          previousTransition,
        )
      else Reflect.deleteProperty(document, 'startViewTransition')
    }
  })

  afterEach(() => {
    sessionStorage.clear()
    vi.restoreAllMocks()
    window.history.replaceState(null, '', '/')
    expect(unexpectedMethods).toEqual([])
  })

  beforeEach(() => {
    vi.clearAllMocks()
    unexpectedMethods.length = 0
    vi.spyOn(browser.runtime, 'getManifest').mockReturnValue(manifest)
    analyticsSummary = createSerializedAnalyticsSummary()
    vi.mocked(sendMessage).mockImplementation((method, request) => {
      if (method === 'app.getShellData') {
        return fixtureResponse(method, dashboardShellFixture)
      }

      if (method === 'settings.getSettings')
        return fixtureResponse(method, settingsFixture)
      if (method === 'settings.getAppearance')
        return fixtureResponse(method, {
          themeMode: settingsFixture.appearance.themeMode,
        })
      if (method === 'genai.getAiProviderSecretPresence')
        return fixtureResponse(method, {
          openai: false,
          anthropic: false,
          gemini: false,
          openrouter: false,
        } satisfies ReturnType<
          ProtocolMap['genai.getAiProviderSecretPresence']
        >)
      if (method === 'backup.getPendingReplacement')
        return fixtureResponse(method, { status: 'idle' } satisfies ReturnType<
          ProtocolMap['backup.getPendingReplacement']
        >)
      if (method === 'backup.getInstallationErasureState')
        return fixtureResponse(method, { pending: false } satisfies ReturnType<
          ProtocolMap['backup.getInstallationErasureState']
        >)
      if (method === 'notes.listSubmissionIdentityConflicts')
        return fixtureResponse(method, {
          scope: { datasetToken: 'dataset', problemToken: 'scope' },
          conflicts: [],
        } satisfies ReturnType<
          ProtocolMap['notes.listSubmissionIdentityConflicts']
        >)

      if (method === 'analytics.getSummary') {
        return fixtureResponse(method, analyticsSummary)
      }

      if (method === 'sync.getStatus') {
        return fixtureResponse(method, notConfiguredSyncStatus)
      }

      if (method === 'driveBackup.getStatus') {
        return fixtureResponse(method, {
          mode: 'disconnected',
          pending: false,
          cleanupPending: false,
          restoreTakeoverPending: false,
          lastVerified: null,
          failure: null,
        })
      }

      if (method === 'tracks.getWorkspace') {
        return fixtureResponse(method, createTrackWorkspaceResponse())
      }

      if (method === 'tracks.getTrackForEdit') {
        if (
          typeof request === 'object' &&
          request !== null &&
          'trackId' in request
        ) {
          return fixtureResponse(
            method,
            createTrackForEditResponse({
              track: createSerializedTrack({
                dueAt: '2026-06-15T00:00:00.000Z',
                id: 'leetcode-75',
                slug: 'leetcode-75',
                title: 'LeetCode 75',
              }),
              groups: [
                {
                  id: 'leetcode-75:arrays-hashing',
                  trackId: 'leetcode-75',
                  title: 'Arrays and Hashing',
                  position: 1,
                  problemSlugs: ['two-sum'],
                },
              ],
              problemRows: [
                createTrackProblemRow({
                  problem: createSerializedProblem({
                    slug: 'two-sum',
                    title: 'Two Sum',
                  }),
                }),
              ],
            }),
          )
        }

        return fixtureResponse(
          method,
          createTrackForEditResponse({
            track: null,
            groups: [],
            problemRows: [
              createTrackProblemRow({
                problem: createSerializedProblem({
                  slug: 'two-sum',
                  title: 'Two Sum',
                }),
              }),
            ],
          }),
        )
      }

      if (method === 'tracks.createTrack' || method === 'tracks.updateTrack') {
        return fixtureResponse(method, createTrackForEditResponse())
      }

      if (method === 'problems.getLibrary') {
        return fixtureResponse(method, createProblemLibraryResponse())
      }

      if (method === 'problems.getProblemForEdit') {
        const problemSlug =
          typeof request === 'object' &&
          request !== null &&
          'problemSlug' in request
            ? request.problemSlug
            : 'two-sum'
        if (problemSlug === 'missing-problem')
          return Promise.reject(
            Object.assign(
              new Error('Problem "missing-problem" was not found.'),
              {
                code: 'CP_PROBLEM_NOT_FOUND',
              },
            ),
          )
        if (problemSlug === 'binary-search')
          return fixtureResponse(method, createProblemForEditResponse())
        return fixtureResponse(
          method,
          createProblemForEditResponse({
            problem: createSerializedProblem({
              slug: problemSlug === 'new' ? 'new' : 'two-sum',
              title: problemSlug === 'new' ? 'New challenge' : 'Two Sum',
            }),
          }),
        )
      }

      if (method === 'practice.getDetails')
        return fixtureResponse(method, createSerializedPracticeDetails())

      const note = {
        scope: { datasetToken: 'dataset', problemToken: 'scope' },
        document: {
          formatVersion: 1 as const,
          markdown: '',
          revision: 0,
          updatedAt: null,
        },
      }
      if (method === 'notes.openEditor')
        return fixtureResponse(method, { ...note, editLeaseId: 'editor-lease' })
      if (method === 'notes.readEditor') return fixtureResponse(method, note)
      if (method === 'notes.parsePreview') {
        const preview = request as Parameters<
          ProtocolMap['notes.parsePreview']
        >[0]
        const result: ReturnType<ProtocolMap['notes.parsePreview']> = {
          tokens: [{ kind: 'text', value: preview.markdown }],
        }
        return fixtureResponse(method, result)
      }
      if (method === 'notes.getProblemNotes')
        return fixtureResponse(method, {
          ...note,
          collectionRevision: 0,
          savedAiNotes: [],
        })
      if (method === 'notes.listSavedAiNoteSummaries')
        return fixtureResponse(method, { collectionRevision: 0, items: [] })
      if (method === 'notes.listSubmissions')
        return fixtureResponse(method, { items: [], nextCursor: null })
      if (method === 'notes.getSubmission') return fixtureResponse(method, null)

      unexpectedMethods.push(method)
      throw new Error(`Unexpected dashboard test runtime method: ${method}`)
    })
  })

  it('loads the problem details route as a full Library page and returns on browser Back', async () => {
    const { router, user } = renderDashboard('/library')
    expect(
      await screen.findByRole('heading', { name: 'Library' }),
    ).toBeVisible()
    await user.click(
      await screen.findByRole('button', { name: 'Expand Binary Search' }),
    )
    await user.click(
      screen.getByRole('link', { name: 'View details for Binary Search' }),
    )
    expect(
      await screen.findByRole('heading', { name: 'Binary Search', level: 1 }),
    ).toBeVisible()
    expect(
      await screen.findByRole('textbox', { name: 'Problem notes' }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Library' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(
      screen.queryByRole('heading', { name: 'Library' }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    act(() => router.history.back())
    expect(
      await screen.findByRole('heading', { name: 'Library' }),
    ).toBeVisible()
  })

  it.each([false, true])(
    'handles a failed save across a route unmount when the scope changes: %s',
    async (scopeChanges) => {
      const bridge = vi.mocked(sendMessage)
      const defaultResponse = bridge.getMockImplementation()!
      const scope = { datasetToken: 'dataset', problemToken: 'scope' }
      const doc = {
        formatVersion: 1 as const,
        markdown: 'Previously saved',
        revision: 1,
        updatedAt: '2026-11-28T10:00:00Z',
      }
      let activeScope = scope
      let activeDoc = doc
      let returning = false
      let finishRead!: () => void
      const recheck = new Promise<void>((resolve) => {
        finishRead = resolve
      })
      let failSave!: (error: Error) => void
      const pending = new Promise<never>((_, reject) => {
        failSave = reject
      })
      bridge.mockImplementation((method, request) => {
        if (method === 'notes.openEditor')
          return Promise.resolve({
            scope: activeScope,
            document: activeDoc,
            editLeaseId: 'initial-lease',
          })
        if (method === 'notes.readEditor') {
          const snapshot = { scope: activeScope, document: activeDoc }
          return returning
            ? recheck.then(() => snapshot)
            : Promise.resolve(snapshot)
        }
        if (method === 'notes.saveDocument') return pending
        return defaultResponse(method, request)
      })
      const { router, user } = renderDashboard('/library/problems/two-sum')
      const editor = await screen.findByRole('textbox', {
        name: 'Problem notes',
      })
      fireEvent.change(editor, { target: { value: 'My unsaved notes' } })
      await user.click(screen.getByRole('link', { name: 'Library' }))
      expect(
        await screen.findByRole('heading', { name: 'Library' }),
      ).toBeVisible()
      expect(
        screen.queryByRole('textbox', { name: 'Problem notes' }),
      ).toBeNull()
      const save = bridge.mock.calls.find(
        ([method]) => method === 'notes.saveDocument',
      )
      expect(save?.[1]).toMatchObject({
        editLeaseId: 'initial-lease',
        command: {
          problemSlug: 'two-sum',
          markdown: 'My unsaved notes',
          scope,
        },
      })
      await act(async () => {
        failSave(new Error('Temporary write failure'))
        await pending.catch(() => {})
      })
      if (scopeChanges) {
        activeScope = { ...scope, datasetToken: 'restored' }
        activeDoc = { ...doc, markdown: 'Restored notes' }
      }
      returning = true
      act(() => router.history.back())
      expect(
        await screen.findByRole('heading', { name: 'Two Sum', level: 1 }),
      ).toBeVisible()
      expect(screen.queryByDisplayValue('My unsaved notes')).toBeNull()
      await act(async () => {
        finishRead()
        await recheck
      })
      if (scopeChanges) {
        expect(await screen.findByText('Restored notes')).toBeVisible()
        expect(screen.queryByDisplayValue('My unsaved notes')).toBeNull()
        expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
      } else {
        expect(
          await screen.findByDisplayValue('My unsaved notes'),
        ).toBeVisible()
        await user.click(await screen.findByRole('button', { name: 'Retry' }))
        expect(
          bridge.mock.calls.filter(
            ([method]) => method === 'notes.saveDocument',
          ),
        ).toEqual([save, save])
      }
    },
  )

  it.each([
    ['entry%3Afixture', 'entry:fixture'],
    ['1234', '1234'],
  ])(
    'loads a direct History link and keeps the internal ID %s as an exact string',
    async (encodedId, submissionId) => {
      const { router } = renderDashboard(
        `/library/problems/two-sum?view=history&submissionId=${encodedId}`,
      )
      expect(
        await screen.findByRole('heading', { name: 'Two Sum', level: 1 }),
      ).toBeVisible()
      expect(router.state.matches.at(-1)?.search).toMatchObject({
        view: 'history',
        submissionId,
      })
      await waitFor(() =>
        expect(sendMessage).toHaveBeenCalledWith('notes.getSubmission', {
          surface: 'dashboard',
          problemSlug: 'two-sum',
          submissionId,
          expectedScope: { datasetToken: 'dataset', problemToken: 'scope' },
        }),
      )
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    },
  )

  it('uses a details-only alias for slug new without breaking the Add Problem modal', async () => {
    const { router } = renderDashboard(
      '/library/problems/new/details?view=unsupported',
    )
    expect(
      await screen.findByRole('heading', { name: 'New challenge', level: 1 }),
    ).toBeVisible()
    expect(router.state.matches.at(-1)?.search).toMatchObject({ view: 'notes' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await act(async () => {
      await router.navigate({ to: dashboardPaths.problemNew })
    })
    expect(
      await screen.findByRole('dialog', { name: 'Add problem' }),
    ).toBeVisible()
  })

  it('shows a recoverable not found page for an unknown slug without creating catalog or Notes data', async () => {
    renderDashboard('/library/problems/missing-problem')
    expect(
      await screen.findByRole('heading', { name: 'Problem not found' }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Back to Library' })).toBeVisible()
    const called = vi.mocked(sendMessage).mock.calls.map(([method]) => method)
    expect(called).not.toContain('problems.createProblem')
    expect(called).not.toContain('notes.openEditor')
  })

  it('renders all top-level navigation links', async () => {
    renderDashboard()

    expect(await screen.findByRole('link', { name: 'Overview' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Tracks' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Library' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Analytics' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Settings' })).toBeVisible()
  })

  it('links Overview recommendation, active track and Today Queue to their problem details', async () => {
    renderDashboard()

    const detailLinks = await screen.findAllByRole('link', {
      name: 'View details for Add Binary',
    })
    expect(detailLinks).toHaveLength(2)
    for (const link of detailLinks) {
      expect(link).toHaveAttribute('href', '/library/problems/add-binary')
    }
    expect(
      screen.getByRole('link', { name: 'View details for Pair Sum - Sorted' }),
    ).toHaveAttribute(
      'href',
      '/library/problems/two-sum-ii-input-array-is-sorted',
    )
    expect(screen.getByRole('link', { name: 'Continue Path' })).toHaveAttribute(
      'href',
      'https://leetcode.com/problems/two-sum-ii-input-array-is-sorted/',
    )
    expect(
      screen.getByRole('link', { name: 'Open Add Binary' }),
    ).toHaveAttribute('href', 'https://leetcode.com/problems/add-binary/')
  })

  it.each([
    ['/', 'Overview', 'What should I practice now'],
    ['/tracks', 'Tracks', 'Core interview practice'],
    ['/library', 'Library', 'Total'],
    ['/analytics', 'Analytics', 'Your progress, memory, and next reviews'],
    ['/settings', 'Settings', 'Daily goal'],
  ])('renders the %s route', async (path, heading, expectedCopy) => {
    renderDashboard(path)

    expect(await screen.findByRole('heading', { name: heading })).toBeVisible()
    expect(
      (await screen.findAllByText(new RegExp(expectedCopy, 'i')))[0],
    ).toBeVisible()
    if (path === '/settings') {
      expect(
        screen.queryByRole('region', { name: 'Google Drive backup' }),
      ).not.toBeInTheDocument()
      expect(sendMessage).not.toHaveBeenCalledWith(
        'driveBackup.getStatus',
        expect.anything(),
      )
    }
  })

  it('shows Drive backup in Data Management on a configured build', async () => {
    vi.mocked(browser.runtime.getManifest).mockReturnValue({
      ...manifest,
      oauth2: {
        client_id: 'fixture.apps.googleusercontent.com',
        scopes: [driveOAuthScope],
      },
    })
    renderDashboard('/settings')

    const management = await screen.findByRole('region', {
      name: 'Data Management',
    })
    expect(
      await within(management).findByRole('button', {
        name: 'Connect Google Drive',
      }),
    ).toBeVisible()
    expect(sendMessage).toHaveBeenCalledWith('driveBackup.getStatus', {
      surface: 'dashboard',
    })
    expect(sendMessage).not.toHaveBeenCalledWith(
      'driveBackup.listVersions',
      expect.anything(),
    )
  })

  it('navigates from Settings to Overview through the brand link', async () => {
    const { router, user } = renderDashboard('/settings')

    expect(
      await screen.findByRole('heading', { name: 'Settings' }),
    ).toBeVisible()

    await user.click(
      screen.getByRole('link', { name: 'CogniPace, open Overview' }),
    )

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/')
    })
    expect(
      await screen.findByRole('heading', { name: 'Overview' }),
    ).toBeVisible()
  })

  it('updates the analytics URL and runtime request when the range changes', async () => {
    const { router, user } = renderDashboard(
      '/analytics?range=all&context=history',
    )

    expect(
      await screen.findByRole('button', { name: 'All time' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      screen.getByRole('group', { name: 'Analytics time range' }),
    ).toHaveClass('w-full', 'flex-wrap')

    await user.click(screen.getByRole('button', { name: '90 days' }))

    await waitFor(() => {
      expect(router.state.location.search).toEqual({
        range: 90,
        context: 'history',
      })
      expect(sendMessage).toHaveBeenCalledWith('analytics.getSummary', {
        surface: 'dashboard',
        range: 90,
        timeZone: analyticsTimeZone,
      })
    })
    expect(screen.getByRole('button', { name: '90 days' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('preserves analytics search context when a readiness recommendation changes the range', async () => {
    const user = userEvent.setup()
    const readiness = {
      ...analyticsSummary.historicalReadiness.requested,
      requestedDays: 90,
      bucketDays: 7,
      requestedBuckets: 13,
      effectiveBuckets: 6,
      effectiveStart: '2026-05-01',
      assessments: 32,
      minimumAssessments: 45,
      activeBuckets: 4,
      minimumActiveBuckets: 5,
      failingReasons: [
        'insufficient-span',
        'insufficient-assessments',
        'insufficient-active-buckets',
      ] as ReadinessFailure[],
    }
    analyticsSummary = createSerializedAnalyticsSummary({
      range: 90,
      timeFrame: buildAnalyticsTimeFrame({
        asOf: new Date(analyticsSummary.timeFrame.asOf),
        requestedDays: 90,
        timeZone: analyticsSummary.timeFrame.timeZone,
      }),
      historicalReadiness: {
        requested: readiness,
        firstAttemptOutcomes: readiness,
        recallQuality: readiness,
        practiceRhythm: readiness,
        ratingsMix: readiness,
        topics: readiness,
        stability: readiness,
        overdueBacklog: readiness,
        recommendedRange: 30,
      },
    })

    const { router } = renderDashboard(
      '/analytics?range=90&context=retention-health',
    )

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Performance Breakdown' }),
      ).toBeEnabled(),
    )
    const performance = within(
      await screen.findByRole('region', { name: 'Performance' }),
    )
    await user.click(
      performance.getByRole('button', { name: 'Performance Breakdown' }),
    )
    await user.selectOptions(
      performance.getByLabelText('Performance detail section'),
      'evidence',
    )
    const recommendation = await screen.findByRole('link', {
      name: 'Use ready 30-day view',
    })

    expect(recommendation).toHaveAttribute(
      'href',
      expect.stringContaining('context=retention-health'),
    )
    expect(recommendation).toHaveAttribute(
      'href',
      expect.stringContaining('range=30'),
    )
    expect(router.state.location.search).toEqual({
      context: 'retention-health',
      range: 90,
    })
  })

  it.each(['30', '90', 'all'])(
    'passes the numeric analytics range from %s URL search params',
    async (range) => {
      renderDashboard(`/analytics?range=${range}`)

      await screen.findByRole('heading', {
        name: 'Analytics',
      })
      await waitFor(() =>
        expect(sendMessage).toHaveBeenCalledWith('analytics.getSummary', {
          surface: 'dashboard',
          range: range === 'all' ? 'all' : Number(range),
          timeZone: analyticsTimeZone,
        }),
      )
    },
  )

  it.each([
    '/analytics',
    '/analytics?range=14',
    '/analytics?range=7',
    '/analytics?range=',
  ])('defaults malformed analytics range URL %s to 30', async (path) => {
    renderDashboard(path)

    await screen.findByRole('heading', {
      name: 'Analytics',
    })
    await waitFor(() =>
      expect(sendMessage).toHaveBeenCalledWith('analytics.getSummary', {
        surface: 'dashboard',
        range: 30,
        timeZone: analyticsTimeZone,
      }),
    )
  })

  it('renders the hidden dev smoke route without adding it to primary navigation', async () => {
    const defaultResponse = vi.mocked(sendMessage).getMockImplementation()!
    vi.mocked(sendMessage).mockImplementation((method, request) => {
      if (method === 'devSmoke.run') {
        return Promise.resolve({
          generatedAt: '2026-06-07T12:00:00.000Z',
          checks: [
            {
              id: 'health',
              label: 'Background runtime',
              status: 'pass',
              detail: 'Background smoke service is reachable.',
            },
          ],
        })
      }

      if (method === 'app.getShellData') {
        return Promise.resolve(dashboardShellFixture)
      }

      if (method === 'sync.getStatus') {
        return Promise.resolve(notConfiguredSyncStatus)
      }

      return defaultResponse(method, request)
    })

    renderDashboard('/dev/smoke')

    expect(
      await screen.findByRole('heading', { name: 'Dev Smoke' }),
    ).toBeVisible()
    expect(await screen.findByText('Background runtime')).toBeVisible()
    expect(
      await screen.findByText('Background smoke service is reachable.'),
    ).toBeVisible()
    expect(
      screen.queryByRole('link', { name: 'Dev Smoke' }),
    ).not.toBeInTheDocument()
    expect(sendMessage).toHaveBeenCalledWith('devSmoke.run', {
      surface: 'dashboard',
      runLiveGenAi: false,
      includeCapacity: false,
    })
  })

  it('renders the real Overview route with recommendation and route navigation', async () => {
    renderDashboard('/')

    expect(
      await screen.findByRole('heading', { name: 'Overview' }),
    ).toBeVisible()
    expect(
      await screen.findByRole('heading', { name: 'Add Binary' }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Library' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open Tracks' })).toBeVisible()
  })

  it('applies the saved dashboard theme and cycles it from the header button', async () => {
    const darkSettings = {
      ...defaultUserSettings,
      appearance: {
        themeMode: 'dark' as const,
      },
    }
    const defaultResponse = vi.mocked(sendMessage).getMockImplementation()!
    vi.mocked(sendMessage).mockImplementation((method, request) => {
      if (method === 'settings.getAppearance') {
        return Promise.resolve({ themeMode: darkSettings.appearance.themeMode })
      }

      if (method === 'settings.cycleThemeMode') {
        return Promise.resolve(null)
      }

      if (method === 'app.getShellData') {
        return Promise.resolve(dashboardShellFixture)
      }

      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(createTrackWorkspaceResponse())
      }

      return defaultResponse(method, request)
    })

    const { user } = renderDashboard('/')

    await screen.findByRole('heading', { name: 'Overview' })
    const themeButton = await screen.findByRole('button', {
      name: 'Cycle theme mode. Current theme: Dark',
    })
    const dashboardRoot = document.querySelector(
      '[data-cp-surface="dashboard"]',
    )
    expect(dashboardRoot).toHaveAttribute('data-cp-theme', 'dark')

    await user.click(themeButton)

    expect(sendMessage).toHaveBeenCalledWith('settings.cycleThemeMode', {
      surface: 'dashboard',
    })
  })

  it('renders configured dashboard sync shortcuts and runs dashboard sync actions', async () => {
    const defaultResponse = vi.mocked(sendMessage).getMockImplementation()!
    vi.mocked(sendMessage).mockImplementation((method, request) => {
      if (method === 'settings.getAppearance') {
        return defaultResponse(method, request)
      }

      if (method === 'sync.getStatus') {
        return Promise.resolve(configuredSyncStatus)
      }

      if (method === 'sync.pullLatest') {
        return Promise.resolve(syncActionResult('pull-latest', 'pull'))
      }

      if (method === 'sync.pushLocal') {
        return Promise.resolve(syncActionResult('push-local', 'push'))
      }

      if (method === 'app.getShellData') {
        return Promise.resolve(dashboardShellFixture)
      }

      throw new Error(
        `Unexpected runtime method in sync shortcut test: ${method}`,
      )
    })

    const { user } = renderDashboard('/')

    await screen.findByRole('heading', { name: 'Overview' })

    await user.click(
      await screen.findByRole('button', { name: 'Pull latest from Gist' }),
    )
    await user.click(screen.getByRole('button', { name: 'Push local to Gist' }))

    expect(sendMessage).toHaveBeenCalledWith('sync.pullLatest', {
      surface: 'dashboard',
      confirmLocalOverwrite: false,
    })
    expect(sendMessage).toHaveBeenCalledWith('sync.pushLocal', {
      surface: 'dashboard',
      confirmRemoteOverwrite: false,
    })
  })

  it('renders the Overview queue-clear route with Library and Tracks actions', async () => {
    const defaultResponse = vi.mocked(sendMessage).getMockImplementation()!
    vi.mocked(sendMessage).mockImplementation((method, request) => {
      if (method === 'app.getShellData') {
        return Promise.resolve(
          createDashboardAppShellData({
            recommendation: {
              title: 'Queue is clear',
              detail: 'No due reviews or extra practice are queued right now.',
              category: null,
              problem: null,
              dueAt: null,
              reason: null,
              isOverdue: false,
            },
            queue: {
              dueCount: 0,
            },
            overview: {
              practiceProgress: {
                completedToday: 4,
                recordedSecondsToday: 0,
                dailyGoal: 4,
                currentStreak: 3,
              },
              queuePreview: [],
            },
          }),
        )
      }

      return defaultResponse(method, request)
    })

    renderDashboard('/')

    expect(
      await screen.findByRole('heading', { name: 'Queue Clear' }),
    ).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open Library' })).toBeVisible()
    expect(screen.getByRole('link', { name: 'Open Tracks' })).toBeVisible()
  })

  it.each([
    ['/tracks/new', 'Tracks', /New Track/i, null],
    ['/tracks/import', 'Tracks', /Import tracks/i, null],
    ['/tracks/leetcode-75/edit', 'Tracks', /Edit/i, null],
    ['/tracks/problems/two-sum/edit', 'Tracks', /Edit/i, null],
    ['/library/tracks/new?draft=missing-draft', 'Library', /New Track/i, null],
    ['/library/problems/new', 'Library', /Add problem/i, null],
    ['/library/problems/two-sum/edit', 'Library', /Edit/i, null],
  ])(
    'renders %s over the parent route',
    async (path, parentHeading, modalHeading, eyebrow) => {
      renderDashboard(path)

      expect(
        await screen.findByRole('heading', { name: parentHeading }),
      ).toBeVisible()
      expect(screen.getByRole('dialog', { name: modalHeading })).toBeVisible()

      if (eyebrow) {
        expect(screen.getByText(eyebrow)).toBeVisible()
      }
    },
  )

  it('opens template-first track import from the collection without collapsing it', async () => {
    const { user, router } = renderDashboard('/tracks')
    const collection = await screen.findByRole('region', { name: 'All tracks' })
    await user.click(
      within(collection).getByRole('link', { name: 'Import tracks' }),
    )

    const dialog = await screen.findByRole('dialog', { name: 'Import tracks' })
    expect(
      within(dialog).getByRole('link', { name: 'Download track template' }),
    ).toHaveAttribute('download', 'track-only.json')
    expect(
      within(dialog).getByLabelText('Choose track JSON file'),
    ).toBeVisible()
    expect(
      within(collection).getByRole('button', { name: 'All tracks' }),
    ).toHaveAttribute('aria-expanded', 'true')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(router.state.location.pathname).toBe('/tracks'))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(sendMessage).not.toHaveBeenCalledWith(
      'imports.apply',
      expect.anything(),
    )
  })

  it('keeps import reachable when no tracks exist', async () => {
    const original = vi.mocked(sendMessage).getMockImplementation()!
    vi.mocked(sendMessage).mockImplementation((method, request) =>
      method === 'tracks.getWorkspace'
        ? Promise.resolve(
            createTrackWorkspaceResponse({
              tracks: [],
              activeTrack: null,
              activeTrackGroups: [],
              activeTrackRows: [],
            }),
          )
        : original(method, request),
    )
    const { user } = renderDashboard('/tracks')
    await screen.findByText('No tracks yet.')
    await user.click(screen.getByRole('link', { name: 'Import tracks' }))
    expect(
      await screen.findByRole('dialog', { name: 'Import tracks' }),
    ).toBeVisible()
  })

  it.each(['Close', 'Escape', 'backdrop'])(
    'cancels a track file preview with %s without applying it',
    async (dismissal) => {
      const original = vi.mocked(sendMessage).getMockImplementation()!
      vi.mocked(sendMessage).mockImplementation((method, request) =>
        method === 'imports.preview'
          ? Promise.resolve(readyPreview)
          : original(method, request),
      )
      const { user, router } = renderDashboard('/tracks/import')
      const dialog = await screen.findByRole('dialog', {
        name: 'Import tracks',
      })
      const file = createTrackImportFile()
      await user.upload(
        within(dialog).getByLabelText('Choose track JSON file'),
        file,
      )
      await within(dialog).findByRole('button', { name: 'Import 1 addition' })
      if (dismissal === 'Close') {
        await user.click(within(dialog).getByRole('link', { name: 'Close' }))
      } else if (dismissal === 'Escape') {
        await user.keyboard('{Escape}')
      } else {
        await user.click(dialog.parentElement as HTMLElement)
      }
      await waitFor(() =>
        expect(router.state.location.pathname).toBe('/tracks'),
      )
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(sendMessage).not.toHaveBeenCalledWith(
        'imports.apply',
        expect.anything(),
      )
    },
  )

  it('retains keyboard focus and refreshes the collection after a track import is saved', async () => {
    const original = vi.mocked(sendMessage).getMockImplementation()!
    const preview = {
      ...readyPreview,
      additions: { ...readyPreview.additions, tracks: 1 },
    }
    let imported = false
    vi.mocked(sendMessage).mockImplementation((method, request) => {
      if (method === 'imports.preview') return Promise.resolve(preview)
      if (method === 'imports.apply') {
        imported = true
        return Promise.resolve({ status: 'saved', preview })
      }
      if (method === 'tracks.getWorkspace' && imported) {
        const workspace = createTrackWorkspaceResponse()
        return Promise.resolve({
          ...workspace,
          tracks: [
            ...workspace.tracks,
            {
              track: createSerializedTrack({
                id: 'imported-interview-track',
                slug: 'imported-interview-track',
                title: 'Imported Interview Track',
              }),
              progress: { completedCount: 0, totalCount: 2, percent: 0 },
            },
          ],
        })
      }
      return original(method, request)
    })
    const { user, router } = renderDashboard('/tracks/import')
    const dialog = await screen.findByRole('dialog', { name: 'Import tracks' })
    const file = createTrackImportFile()
    await user.upload(
      within(dialog).getByLabelText('Choose track JSON file'),
      file,
    )
    const apply = await within(dialog).findByRole('button', {
      name: 'Import 2 additions',
    })
    apply.focus()
    await user.keyboard('{Enter}')
    const status = await within(dialog).findByRole('status', {
      name: 'Content import status',
    })
    await waitFor(() =>
      expect(status).toHaveTextContent('Content imported and saved.'),
    )
    expect(status).toHaveFocus()
    await user.tab()
    expect(
      within(dialog).getByRole('button', { name: 'Dismiss import' }),
    ).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(
      within(dialog).getByLabelText('Choose track JSON file'),
    ).toHaveFocus()
    await user.tab()
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(router.state.location.pathname).toBe('/tracks'))
    const collection = screen.getByRole('region', { name: 'All tracks' })
    expect(
      await within(collection).findByRole('article', {
        name: 'Imported Interview Track',
      }),
    ).toBeVisible()
    expect(within(collection).getByText('2 tracks')).toBeVisible()
    expect(
      within(collection).getByRole('article', { name: 'LeetCode 75' }),
    ).toHaveTextContent('Active')
    expect(sendMessage).not.toHaveBeenCalledWith(
      'tracks.setActiveTrack',
      expect.anything(),
    )
  })

  it('keeps keyboard focus inside the dialog while retrying a failed preview', async () => {
    const original = vi.mocked(sendMessage).getMockImplementation()!
    let previewCalls = 0
    let finishPreview!: (response: typeof readyPreview) => void
    const previewing = new Promise<typeof readyPreview>((resolve) => {
      finishPreview = resolve
    })
    vi.mocked(sendMessage).mockImplementation((method, request) => {
      if (method === 'imports.preview') {
        previewCalls++
        return previewCalls === 1
          ? Promise.reject(new Error('Preview failed'))
          : previewing
      }
      return original(method, request)
    })
    const { user } = renderDashboard('/tracks/import')
    const dialog = await screen.findByRole('dialog', { name: 'Import tracks' })
    const file = createTrackImportFile()
    await user.upload(
      within(dialog).getByLabelText('Choose track JSON file'),
      file,
    )
    await user.click(
      await within(dialog).findByRole('button', { name: 'Preview file again' }),
    )
    expect(
      within(dialog).getByRole('status', { name: 'Content import status' }),
    ).toHaveFocus()
    await user.tab()
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    await act(async () => {
      finishPreview(readyPreview)
      await previewing
    })
    expect(
      await within(dialog).findByRole('button', { name: 'Import 1 addition' }),
    ).toBeVisible()
  })

  it('guards modal dismissal during apply and save retry, then returns to Tracks', async () => {
    const original = vi.mocked(sendMessage).getMockImplementation()!
    const preview = {
      ...readyPreview,
      additions: { ...readyPreview.additions, tracks: 1, problems: 0 },
      items: [],
    }
    let finishApply!: (response: {
      status: 'persistence-error'
      preview: typeof preview
    }) => void
    const applying = new Promise<{
      status: 'persistence-error'
      preview: typeof preview
    }>((resolve) => {
      finishApply = resolve
    })
    let finishRetry!: (response: { status: 'saved' }) => void
    const retrying = new Promise<{ status: 'saved' }>((resolve) => {
      finishRetry = resolve
    })
    vi.mocked(sendMessage).mockImplementation((method, request) => {
      if (method === 'imports.preview') return Promise.resolve(preview)
      if (method === 'imports.apply') return applying
      if (method === 'imports.retryPersistence') return retrying
      return original(method, request)
    })
    const { user, router } = renderDashboard('/tracks/import')
    const dialog = await screen.findByRole('dialog', { name: 'Import tracks' })
    const fileText = '{"format":"cognipace-content","version":1,"tracks":[]}'
    const file = createTrackImportFile(fileText)
    await user.upload(
      within(dialog).getByLabelText('Choose track JSON file'),
      file,
    )
    await user.click(
      await within(dialog).findByRole('button', { name: 'Import 1 addition' }),
    )
    const close = await within(dialog).findByRole('button', { name: 'Close' })
    expect(close).toBeDisabled()
    expect(
      within(dialog).getByRole('status', { name: 'Content import status' }),
    ).toHaveFocus()
    await user.tab()
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    await user.keyboard('{Escape}')
    await user.click(dialog.parentElement as HTMLElement)
    expect(router.state.location.pathname).toBe('/tracks/import')
    await act(async () => {
      finishApply({ status: 'persistence-error', preview })
      await applying
    })
    expect(
      await within(dialog).findByRole('button', { name: 'Retry saving' }),
    ).toBeVisible()
    expect(
      within(dialog).getByRole('button', { name: 'Retry saving' }),
    ).toHaveFocus()
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeDisabled()
    await user.keyboard('{Escape}')
    expect(router.state.location.pathname).toBe('/tracks/import')
    await user.click(
      within(dialog).getByRole('button', { name: 'Retry saving' }),
    )
    expect(
      within(dialog).getByRole('status', { name: 'Content import status' }),
    ).toHaveFocus()
    await user.tab()
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    expect(within(dialog).getByRole('button', { name: 'Close' })).toBeDisabled()
    await user.keyboard('{Escape}')
    await user.click(dialog.parentElement as HTMLElement)
    expect(router.state.location.pathname).toBe('/tracks/import')
    await act(async () => {
      finishRetry({ status: 'saved' })
      await retrying
    })
    expect(
      await within(dialog).findByRole('status', {
        name: 'Content import status',
      }),
    ).toHaveTextContent('Content imported and saved.')
    expect(
      within(dialog).getByRole('status', { name: 'Content import status' }),
    ).toHaveFocus()
    await user.tab()
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
    await user.keyboard('{Escape}')
    await waitFor(() => expect(router.state.location.pathname).toBe('/tracks'))
    expect(sendMessage).toHaveBeenCalledWith('imports.apply', {
      surface: 'dashboard',
      fileText,
      fingerprint: preview.fingerprint,
    })
    expect(sendMessage).not.toHaveBeenCalledWith(
      'tracks.setActiveTrack',
      expect.anything(),
    )
  })

  it('/tracks/new renders the track form over Tracks and loads options', async () => {
    const { user } = renderDashboard('/tracks/new')

    expect(await screen.findByRole('heading', { name: 'Tracks' })).toBeVisible()
    const dialog = screen.getByRole('dialog', { name: 'New Track' })
    expect(dialog).toBeVisible()
    expect(await within(dialog).findByLabelText('Title')).toBeVisible()
    expect(
      within(dialog).getByRole('button', { name: 'Select Main 0 problems' }),
    ).toHaveAttribute('aria-expanded', 'true')
    expect(within(dialog).queryByLabelText('Group title')).toBeNull()
    const searchInput = within(dialog).getByLabelText('Search Library problems')

    expect(searchInput).toBeVisible()
    expect(within(dialog).queryByText('Two Sum')).not.toBeInTheDocument()

    await user.type(searchInput, 'two')

    expect(await within(dialog).findByText('Two Sum')).toBeVisible()
    expect(within(dialog).queryByText('Placeholder')).not.toBeInTheDocument()
    expect(sendMessage).toHaveBeenCalledWith('tracks.getTrackForEdit', {
      surface: 'dashboard',
    })
  })

  it('/library/tracks/new direct route handles a missing selection draft', async () => {
    const { router, user } = renderDashboard(
      '/library/tracks/new?draft=missing-draft',
    )

    expect(
      await screen.findByRole('heading', { name: 'Library' }),
    ).toBeVisible()
    const dialog = screen.getByRole('dialog', { name: 'New Track' })

    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Track selection draft was not found.',
    )

    await user.click(
      within(dialog).getByRole('button', { name: 'Return to Library' }),
    )

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/library')
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('/library/tracks/new handles a failed Library selection load', async () => {
    const draft = createLibrarySelectionTrackDraft(['binary-search'], {
      id: 'failed-library-load',
    })
    const defaultResponse = vi.mocked(sendMessage).getMockImplementation()!
    vi.mocked(sendMessage).mockImplementation((method, request) => {
      if (method === 'problems.getLibrary') {
        return Promise.reject(new Error('library failed'))
      }

      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(createTrackWorkspaceResponse())
      }

      return defaultResponse(method, request)
    })

    const { router, user } = renderDashboard(
      `/library/tracks/new?draft=${draft.id}`,
    )

    const dialog = await screen.findByRole('dialog', { name: 'New Track' })
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Selected Library problems could not be loaded.',
    )

    await user.click(
      within(dialog).getByRole('button', { name: 'Return to Library' }),
    )

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/library')
    })
  })

  it('/library/tracks/new handles a selection draft with no available problems', async () => {
    const draft = createLibrarySelectionTrackDraft(['missing-problem'], {
      id: 'missing-problem-row',
    })
    const { router, user } = renderDashboard(
      `/library/tracks/new?draft=${draft.id}`,
    )

    const dialog = await screen.findByRole('dialog', { name: 'New Track' })
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'No selected Library problems are still available.',
    )

    await user.click(
      within(dialog).getByRole('button', { name: 'Return to Library' }),
    )

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/library')
    })
  })

  it('creates a track from selected Library rows', async () => {
    const { router, user } = renderDashboard('/library')

    expect(
      await screen.findByRole('heading', { name: 'Library' }),
    ).toBeVisible()

    await user.click(
      await screen.findByRole('checkbox', { name: 'Select Binary Search' }),
    )
    await user.click(screen.getByRole('button', { name: 'Make Track' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/library/tracks/new')
    })

    const dialog = await screen.findByRole('dialog', { name: 'New Track' })

    expect(
      await within(dialog).findByText('1 selected Library problem'),
    ).toBeVisible()
    expect(
      within(dialog).getByRole('listitem', { name: '1. Binary Search' }),
    ).toBeVisible()
  })

  it('/tracks/$trackId/edit direct route loads existing track composition', async () => {
    renderDashboard('/tracks/leetcode-75/edit')

    expect(
      await screen.findByRole('dialog', { name: 'Edit: LeetCode 75' }),
    ).toBeVisible()
    const dialog = screen.getByRole('dialog', { name: 'Edit: LeetCode 75' })
    expect(within(dialog).getByLabelText('Title')).toHaveValue('LeetCode 75')
    expect(within(dialog).getByLabelText('Target date')).toHaveValue(
      '2026-06-15',
    )
    const groups = within(dialog).getByLabelText('Groups')
    const arraysRow = within(groups).getByRole('listitem', {
      name: /^Arrays and Hashing 1 problem$/,
    })
    expect(
      within(arraysRow).getByRole('button', {
        name: 'Select Arrays and Hashing 1 problem',
      }),
    ).toHaveAttribute('aria-expanded', 'true')
    expect(within(arraysRow).queryByLabelText('Group title')).toBeNull()
    expect(within(dialog).getByText('Two Sum')).toBeVisible()
  })

  it('opens problem edit from Tracks without replacing the Tracks workspace', async () => {
    const { router, user } = renderDashboard('/tracks')

    expect(await screen.findByRole('heading', { name: 'Tracks' })).toBeVisible()

    await user.click(
      await screen.findByRole('button', { name: 'Expand Two Sum' }),
    )
    expect(
      screen.getByRole('link', { name: 'View details for Two Sum' }),
    ).toHaveAttribute('href', '/library/problems/two-sum')
    await user.click(screen.getByRole('link', { name: 'Edit Two Sum' }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(
        '/tracks/problems/two-sum/edit',
      )
    })
    expect(screen.getByRole('heading', { name: 'Tracks' })).toBeVisible()
    expect(
      screen.queryByRole('heading', { name: 'Library' }),
    ).not.toBeInTheDocument()
    expect(
      await screen.findByRole('dialog', { name: 'Edit: Two Sum' }),
    ).toBeVisible()
  })

  it('shows a Close link while track modal form data is loading', async () => {
    const defaultResponse = vi.mocked(sendMessage).getMockImplementation()!
    vi.mocked(sendMessage).mockImplementation((method, request) => {
      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(createTrackWorkspaceResponse())
      }

      if (method === 'tracks.getTrackForEdit') {
        return new Promise(() => undefined)
      }

      return defaultResponse(method, request)
    })

    renderDashboard('/tracks/new')

    const dialog = await screen.findByRole('dialog', { name: 'New Track' })

    expect(within(dialog).getByText('Loading track form…')).toBeVisible()
    expect(within(dialog).getByRole('link', { name: 'Close' })).toHaveAttribute(
      'href',
      '/tracks',
    )
  })

  it('shows a Close link when track modal form data fails to load', async () => {
    const defaultResponse = vi.mocked(sendMessage).getMockImplementation()!
    vi.mocked(sendMessage).mockImplementation((method, request) => {
      if (method === 'tracks.getWorkspace') {
        return Promise.resolve(createTrackWorkspaceResponse())
      }

      if (method === 'tracks.getTrackForEdit') {
        return Promise.reject(new Error('load failed'))
      }

      return defaultResponse(method, request)
    })

    renderDashboard('/tracks/new')

    const dialog = await screen.findByRole('dialog', { name: 'New Track' })

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Failed to load track form.',
    )
    expect(within(dialog).getByRole('link', { name: 'Close' })).toHaveAttribute(
      'href',
      '/tracks',
    )
  })

  it.each([
    ['/tracks/new', '/tracks'],
    ['/tracks/leetcode-75/edit', '/tracks'],
    ['/tracks/problems/two-sum/edit', '/tracks'],
    ['/library/tracks/new?draft=missing-draft', '/library'],
    ['/library/problems/new', '/library'],
    ['/library/problems/two-sum/edit', '/library'],
  ])('closes %s to %s', async (path, closePath) => {
    const { router, user } = renderDashboard(path)

    await screen.findByRole('dialog')
    const closeLink = screen.queryByRole('link', { name: 'Close' })

    if (closeLink) {
      await user.click(closeLink)
    } else {
      await user.click(await screen.findByRole('button', { name: 'CANCEL' }))
    }

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(closePath)
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('does not mark implemented problem modals as placeholders', () => {
    expect(dashboardModalRouteMeta.trackNew.staticData.presentation).toBe(
      'modal',
    )
    expect(dashboardModalRouteMeta.trackEdit.staticData.presentation).toBe(
      'modal',
    )
    expect(
      dashboardModalRouteMeta.trackProblemEdit.staticData.presentation,
    ).toBe('modal')
    expect(dashboardModalRouteMeta.problemNew.staticData.presentation).toBe(
      'modal',
    )
    expect(dashboardModalRouteMeta.problemEdit.staticData.presentation).toBe(
      'modal',
    )
    expect(
      dashboardModalRouteMeta.libraryTrackNew.staticData.presentation,
    ).toBe('modal')
    expect(dashboardModalRouteMeta.problemNew.description).not.toMatch(
      /later phase/i,
    )
    expect(dashboardModalRouteMeta.problemEdit.description).not.toMatch(
      /later phase/i,
    )
    expect(dashboardModalRouteMeta.trackProblemEdit.description).not.toMatch(
      /later phase/i,
    )
    expect(dashboardModalRouteMeta.trackNew.description).not.toMatch(
      /later phase/i,
    )
    expect(dashboardModalRouteMeta.trackEdit.description).not.toMatch(
      /later phase/i,
    )
    expect(dashboardModalRouteMeta.libraryTrackNew.description).toBe(
      'Create a track from selected Library problems.',
    )
    expect(dashboardPaths.libraryTrackNew).toBe('/library/tracks/new')
    expect(dashboardModalRouteMeta.libraryTrackNew.closeTo).toBe('/library')
    expect(dashboardModalRouteMeta.libraryTrackNew.relativePath).toBe(
      'tracks/new',
    )
    expect(dashboardModalRouteMeta.libraryTrackNew.staticData).toEqual({
      presentation: 'modal',
      section: 'library',
      title: 'New Track',
    })
  })

  it('closes route modals with Escape', async () => {
    const { router, user } = renderDashboard('/tracks/new')

    await screen.findByRole('dialog', { name: 'New Track' })
    await user.keyboard('{Escape}')

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/tracks')
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes route modals when the backdrop is clicked', async () => {
    const { router, user } = renderDashboard('/library/problems/new')

    const dialog = await screen.findByRole('dialog', { name: 'Add problem' })
    const backdrop = dialog.parentElement

    expect(backdrop).not.toBeNull()
    await user.click(backdrop as HTMLElement)

    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/library')
    })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it.each([
    ['/tracks/new', '/tracks'],
    ['/library/problems/new', '/library'],
    ['/library/tracks/new?draft=missing-draft', '/library'],
  ])('rewrites %s to %s before browser reload', async (path, parentPath) => {
    window.history.replaceState(null, '', `/#${path}`)
    renderDashboard(path)

    await screen.findByRole('dialog')
    window.dispatchEvent(new Event('beforeunload'))

    expect(window.location.hash).toBe(`#${parentPath}`)
  })

  it.each([
    ['/library/problems/two-sum/edit', 'Library', 'Tracks'],
    ['/library/tracks/new?draft=missing-draft', 'Library', 'Tracks'],
    ['/tracks/problems/two-sum/edit', 'Tracks', 'Library'],
  ])(
    'keeps parent nav active for %s',
    async (path, activeNavLabel, inactiveNavLabel) => {
      renderDashboard(path)

      expect(
        await screen.findByRole('link', { name: activeNavLabel }),
      ).toHaveAttribute('aria-current', 'page')
      expect(
        screen.getByRole('link', { name: inactiveNavLabel }),
      ).not.toHaveAttribute('aria-current')
    },
  )

  it('skips to dashboard content without changing the hash route', async () => {
    const { router, user } = renderDashboard('/library')

    expect(
      await screen.findByRole('heading', { name: 'Library' }),
    ).toBeVisible()

    await user.tab()
    expect(
      screen.getByRole('button', { name: 'Skip to content' }),
    ).toHaveFocus()

    await user.keyboard('{Enter}')

    expect(screen.getByRole('main')).toHaveFocus()
    expect(router.state.location.pathname).toBe('/library')
  })

  it('does not define deferred destructive or backup routes', () => {
    const router = createDashboardRouter({
      history: createMemoryHistory({ initialEntries: ['/'] }),
    })
    const routePaths = [
      ...Object.values(dashboardPaths),
      ...Object.keys(router.routesByPath),
    ]

    expect(routePaths).not.toEqual(
      expect.arrayContaining([
        expect.stringMatching(/delete|reset|backup|data-management/i),
      ]),
    )
  })
})

const notConfiguredSyncStatus = {
  enabled: false,
  configured: false,
  tokenConfigured: false,
  tokenStatus: {
    provider: 'github:gist',
    configured: false,
    updatedAt: null,
    fingerprint: null,
  },
  gistId: null,
  isSyncing: false,
  lastSyncAt: null,
  lastSyncDirection: null,
  lastPullAt: null,
  lastPushAt: null,
  needsPush: false,
  lastBlockingReason: null,
  lastError: null,
  conflict: null,
} as const

const configuredSyncStatus = {
  ...notConfiguredSyncStatus,
  enabled: true,
  configured: true,
  tokenConfigured: true,
  tokenStatus: {
    provider: 'github:gist',
    configured: true,
    updatedAt: '2026-05-26T12:00:00.000Z',
    fingerprint: 'abcdef123456',
  },
  gistId: 'gist_1',
  lastSyncAt: '2026-05-26T12:00:00.000Z',
  lastSyncDirection: 'push',
  lastPushAt: '2026-05-26T12:00:00.000Z',
} as const

function syncActionResult(
  action: SyncActionResult['action'],
  direction: SyncActionResult['direction'],
): SyncActionResult {
  return {
    action,
    direction,
    outcome: 'success',
    reason: null,
    retryable: false,
    message: 'Synced.',
    status: configuredSyncStatus,
    occurredAt: '2026-05-26T12:00:00.000Z',
  }
}
