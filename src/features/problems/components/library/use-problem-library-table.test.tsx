import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createProblemLibraryResponse } from '@/testing/problem-fixtures'

import { useProblemLibraryTable } from './use-problem-library-table'

afterEach(() => vi.useRealTimers())

describe('Library search scheduling', () => {
  it('keeps input current while applying only the settled search to the row model', () => {
    vi.useFakeTimers()
    const rows = createProblemLibraryResponse().rows
    const { result } = renderHook(() => useProblemLibraryTable(rows))
    const originalRows = result.current.table.getFilteredRowModel()
    act(() =>
      result.current.setFilters({
        ...result.current.filters,
        search: 'missing',
      }),
    )
    expect(result.current.filters.search).toBe('missing')
    expect(result.current.table.getFilteredRowModel()).toBe(originalRows)
    act(() => {
      vi.advanceTimersByTime(100)
    })
    act(() =>
      result.current.setFilters({ ...result.current.filters, search: 'other' }),
    )
    act(() => {
      vi.advanceTimersByTime(149)
    })
    expect(result.current.table.getFilteredRowModel()).toBe(originalRows)
    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(result.current.table.getFilteredRowModel().rows).toHaveLength(0)
  })
})
