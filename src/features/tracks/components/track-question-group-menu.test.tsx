import { act, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { TrackQuestionGroupMenu } from './track-question-group-menu'

afterEach(() => vi.restoreAllMocks())

describe('TrackQuestionGroupMenu positioning', () => {
  it('coalesces scrolling into a frame without remeasuring intrinsic height', () => {
    const frames = new Map<number, FrameRequestCallback>()
    let nextFrame = 0
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.set(++nextFrame, callback)
      return nextFrame
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      frames.delete(id)
    })
    const bounds = vi
      .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(200, 200, 80, 32))
    const height = vi
      .spyOn(Element.prototype, 'scrollHeight', 'get')
      .mockReturnValue(300)
    const { unmount } = render(
      <TrackQuestionGroupMenu
        destinations={[{ key: 'target', title: 'Target', problemSlugs: [] }]}
        isOpen
        onMove={vi.fn()}
        onOpenChange={vi.fn()}
        title="Two Sum"
      />,
    )
    function flushFrame() {
      const pending = [...frames.values()]
      frames.clear()
      act(() => {
        for (const callback of pending) callback(0)
      })
    }
    flushFrame()
    flushFrame()
    bounds.mockClear()
    height.mockClear()
    fireEvent.scroll(window)
    fireEvent.scroll(window)
    fireEvent.scroll(window)
    expect(bounds).not.toHaveBeenCalled()
    expect(frames.size).toBe(1)
    flushFrame()
    expect(bounds).toHaveBeenCalledTimes(1)
    expect(height).not.toHaveBeenCalled()
    fireEvent.scroll(window)
    unmount()
    expect(frames.size).toBe(0)
  })
})
