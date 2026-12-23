import { test as base, expect, chromium } from '@playwright/test'
import fs from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { attachNativePopup } from './native-popup.mjs'

const require = createRequire(import.meta.url)
export const repository = fileURLToPath(new URL('../../', import.meta.url))
export const fixedTime = '2026-11-29T12:00:00.000Z'
export const fixtureMarkdown =
  '# Packaged persistence fixture\n\nSynthetic **saved note**, with [a safe link](https://example.com/).\n\n```ts\nreturn [0, 1]\n```\n'

export function unwrap(reply) {
  if (reply?.err) {
    throw new Error(`Runtime reply failed: ${JSON.stringify(reply.err)}`)
  }
  if (!reply || !Object.hasOwn(reply, 'res')) {
    throw new Error(`Invalid runtime envelope: ${JSON.stringify(reply)}`)
  }
  return reply.res
}

export async function rpc(page, type, data) {
  return unwrap(
    await page.evaluate(
      ({ type, data }) =>
        chrome.runtime.sendMessage({
          id: Math.floor(Math.random() * 1_000_000_000),
          type,
          data,
          timestamp: Date.now(),
        }),
      { type, data },
    ),
  )
}

function installFixedClock(iso) {
  const OriginalDate = Date
  const now = OriginalDate.parse(iso)
  globalThis.Date = class extends OriginalDate {
    constructor(...args) {
      super(...(args.length ? args : [now]))
    }
    static now() {
      return now
    }
  }
}

function graphQlFixture(slug = 'two-sum') {
  const title = slug === 'two-sum' ? 'Two Sum' : 'Synthetic Problem'
  return {
    data: {
      question: {
        questionId: '1',
        questionFrontendId: '1',
        title,
        titleSlug: slug,
        difficulty: 'Easy',
        isPaidOnly: false,
        topicTags: [{ name: 'Array', slug: 'array' }],
        content: '<p>Return two indices for a given sum.</p>',
        exampleTestcases: '[2,7]\n9',
        hints: [],
      },
      submissionList: { submissions: [] },
      questionSubmissionList: { submissions: [] },
      submissionDetails: {
        id: '9900000',
        statusCode: 10,
        statusDisplay: 'Accepted',
        totalCorrect: 63,
        totalTestcases: 63,
        code: 'return [0, 1]',
        lang: { name: 'python3', verboseName: 'Python3' },
      },
    },
  }
}

export async function packageIdentity(packagePath) {
  const files = []
  async function visit(directory) {
    const entries = await fs.readdir(directory, { withFileTypes: true })
    for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      const absolute = path.join(directory, entry.name)
      if (entry.isDirectory()) await visit(absolute)
      else if (entry.isFile()) {
        const bytes = await fs.readFile(absolute)
        files.push({
          path: path.relative(packagePath, absolute).split(path.sep).join('/'),
          bytes: bytes.byteLength,
          sha256: createHash('sha256').update(bytes).digest('hex'),
        })
      } else throw new Error(`Unexpected package symlink: ${absolute}`)
    }
  }
  await visit(packagePath)
  return {
    sha256: createHash('sha256').update(JSON.stringify(files)).digest('hex'),
    files,
  }
}

export async function launchExtension({
  theme = 'light',
  defaultFontSize = 16,
  verifyWorker = true,
  packagePath: suppliedPackagePath,
} = {}) {
  if (process.version !== 'v24.20.0') {
    throw new Error(
      `Packaged tests require Node24.20.0; got ${process.version}`,
    )
  }
  const packagePath = path.resolve(
    suppliedPackagePath ??
      process.env.COGNIPACE_EXTENSION_PATH ??
      path.join(repository, 'dist/chrome-mv3'),
  )
  await fs.access(path.join(packagePath, 'manifest.json'))
  const profile = await fs.mkdtemp(
    path.join(os.tmpdir(), 'cognipace-packaged-'),
  )
  await fs.mkdir(path.join(profile, 'Default'), { recursive: true })
  await fs.writeFile(
    path.join(profile, 'Default/Preferences'),
    JSON.stringify({
      extensions: { ui: { developer_mode: true } },
      webkit: {
        webprefs: {
          default_font_size: defaultFontSize,
          default_fixed_font_size: Math.round((defaultFontSize * 13) / 16),
        },
      },
    }),
  )
  let context
  try {
    context = await chromium.launchPersistentContext(profile, {
      channel: 'chromium',
      headless: true,
      viewport: null,
      locale: 'en-US',
      timezoneId: 'UTC',
      colorScheme: theme,
      reducedMotion: 'reduce',
      ignoreDefaultArgs: ['--disable-extensions'],
      args: [
        '--enable-unsafe-extension-debugging',
        '--remote-debugging-address=127.0.0.1',
        '--remote-debugging-port=0',
        '--disable-sync',
        '--disable-background-networking',
        '--window-size=1280,900',
        '--force-device-scale-factor=1',
      ],
    })
    let debuggerPort
    let debuggerPath
    // The pipe connection can be ready before Chromium writes its TCP endpoint.
    // Observe the genuine complete file; browser launch is outside app timings.
    await expect
      .poll(
        async () => {
          if (!context.browser()?.isConnected()) {
            throw new Error('BROWSER_ENDPOINT_GATE: Chromium disconnected')
          }
          let contents
          try {
            contents = await fs.readFile(
              path.join(profile, 'DevToolsActivePort'),
              'utf8',
            )
          } catch (error) {
            if (error.code === 'ENOENT') return false
            throw error
          }
          const lines = contents.trim().split('\n')
          const [port, endpoint] = lines
          if (
            lines.length !== 2 ||
            !/^\d{1,5}$/.test(port) ||
            Number(port) < 1 ||
            Number(port) > 65535 ||
            !/^\/devtools\/browser\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
              endpoint,
            )
          ) {
            return false
          }
          debuggerPort = port
          debuggerPath = endpoint
          return true
        },
        { message: 'BROWSER_ENDPOINT_GATE: genuine Chromium endpoint ready' },
      )
      .toBe(true)
    context.setDefaultTimeout(12_000)
    await context.addInitScript(installFixedClock, fixedTime)
    const failures = []
    context.on('page', (page) => {
      page.on('pageerror', (error) => failures.push(error.message))
    })
    // Only synthetic host HTTP(S) is intercepted. Packaged extension resources
    // retain their native loading and are observed separately through CDP.
    await context.route('http://**/*', (route) =>
      route.abort('blockedbyclient'),
    )
    await context.route('https://**/*', async (route) => {
      const url = new URL(route.request().url())
      if (!['http:', 'https:'].includes(url.protocol)) return route.continue()
      if (url.hostname !== 'leetcode.com') return route.abort('blockedbyclient')
      if (url.pathname.startsWith('/problems/')) {
        return route.fulfill({
          contentType: 'text/html',
          body: '<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>1. Two Sum - Synthetic LeetCode</title></head><body><main><h1><a href="/problems/two-sum/">1. Two Sum</a></h1><article data-track-load="description_content"><p>Return two indices for a given sum.</p></article><button id="host-before">Host editor</button><textarea aria-label="Synthetic editor"></textarea></main></body></html>',
        })
      }
      if (url.pathname.includes('graphql')) {
        return route.fulfill({ json: graphQlFixture() })
      }
      return route.fulfill({
        status: 404,
        body: 'Synthetic fixture: no resource',
      })
    })
    const cdp = await context.browser().newBrowserCDPSession()
    const { id } = await cdp.send('Extensions.loadUnpacked', {
      path: packagePath,
    })
    let worker = context
      .serviceWorkers()
      .find((item) => item.url().includes(id))
    if (!worker) {
      worker = await context.waitForEvent('serviceworker', {
        predicate: (item) => item.url().includes(id),
      })
    }
    // The trusted worker is the only host-fetch owner. Keep its fixture separate
    // from the synthetic DOM route so neither path can silently contact a host.
    await worker.evaluate(
      ({ clock, fixture }) => {
        const OriginalDate = Date
        const instant = OriginalDate.parse(clock)
        globalThis.Date = class extends OriginalDate {
          constructor(...args) {
            super(...(args.length ? args : [instant]))
          }
          static now() {
            return instant
          }
        }
        const originalFetch = globalThis.fetch.bind(globalThis)
        globalThis.__cpPackagedFetches = []
        globalThis.fetch = async (input, init) => {
          const value =
            typeof input === 'string' ? input : (input.url ?? String(input))
          const url = new URL(value, globalThis.location.href)
          if (!['http:', 'https:'].includes(url.protocol)) {
            try {
              const response = await originalFetch(input, init)
              globalThis.__cpPackagedFetches.push({
                url: url.href,
                status: response.status,
                type: response.headers.get('content-type'),
              })
              return response
            } catch (error) {
              globalThis.__cpPackagedFetches.push({
                url: url.href,
                error: error.message,
              })
              throw error
            }
          }
          if (url.hostname === 'leetcode.com' && url.pathname === '/graphql') {
            return Response.json(fixture)
          }
          if (
            url.hostname === 'leetcode.com' &&
            url.pathname.startsWith('/api/submissions/')
          ) {
            return Response.json({
              submission_list: [
                {
                  id: '9900000',
                  timestamp: Math.floor(instant / 1000),
                  status_display: 'Accepted',
                  lang_name: 'Python3',
                },
              ],
            })
          }
          if (
            url.hostname === 'leetcode.com' &&
            url.pathname.startsWith('/submissions/detail/')
          ) {
            return Response.json({
              state: 'SUCCESS',
              status_code: 10,
              status_msg: 'Accepted',
              pretty_lang: 'Python3',
              total_correct: 63,
              total_testcases: 63,
            })
          }
          throw new Error('Synthetic packaged test blocks external network')
        }
      },
      { clock: fixedTime, fixture: graphQlFixture() },
    )
    const version = await cdp.send('Browser.getVersion')
    const browserSpec = JSON.parse(
      await fs.readFile(
        path.join(
          path.dirname(require.resolve('playwright-core/package.json')),
          'browsers.json',
        ),
        'utf8',
      ),
    ).browsers.find((browser) => browser.name === 'chromium')
    expect(version.product.split('/').at(-1)).toBe(browserSpec.browserVersion)
    const extension = {
      context,
      cdp,
      debuggerEndpoint: `ws://127.0.0.1:${debuggerPort}${debuggerPath}`,
      worker,
      id,
      origin: `chrome-extension://${id}`,
      packagePath,
      theme,
      clockScript: `(${installFixedClock.toString()})(${JSON.stringify(fixedTime)})`,
      failures,
      metadata: {
        fixture:
          'Synthetic LeetCode; disposable SQLite/Chrome profile; no live host',
        node: process.version,
        platform: `${process.platform}-${process.arch}`,
        browser: version.product,
        chromiumRevision: browserSpec.revision,
        sourceRevision:
          process.env.GITHUB_SHA ??
          execFileSync('git', ['rev-parse', 'HEAD'], {
            cwd: repository,
            encoding: 'utf8',
          }).trim(),
        package: await packageIdentity(packagePath),
      },
      async dashboard(route = '/') {
        const page = await context.newPage()
        await page.goto(`${this.origin}/dashboard.html#${route}`)
        return page
      },
      async overlay({ width = 1280, height = 900 } = {}) {
        const page = await context.newPage()
        await page.setViewportSize({ width, height })
        await page.goto('https://leetcode.com/problems/two-sum/')
        const root = page.locator('cognipace-overlay')
        await root
          .getByRole('button', { name: 'Open Review', exact: true })
          .waitFor()
        // Phase1's saved-context readiness is distinct from merely mounting
        // collapsed controls. Wait for a usable timer before a saved-review
        // journey; the separate startup budget measures this same boundary.
        await expect(
          root.getByRole('button', { name: /^(Start|Pause) timer$/i }),
        ).toBeEnabled()
        // addInitScript runs in MAIN, while extension commands use ISOLATED.
        // Bind that realm to this loaded extension and exact synthetic fixture
        // before changing its Date. Browser timers/performance.now stay live.
        const isolated = await isolatedControl(this, page)
        try {
          const fixtureUrl = 'https://leetcode.com/problems/two-sum/'
          const clock = await isolated.evaluate(`(() => {
            if (globalThis.chrome?.runtime?.id !== ${JSON.stringify(id)} ||
                location.href !== ${JSON.stringify(fixtureUrl)})
              throw Error('Fixed fixture clock requires the owned isolated realm');
            ${this.clockScript};
            return { runtimeId: chrome.runtime.id, url: location.href,
              now: Date.now(), iso: new Date().toISOString() };
          })()`)
          expect(clock).toEqual({
            runtimeId: id,
            url: fixtureUrl,
            now: Date.parse(fixedTime),
            iso: fixedTime,
          })
          this.metadata.isolatedClock = {
            ...clock,
            elapsed:
              'Synthetic Date-based elapsed0; browser intervals and performance.now remain live',
          }
        } finally {
          await isolated.dispose()
        }
        return { page, root }
      },
      async popup(anchor, options) {
        return attachNativePopup(this, anchor, options)
      },
      async handshake(page) {
        try {
          expect(await worker.evaluate(() => typeof chrome.runtime.id)).toBe(
            'string',
          )
          const shell = await rpc(page, 'app.getShellData', {
            surface: 'dashboard',
          })
          expect(shell).toBeTruthy()
          return shell
        } catch (error) {
          const fetches = await worker
            .evaluate(() => globalThis.__cpPackagedFetches)
            .catch(() => [])
          throw new Error(
            `WORKER_READY_GATE: ${error.message}; package fetches=${JSON.stringify(fetches)}`,
            {
              cause: error,
            },
          )
        }
      },
      async dispose() {
        await context.close()
        await fs.rm(profile, { recursive: true, force: true })
      },
    }
    if (verifyWorker) {
      const probe = await context.newPage()
      await probe.goto(`${extension.origin}/dashboard.html#/`)
      await extension.handshake(probe)
      await probe.close()
    }
    return extension
  } catch (error) {
    await context?.close().catch(() => {})
    await fs.rm(profile, { recursive: true, force: true })
    throw error
  }
}

export const test = base.extend({
  extension: async ({}, use, testInfo) => {
    const extension = await launchExtension()
    try {
      await use(extension)
      expect(extension.failures, 'Unexpected packaged page errors').toEqual([])
    } finally {
      await testInfo.attach('package-identity', {
        body: JSON.stringify(extension.metadata, null, 2),
        contentType: 'application/json',
      })
      if (testInfo.status !== testInfo.expectedStatus) {
        for (const [index, page] of extension.context.pages().entries()) {
          await testInfo.attach(`failure-page-${index}`, {
            body: await page.screenshot().catch(() => Buffer.alloc(0)),
            contentType: 'image/png',
          })
        }
      }
      await extension.dispose()
    }
  },
})
export { expect }

export async function isolatedControl(extension, page) {
  const session = await extension.context.newCDPSession(page)
  const worlds = []
  session.on('Runtime.executionContextCreated', ({ context }) =>
    worlds.push(context),
  )
  await session.send('Runtime.enable')
  let isolated
  await expect
    .poll(() => {
      isolated = worlds.find(
        (world) =>
          world.origin === extension.origin ||
          world.name.includes(extension.id),
      )
      return Boolean(isolated)
    })
    .toBe(true)
  return {
    async evaluate(expression) {
      const response = await session.send('Runtime.evaluate', {
        contextId: isolated.id,
        expression,
        returnByValue: true,
        awaitPromise: true,
      })
      if (response.exceptionDetails) {
        throw new Error(
          response.exceptionDetails.exception?.description ??
            response.exceptionDetails.text,
        )
      }
      return response.result.value
    },
    dispose: () => session.detach(),
  }
}

/** Override only the disposable renderer transport; the package stays intact. */
export function faultScript(type, { suppressPersistence = false } = {}) {
  return `(() => {
    globalThis.__cpPackagedFault = { type: ${JSON.stringify(type)}, enabled: true, calls: 0 };
    const original = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = (...args) => {
      const input = args.find(value => value && typeof value === 'object' && value.type);
      const fault = globalThis.__cpPackagedFault;
      if (fault.enabled && input?.type === fault.type) {
        fault.calls++;
        const command = input.data.command;
        const reply = ${
          suppressPersistence
            ? `{
          res: { status: 'saved', commandId: command.commandId,
            document: { formatVersion: 1, revision: command.expectedRevision + 1,
              markdown: command.markdown, updatedAt: ${JSON.stringify(fixedTime)} } }
        }`
            : `{ err: { message: 'Synthetic packaged recovery fault' } }`
        };
        const callback = args.at(-1);
        if (typeof callback === 'function') { queueMicrotask(() => callback(reply)); return; }
        return Promise.resolve(reply);
      }
      return original(...args);
    };
  })()`
}
