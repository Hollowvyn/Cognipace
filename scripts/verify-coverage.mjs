import { readFile, writeFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'
import {
  checkCoverage,
  createBaseline,
  normalizeCoverage,
} from './coverage-policy.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const tests = JSON.parse(
  await readFile(
    path.join(root, 'test-results/coverage/test-results.json'),
    'utf8',
  ),
)
assert.ok(
  tests.success && tests.numFailedTests === 0 && tests.numPassedTests > 0,
  'COVERAGE_GATE: only a successful complete unit run can establish or check a baseline.',
)
const summary = JSON.parse(
  await readFile(
    path.join(root, 'test-results/coverage/coverage-summary.json'),
    'utf8',
  ),
)
const coverage = normalizeCoverage(summary, root)
const baselinePath = path.join(root, 'scripts/coverage-baseline.json')

// Keep the same production inventory as Vitest's include/exclude policy.
async function inventory(directory) {
  const files = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'testing') files.push(...(await inventory(filename)))
    } else if (
      /\.(ts|tsx)$/.test(entry.name) &&
      !/\.test\.(ts|tsx)$|\.d\.ts$/.test(entry.name) &&
      filename !== path.join(root, 'src/platform/db/migration-sql.ts')
    )
      files.push(filename)
  }
  return files
}
const missing = (await inventory(path.join(root, 'src')))
  .map((filename) => path.relative(root, filename).split(path.sep).join('/'))
  .filter((filename) => !coverage[filename])
assert.equal(
  missing.length,
  0,
  `COVERAGE_GATE: production files missing from collection: ${missing.join(', ')}`,
)

if (process.argv.includes('--record')) {
  assert.ok(
    process.env.CI !== 'true',
    'CI must never rewrite the reviewed baseline.',
  )
  await writeFile(
    baselinePath,
    JSON.stringify(createBaseline(coverage), null, 2) + '\n',
  )
  console.log(
    `Recorded coverage for ${Object.keys(coverage).length - 1} production files. Review baseline changes explicitly.`,
  )
} else {
  const baseline = JSON.parse(await readFile(baselinePath, 'utf8'))
  const failures = checkCoverage(coverage, baseline)
  assert.equal(failures.length, 0, `COVERAGE_GATE:\n${failures.join('\n')}`)
  console.log(
    `Coverage gate: all four metrics retained across ${Object.keys(coverage).length - 1} production files.`,
  )
}
