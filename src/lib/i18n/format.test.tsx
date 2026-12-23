import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  compareDisplayText,
  displayDate,
  displayNumber,
  displayPercent,
  getDisplayLocale,
  message,
} from './index'
import { messageParts } from './react'

afterEach(() => vi.restoreAllMocks())

describe('display locale and value formatting', () => {
  it('sorts displayed titles using the same browser preference fallback', () => {
    const languages = vi.spyOn(navigator, 'languages', 'get')
    languages.mockReturnValue(['sv-SE'])
    expect(compareDisplayText('ä', 'z')).toBeGreaterThan(0)
    languages.mockReturnValue(['de-DE'])
    expect(compareDisplayText('ä', 'z')).toBeLessThan(0)
  })
  it('uses the first supported browser preference and an explicit fallback', () => {
    expect(
      getDisplayLocale(['invalid_locale', 'xx-XY', 'de-DE', 'en-US']),
    ).toBe('de-DE')
    expect(getDisplayLocale(['invalid_locale', 'xx-XY'])).toBe('en-US')
    expect(getDisplayLocale([])).toBe('en-US')
  })

  it('reads navigator preferences without falling back to the test runtime locale', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['de-DE', 'ja-JP'])
    expect(displayNumber(1234.5)).toBe('1.234,5')
    expect(displayPercent(0.625, { maximumFractionDigits: 1 })).toBe(
      '62,5\u00a0%',
    )
  })

  it('formats dates in the requested study time zone, independently of display locale', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['ja-JP'])
    expect(
      displayDate('2026-01-02T02:30:00.000Z', {
        dateStyle: 'long',
        timeZone: 'America/Los_Angeles',
      }),
    ).toBe('2026年1月1日')
    expect(
      displayDate('2026-01-02T02:30:00.000Z', {
        dateStyle: 'long',
        timeZone: 'Asia/Tokyo',
      }),
    ).toBe('2026年1月2日')
  })

  it('formats Arabic digits without changing the supported English message grammar', () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['ar-EG'])
    expect(displayNumber(1234)).toBe('١٬٢٣٤')
    const definition = {
      plural: 'count',
      one: '{count} review',
      other: '{count} reviews',
    } as const
    expect([0, 1, 2].map((count) => message(definition, { count }))).toEqual([
      '٠ reviews',
      '١ review',
      '٢ reviews',
    ])
  })
})

describe('complete catalog messages', () => {
  it('selects independent noun forms in one complete multi-count message', () => {
    const definition = {
      text: '{reviews} {reviewUnit} across {days} {dayUnit}.',
      quantities: {
        reviewUnit: { count: 'reviews', one: 'review', other: 'reviews' },
        dayUnit: { count: 'days', one: 'day', other: 'days' },
      },
    } as const
    expect(message(definition, { reviews: 1, days: 2 })).toBe(
      '1 review across 2 days.',
    )
    expect(message(definition, { reviews: 0, days: 1 })).toBe(
      '0 reviews across 1 day.',
    )
  })
  it('substitutes named values in catalog order and selects plural categories', () => {
    const definition = {
      plural: 'count',
      one: '{title}: {count} question remaining',
      other: '{title}: {count} questions remaining',
    } as const
    expect(
      [0, 1, 2].map((count) => message(definition, { count, title: 'Plan' })),
    ).toEqual([
      'Plan: 0 questions remaining',
      'Plan: 1 question remaining',
      'Plan: 2 questions remaining',
    ])
    expect(
      message('{second}, then {first}.', { first: 'A', second: 'B' }),
    ).toBe('B, then A.')
  })

  it('preserves rich placeholders and long mixed-direction user content', () => {
    const title = 'خطة שלום — A substantially longer practice title'
    render(
      <p>
        {messageParts('Next: {title}. {action}', {
          action: <a href="/problem">Open problem</a>,
          title: <bdi>{title}</bdi>,
        })}
      </p>,
    )
    expect(screen.getByRole('link', { name: 'Open problem' })).toHaveAttribute(
      'href',
      '/problem',
    )
    expect(screen.getByText(title).tagName).toBe('BDI')
    expect(screen.getByText(/Next:/).textContent).toBe(
      `Next: ${title}. Open problem`,
    )
  })

  it('reports a missing named value instead of silently rendering broken guidance', () => {
    expect(() => message('Review {count} questions.')).toThrow('count')
  })
})
