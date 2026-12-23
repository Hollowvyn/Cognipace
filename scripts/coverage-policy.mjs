import path from 'node:path'

export const metrics = ['statements', 'branches', 'functions', 'lines']
export const newFileMinimum = {
  statements: 80,
  branches: 70,
  functions: 80,
  lines: 80,
}
const percent = (value) =>
  value.total === 0 ? 100 : (100 * value.covered) / value.total

export function normalizeCoverage(summary, root) {
  return Object.fromEntries(
    Object.entries(summary)
      .map(([filename, values]) => [
        filename === 'total'
          ? 'total'
          : path.relative(root, filename).split(path.sep).join('/'),
        Object.fromEntries(
          metrics.map((metric) => [
            metric,
            {
              covered: values[metric].covered,
              total: values[metric].total,
            },
          ]),
        ),
      ])
      .sort(([a], [b]) => a.localeCompare(b)),
  )
}

export function createBaseline(coverage) {
  return {
    schemaVersion: 1,
    policy:
      'No per-file or global regression in any metric. New production files require the documented minimum. Baseline changes require code review; CI never updates it.',
    newFileMinimum,
    files: Object.fromEntries(
      Object.entries(coverage).map(([filename, values]) => [
        filename,
        Object.fromEntries(
          metrics.map((metric) => [metric, percent(values[metric])]),
        ),
      ]),
    ),
  }
}

export function checkCoverage(coverage, baseline) {
  const failures = []
  for (const [filename, values] of Object.entries(coverage)) {
    const minimum = baseline.files[filename] ?? baseline.newFileMinimum
    for (const metric of metrics) {
      if (
        !values[metric] ||
        !Number.isFinite(values[metric].covered) ||
        !Number.isFinite(values[metric].total)
      ) {
        failures.push(`${filename}: missing ${metric}`)
        continue
      }
      const actual = percent(values[metric])
      if (actual + 0.000001 < minimum[metric])
        failures.push(
          `${filename}: ${metric} ${actual.toFixed(3)}% < ${minimum[metric].toFixed(3)}%`,
        )
    }
  }
  for (const filename of Object.keys(baseline.files)) {
    if (filename === 'total') {
      if (!coverage.total) failures.push('Missing global coverage')
    }
    // Removed source files may leave the baseline. Existing files cannot vanish
    // from collection; the CLI checks the source inventory independently.
  }
  return failures
}
