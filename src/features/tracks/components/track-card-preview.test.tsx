import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { sendMessage } from '@/extension/runtime-client'
import {
  createSerializedProblem,
  createProblemLibraryResponse,
} from '@/testing/problem-fixtures'
import { createQueryTestHarness } from '@/testing/query-test-harness'
import { createTrackForEditResponse } from '@/testing/track-fixtures'

import { TrackCardPreview } from './track-card-preview'

vi.mock('@/extension/runtime-client', () => ({ sendMessage: vi.fn() }))

describe('TrackCardPreview row bounds', () => {
  beforeEach(() => vi.clearAllMocks())

  it('mounts a page of the open group and keeps every logical row reachable', async () => {
    const user = userEvent.setup()
    const slugs = Array.from(
      { length: 61 },
      (_, index) => `problem-${index + 1}`,
    )
    const baseRow = createProblemLibraryResponse().rows[0]!
    vi.mocked(sendMessage).mockResolvedValue(
      createTrackForEditResponse({
        groups: [
          {
            id: 'first',
            title: 'First group',
            position: 1,
            problemSlugs: slugs,
          },
          {
            id: 'second',
            title: 'Second group',
            position: 2,
            problemSlugs: ['deferred-problem'],
          },
        ],
        problemRows: [...slugs, 'deferred-problem'].map((slug) => ({
          ...baseRow,
          problem: createSerializedProblem({ slug, title: slug }),
        })),
      }),
    )
    const { wrapper } = createQueryTestHarness()
    render(<TrackCardPreview onRetry={vi.fn()} trackId="track" />, { wrapper })
    const list = await screen.findByRole('list', {
      name: 'First group problems',
    })
    expect(within(list).getAllByRole('listitem')).toHaveLength(25)
    expect(screen.queryByText('deferred-problem')).not.toBeInTheDocument()
    expect(screen.queryByText('problem-26')).not.toBeInTheDocument()
    await user.click(
      screen.getByRole('button', { name: 'Next First group preview page' }),
    )
    expect(within(list).getAllByRole('listitem')).toHaveLength(25)
    expect(list).toHaveAttribute('start', '26')
    expect(list).toHaveFocus()
    expect(screen.getByText('problem-26')).toBeVisible()
    await user.click(
      screen.getByRole('button', { name: 'Next First group preview page' }),
    )
    expect(within(list).getAllByRole('listitem')).toHaveLength(11)
    expect(list).toHaveAttribute('start', '51')
    expect(screen.getByText('problem-61')).toBeVisible()
    const second = screen.getByLabelText('Second group group')
    await user.click(within(second).getByText('Second group'))
    expect(await screen.findByText('deferred-problem')).toBeVisible()
    await user.click(within(second).getByText('Second group'))
    expect(screen.queryByText('deferred-problem')).not.toBeInTheDocument()
  })
})
