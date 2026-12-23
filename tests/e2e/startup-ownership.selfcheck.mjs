import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { encode } from '@jridgewell/sourcemap-codec'
import { build } from 'vite'
import { measurePackage } from './package-budget.mjs'
import {
  collectStartupOwnership,
  verifyStartupOwnership,
  assertStartupBoundaries,
} from './startup-ownership.mjs'

const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const revision = 'synthetic-selfcheck'
const configuration = {
  entries: {
    popup: {
      html: 'popup.html',
      additionalInitialJavaScript: [],
      forbiddenRetainedModules: [
        '^src/features/problems/components/form/',
        '^node_modules/ts-fsrs/',
      ],
    },
  },
  reviewedUnmappedRuntimeSha256: [],
}

async function fixture(run) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'cp-ownership-'))
  const packagePath = path.join(directory, 'package')
  const privateRoot = path.join(directory, 'private')
  await fs.mkdir(packagePath)
  await fs.mkdir(privateRoot)
  await fs.writeFile(path.join(packagePath, 'manifest.json'), '{}')
  await fs.writeFile(
    path.join(packagePath, 'popup.html'),
    '<script type="module" src="./entry.js"></script>',
  )
  await fs.writeFile(
    path.join(packagePath, 'entry.js'),
    'globalThis.ready = true;',
  )
  const map = {
    version: 3,
    file: 'entry.js',
    sources: [
      '../src/safe.ts',
      '../src/features/problems/components/form/problem-form.tsx',
    ],
    sourcesContent: ['export const safe = true', 'unused forbidden source'],
    names: [],
    mappings: encode([[[0, 0, 0, 0]]]),
  }
  async function record(currentMap = map) {
    const bytes = Buffer.from(JSON.stringify(currentMap))
    await fs.writeFile(path.join(privateRoot, 'entry.js.map'), bytes)
    await fs.writeFile(
      path.join(privateRoot, 'manifest.json'),
      JSON.stringify({
        revision,
        maps: [
          {
            file: 'entry.js.map',
            sha256: hash(bytes),
            javascriptSha256: hash(
              await fs.readFile(path.join(packagePath, 'entry.js')),
            ),
          },
        ],
      }),
    )
  }
  await record()
  try {
    await run({ directory, packagePath, privateRoot, map, record })
  } finally {
    await fs.rm(directory, { recursive: true, force: true })
  }
}

test('unused sourcesContent does not count; safe ownership binds final map and executable', async () => {
  await fixture(async ({ packagePath, privateRoot }) => {
    const report = await measurePackage(packagePath, configuration)
    const options = { privateRoot, revision, configuration }
    const ownership = await collectStartupOwnership(
      packagePath,
      report,
      options,
    )
    assert.deepEqual(ownership.entries.popup.resources[0].modules, [
      { source: 'src/safe.ts', mappingCount: 1 },
    ])
    assertStartupBoundaries(ownership, configuration)
    await verifyStartupOwnership(packagePath, report, ownership, options)
  })
})

test('a final mapped forbidden source fails the actual ownership assertion', async () => {
  await fixture(async ({ packagePath, privateRoot, map, record }) => {
    await record({ ...map, mappings: encode([[[0, 1, 0, 0]]]) })
    const report = await measurePackage(packagePath, configuration)
    const ownership = await collectStartupOwnership(packagePath, report, {
      privateRoot,
      revision,
      configuration,
    })
    assert.throws(
      () => assertStartupBoundaries(ownership, configuration),
      /STARTUP_BOUNDARY_GATE: popup: src\/features\/problems\/components\/form/,
    )
  })
})

test('a dependency with its own src directory retains its node_modules identity', async () => {
  await fixture(async ({ packagePath, privateRoot, map, record }) => {
    for (const source of [
      '/repo/node_modules/ts-fsrs/src/scheduler.ts',
      '../../../node_modules/parent/node_modules/ts-fsrs/src/scheduler.ts',
      'node_modules/ts-fsrs/src/scheduler.ts',
    ]) {
      await record({ ...map, sources: [source] })
      const report = await measurePackage(packagePath, configuration)
      const ownership = await collectStartupOwnership(packagePath, report, {
        privateRoot,
        revision,
        configuration,
      })
      assert.equal(
        ownership.entries.popup.resources[0].modules[0].source,
        'node_modules/ts-fsrs/src/scheduler.ts',
      )
      assert.throws(
        () => assertStartupBoundaries(ownership, configuration),
        /STARTUP_BOUNDARY_GATE/,
      )
    }
  })
})

test('empty maps, final mappings and initial closures cannot waive the gate', async () => {
  await fixture(async ({ packagePath, privateRoot, map, record }) => {
    const report = await measurePackage(packagePath, configuration)
    const options = { privateRoot, revision, configuration }
    await record({ ...map, mappings: '' })
    await assert.rejects(
      collectStartupOwnership(packagePath, report, options),
      /no final source mappings/,
    )
    await fs.writeFile(
      path.join(privateRoot, 'manifest.json'),
      JSON.stringify({ revision, maps: [] }),
    )
    await assert.rejects(
      collectStartupOwnership(packagePath, report, options),
      /private map revision/,
    )
    await record()
    const empty = structuredClone(report)
    empty.entries.popup.resources = []
    await assert.rejects(
      collectStartupOwnership(packagePath, empty, options),
      /closure is empty/,
    )
  })
})

test('changed executable/map digests, stale revisions and omitted resources fail closed', async () => {
  await fixture(async ({ packagePath, privateRoot }) => {
    const report = await measurePackage(packagePath, configuration)
    const options = { privateRoot, revision, configuration }
    const ownership = await collectStartupOwnership(
      packagePath,
      report,
      options,
    )
    await assert.rejects(
      collectStartupOwnership(packagePath, report, {
        ...options,
        revision: 'stale',
      }),
      /revision/,
    )
    const omitted = structuredClone(ownership)
    omitted.entries.popup.resources = []
    await assert.rejects(
      verifyStartupOwnership(packagePath, report, omitted, options),
      /omits initial resources/,
    )
    await fs.appendFile(path.join(privateRoot, 'entry.js.map'), ' ')
    await assert.rejects(
      collectStartupOwnership(packagePath, report, options),
      /map digest/,
    )
    await fs.appendFile(
      path.join(packagePath, 'entry.js'),
      'globalThis.regression=true;',
    )
    await assert.rejects(
      collectStartupOwnership(packagePath, report, options),
      /executable changed/,
    )
    await assert.rejects(
      verifyStartupOwnership(packagePath, report, ownership, options),
      /stale or malformed/,
    )
  })
})

test('a real static management import in emitted Vite code fails after the passing build', async () => {
  await fixture(async ({ directory, packagePath, privateRoot, record }) => {
    const input = path.join(directory, 'input')
    const management = 'src/features/problems/components/form/problem-form.tsx'
    await fs.mkdir(path.join(input, path.dirname(management)), {
      recursive: true,
    })
    await fs.writeFile(
      path.join(input, management),
      'export const management = () => "retained management UI";',
    )
    async function compile(source) {
      await fs.writeFile(path.join(input, 'entry.js'), source)
      await build({
        configFile: false,
        root: input,
        publicDir: false,
        logLevel: 'silent',
        build: {
          outDir: packagePath,
          emptyOutDir: false,
          sourcemap: 'hidden',
          lib: { entry: path.join(input, 'entry.js'), formats: ['es'] },
          rolldownOptions: {
            output: { entryFileNames: 'entry.js', minify: true },
          },
        },
      })
      const actualMap = JSON.parse(
        await fs.readFile(path.join(packagePath, 'entry.js.map'), 'utf8'),
      )
      await record(actualMap)
      await fs.rm(path.join(packagePath, 'entry.js.map'))
      const report = await measurePackage(packagePath, configuration)
      return collectStartupOwnership(packagePath, report, {
        privateRoot,
        revision,
        configuration,
      })
    }
    assertStartupBoundaries(
      await compile('globalThis.ready = true;'),
      configuration,
    )
    const regressed = await compile(
      `import { management } from './${management}'; globalThis.retained = management();`,
    )
    assert.throws(
      () => assertStartupBoundaries(regressed, configuration),
      /STARTUP_BOUNDARY_GATE/,
    )
  })
})

test('only the reviewed generated runtime bytes may omit a map', async () => {
  await fixture(async ({ packagePath, privateRoot }) => {
    const filename = 'chunks/rolldown-runtime-test.js'
    await fs.mkdir(path.join(packagePath, 'chunks'))
    const bytes = Buffer.from('export const generatedRuntime = true;')
    await fs.writeFile(path.join(packagePath, filename), bytes)
    await fs.writeFile(
      path.join(packagePath, 'popup.html'),
      `<script type="module" src="./entry.js"></script><script type="module" src="./${filename}"></script>`,
    )
    const config = {
      ...configuration,
      reviewedUnmappedRuntimeSha256: [hash(bytes)],
    }
    const options = { privateRoot, revision, configuration: config }
    const report = await measurePackage(packagePath, config)
    const ownership = await collectStartupOwnership(
      packagePath,
      report,
      options,
    )
    assert.equal(
      ownership.entries.popup.resources.find(
        (resource) => resource.path === filename,
      ).generatedRuntime,
      true,
    )
    await verifyStartupOwnership(packagePath, report, ownership, options)
    await fs.appendFile(
      path.join(packagePath, filename),
      'globalThis.unreviewed=true;',
    )
    await assert.rejects(
      collectStartupOwnership(
        packagePath,
        await measurePackage(packagePath, config),
        options,
      ),
      /has no private map/,
    )
  })
})
