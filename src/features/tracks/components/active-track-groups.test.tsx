import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import {
  createSerializedActiveTrack,
  createSerializedTrackGroup,
} from '@/testing/track-fixtures'
import { createQueryTestHarness } from '@/testing/query-test-harness'

import { ActiveTrackWorkspace } from './active-track-workspace'

describe('Track group tab navigation', () => {
  it('uses one tab stop, wrapping arrows and Home/End with valid named panels', async () => {
    const user = userEvent.setup()
    const groups = ['First', 'Second', 'Third'].map((title, index) =>
      createSerializedTrackGroup({
        id: `group-${index}`,
        title,
        position: index + 1,
      }),
    )
    const { wrapper } = createQueryTestHarness()
    render(
      <ActiveTrackWorkspace
        activeTrack={createSerializedActiveTrack({ activeGroup: groups[0]! })!}
        confirmation={{ begin: vi.fn(), dialog: null, pending: false }}
        dueCount={0}
        generatedAt="2026-11-29T12:00:00.000Z"
        groups={groups}
        renderEditProblemAction={() => null}
        renderEditTrackAction={() => null}
        rows={[]}
      />,
      { wrapper },
    )
    const tabs = screen.getAllByRole('tab')
    expect(tabs.map((tab) => tab.tabIndex)).toEqual([0, -1, -1])
    tabs[0]!.focus()
    await user.keyboard('{ArrowRight}')
    expect(tabs[1]).toHaveFocus()
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{End}')
    expect(tabs[2]).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(tabs[0]).toHaveFocus()
    await user.keyboard('{ArrowLeft}')
    expect(tabs[2]).toHaveFocus()
    await user.keyboard('{Home}')
    expect(tabs[0]).toHaveFocus()
    for (const tab of tabs) {
      const panel = document.getElementById(tab.getAttribute('aria-controls')!)
      expect(panel).toHaveAttribute('role', 'tabpanel')
      expect(panel).toHaveAttribute('aria-labelledby', tab.id)
      expect(panel?.hidden).toBe(tab.getAttribute('aria-selected') !== 'true')
    }
  })
})
