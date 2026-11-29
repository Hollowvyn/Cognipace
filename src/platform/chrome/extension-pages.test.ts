import { describe, expect, it, vi } from 'vitest'
import { dashboardRouteSchema, getDashboardUrl } from './extension-pages'

vi.mock('wxt/browser', () => ({
  browser: {
    runtime: { getURL: (path: string) => 'chrome-extension://test' + path },
  },
}))

describe('dashboard destination', () => {
  it('preserves existing dashboard opens', () => {
    expect(getDashboardUrl()).toBe('chrome-extension://test/dashboard.html')
    expect(getDashboardUrl('settings')).toBe(
      'chrome-extension://test/dashboard.html#/settings',
    )
    expect(getDashboardUrl('tracks')).toBe(
      'chrome-extension://test/dashboard.html#/tracks',
    )
  })

  it('opens canonical problem and history destinations with encoded selection', () => {
    expect(getDashboardUrl({ kind: 'problem', problemSlug: 'two-sum' })).toBe(
      'chrome-extension://test/dashboard.html#/library/problems/two-sum',
    )
    expect(
      getDashboardUrl({
        kind: 'problem',
        problemSlug: 'two-sum',
        view: 'history',
        submissionId: 'entry:old&view=notes',
      }),
    ).toBe(
      'chrome-extension://test/dashboard.html#/library/problems/two-sum?view=history&submissionId=entry%3Aold%26view%3Dnotes',
    )
  })

  it('keeps the actual catalog slug new out of the Add Problem modal route', () => {
    expect(
      getDashboardUrl({ kind: 'problem', problemSlug: 'new', view: 'history' }),
    ).toBe(
      'chrome-extension://test/dashboard.html#/library/problems/new/details?view=history',
    )
  })

  it.each([
    { kind: 'problem', problemSlug: '../settings' },
    { kind: 'problem', problemSlug: 'https://leetcode.com/problems/two-sum/' },
    { kind: 'problem', problemSlug: 'two-sum%2Fedit' },
    { kind: 'problem', problemSlug: 'two-sum', view: 'settings' },
    { kind: 'problem', problemSlug: 'two-sum', submissionId: ' ' },
    { kind: 'problem', problemSlug: 'two-sum', submissionId: 'x'.repeat(161) },
    { kind: 'problem', problemSlug: 'two-sum', url: 'about:blank' },
  ])('rejects invalid problem destination %j', (route) => {
    expect(dashboardRouteSchema.safeParse(route).success).toBe(false)
  })
})
