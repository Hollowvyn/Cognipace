import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { test, expect, launchExtension } from './extension.fixture.mjs'
import { assertInitialResources, measurePackage } from './package-budget.mjs'
import { observeInteraction } from './interaction-timing.mjs'

const modulePath = 'content-scripts/leetcode-module.js'
const problemUrl = 'https://leetcode.com/problems/two-sum/'

function observeResources(session) {
  const observed = []
  session.on('Network.requestWillBeSent', ({ request }) => {
    const url = new URL(request.url)
    if (url.protocol === 'chrome-extension:') {
      observed.push({
        origin: `${url.protocol}//${url.host}`,
        path: url.pathname.slice(1),
      })
    }
  })
  return observed
}

async function focusHostAtStartup(page) {
  await page.addInitScript(() => {
    document.addEventListener('DOMContentLoaded', () =>
      document.querySelector('#host-before')?.focus(),
    )
  })
}

test('actual isolated module graph defers expanded UI and CSS until keyboard expansion @modules', async ({
  extension,
}, testInfo) => {
  const page = await extension.context.newPage()
  const session = await extension.context.newCDPSession(page)
  const requests = observeResources(session)
  await session.send('Network.enable')
  await focusHostAtStartup(page)
  await page.goto(problemUrl)
  const root = page.locator('cognipace-overlay')
  await expect(
    root.getByRole('button', { name: /^(Start|Pause) timer$/i }),
  ).toBeEnabled()
  await expect(page.locator('#host-before')).toBeFocused()
  const initialRequests = requests.slice()
  const report = await measurePackage(extension.packagePath)
  const initialPaths = initialRequests.map((request) => request.path)
  assertInitialResources('overlay', initialPaths, report)
  expect(initialPaths).toContain(modulePath)
  expect(initialPaths).toContain('content-scripts/leetcode.css')
  expect(
    initialPaths.some((value) => /expanded-overlay-entry-/.test(value)),
  ).toBe(false)
  await expect(root.locator('style[data-cp-expanded-styles]')).toHaveCount(0)

  const open = root.getByRole('button', { name: 'Open Review', exact: true })
  await open.focus()
  await page.keyboard.press('Enter')
  await expect(
    root.getByRole('tab', { name: 'Solve', exact: true }),
  ).toBeVisible()
  await expect(
    root.getByRole('button', { name: /^Collapse overlay$/i }),
  ).toBeFocused()
  const deferredRequests = requests.slice(initialRequests.length)
  expect(
    deferredRequests.some((request) =>
      /content-scripts\/overlay-modules\/expanded-overlay-entry-.*\.js$/.test(
        request.path,
      ),
    ),
  ).toBe(true)
  await expect(root.locator('style[data-cp-expanded-styles]')).toHaveCount(1)
  const styleBytes = await root
    .locator('style[data-cp-expanded-styles]')
    .evaluate((style) => new TextEncoder().encode(style.textContent).length)
  expect(styleBytes).toBeGreaterThan(1000)
  for (const tab of ['Solve', 'AI', 'Notes']) {
    await root.getByRole('tab', { name: tab, exact: true }).click()
    await expect(
      root.getByRole('tab', { name: tab, exact: true }),
    ).toHaveAttribute('aria-selected', 'true')
  }
  await root.getByRole('button', { name: /^Dock overlay$/i }).click()
  await expect(
    root.getByRole('button', { name: /^Show overlay$/i }),
  ).toBeFocused()
  await root.getByRole('button', { name: /^Show overlay$/i }).press('Enter')
  await expect(open).toBeFocused()
  await open.press('Enter')
  await expect(
    root.getByRole('button', { name: /^Collapse overlay$/i }),
  ).toBeFocused()
  await root.getByRole('button', { name: /^Collapse overlay$/i }).click()
  await expect(open).toBeFocused()
  expect(
    requests.filter((request) => /expanded-overlay-entry-/.test(request.path)),
  ).toHaveLength(1)
  await testInfo.attach('actual-module-network', {
    body: JSON.stringify(
      {
        fixture: 'Synthetic LeetCode; no live host',
        initialRequests,
        deferredRequests,
        observedOrigins: [
          ...new Set(requests.map((request) => request.origin)),
        ],
        expandedStyleBytes: styleBytes,
        initialGraph: report.entries.overlay,
      },
      null,
      2,
    ),
    contentType: 'application/json',
  })
})

test('a genuinely pending deferred module shows immediate guidance and respects moved host focus @modules', async ({}, testInfo) => {
  const source = path.resolve(
    process.env.COGNIPACE_EXTENSION_PATH ?? 'dist/chrome-mv3',
  )
  const temporary = await fs.mkdtemp(
    path.join(os.tmpdir(), 'cp-module-pending-'),
  )
  const packagePath = path.join(temporary, 'package')
  let extension
  try {
    await fs.cp(source, packagePath, { recursive: true })
    const directory = path.join(packagePath, 'content-scripts/overlay-modules')
    const name = (await fs.readdir(directory)).find((name) =>
      /^expanded-overlay-entry-.*\.js$/.test(name),
    )
    expect(name).toBeTruthy()
    const target = path.join(directory, name)
    const original = await fs.readFile(target, 'utf8')
    // CDP Fetch does not pause Chrome's native extension scheme. Hold the real
    // imported module's evaluation in this disposable copy instead; its import
    // promise and the production Suspense/focus paths remain real.
    await fs.writeFile(
      target,
      `document.documentElement.dataset.cpPendingModuleReady = 'true'; await new Promise(resolve => globalThis.addEventListener('cp:release-expanded-module', resolve, { once: true }));\n${original}`,
    )
    extension = await launchExtension({ packagePath })
    const { page, root } = await extension.overlay()
    await page.evaluate(
      observeInteraction(
        "document.querySelector('cognipace-overlay').shadowRoot.querySelector('button[aria-label=\"Open Review\"]')",
        "document.querySelector('cognipace-overlay').shadowRoot.querySelector('[role=\"status\"]')?.textContent === 'Opening the study panel…'",
        "document.querySelector('cognipace-overlay').shadowRoot",
      ),
    )
    await root.getByRole('button', { name: 'Open Review', exact: true }).focus()
    await page.keyboard.press('Enter')
    await expect(root.getByRole('status')).toHaveText(
      'Opening the study panel…',
    )
    const loadingVisibleMs = await page.evaluate(
      () => globalThis.__cpInteraction.elapsed,
    )
    expect(loadingVisibleMs).not.toBeNull()
    expect(loadingVisibleMs).toBeLessThanOrEqual(100)
    await expect(
      root.getByRole('button', { name: /^Collapse overlay$/i }),
    ).toBeFocused()
    await expect(page.locator('html').first()).toHaveAttribute(
      'data-cp-pending-module-ready',
      'true',
    )
    await page.locator('#host-before').focus()
    await page.evaluate(() =>
      window.dispatchEvent(new Event('cp:release-expanded-module')),
    )
    await expect(
      root.getByRole('tab', { name: 'Solve', exact: true }),
    ).toBeVisible()
    await expect(page.locator('#host-before')).toBeFocused()
    expect(extension.failures).toEqual([])
    await testInfo.attach('deferred-pending-focus', {
      body: JSON.stringify({ loadingVisibleMs, preservedMovedHostFocus: true }),
      contentType: 'application/json',
    })
  } finally {
    await extension?.dispose()
    await fs.rm(temporary, { recursive: true, force: true })
  }
})

test('the exact static module resources remain denied to an unrelated synthetic origin @modules', async ({
  extension,
}, testInfo) => {
  const chunks = await fs.readdir(
    path.join(extension.packagePath, 'content-scripts/overlay-modules'),
  )
  const paths = [
    modulePath,
    ...chunks.map((name) => `content-scripts/overlay-modules/${name}`),
  ]
  const allowed = await extension.context.newPage()
  await allowed.goto(problemUrl)
  const probe = (page) =>
    page.evaluate(
      async ({ origin, paths }) => {
        const results = []
        for (const path of paths) {
          try {
            const response = await fetch(`${origin}/${path}`)
            results.push({ path, ok: response.ok, status: response.status })
          } catch (error) {
            results.push({ path, ok: false, error: error.name })
          }
        }
        return results
      },
      { origin: extension.origin, paths },
    )
  const allowedResults = await probe(allowed)
  expect(allowedResults.every((result) => result.ok)).toBe(true)
  await extension.context.route(
    'https://cognipace-denied.example/**',
    (route) =>
      route.fulfill({
        contentType: 'text/html',
        body: '<!doctype html><title>Unrelated synthetic origin</title><p>Disposable origin probe</p>',
      }),
  )
  const denied = await extension.context.newPage()
  await denied.goto('https://cognipace-denied.example/')
  const deniedResults = await probe(denied)
  expect(deniedResults.every((result) => !result.ok && result.error)).toBe(true)
  await testInfo.attach('resource-origin-boundary', {
    body: JSON.stringify({ allowedResults, deniedResults }, null, 2),
    contentType: 'application/json',
  })
})

for (const fault of ['fetch', 'evaluation', 'startup']) {
  test(`controlled initial module ${fault} failure recovers only through explicit page reload @modules`, async ({}, testInfo) => {
    const source = path.resolve(
      process.env.COGNIPACE_EXTENSION_PATH ?? 'dist/chrome-mv3',
    )
    const temporary = await fs.mkdtemp(
      path.join(os.tmpdir(), 'cp-module-fault-'),
    )
    const packagePath = path.join(temporary, 'package')
    let extension
    try {
      await fs.cp(source, packagePath, { recursive: true })
      const target = path.join(packagePath, modulePath)
      const healthyModule = await fs.readFile(target)
      if (fault === 'fetch') await fs.rm(target)
      else if (fault === 'evaluation')
        await fs.writeFile(
          target,
          'export default /* synthetic syntax fault */ = ;',
        )
      else
        await fs.writeFile(
          target,
          'export default Promise.reject(new Error("synthetic-private-stack"));',
        )
      extension = await launchExtension({ packagePath })
      const page = await extension.context.newPage()
      await focusHostAtStartup(page)
      await page.goto(problemUrl)
      const recovery = page.locator('cognipace-overlay-startup-recovery')
      await expect(recovery.getByRole('alert')).toHaveText(
        'The study panel could not open. Your saved data is unchanged.',
      )
      await expect(page.locator('#host-before')).toBeFocused()
      await expect(recovery).toHaveCount(1)
      await expect(recovery).not.toContainText('synthetic-private-stack')
      await expect(page.locator('cognipace-overlay')).toHaveCount(0)
      const reload = recovery.getByRole('button', {
        name: 'Reload this page',
        exact: true,
      })
      const size = await reload.boundingBox()
      expect(size.height).toBeGreaterThanOrEqual(44)
      const failedDocument = await page.evaluate(() => performance.timeOrigin)
      await fs.writeFile(target, healthyModule)
      await reload.focus()
      await page.keyboard.press('Enter')
      const root = page.locator('cognipace-overlay')
      await expect(
        root.getByRole('button', { name: 'Open Review', exact: true }),
      ).toBeVisible()
      await expect(recovery).toHaveCount(0)
      await expect(
        root.getByRole('button', { name: /^(Start|Pause) timer$/i }),
      ).toBeEnabled()
      expect(await page.evaluate(() => performance.timeOrigin)).not.toBe(
        failedDocument,
      )
      await root
        .getByRole('button', { name: 'Open Review', exact: true })
        .press('Enter')
      await expect(
        root.getByRole('tab', { name: 'Solve', exact: true }),
      ).toBeVisible()
      await testInfo.attach(`controlled-${fault}-recovery`, {
        body: JSON.stringify(
          {
            fault,
            fixture: 'Synthetic module fault in a disposable package copy',
            actualExplicitReload: true,
            expectedBrowserErrors: extension.failures,
          },
          null,
          2,
        ),
        contentType: 'application/json',
      })
    } finally {
      await extension?.dispose()
      await fs.rm(temporary, { recursive: true, force: true })
    }
  })
}
