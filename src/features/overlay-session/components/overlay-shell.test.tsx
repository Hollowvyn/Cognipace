import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { OverlayHintState } from '../hooks/use-leetcode-code-hints'
import type { CodeAnalysisState } from '../hooks/use-leetcode-code-analysis'
import { describe, expect, it, vi } from 'vitest'

import { initialOverlaySessionState } from '../domain'
import type { LeetCodeOverlaySession } from '../hooks/use-leetcode-overlay-session'
import { OverlayShell } from './overlay-shell'

vi.mock('./modes/collapsed/collapsed-overlay', () => ({
  CollapsedOverlay: ({ themeMode }: { themeMode: string }) => (
    <div data-cp-overlay-mode="collapsed">
      <button aria-label="Open Review">Open</button>Collapsed mode: {themeMode}
    </div>
  ),
}))

vi.mock('./modes/docked/docked-overlay', () => ({
  DockedOverlay: ({ themeMode }: { themeMode: string }) => (
    <div data-cp-overlay-mode="docked">
      <button aria-label="Show Overlay">Restore</button>Docked mode: {themeMode}
    </div>
  ),
}))

vi.mock('./modes/expanded/deferred-expanded-overlay', () => ({
  DeferredExpandedOverlay: ({
    themeMode,
    view,
    commands,
  }: {
    themeMode: string
    view: {
      helpSearchQuery: string | null
      problemTitle: string
      hints: OverlayHintState
      aiAnalysis: CodeAnalysisState
    }
    commands: {
      onToggleHints: () => void
      onRevealNextHint: () => void
      onRetryHints: () => void
      onRetryAiAnalysis: () => void
      onSelectExpandedTab: (tab: 'solve' | 'ai' | 'notes') => void
      onSettings: () => void
    }
  }) => (
    <div
      data-help-search-query={view.helpSearchQuery ?? 'unavailable'}
      data-problem-title={view.problemTitle}
      data-testid="expanded-overlay"
      data-cp-overlay-mode="expanded"
    >
      <button aria-label="Collapse Overlay">Collapse</button>
      <button onClick={commands.onToggleHints}>Toggle hints</button>
      <button onClick={commands.onRevealNextHint}>Reveal hint</button>
      <button onClick={commands.onRetryHints}>Retry hints</button>
      <span>Hints: {view.hints?.status ?? 'missing'}</span>
      <button onClick={commands.onRetryAiAnalysis}>Retry AI</button>
      <button onClick={commands.onSettings}>AI Settings</button>
      <button onClick={() => commands.onSelectExpandedTab('ai')}>
        Select AI tab
      </button>
      <span>Analysis: {view.aiAnalysis?.status ?? 'missing'}</span>
      <span>
        Expanded mode: {view.problemTitle}: {themeMode}; Help query:{' '}
        {view.helpSearchQuery ?? 'unavailable'}
      </span>
    </div>
  ),
}))

describe('OverlayShell', () => {
  it('recognises owned focus through shadow-root event retargeting', async () => {
    const user = userEvent.setup()
    const shadowHost = document.createElement('div')
    const shadow = shadowHost.attachShadow({ mode: 'open' })
    const mount = document.createElement('div')
    shadow.append(mount)
    const hostButton = document.createElement('button')
    hostButton.textContent = 'External host action'
    document.body.append(shadowHost, hostButton)
    const bounds = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        return this.hasAttribute('data-cp-overlay-mode')
          ? new DOMRect(100, 100, 300, 200)
          : new DOMRect(200, 200, 40, 40)
      })
    const view = render(<OverlayShell {...createSession()} />, {
      container: mount,
    })
    try {
      const ownedButton = within(mount).getByRole('button', {
        name: 'Open Review',
      })
      const frame = ownedButton.closest('[lang]')
      await user.click(ownedButton)
      expect(shadow.activeElement).toBe(ownedButton)
      expect(frame).not.toHaveAttribute('inert')
      await user.click(hostButton)
      expect(hostButton).toHaveFocus()
      expect(frame).toHaveAttribute('inert')
    } finally {
      view.unmount()
      bounds.mockRestore()
      shadowHost.remove()
      hostButton.remove()
    }
  })

  it('uses English LTR chrome and reveals a completely covered host focus without taking it', async () => {
    const user = userEvent.setup()
    const bounds = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: HTMLElement) {
        return this.hasAttribute('data-cp-overlay-mode')
          ? new DOMRect(100, 100, 300, 200)
          : this.dataset.host === 'partial'
            ? new DOMRect(380, 280, 40, 40)
            : this.dataset.host === 'covered'
              ? new DOMRect(200, 200, 40, 40)
              : new DOMRect(0, 0, 40, 40)
      })
    const session = createSession()
    try {
      render(
        <>
          <button data-host="covered" type="button">
            Covered host action
          </button>
          <button type="button">Clear host action</button>
          <button data-host="partial" type="button">
            Partially covered host action
          </button>
          <OverlayShell {...session} />
        </>,
      )
      const frame = screen
        .getByRole('button', { name: 'Open Review' })
        .closest('[lang]')
      expect(frame).toHaveAttribute('lang', 'en')
      expect(frame).toHaveAttribute('dir', 'ltr')
      await user.click(
        screen.getByRole('button', { name: 'Covered host action' }),
      )
      expect(
        screen.getByRole('button', { name: 'Covered host action' }),
      ).toHaveFocus()
      expect(frame).toHaveAttribute('inert')
      expect(frame).toHaveStyle({ visibility: 'hidden' })
      expect(
        screen.queryByRole('button', { name: 'Open Review' }),
      ).not.toBeInTheDocument()
      await user.click(
        screen.getByRole('button', { name: 'Clear host action' }),
      )
      expect(frame).not.toHaveAttribute('inert')
      expect(screen.getByRole('button', { name: 'Open Review' })).toBeVisible()
      await user.click(
        screen.getByRole('button', { name: 'Partially covered host action' }),
      )
      expect(frame).not.toHaveAttribute('inert')
      expect(
        screen.getByRole('button', { name: 'Partially covered host action' }),
      ).toHaveFocus()
      expect(session.actions.dock).not.toHaveBeenCalled()
      expect(session.actions.submitReview).not.toHaveBeenCalled()
      expect(session.retryAiAnalysis).not.toHaveBeenCalled()
    } finally {
      bounds.mockRestore()
    }
  })

  it.each([
    ['collapsed', 'expanded', 'Collapse Overlay'],
    ['expanded', 'collapsed', 'Open Review'],
    ['collapsed', 'docked', 'Show Overlay'],
    ['expanded', 'docked', 'Show Overlay'],
    ['docked', 'collapsed', 'Open Review'],
    ['docked', 'expanded', 'Collapse Overlay'],
  ] as const)('moves focus from %s to %s', (from, to, target) => {
    const session = createSession()
    const { rerender } = render(
      <OverlayShell
        {...session}
        overlay={{ ...session.overlay, visualMode: from }}
      />,
    )
    screen.getAllByRole('button')[0]?.focus()
    rerender(
      <OverlayShell
        {...session}
        overlay={{ ...session.overlay, visualMode: to }}
      />,
    )
    expect(screen.getByRole('button', { name: target })).toHaveFocus()
    expect(session.actions.submitReview).not.toHaveBeenCalled()
    expect(session.retryAiAnalysis).not.toHaveBeenCalled()
  })

  it('leaves existing host focus alone on initial injection', () => {
    const hostInput = document.createElement('input')
    document.body.append(hostInput)
    hostInput.focus()
    render(<OverlayShell {...createSession()} />)
    expect(hostInput).toHaveFocus()
    hostInput.remove()
  })

  it('marks timer readiness once per active slug after ready render', () => {
    const mark = vi.spyOn(performance, 'mark')
    const session = createSession({
      location: {
        host: 'leetcode.com',
        slug: 'two-sum',
        url: 'https://leetcode.com/problems/two-sum/',
      },
      status: 'reading-page',
    })
    const { rerender } = render(<OverlayShell {...session} />)
    expect(mark).not.toHaveBeenCalledWith('cognipace.overlay.timer-ready')

    rerender(<OverlayShell {...session} status="ready" />)
    expect(mark).toHaveBeenCalledWith('cognipace.overlay.timer-ready')
    rerender(<OverlayShell {...session} status="ready" />)
    expect(
      mark.mock.calls.filter(
        ([name]) => name === 'cognipace.overlay.timer-ready',
      ),
    ).toHaveLength(1)
  })

  it('waits to mark timer readiness until a docked overlay is restored', () => {
    const mark = vi.spyOn(performance, 'mark')
    mark.mockClear()
    const session = createSession({
      location: {
        host: 'leetcode.com',
        slug: 'two-sum',
        url: 'https://leetcode.com/problems/two-sum/',
      },
      overlay: { ...initialOverlaySessionState, visualMode: 'docked' },
    })
    const { rerender } = render(<OverlayShell {...session} />)
    expect(mark).not.toHaveBeenCalledWith('cognipace.overlay.timer-ready')

    rerender(
      <OverlayShell
        {...session}
        overlay={{ ...session.overlay, visualMode: 'collapsed' }}
      />,
    )
    expect(mark).toHaveBeenCalledWith('cognipace.overlay.timer-ready')
    expect(
      mark.mock.calls.filter(
        ([name]) => name === 'cognipace.overlay.timer-ready',
      ),
    ).toHaveLength(1)
  })

  it.each(['ai', 'notes'] as const)(
    'waits for expanded Solve before marking timer readiness from %s',
    (expandedTab) => {
      const mark = vi.spyOn(performance, 'mark')
      mark.mockClear()
      const session = createSession({
        location: {
          host: 'leetcode.com',
          slug: 'two-sum',
          url: 'https://leetcode.com/problems/two-sum/',
        },
        overlay: {
          ...initialOverlaySessionState,
          visualMode: 'expanded',
          expandedTab,
        },
      })
      const { rerender } = render(<OverlayShell {...session} />)
      expect(mark).not.toHaveBeenCalledWith('cognipace.overlay.timer-ready')

      rerender(
        <OverlayShell
          {...session}
          overlay={{ ...session.overlay, expandedTab: 'solve' }}
        />,
      )
      expect(mark).toHaveBeenCalledWith('cognipace.overlay.timer-ready')
    },
  )

  it.each(['locked', 'submitted'] as const)(
    'does not mark disabled %s timer readiness',
    (reason) => {
      const mark = vi.spyOn(performance, 'mark')
      mark.mockClear()
      const session = createSession({
        location: {
          host: 'leetcode.com',
          slug: 'two-sum',
          url: 'https://leetcode.com/problems/two-sum/',
        },
        ...(reason === 'locked'
          ? { timer: { ...createSession().timer, status: 'locked' as const } }
          : {}),
        ...(reason === 'submitted'
          ? {
              overlay: {
                ...initialOverlaySessionState,
                submittedSession: {
                  reviewAttemptId: 'attempt-1',
                  revision: 0,
                  reviewedAt: '2026-01-01T10:00:00.000Z',
                  generation: {
                    localGenerationToken: 'local-1',
                    problemGenerationToken: 'problem-1',
                  },
                  elapsedSeconds: 95,
                  isCorrect: true,
                  lockReason: null,
                  rating: 'good',
                },
              },
            }
          : {}),
      })
      render(<OverlayShell {...session} />)
      expect(mark).not.toHaveBeenCalledWith('cognipace.overlay.timer-ready')
    },
  )

  it('passes session hints and their commands to expanded Help', async () => {
    const user = userEvent.setup()
    const session = createSession({
      overlay: { ...initialOverlaySessionState, visualMode: 'expanded' },
      hints: {
        status: 'ready',
        isOpen: true,
        history: [
          {
            snapshot: { code: '', language: 'typescript', capturedAt: 1 },
            hint: {
              text: 'First pointer',
              strength: 'light',
              progress: 'initial',
            },
          },
        ],
      },
    })
    render(<OverlayShell {...session} />)
    expect(screen.getByText('Hints: ready')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Toggle hints' }))
    await user.click(screen.getByRole('button', { name: 'Reveal hint' }))
    await user.click(screen.getByRole('button', { name: 'Retry hints' }))
    expect(session.actions.toggleHints).toHaveBeenCalledOnce()
    expect(session.actions.revealNextHint).toHaveBeenCalledOnce()
    expect(session.actions.retryHints).toHaveBeenCalledOnce()
  })

  it('wires expanded-tab selection to the session action', async () => {
    const user = userEvent.setup()
    const session = createSession({
      overlay: { ...initialOverlaySessionState, visualMode: 'expanded' },
    })

    render(<OverlayShell {...session} />)
    await user.click(screen.getByRole('button', { name: 'Select AI tab' }))

    expect(session.actions.selectExpandedTab).toHaveBeenCalledWith('ai')
  })

  it.each([
    ['collapsed', 'Collapsed mode: light'],
    ['expanded', 'Expanded mode: Two Sum: light; Help query: Two Sum'],
    ['docked', 'Docked mode: light'],
  ] as const)('routes to the %s mode', (visualMode, text) => {
    render(
      <OverlayShell
        {...createSession({
          context: {
            ...createSession().context!,
            appearance: {
              themeMode: 'light',
            },
          },
          overlay: {
            ...initialOverlaySessionState,
            visualMode,
          },
        })}
      />,
    )

    expect(screen.getByText(text)).toBeInTheDocument()
  })

  it('wires the scored report and actual recovery commands to expanded mode', async () => {
    const user = userEvent.setup()
    const session = createSession({
      aiAnalysis: {
        status: 'unavailable',
        message: 'Configure AI.',
        canRetry: true,
        showSettings: true,
      },
      overlay: { ...initialOverlaySessionState, visualMode: 'expanded' },
    })
    render(<OverlayShell {...session} />)
    expect(screen.getByText('Analysis: unavailable')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Retry AI' }))
    await user.click(screen.getByRole('button', { name: 'AI Settings' }))
    expect(session.retryAiAnalysis).toHaveBeenCalledOnce()
    expect(session.actions.openSettings).toHaveBeenCalledOnce()
  })

  it('falls back to the LeetCode slug for the expanded Help query', () => {
    const session = createSession()

    render(
      <OverlayShell
        {...createSession({
          context: {
            ...session.context!,
            problem: null,
          },
          location: {
            host: 'leetcode.com',
            slug: 'search-in-rotated-sorted-array',
            url: 'https://leetcode.com/problems/search-in-rotated-sorted-array/',
          },
          overlay: {
            ...initialOverlaySessionState,
            visualMode: 'expanded',
          },
        })}
      />,
    )

    expect(
      screen.getByText(
        'Expanded mode: search-in-rotated-sorted-array: system; Help query: search-in-rotated-sorted-array',
      ),
    ).toBeInTheDocument()
  })

  it('keeps fallback metadata visible while Help uses the stored title', () => {
    render(
      <OverlayShell
        {...createSession({
          metadata: createFallbackMetadata('Fallback page title'),
          overlay: {
            ...initialOverlaySessionState,
            visualMode: 'expanded',
          },
        })}
      />,
    )

    const expandedOverlay = screen.getByTestId('expanded-overlay')

    expect(expandedOverlay).toHaveAttribute(
      'data-problem-title',
      'Fallback page title',
    )
    expect(expandedOverlay).toHaveAttribute('data-help-search-query', 'Two Sum')
  })

  it('keeps fallback metadata visible while Help uses the slug without context', () => {
    const location = {
      host: 'leetcode.com',
      slug: 'search-in-rotated-sorted-array',
      url: 'https://leetcode.com/problems/search-in-rotated-sorted-array/',
    }

    render(
      <OverlayShell
        {...createSession({
          context: null,
          location,
          metadata: createFallbackMetadata('Fallback page title', location),
          overlay: {
            ...initialOverlaySessionState,
            visualMode: 'expanded',
          },
        })}
      />,
    )

    const expandedOverlay = screen.getByTestId('expanded-overlay')

    expect(expandedOverlay).toHaveAttribute(
      'data-problem-title',
      'Fallback page title',
    )
    expect(expandedOverlay).toHaveAttribute(
      'data-help-search-query',
      'search-in-rotated-sorted-array',
    )
  })

  it('prefers captured metadata for display and Help', () => {
    const location = {
      host: 'leetcode.com',
      slug: 'search-in-rotated-sorted-array',
      url: 'https://leetcode.com/problems/search-in-rotated-sorted-array/',
    }

    render(
      <OverlayShell
        {...createSession({
          location,
          metadata: {
            ...createFallbackMetadata('Captured page title', location),
            confidence: 'high',
            source: 'graphql',
          },
          overlay: {
            ...initialOverlaySessionState,
            visualMode: 'expanded',
          },
        })}
      />,
    )

    const expandedOverlay = screen.getByTestId('expanded-overlay')

    expect(expandedOverlay).toHaveAttribute(
      'data-problem-title',
      'Captured page title',
    )
    expect(expandedOverlay).toHaveAttribute(
      'data-help-search-query',
      'Captured page title',
    )
  })
})

function createSession(
  overrides: Partial<LeetCodeOverlaySession> = {},
): LeetCodeOverlaySession {
  return {
    actions: {
      collapse: vi.fn(),
      dock: vi.fn(),
      expand: vi.fn(),
      failReview: vi.fn(),
      openSettings: vi.fn(),
      pauseTimer: vi.fn(),
      prepareQuickSubmit: vi.fn(),
      resetTimer: vi.fn(),
      restartLocalSession: vi.fn(),
      restore: vi.fn(),
      saveLeetCodeSubmissionResult: vi.fn(),
      selectExpandedTab: vi.fn(),
      selectRating: vi.fn(),
      startTimer: vi.fn(),
      submitReview: vi.fn(),
      updateReview: vi.fn(),
      retryReview: vi.fn(),
      toggleHints: vi.fn(),
      revealNextHint: vi.fn(),
      retryHints: vi.fn(),
    },
    context: {
      appearance: {
        themeMode: 'system',
      },
      automation: {
        autoDetectSolved: false,
      },
      nextStep: null,
      practice: null,
      problem: {
        difficulty: 'easy',
        isPremium: false,
        problemSlug: 'two-sum',
        title: 'Two Sum',
      },
      timing: {
        requireSolveTime: false,
        strictTiming: false,
        timeTargetsMinutes: {
          easy: 20,
          medium: 35,
          hard: 50,
        },
      },
      aiAssessmentEnabled: false,
      aiAssessmentAvailable: false,
    },
    feedback: null,
    location: null,
    metadata: null,
    overlay: initialOverlaySessionState,
    preview: { status: 'loading' },
    status: 'ready',
    timer: {
      elapsedSeconds: 0,
      isOverTarget: false,
      status: 'idle',
      targetSeconds: 20 * 60,
    },
    hints: { status: 'idle', isOpen: false },
    aiAnalysis: { status: 'idle' },
    retryAiAnalysis: vi.fn(),
    retryAiAnalysisArchive: vi.fn(),
    retryAiImplementationArchive: vi.fn(),
    notes: null,
    aiImplementation: { status: 'idle' },
    generateAiImplementation: vi.fn(),
    ...overrides,
  }
}

function createFallbackMetadata(
  title: string,
  location = {
    host: 'leetcode.com',
    slug: 'two-sum',
    url: 'https://leetcode.com/problems/two-sum/',
  },
): NonNullable<LeetCodeOverlaySession['metadata']> {
  return {
    capturedAt: 1,
    confidence: 'low',
    difficulty: 'Unknown',
    frontendId: null,
    isPremium: null,
    location,
    source: 'fallback',
    title,
    topics: [],
  }
}
