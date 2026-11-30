import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { measurePackage, budgets } from './package-budget.mjs'
import { transparentPng } from './transparent-png.mjs'

const repository = fileURLToPath(new URL('../../', import.meta.url))
const packagePath = path.resolve(
  process.env.COGNIPACE_EXTENSION_PATH ??
    path.join(repository, 'dist/chrome-mv3'),
)
const output = path.join(repository, 'test-results/packaged-controls')
await fs.mkdir(output, { recursive: true })
const results = []
const selected = process.argv
  .find((argument) => argument.startsWith('--only='))
  ?.slice(7)

async function execute(
  name,
  args,
  { mutation = '', packageOverride = packagePath } = {},
) {
  const filename = path.join(output, `${name}.log`)
  const chunks = []
  const child = spawn(process.execPath, args, {
    cwd: repository,
    env: {
      ...process.env,
      CI: 'true',
      COGNIPACE_GATE_MUTATION: mutation,
      COGNIPACE_EXTENSION_PATH: packageOverride,
      COGNIPACE_REPORT_ROOT: path.join(output, name),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  child.stdout.on('data', (chunk) => chunks.push(chunk))
  child.stderr.on('data', (chunk) => chunks.push(chunk))
  const code = await new Promise((resolve, reject) => {
    child.on('error', reject)
    child.on('exit', (status) => resolve(status ?? 1))
  })
  const text = Buffer.concat(chunks).toString('utf8')
  await fs.writeFile(filename, text)
  return { code, text, filename }
}

const playwright = path.join(repository, 'node_modules/@playwright/test/cli.js')
for (const [name, grep, marker] of [
  ['a11y', 'axe dashboard routes', 'AXE_GATE:library'],
  [
    'persistence',
    'packaged overlay rating',
    'PERSISTENCE_GATE: note must survive',
  ],
  ['startup', 'interaction budget dashboard', 'STARTUP_BUDGET_GATE:dashboard'],
  ['visual', 'reviewed pixels light 1280', 'VISUAL_GATE:library-bulk-dialog'],
]) {
  if (selected && selected !== name) continue
  const args = [
    playwright,
    'test',
    '--config',
    'playwright.config.mjs',
    '--grep',
    grep,
  ]
  const positive = await execute(`${name}-positive`, args)
  if (positive.code !== 0)
    throw new Error(
      `Control prerequisite failed (${name}); see ${positive.filename}`,
    )
  const negative = await execute(`${name}-negative`, args, { mutation: name })
  const rejected = negative.code !== 0 && negative.text.includes(marker)
  results.push({
    name,
    rejected,
    positiveLog: positive.filename,
    negativeLog: negative.filename,
  })
  await fs.writeFile(
    path.join(output, 'results.json'),
    JSON.stringify(results, null, 2) + '\n',
  )
  if (!rejected)
    throw new Error(
      `The actual ${name} gate did not reject its deliberate regression; see ${negative.filename}`,
    )
  console.log(
    `${name}: passing state accepted; deliberate regression rejected by ${marker}`,
  )
}

if (!selected || selected === 'bytes') {
  const bytes = await execute('bytes-positive', [
    path.join(repository, 'tests/e2e/package-budget.mjs'),
  ])
  if (bytes.code !== 0)
    throw new Error(`Byte control prerequisite failed; see ${bytes.filename}`)
  const temporary = await fs.mkdtemp(
    path.join(os.tmpdir(), 'cognipace-byte-control-'),
  )
  try {
    await fs.cp(packagePath, temporary, { recursive: true })
    const report = await measurePackage(temporary)
    const initial = report.entries.dashboard.resources.find(
      (resource) => resource.kind === 'javascript',
    )
    const oversized = `\n/*${'x'.repeat(budgets.entries.dashboard.maxJavaScriptBytes + 1)}*/\n`
    await fs.appendFile(path.join(temporary, initial.path), oversized)
    const negative = await execute(
      'bytes-negative',
      [path.join(repository, 'tests/e2e/package-budget.mjs')],
      { packageOverride: temporary },
    )
    const rejected =
      negative.code !== 0 && negative.text.includes('BYTE_BUDGET_GATE:')
    results.push({
      name: 'bytes',
      rejected,
      positiveLog: bytes.filename,
      negativeLog: negative.filename,
    })
    await fs.writeFile(
      path.join(output, 'results.json'),
      JSON.stringify(results, null, 2) + '\n',
    )
    if (!rejected)
      throw new Error(
        'Actual byte budget gate accepted an oversized initial resource',
      )
    console.log(
      'bytes: passing package accepted; oversized initial resource rejected',
    )
  } finally {
    await fs.rm(temporary, { recursive: true, force: true })
  }
}

if (!selected || selected === 'asset') {
  const args = [
    playwright,
    'test',
    '--config',
    'playwright.config.mjs',
    '--grep',
    'exact configured reminder icon',
  ]
  const positive = await execute('asset-positive', args)
  if (positive.code !== 0)
    throw new Error(
      `Configured asset control prerequisite failed; see ${positive.filename}`,
    )
  const result = JSON.parse(
    await fs.readFile(path.join(output, 'asset-positive/results.json'), 'utf8'),
  )
  let configured
  function find(value) {
    if (Array.isArray(value)) for (const item of value) find(item)
    else if (value && typeof value === 'object') {
      if (value.name === 'reminder-configured-icon' && value.body)
        configured = JSON.parse(
          Buffer.from(value.body, 'base64').toString('utf8'),
        ).configured
      for (const item of Object.values(value)) find(item)
    }
  }
  find(result)
  if (!configured)
    throw new Error('The actual notification did not expose a configured icon')
  const relative = configured.startsWith('chrome-extension:')
    ? new URL(configured).pathname.slice(1)
    : configured.replace(/^\//, '')
  if (relative.startsWith('..') || path.isAbsolute(relative))
    throw new Error('Unexpected configured asset path')
  const temporary = await fs.mkdtemp(
    path.join(os.tmpdir(), 'cognipace-transparent-control-'),
  )
  try {
    await fs.cp(packagePath, temporary, { recursive: true })
    await fs.writeFile(path.join(temporary, relative), transparentPng())
    const negative = await execute('asset-negative', args, {
      packageOverride: temporary,
    })
    const rejected =
      negative.code !== 0 &&
      negative.text.includes(
        'REMINDER_ASSET_GATE: configured image must contain visible alpha',
      )
    results.push({
      name: 'asset',
      configured,
      rejected,
      positiveLog: positive.filename,
      negativeLog: negative.filename,
    })
    await fs.writeFile(
      path.join(output, 'results.json'),
      JSON.stringify(results, null, 2) + '\n',
    )
    if (!rejected)
      throw new Error(
        'The actual configured-image gate accepted a fully transparent decoded128×128 PNG',
      )
    console.log(
      'asset: actual configured image accepted; valid128×128 transparent replacement rejected by its alpha assertion',
    )
  } finally {
    await fs.rm(temporary, { recursive: true, force: true })
  }
}
