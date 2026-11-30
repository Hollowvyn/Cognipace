import { performance } from 'node:perf_hooks'
import { test, expect, launchExtension, unwrap } from './extension.fixture.mjs'
import { nativeLabel } from './native-popup.mjs'
import { observeInteraction } from './interaction-timing.mjs'
import {
  budgets,
  measurePackage,
  assertBudgets,
  assertInitialResources,
} from './package-budget.mjs'

for (const surface of ['dashboard', 'popup', 'overlay']) {
  test(`per-surface initial graph, startup and interaction budget ${surface} @performance`, async ({}, testInfo) => {
    test.setTimeout(180_000)
    const samples = []
    for (let index = 0; index < 3; index++) {
      // Fresh browser/profile/worker; the startup read initializes its own data.
      const extension = await launchExtension({ verifyWorker: false })
      let popup
      try {
        const packageReport = await measurePackage(extension.packagePath)
        assertBudgets(packageReport)
        const start = performance.now()
        let page
        let interactionMs
        let resources
        const resourceOrigins = new Set()
        if (surface === 'popup') {
          const anchor = await extension.context.newPage()
          popup = await extension.popup(anchor, {
            reloadForClock: false,
            captureStartup: true,
          })
          const shell = await popup.evaluate(
            `chrome.runtime.sendMessage({ id: 8822, type: 'app.getShellData', data: { surface: 'popup' }, timestamp: Date.now() })`,
          )
          expect(unwrap(shell)).toBeTruthy()
          const startupMs = performance.now() - start
          const observed = await popup.evaluate(
            `performance.getEntriesByType('resource').map(entry => new URL(entry.name)).filter(url => url.protocol === 'chrome-extension:').map(url => ({ path: url.pathname.slice(1), origin: url.protocol + '//' + url.host }))`,
          )
          resources = observed.map((resource) => resource.path)
          for (const resource of observed) resourceOrigins.add(resource.origin)
          for (const origin of popup.resourceOrigins)
            resourceOrigins.add(origin)
          resources.push(...popup.resourcePaths)
          expect(
            resources.some((filename) => filename.endsWith('.js')) &&
              resources.some((filename) => filename.endsWith('.css')),
            'INITIAL_GRAPH_GATE:popup; cold native JS and CSS must be observed',
          ).toBe(true)
          const before = await popup.evaluate(
            'document.querySelector("#popup-recommendation-title").textContent',
          )
          await popup.focus(nativeLabel('Shuffle recommendation'))
          await popup.evaluate(
            observeInteraction(
              nativeLabel('Shuffle recommendation'),
              `document.querySelector('#popup-recommendation-title').textContent !== ${JSON.stringify(before)}`,
            ),
          )
          await popup.key('Enter')
          await expect
            .poll(() =>
              popup.evaluate(
                'document.querySelector("#popup-recommendation-title").textContent',
              ),
            )
            .not.toBe(before)
          interactionMs = await popup.evaluate(
            'globalThis.__cpInteraction.elapsed',
          )
          expect(interactionMs).not.toBeNull()
          samples.push({
            startupMs,
            interactionMs,
            resources,
            resourceOrigins: [...resourceOrigins],
            metadata: extension.metadata,
          })
        } else {
          page = await extension.context.newPage()
          const session = await extension.context.newCDPSession(page)
          const networkPaths = []
          session.on('Network.requestWillBeSent', ({ request }) => {
            const url = new URL(request.url)
            if (url.protocol === 'chrome-extension:') {
              networkPaths.push(url.pathname.slice(1))
              resourceOrigins.add(`${url.protocol}//${url.host}`)
            }
          })
          await session.send('Network.enable')
          await page.setViewportSize({ width: 1280, height: 900 })
          if (surface === 'dashboard') {
            await page.goto(`${extension.origin}/dashboard.html#/`)
            await page
              .getByRole('button', { name: /^Extra practice$/i, exact: true })
              .waitFor()
          } else {
            await page.goto('https://leetcode.com/problems/two-sum/')
            await expect(
              page
                .locator('cognipace-overlay')
                .getByRole('button', { name: /^(Start|Pause) timer$/i }),
            ).toBeEnabled()
          }
          if (
            process.env.COGNIPACE_GATE_MUTATION === 'startup' &&
            surface === 'dashboard' &&
            index === 0
          ) {
            await page.evaluate((duration) => {
              const finish = performance.now() + duration
              while (performance.now() < finish) {
                /* intentional regression control */
              }
            }, budgets.entries[surface].maxStartupMs + 100)
          }
          const startupMs = performance.now() - start
          const observed = await page.evaluate(() =>
            performance
              .getEntriesByType('resource')
              .map((entry) => new URL(entry.name))
              .filter((url) => url.protocol === 'chrome-extension:')
              .map((url) => ({
                path: url.pathname.slice(1),
                origin: `${url.protocol}//${url.host}`,
              })),
          )
          resources = observed.map((resource) => resource.path)
          for (const resource of observed) resourceOrigins.add(resource.origin)
          resources.push(...networkPaths)
          expect(
            resources.some((filename) => filename.endsWith('.css')),
            `INITIAL_GRAPH_GATE:${surface}; actual startup CSS must be observed`,
          ).toBe(true)
          if (surface === 'dashboard') {
            await page.evaluate(
              observeInteraction(
                'document.querySelector(\'a[href="/dashboard.html#/library"]\')',
                "[...document.querySelectorAll('h1')].some(heading => heading.textContent.trim() === 'Library' && heading === document.activeElement)",
              ),
            )
            await page
              .getByRole('link', { name: 'Library', exact: true })
              .click()
            await page
              .getByRole('heading', { name: 'Library', level: 1, exact: true })
              .waitFor()
          } else {
            const root = page.locator('cognipace-overlay')
            const timer = root.getByRole('button', {
              name: /^(Start|Pause) timer$/i,
            })
            const wasStarted = /pause/i.test(
              await timer.getAttribute('aria-label'),
            )
            const label = wasStarted ? 'Start Timer' : 'Pause Timer'
            await page.evaluate(
              observeInteraction(
                "[...document.querySelector('cognipace-overlay').shadowRoot.querySelectorAll('button')].find(button => /^(Start|Pause) timer$/i.test(button.getAttribute('aria-label') ?? ''))",
                `[...document.querySelector('cognipace-overlay').shadowRoot.querySelectorAll('button')].some(button => button.getAttribute('aria-label')?.toLowerCase() === ${JSON.stringify(label.toLowerCase())})`,
                "document.querySelector('cognipace-overlay').shadowRoot",
              ),
            )
            await timer.click()
            await root
              .getByRole('button', {
                name: wasStarted ? /^Start timer$/i : /^Pause timer$/i,
              })
              .waitFor()
          }
          await expect
            .poll(() => page.evaluate(() => globalThis.__cpInteraction.elapsed))
            .not.toBeNull()
          interactionMs = await page.evaluate(
            () => globalThis.__cpInteraction.elapsed,
          )
          if (surface === 'dashboard') await extension.handshake(page)
          if (surface === 'overlay') {
            const probe = await extension.dashboard()
            await extension.handshake(probe)
            await probe.close()
          }
          samples.push({
            startupMs,
            interactionMs,
            resources,
            resourceOrigins: [...resourceOrigins],
            metadata: extension.metadata,
          })
        }
        assertInitialResources(surface, resources, packageReport)
      } finally {
        await popup?.close()
        await extension.dispose()
      }
    }
    await testInfo.attach(`performance-${surface}`, {
      body: JSON.stringify(
        {
          surface,
          profile: 'Fresh disposable browser/profile/worker for every sample',
          timer:
            'Startup: Node monotonic upper bound from surface open to readiness (browser launch excluded). Interaction: browser performance.now from actual click event to observed visible result/focus; excludes CDP round trips.',
          host: `${process.platform}-${process.arch}`,
          localEmulation: process.env.COGNIPACE_EMULATED_RUNNER === '1',
          localDockerHost: process.env.COGNIPACE_LOCAL_DOCKER_HOST ?? null,
          limits: budgets.entries[surface],
          samples,
        },
        null,
        2,
      ),
      contentType: 'application/json',
    })
    for (const sample of samples) {
      expect(
        sample.startupMs,
        `STARTUP_BUDGET_GATE:${surface}`,
      ).toBeLessThanOrEqual(budgets.entries[surface].maxStartupMs)
      expect(
        sample.interactionMs,
        `INTERACTION_BUDGET_GATE:${surface}`,
      ).toBeLessThanOrEqual(budgets.entries[surface].maxInteractionMs)
    }
  })
}
