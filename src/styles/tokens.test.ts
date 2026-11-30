import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const analyticsTokens = readFileSync(
  resolve(process.cwd(), 'src/styles/tokens.css'),
  'utf8',
)

describe('analytics color tokens', () => {
  it('keeps Good teal while Again, Hard, and Easy retain distinct rating semantics', () => {
    const expected = [
      [15, 118, 110],
      [94, 230, 208],
      [94, 230, 208],
    ] as const
    for (const [theme, rgb] of expected.entries()) {
      const good = semanticRgb('--cp-analytics-good', theme)
      good.forEach((channel, index) =>
        expect(channel).toBeCloseTo(rgb[index]!, 1),
      )
      for (const rating of ['again', 'hard', 'easy']) {
        const other = semanticRgb(`--cp-analytics-${rating}`, theme)
        const difference = Math.hypot(
          ...good.map((channel, index) => channel - other[index]!),
        )
        expect(difference).toBeGreaterThan(15)
      }
    }
    expect(analyticsTokens).toContain(
      '--cp-analytics-again: var(--cp-tone-review-again-fg);',
    )
    expect(analyticsTokens).toContain(
      '--cp-analytics-hard: var(--cp-tone-review-hard-fg);',
    )
    expect(analyticsTokens).toContain(
      '--cp-analytics-easy: var(--cp-tone-review-easy-fg);',
    )
  })

  it('defines light and strong semantic health, watch, risk, and workload roles in every theme', () => {
    const tokens = [
      '--cp-analytics-healthy-subtle:',
      '--cp-analytics-healthy-strong:',
      '--cp-analytics-watch-subtle:',
      '--cp-analytics-watch-strong:',
      '--cp-analytics-risk-subtle:',
      '--cp-analytics-risk-strong:',
      '--cp-analytics-due:',
      '--cp-analytics-overdue:',
    ]

    for (const token of tokens) {
      expect(analyticsTokens.split(token)).toHaveLength(4)
    }
  })
})

// Independently evaluate the authored polar OKLab values using the CSS Color 4
// conversion, so a palette drift fails even when its source notation changes.
function semanticRgb(name: string, theme: number): number[] {
  const values = [
    ...analyticsTokens.matchAll(new RegExp(`${name}:\\s*([^;]+);`, 'g')),
  ]
  expect(values).toHaveLength(3)
  const value = values[theme]![1]!.trim()
  const alias = /^var\((--[\w-]+)\)$/.exec(value)
  if (alias) return semanticRgb(alias[1]!, theme)
  const color = /^oklch\(([\d.]+)\s+([\d.]+)\s+([\d.]+)\)$/.exec(value)
  if (!color) throw new Error(`Unsupported authored semantic color: ${value}`)
  const L = Number(color[1]),
    C = Number(color[2]),
    angle = (Number(color[3]) * Math.PI) / 180
  const a = C * Math.cos(angle),
    b = C * Math.sin(angle)
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map(
    (linear) =>
      255 *
      (linear <= 0.0031308
        ? 12.92 * linear
        : 1.055 * linear ** (1 / 2.4) - 0.055),
  )
}
