import { describe, expect, it } from 'vitest'

import {
  formatMetric,
  formatPercentMetric,
  formatProblemLibraryStatus,
  getProblemLibraryStatusTone,
} from './problem-library-formatting'

describe('problem library status formatting', () => {
  it('uses the user-facing label for every library status', () => {
    expect(formatProblemLibraryStatus('not-started')).toBe('New')
    expect(formatProblemLibraryStatus('overdue')).toBe('Overdue')
    expect(formatProblemLibraryStatus('due')).toBe('Due today')
    expect(formatProblemLibraryStatus('scheduled')).toBe('Scheduled')
    expect(formatProblemLibraryStatus('suspended')).toBe('Suspended')
  })

  it('preserves the overdue danger tone', () => {
    expect(getProblemLibraryStatusTone('overdue')).toBe('danger')
  })

  it('keeps missing metrics distinct from zero and formats fractional day units', () => {
    expect(formatMetric(null, 'd')).toBe('None')
    expect(formatMetric(0, 'd')).toBe('0d')
    expect(formatMetric(1.25, 'd')).toBe('1.25d')
    expect(formatMetric(12345.25, ' kg')).toBe('12,345.25 kg')
  })

  it('preserves both ratio and percentage inputs without hiding measured zero', () => {
    expect(formatPercentMetric(null)).toBe('None')
    expect(formatPercentMetric(0)).toBe('0%')
    expect(formatPercentMetric(0.955)).toBe('96%')
    expect(formatPercentMetric(95.5)).toBe('96%')
  })
})
