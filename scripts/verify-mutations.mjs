import { readFile, mkdir, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const { minimumScore, cases } = JSON.parse(
  await readFile(new URL('./mutation-cases.json', import.meta.url), 'utf8'),
)
const output = path.join(root, 'test-results/mutation')
await mkdir(output, { recursive: true })
const vitest = path.join(root, 'node_modules/vitest/vitest.mjs')

async function run(name, files, mutation) {
  const reportPath = path.join(output, `${name}.json`)
  const args = [
    vitest,
    'run',
    '--config',
    'vitest.mutation.config.mjs',
    ...files,
    '--reporter=json',
    `--outputFile=${reportPath}`,
  ]
  if (mutation) args.push('--testNamePattern', mutation.testName)
  const child = spawn(process.execPath, args, {
    cwd: root,
    env: { ...process.env, COGNIPACE_MUTATION: mutation?.id ?? '' },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const chunks = []
  child.stdout.on('data', (chunk) => chunks.push(chunk))
  child.stderr.on('data', (chunk) => chunks.push(chunk))
  const code = await new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('exit', resolve)
  })
  const text = Buffer.concat(chunks).toString('utf8')
  await writeFile(path.join(output, `${name}.log`), text)
  let report
  try {
    report = JSON.parse(await readFile(reportPath, 'utf8'))
  } catch {
    /* Fail closed below. */
  }
  return { code, text, report }
}

const baseline = await run('baseline', [
  ...new Set(cases.map((item) => item.testFile)),
])
assert.equal(
  baseline.code,
  0,
  'MUTATION_GATE: baseline must pass; see test-results/mutation/baseline.log',
)
assert.ok(
  baseline.report?.numPassedTests > 0 && baseline.report.numFailedTests === 0,
  'MUTATION_GATE: baseline must contain passing assertions',
)

const results = []
for (const mutation of cases) {
  const { code, text, report } = await run(
    mutation.id,
    [mutation.testFile],
    mutation,
  )
  const failed = report?.testResults
    ?.flatMap((file) => file.assertionResults ?? [])
    .filter(
      (test) => test.status === 'failed' && test.title === mutation.testName,
    )
  const killed =
    code !== 0 &&
    text.includes(`COGNIPACE_MUTATION_APPLIED:${mutation.id}`) &&
    failed?.length === 1 &&
    failed[0].failureMessages.some((message) =>
      message.includes('AssertionError'),
    )
  results.push({
    id: mutation.id,
    surface: mutation.surface,
    killed,
    assertion: mutation.testName,
    applied: text.includes(`COGNIPACE_MUTATION_APPLIED:${mutation.id}`),
  })
}
const score =
  (100 * results.filter((item) => item.killed).length) / results.length
await writeFile(
  path.join(output, 'score.json'),
  JSON.stringify(
    {
      scope:
        'Versioned six-mutant behavior boundary sample; not a repository-wide score.',
      minimumScore,
      score,
      results,
    },
    null,
    2,
  ) + '\n',
)
assert.ok(
  score >= minimumScore,
  `MUTATION_GATE: ${score}% is below ${minimumScore}%; see test-results/mutation/score.json`,
)
console.log(
  `Mutation gate: ${results.length}/${results.length} actual source mutations rejected (${score}%).`,
)
