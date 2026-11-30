import { act, renderHook } from '@testing-library/react'
import type { PointerEvent } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useDockedOverlayDrag } from './use-docked-overlay-drag'

afterEach(() => vi.restoreAllMocks())

describe('Dock drag scheduling', () => {
  it('measures once at gesture start and batches pointer updates into one frame', () => {
    const frames = new Map<number, FrameRequestCallback>()
    let nextId = 0
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.set(++nextId, callback)
      return nextId
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
      frames.delete(id)
    })
    const target = document.createElement('button')
    const bounds = vi
      .spyOn(target, 'getBoundingClientRect')
      .mockReturnValue(new DOMRect(0, window.innerHeight - 24 - 132, 44, 132))
    const { result, unmount } = renderHook(() => useDockedOverlayDrag())
    function flushFrame() {
      const pending = [...frames.values()]
      frames.clear()
      act(() => {
        for (const callback of pending) callback(0)
      })
    }
    function event(clientY: number) {
      return {
        button: 0,
        clientY,
        currentTarget: target,
        pointerId: 1,
      } as unknown as PointerEvent<HTMLElement>
    }
    flushFrame()
    act(() => {
      result.current.handlePointerDown(event(300))
      result.current.handlePointerMove(event(280))
      result.current.handlePointerMove(event(260))
      result.current.handlePointerMove(event(240))
    })
    expect(bounds).toHaveBeenCalledTimes(1)
    expect(result.current.dockOffsetY).toBe(0)
    expect(frames.size).toBe(1)
    flushFrame()
    expect(result.current.dockOffsetY).toBe(-60)
    act(() => result.current.handlePointerUp(event(240)))
    expect(result.current.shouldSuppressRestoreClick()).toBe(true)
    expect(result.current.shouldSuppressRestoreClick()).toBe(false)
    act(() => result.current.handlePointerMove(event(200)))
    expect(frames.size).toBe(0)
    unmount()
  })

  it('keeps the enlarged dock within its actual inset after moving it repeatedly', () => {
    const frames: FrameRequestCallback[] = []
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      frames.push(callback)
      return frames.length
    })
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {})
    const dock = document.createElement('aside')
    dock.style.scrollMarginBlockStart = '32px'
    let offset = 0
    const restingTop = window.innerHeight - 48 - 264
    vi.spyOn(dock, 'getBoundingClientRect').mockImplementation(
      () => new DOMRect(0, restingTop + offset, 88, 264),
    )
    const { result, unmount } = renderHook(() => useDockedOverlayDrag())
    result.current.dockRef.current = dock
    function flush() {
      act(() => {
        for (const callback of frames.splice(0)) callback(0)
      })
      offset = result.current.dockOffsetY
    }
    flush()
    for (let step = 0; step < 30; step++) {
      act(() => result.current.moveUp())
      flush()
    }
    expect(restingTop + result.current.dockOffsetY).toBe(32)
    expect(result.current.canMoveUp).toBe(false)
    act(() => result.current.moveDown())
    flush()
    expect(restingTop + result.current.dockOffsetY).toBe(80)
    expect(result.current.canMoveUp).toBe(true)
    unmount()
  })
})
