import { message as uiMessage } from '@/lib/i18n'
import {
  msgFailedToLoadExtraPractice,
  msgFailedToLoadPopupData,
  msgFailedToOpenDashboard,
  msgFailedToOpenProblem,
  msgFailedToUpdateStudyMode,
  msgLoadingPopupData,
  msgLoadingRecommendation,
  msgLoadingTrack,
  msgReviewsDue,
  msgStreak,
  msgTheQueueServiceIsNotConnectedYet,
  msgTheTrackServiceIsNotConnectedYet,
} from '@/lib/i18n/messages'
import { useMemo, useState } from 'react'
import { browser } from 'wxt/browser'

import { useToggleStudyMode, type StudyMode } from '@/features/settings/client'
import { useExtraPractice } from '@/features/queue/client'
import type { SerializedTodayQueue } from '@/extension/runtime-client'
import {
  getDashboardUrl,
  type DashboardRoute,
} from '@/platform/chrome/extension-pages'
import { createLeetCodeProblemUrl } from '@/lib/leetcode/domain/problem-url'
import { readErrorMessage } from '@/utils/errors'

import type {
  AppShellProblemSummary,
  PopupAppShellData,
} from '../api/app-shell-contracts'
import { usePopupAppShellData } from '../api/app-shell-api'
import {
  createPopupAppShellView,
  selectPopupRecommendation,
  type PopupAppShellView,
} from '../domain/popup-app-shell'

export type PopupControllerStatus = {
  scope: 'surface' | 'recommendation' | 'track'
  message: string
  isError: boolean
} | null

export interface PopupAppShellActions {
  retryLoad: () => void
  openOverview: () => void
  openSettings: () => void
  openTracks: () => void
  openProblemDetails: (problemSlug: string) => void
  openProblem: (
    problem: AppShellProblemSummary,
    scope: 'recommendation' | 'track',
  ) => void
  shuffleRecommendation: () => void
  requestExtraPractice: () => void
  toggleStudyMode: () => void
}

export interface PopupAppShellController {
  loadState: 'loading' | 'error' | 'ready'
  data: PopupAppShellData
  view: PopupAppShellView
  studyMode: StudyMode
  status: PopupControllerStatus
  isUpdatingStudyMode: boolean
  canToggleStudyMode: boolean
  canShuffleRecommendation: boolean
  extraPractice: {
    item: SerializedTodayQueue['topRecommendation']
    isLoading: boolean
    hasRequested: boolean
    error: string | null
  }
  actions: PopupAppShellActions
}

const fallbackData = {
  surface: 'popup',
  generatedAt: new Date(0).toISOString(),
  metrics: [
    { label: uiMessage(msgReviewsDue), value: '--' },
    { label: uiMessage(msgStreak), value: '--' },
  ],
  recommendation: {
    title: uiMessage(msgLoadingRecommendation),
    detail: uiMessage(msgTheQueueServiceIsNotConnectedYet),
    category: null,
    reason: null,
    isOverdue: false,
    problem: null,
    dueAt: null,
  },
  activeTrack: {
    state: 'no-active-track',
    trackId: null,
    title: uiMessage(msgLoadingTrack),
    description: null,
    groupTitle: null,
    dueAt: null,
    progress: {
      completedCount: 0,
      totalCount: 0,
      percent: 0,
    },
    detail: uiMessage(msgTheTrackServiceIsNotConnectedYet),
    nextProblem: null,
  },
  settings: {
    appearance: {
      themeMode: 'system',
    },
    practice: {
      mode: 'studyPlan',
    },
  },
  popup: {
    queuePreview: [],
  },
} satisfies PopupAppShellData

export function usePopupAppShellController(): PopupAppShellController {
  const shell = usePopupAppShellData()
  const toggleStudyModeMutation = useToggleStudyMode()
  const [hasRequestedExtraPractice, setHasRequestedExtraPractice] =
    useState(false)
  const extraPracticeRequest = useExtraPractice(
    'popup',
    hasRequestedExtraPractice,
  )
  const [recommendationIndex, setRecommendationIndex] = useState(0)
  const [status, setStatus] = useState<PopupControllerStatus>(null)
  const hasShellData = shell.data !== undefined
  const data = shell.data ?? fallbackData
  const studyMode = data.settings.practice.mode
  const displayData = useMemo(
    () => selectPopupRecommendation(data, recommendationIndex),
    [data, recommendationIndex],
  )
  const view = useMemo(
    () => createPopupAppShellView(displayData),
    [displayData],
  )
  const queryStatus = readShellQueryStatus({
    error: shell.error,
    hasData: hasShellData,
    isError: shell.isError,
    isPending: shell.isPending,
  })
  const canToggleStudyMode =
    hasShellData && !queryStatus?.isError && !toggleStudyModeMutation.isPending

  async function openDashboard(route?: DashboardRoute) {
    try {
      await browser.tabs.create({ url: getDashboardUrl(route) })
    } catch (error) {
      setStatus({
        scope: 'surface',
        message: readErrorMessage(error, uiMessage(msgFailedToOpenDashboard)),
        isError: true,
      })
    }
  }

  async function openProblem(
    problem: AppShellProblemSummary,
    scope: 'recommendation' | 'track',
  ) {
    try {
      await browser.tabs.create({
        url: createLeetCodeProblemUrl(problem.problemSlug),
      })
    } catch (error) {
      setStatus({
        scope,
        message: readErrorMessage(error, uiMessage(msgFailedToOpenProblem)),
        isError: true,
      })
    }
  }

  async function toggleStudyMode() {
    if (!canToggleStudyMode || toggleStudyModeMutation.isPending) {
      return
    }

    setStatus(null)

    try {
      await toggleStudyModeMutation.mutateAsync({
        surface: 'popup',
      })
      setStatus(null)
    } catch (error) {
      setStatus({
        scope: 'track',
        message: readErrorMessage(error, uiMessage(msgFailedToUpdateStudyMode)),
        isError: true,
      })
    }
  }

  return {
    loadState: hasShellData ? 'ready' : shell.isError ? 'error' : 'loading',
    data: displayData,
    view,
    studyMode,
    status: status ?? queryStatus,
    isUpdatingStudyMode: toggleStudyModeMutation.isPending,
    canToggleStudyMode,
    canShuffleRecommendation:
      hasShellData && data.popup.queuePreview.length > 1,
    extraPractice: {
      item: hasRequestedExtraPractice
        ? (extraPracticeRequest.data?.items[0] ?? null)
        : null,
      isLoading: hasRequestedExtraPractice && extraPracticeRequest.isFetching,
      hasRequested: hasRequestedExtraPractice && extraPracticeRequest.isSuccess,
      error:
        hasRequestedExtraPractice && extraPracticeRequest.isError
          ? readErrorMessage(
              extraPracticeRequest.error,
              uiMessage(msgFailedToLoadExtraPractice),
            )
          : null,
    },
    actions: {
      retryLoad: () => {
        void shell.refetch()
      },
      openOverview: () => {
        void openDashboard()
      },
      openSettings: () => {
        void openDashboard('settings')
      },
      openTracks: () => {
        void openDashboard('tracks')
      },
      openProblemDetails: (problemSlug) => {
        void openDashboard({ kind: 'problem', problemSlug })
      },
      openProblem: (problem, scope) => {
        void openProblem(problem, scope)
      },
      shuffleRecommendation: () => {
        if (!hasShellData) {
          return
        }

        setRecommendationIndex((current) => {
          const count = data.popup.queuePreview.length

          return count === 0 ? 0 : (current + 1) % count
        })
      },
      requestExtraPractice: () => {
        if (hasRequestedExtraPractice) {
          void extraPracticeRequest.refetch()
        } else {
          setHasRequestedExtraPractice(true)
        }
      },
      toggleStudyMode: () => {
        void toggleStudyMode()
      },
    },
  }
}

function readShellQueryStatus(input: {
  error: unknown
  hasData: boolean
  isError: boolean
  isPending: boolean
}): PopupControllerStatus {
  if (input.hasData) {
    return null
  }

  if (input.isError) {
    return {
      scope: 'surface',
      message: readErrorMessage(
        input.error,
        uiMessage(msgFailedToLoadPopupData),
      ),
      isError: true,
    }
  }

  if (input.isPending) {
    return {
      scope: 'surface',
      message: uiMessage(msgLoadingPopupData),
      isError: false,
    }
  }

  return null
}
