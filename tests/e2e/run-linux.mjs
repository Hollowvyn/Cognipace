import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { spawn } from 'node:child_process'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const repository = fileURLToPath(new URL('../../', import.meta.url))
const args = process.argv.slice(2)
const packageArgument = args.find((value) => value.startsWith('--package='))
const packagePath = path.resolve(
  packageArgument?.slice(10) ?? path.join(repository, 'dist/chrome-mv3'),
)
const controls = args.includes('--controls')
const forwarded = args.filter(
  (value) => value !== packageArgument && value !== '--controls',
)
const update = forwarded.includes('--update-snapshots')
const image = 'cognipace-packaged-tests:playwright-1.65.1-node-24.20.0'
const temporary = await fs.mkdtemp(
  path.join(os.tmpdir(), 'cognipace-linux-source-'),
)
const reportDirectory = path.join(
  repository,
  'test-results/packaged-linux',
  `run-${Date.now()}`,
)

async function command(program, arguments_, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(program, arguments_, {
      cwd: repository,
      stdio: 'inherit',
      ...options,
    })
    child.on('error', reject)
    child.on('exit', (code) => resolve(code ?? 1))
  })
}

let exitCode = 1
try {
  // Only source/config, synthetic baselines and the package enter the container.
  // No HOME, browser profile, credential file or .git directory is mounted.
  for (const name of [
    'package.json',
    'package-lock.json',
    'playwright.config.mjs',
    'tests',
  ]) {
    await fs.cp(path.join(repository, name), path.join(temporary, name), {
      recursive: true,
    })
  }
  await fs.mkdir(path.join(temporary, 'dist'), { recursive: true })
  await fs.cp(packagePath, path.join(temporary, 'dist/chrome-mv3'), {
    recursive: true,
  })
  const revision =
    process.env.GITHUB_SHA ??
    execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: repository,
      encoding: 'utf8',
    }).trim()
  const preflightDirectory = path.join(
    temporary,
    'test-results/packaged-preflight',
  )
  const preflight = await command(
    process.execPath,
    [path.join(repository, 'tests/e2e/package-budget.mjs')],
    {
      env: {
        ...process.env,
        GITHUB_SHA: revision,
        COGNIPACE_EXTENSION_PATH: packagePath,
        COGNIPACE_REPORT_ROOT: preflightDirectory,
      },
    },
  )
  if (preflight !== 0)
    throw new Error('Packaged byte/startup ownership preflight failed')
  const built = await command('docker', [
    'build',
    '--platform',
    'linux/amd64',
    '--tag',
    image,
    '--file',
    'tests/e2e/Dockerfile',
    'tests/e2e',
  ])
  if (built !== 0)
    throw new Error(`Pinned runner image failed to build (${built})`)
  const runner = controls
    ? 'npm ci --ignore-scripts && exec node tests/e2e/negative-controls.mjs "$@"'
    : 'npm ci --ignore-scripts && exec ./node_modules/.bin/playwright test --config playwright.config.mjs "$@"'
  exitCode = await command('docker', [
    'run',
    '--rm',
    '--init',
    '--ipc=host',
    '--platform',
    'linux/amd64',
    '--mount',
    `type=bind,source=${temporary},target=/work`,
    '--env',
    `GITHUB_SHA=${revision}`,
    '--env',
    'COGNIPACE_STARTUP_OWNERSHIP_REPORT=/work/test-results/packaged-preflight/startup-ownership.json',
    '--env',
    `CI=${update ? '' : 'true'}`,
    '--env',
    `COGNIPACE_GATE_MUTATION=${process.env.COGNIPACE_GATE_MUTATION ?? ''}`,
    '--env',
    `COGNIPACE_EMULATED_RUNNER=${process.arch === 'arm64' ? '1' : '0'}`,
    '--env',
    `COGNIPACE_LOCAL_DOCKER_HOST=${process.platform}-${process.arch}`,
    image,
    'bash',
    '-c',
    runner,
    'packaged-runner',
    ...forwarded,
  ])
} finally {
  await fs.mkdir(reportDirectory, {
    recursive: true,
  })
  for (const name of [
    'packaged-extension',
    'packaged-report',
    'packaged-controls',
    'packaged-preflight',
  ]) {
    const source = path.join(temporary, 'test-results', name)
    if (
      await fs.access(source).then(
        () => true,
        () => false,
      )
    ) {
      await fs.cp(source, path.join(reportDirectory, name), { recursive: true })
    }
  }
  if (
    update &&
    (await fs.access(path.join(temporary, 'tests/e2e/baselines')).then(
      () => true,
      () => false,
    ))
  ) {
    await fs.cp(
      path.join(temporary, 'tests/e2e/baselines'),
      path.join(repository, 'tests/e2e/baselines'),
      { recursive: true },
    )
  }
  await fs.rm(temporary, { recursive: true, force: true })
  console.log(`Linux packaged reports: ${reportDirectory}`)
}
process.exitCode = exitCode
