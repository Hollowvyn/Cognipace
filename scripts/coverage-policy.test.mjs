import { describe, expect, it } from 'vitest'
import { checkCoverage, createBaseline } from './coverage-policy.mjs'

const counters = (covered, total) =>
  Object.fromEntries(
    ['statements', 'branches', 'functions', 'lines'].map((metric) => [
      metric,
      { covered, total },
    ]),
  )
const report = { total: counters(9, 10), 'src/example.ts': counters(9, 10) }
const baseline = createBaseline(report)

describe('the required coverage gate', () => {
  it('accepts the explicitly recorded baseline', () => {
    expect(checkCoverage(report, baseline)).toEqual([])
  })
  it('rejects a per-file drop even when the global score improves', () => {
    expect(
      checkCoverage(
        { total: counters(10, 10), 'src/example.ts': counters(8, 10) },
        baseline,
      ),
    ).toHaveLength(4)
  })
  it('rejects added uncovered production logic', () => {
    expect(
      checkCoverage({ ...report, 'src/new.ts': counters(0, 20) }, baseline),
    ).toHaveLength(4)
  })
})
