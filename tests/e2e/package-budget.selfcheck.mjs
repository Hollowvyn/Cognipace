import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import {
  measurePackage,
  assertBudgets,
  assertInitialResources,
} from './package-budget.mjs'

async function fixture(run) {
  const directory = await fs.mkdtemp(
    path.join(os.tmpdir(), 'cp-budget-selfcheck-'),
  )
  const sources = {
    'manifest.json': JSON.stringify({
      background: { service_worker: 'background.js' },
      content_scripts: [
        {
          matches: ['https://leetcode.com/*'],
          js: ['content.js'],
          css: ['overlay.css'],
        },
      ],
    }),
    'dashboard.html':
      '<script type="module" src="./dashboard.js"></script><link rel="modulepreload" href="./preloaded.js"><link rel="stylesheet" href="./dashboard.css">',
    'popup.html': '<script type="module" src="./popup.js"></script>',
    'dashboard.js': 'import "./shared.js"; import("./analytics.js");',
    'popup.js': 'import "./shared.js";',
    'content.js': 'console.log("content")',
    'shared.js': 'export const value = 1;',
    'preloaded.js': 'import "./shared.js";',
    'analytics.js': 'export const deferred = true;',
    'overview.js': 'import "./overview-shared.js";',
    'overview-shared.js': 'export const initialRoute = true;',
    'dashboard.css': '@font-face{src:url("./font.woff2")} .test{color:red}',
    'overlay.css': '.test{color:red}',
    'font.woff2': Buffer.from([1, 2, 3, 4]),
    'background.js': 'export const worker = true;',
    'sqlite.wasm': Buffer.from([0, 97, 115, 109]),
  }
  for (const [filename, content] of Object.entries(sources))
    await fs.writeFile(path.join(directory, filename), content)
  const base = {
    additionalInitialJavaScript: [],
    maxJavaScriptBytes: 1000,
    maxCssBytes: 1000,
    maxFontBytes: 1000,
  }
  const config = {
    entries: {
      dashboard: {
        ...base,
        html: 'dashboard.html',
        additionalInitialJavaScript: ['^overview\\.js$'],
      },
      popup: { ...base, html: 'popup.html' },
      overlay: { ...base, manifestContentScripts: true },
    },
  }
  try {
    await run(directory, config, sources)
  } finally {
    await fs.rm(directory, { recursive: true, force: true })
  }
}

test('initial roots deduplicate shared static imports, include preloads/default route/CSS/fonts and exclude deferred Analytics', async () => {
  await fixture(async (directory, config, sources) => {
    const report = await measurePackage(directory, config)
    const expected = [
      'dashboard.js',
      'shared.js',
      'preloaded.js',
      'overview.js',
      'overview-shared.js',
    ]
    assert.deepEqual(
      report.entries.dashboard.resources
        .filter((item) => item.kind === 'javascript')
        .map((item) => item.path)
        .sort(),
      expected.sort(),
    )
    assert.equal(
      report.entries.dashboard.javascriptBytes,
      expected.reduce((sum, name) => sum + Buffer.byteLength(sources[name]), 0),
    )
    assert.equal(report.entries.dashboard.fontBytes, 4)
    assert.equal(report.entries.overlay.fontBytes, 0)
    assert.deepEqual(report.separateRuntime.map((item) => item.path).sort(), [
      'background.js',
      'sqlite.wasm',
    ])
    assertBudgets(report, config)
  })
})

test('an actual oversized startup file fails its numeric gate', async () => {
  await fixture(async (directory, config) => {
    await fs.appendFile(
      path.join(directory, 'dashboard.js'),
      '/*' + 'x'.repeat(1100) + '*/',
    )
    const report = await measurePackage(directory, config)
    assert.throws(() => assertBudgets(report, config), /BYTE_BUDGET_GATE/)
  })
})

test('missing/transversal dependencies and unbudgeted real startup resources fail closed', async () => {
  await fixture(async (directory, config) => {
    const report = await measurePackage(directory, config)
    assert.doesNotThrow(() =>
      assertInitialResources('popup', ['popup.js', 'shared.js'], report),
    )
    assert.throws(
      () => assertInitialResources('popup', [], report),
      /INITIAL_GRAPH_GATE:popup startup javascript was not observed/,
    )
    assert.throws(
      () => assertInitialResources('dashboard', ['dashboard.js'], report),
      /INITIAL_GRAPH_GATE:dashboard startup css was not observed/,
    )
    assert.throws(
      () => assertInitialResources('dashboard', ['dashboard.css'], report),
      /INITIAL_GRAPH_GATE:dashboard startup javascript was not observed/,
    )
    assert.throws(
      () => assertInitialResources('popup', ['new-initial.js'], report),
      /INITIAL_GRAPH_GATE/,
    )
    await fs.writeFile(
      path.join(directory, 'dashboard.js'),
      'import "../escaped.js";',
    )
    await assert.rejects(measurePackage(directory, config), /escapes/)
    await fs.writeFile(
      path.join(directory, 'dashboard.js'),
      'import "./missing.js";',
    )
    await assert.rejects(measurePackage(directory, config), /Missing/)
  })
})

test('embedded fonts have a separate decoded budget while their CSS bytes remain counted', async () => {
  await fixture(async (directory, config) => {
    await fs.writeFile(
      path.join(directory, 'overlay.css'),
      '@font-face{src:url(data:font/woff2;base64,AQIDBA==)}',
    )
    const report = await measurePackage(directory, config)
    assert.equal(report.entries.overlay.fontBytes, 4)
    config.entries.overlay.maxFontBytes = 0
    assert.throws(() => assertBudgets(report, config), /overlay.fontBytes/)
  })
})
