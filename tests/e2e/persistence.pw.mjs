import {
  test,
  expect,
  faultScript,
  isolatedControl,
  fixtureMarkdown,
  rpc,
  launchExtension,
} from './extension.fixture.mjs'
import { nativeButton, nativeLabel } from './native-popup.mjs'

function metricPositions() {
  return [...document.querySelectorAll('[data-cp-popup-metrics] dl')].map(
    (list) => {
      const label = list.querySelector('dt').getBoundingClientRect()
      const value = list.querySelector('dd').getBoundingClientRect()
      return {
        left: label.left,
        labelTop: label.top,
        valueTop: value.top,
        valueBottom: value.bottom,
      }
    },
  )
}

function assertMetricRows(metrics) {
  expect(metrics).toHaveLength(2)
  if (Math.abs(metrics[0].left - metrics[1].left) < 1)
    expect(metrics[0].valueBottom).toBeLessThanOrEqual(metrics[1].labelTop)
  else
    expect(
      Math.abs(metrics[0].valueTop - metrics[1].valueTop),
    ).toBeLessThanOrEqual(1)
}

test('packaged overlay rating, dashboard persistence and controlled recovery @journey', async ({
  extension,
}) => {
  const { page: host, root } = await extension.overlay()
  await root.getByRole('button', { name: 'Open Review', exact: true }).click()
  const submit = root.getByRole('button', { name: 'Submit', exact: true })
  await expect(submit).toBeEnabled()
  const content = await isolatedControl(extension, host)
  try {
    await content.evaluate(faultScript('practice.saveReviewResult'))
    await root.getByRole('button', { name: /^Good/ }).click()
    await submit.click()
    const retry = root.getByRole('button', {
      name: 'Retry review',
      exact: true,
    })
    await expect(retry).toBeVisible()
    expect(
      await content.evaluate('globalThis.__cpPackagedFault.calls'),
    ).toBeGreaterThan(0)
    await content.evaluate('globalThis.__cpPackagedFault.enabled = false')
    await retry.click()
    await expect(
      root
        .getByText(/Review saved|Saved review|Review submitted|Saved/, {
          exact: false,
        })
        .last(),
    ).toBeVisible()
    await expect(
      root.getByRole('button', { name: 'Restart', exact: true }),
    ).toBeVisible()
  } finally {
    await content.dispose()
  }

  const dashboard = await extension.dashboard('/library/problems/two-sum')
  await dashboard
    .getByRole('heading', { name: 'Two Sum', exact: true, level: 1 })
    .waitFor()
  await extension.handshake(dashboard)
  await dashboard.reload()
  const details = await rpc(dashboard, 'practice.getDetails', {
    surface: 'dashboard',
    problemSlug: 'two-sum',
    at: '2026-11-29T12:00:00Z',
  })
  expect(
    details,
    'PERSISTENCE_GATE: actual overlay command must reach the database',
  ).toBeTruthy()
  // The visible Practice history and a fresh repository-backed read both matter.
  await expect(
    dashboard
      .locator('dt')
      .filter({ hasText: /^Reviews$/ })
      .locator('..')
      .locator('dd'),
  ).toHaveText('1')
  expect(details.reviewCount).toBe(1)
  const serialized = JSON.stringify(details)
  expect(serialized).toContain('good')

  const textarea = dashboard.locator('textarea').first()
  await textarea.waitFor()
  if (process.env.COGNIPACE_GATE_MUTATION === 'persistence') {
    await dashboard.evaluate(
      faultScript('notes.saveDocument', { suppressPersistence: true }),
    )
  } else {
    await dashboard.evaluate(faultScript('notes.saveDocument'))
  }
  await textarea.fill(fixtureMarkdown)
  await dashboard.getByRole('button', { name: 'Preview', exact: true }).click()
  if (process.env.COGNIPACE_GATE_MUTATION !== 'persistence') {
    const retry = dashboard
      .getByRole('button', { name: 'Retry', exact: true })
      .first()
    await expect(retry).toBeVisible()
    expect(
      await dashboard.evaluate('globalThis.__cpPackagedFault.calls'),
    ).toBeGreaterThan(0)
    await dashboard.evaluate('globalThis.__cpPackagedFault.enabled = false')
    await retry.click()
  }
  await expect(
    dashboard.getByText('Saved', { exact: true }).first(),
  ).toBeVisible()
  await dashboard.goto(`${extension.origin}/dashboard.html#/library`)
  await dashboard.goto(
    `${extension.origin}/dashboard.html#/library/problems/two-sum`,
  )
  await dashboard.reload()
  await expect(
    dashboard.locator('textarea').first(),
    'PERSISTENCE_GATE: note must survive route reopening and a real page reload',
  ).toHaveValue(fixtureMarkdown)
  await dashboard.getByRole('button', { name: 'Preview', exact: true }).click()
  await expect(
    dashboard.getByRole('heading', {
      name: 'Packaged persistence fixture',
      exact: true,
    }),
  ).toBeVisible()
})

test('actual toolbar preserves enlarged text and keyboard mode focus @journey', async ({}, testInfo) => {
  const extension = await launchExtension({ defaultFontSize: 32 })
  let popup
  try {
    const page = await extension.dashboard()
    const title =
      'Fortgeschrittene Algorithmen und Datenstrukturen für technische Bewerbungsgespräche mit vollständigen Übungsaufgaben'
    const initialShell = await rpc(page, 'app.getShellData', {
      surface: 'dashboard',
    })
    const nextSlug = initialShell.activeTrack.nextProblem.problemSlug
    await rpc(page, 'tracks.createTrack', {
      surface: 'dashboard',
      title,
      description:
        'Synthetic long-text fixture; full title and actions remain reachable.',
      groups: [{ title: 'Examples', problemSlugs: [nextSlug] }],
      setActive: true,
    })
    popup = await extension.popup(page)
    const result = await popup.evaluate(`(() => {
      const title = [...document.querySelectorAll('h2')].find(element => element.textContent === ${JSON.stringify(title)});
      const bounds = title.getBoundingClientRect();
      return { font: getComputedStyle(document.documentElement).fontSize,
        width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
        titleHeight: bounds.height, titleScrollHeight: title.scrollHeight,
        lineClamp: getComputedStyle(title).webkitLineClamp };
    })()`)
    expect(result.font).toBe('32px')
    expect(result.width).toBeGreaterThanOrEqual(640)
    expect(result.scrollWidth).toBeLessThanOrEqual(result.width)
    expect(result.titleScrollHeight).toBeLessThanOrEqual(result.titleHeight + 1)
    expect(result.lineClamp).toBe('none')
    const nativeMetrics = await popup.evaluate(
      `(${metricPositions.toString()})()`,
    )
    assertMetricRows(nativeMetrics)
    await popup.evaluate(`(() => {
      [...document.querySelectorAll('h2')].find(element => element.textContent === ${JSON.stringify(title)}).scrollIntoView({ block: 'start' });
    })()`)
    await testInfo.attach('native-popup-font200-long-title', {
      body: await popup.screenshot(),
      contentType: 'image/png',
    })
    await popup.focus(nativeButton('Continue track'))
    const continueBounds = await popup.evaluate(`(() => {
      const button = ${nativeButton('Continue track')};
      const box = button.getBoundingClientRect();
      return { left: box.left, right: box.right, top: box.top, bottom: box.bottom, width: innerWidth, height: innerHeight, focused: button === document.activeElement };
    })()`)
    expect(continueBounds.focused).toBe(true)
    expect(continueBounds.left).toBeGreaterThanOrEqual(0)
    expect(continueBounds.right).toBeLessThanOrEqual(continueBounds.width)
    expect(continueBounds.top).toBeGreaterThanOrEqual(0)
    expect(continueBounds.bottom).toBeLessThanOrEqual(continueBounds.height)
    await popup.evaluate(
      `globalThis.__cpEnlargedMode = ${nativeButton('Start freestyle mode')}; globalThis.__cpEnlargedMode.focus()`,
    )
    await popup.key('Enter')
    await expect
      .poll(() =>
        popup.evaluate(`Boolean(${nativeButton('Start study mode')})`),
      )
      .toBe(true)
    expect(
      await popup.evaluate(
        'document.activeElement === globalThis.__cpEnlargedMode',
      ),
    ).toBe(true)
    await testInfo.attach('native-popup-font200', {
      body: await popup.screenshot(),
      contentType: 'image/png',
    })
    await testInfo.attach('native-popup-font200-measurements', {
      body: JSON.stringify({
        ...result,
        continueBounds,
        metrics: nativeMetrics,
      }),
      contentType: 'application/json',
    })
    await popup.close()
    popup = undefined

    // This is the320px document contract; the two native-width assertions above
    // remain separate so a popup.html tab cannot substitute for the real action.
    const narrow = await extension.context.newPage()
    await narrow.setViewportSize({ width: 320, height: 900 })
    await narrow.goto(`${extension.origin}/popup.html`)
    await narrow
      .getByRole('button', { name: 'Start study mode', exact: true })
      .click()
    await expect(
      narrow.getByRole('heading', { name: title, exact: true }),
    ).toBeVisible()
    const geometry = await narrow.evaluate(() => ({
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      font: getComputedStyle(document.documentElement).fontSize,
    }))
    expect(geometry).toEqual({ width: 320, scrollWidth: 320, font: '32px' })
    const narrowMetrics = await narrow.evaluate(metricPositions)
    assertMetricRows(narrowMetrics)
    for (const name of [
      'Continue track',
      'Open Tracks',
      'Start freestyle mode',
    ]) {
      const action = narrow.getByRole('button', { name, exact: true })
      await action.focus()
      await expect(action).toBeFocused()
      const box = await action.boundingBox()
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(320)
      expect(box.y).toBeGreaterThanOrEqual(0)
      expect(box.y + box.height).toBeLessThanOrEqual(900)
    }
    await testInfo.attach('popup-document320-font200', {
      body: await narrow.screenshot({ fullPage: true }),
      contentType: 'image/png',
    })
    await testInfo.attach('popup-document320-geometry', {
      body: JSON.stringify({ ...geometry, metrics: narrowMetrics }),
      contentType: 'application/json',
    })
  } finally {
    await popup?.close()
    await extension.dispose()
  }
})

test('actual toolbar default text retains a usable native viewport @journey', async ({
  extension,
}, testInfo) => {
  const page = await extension.dashboard()
  const popup = await extension.popup(page)
  try {
    await expect
      .poll(() => popup.evaluate('innerWidth'), {
        message:
          'NATIVE_GEOMETRY_GATE: default16px toolbar must not collapse to word-width',
      })
      .toBeGreaterThanOrEqual(320)
    const geometry = await popup.evaluate(
      '({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, font: getComputedStyle(document.documentElement).fontSize })',
    )
    expect(geometry.font).toBe('16px')
    expect(geometry.scrollWidth).toBeLessThanOrEqual(geometry.width)
  } finally {
    await testInfo.attach('native-popup-default-geometry', {
      body: await popup.evaluate(
        'JSON.stringify({ width: innerWidth, height: innerHeight, scrollWidth: document.documentElement.scrollWidth, font: getComputedStyle(document.documentElement).fontSize })',
      ),
      contentType: 'application/json',
    })
    await testInfo.attach('native-popup-default', {
      body: await popup.screenshot(),
      contentType: 'image/png',
    })
    await popup.close()
  }
})

test('actual toolbar recovery, keyboard study mode and destination journey @journey', async ({
  extension,
}) => {
  const page = await extension.dashboard()
  const library = await rpc(page, 'problems.getLibrary', {
    surface: 'dashboard',
  })
  await rpc(page, 'tracks.createTrack', {
    surface: 'dashboard',
    title: 'Synthetic packaged journey',
    description: 'Disposable toolbar destination fixture.',
    groups: [
      { title: 'Examples', problemSlugs: ['two-sum', 'valid-parentheses'] },
    ],
    setActive: true,
  })
  const popup = await extension.popup(page)
  try {
    await popup.send('Page.addScriptToEvaluateOnNewDocument', {
      source: faultScript('app.getShellData'),
    })
    await popup.send('Page.reload')
    await expect
      .poll(() =>
        popup.evaluate(
          'Boolean(document.querySelector(\'[aria-label="Practice data recovery"]\'))',
        ),
      )
      .toBe(true)
    expect(
      await popup.evaluate('globalThis.__cpPackagedFault.calls'),
    ).toBeGreaterThan(0)
    await popup.evaluate('globalThis.__cpPackagedFault.enabled = false')
    await popup.focus(nativeButton('Retry loading practice'))
    await popup.key('Enter')
    await expect
      .poll(() =>
        popup.evaluate(
          'Boolean(document.querySelector("#popup-recommendation-title"))',
        ),
      )
      .toBe(true)
    await popup.evaluate(
      `globalThis.__cpFocusedMode = ${nativeButton('Start freestyle mode')}; globalThis.__cpFocusedMode.focus()`,
    )
    await popup.key('Enter')
    await expect
      .poll(() =>
        popup.evaluate(`Boolean(${nativeButton('Start study mode')})`),
      )
      .toBe(true)
    expect(
      await popup.evaluate(
        'document.activeElement === globalThis.__cpFocusedMode',
      ),
    ).toBe(true)
    await popup.focus(nativeLabel('Shuffle recommendation'))
    await popup.key('Enter')
    await expect
      .poll(() =>
        popup.evaluate(
          'document.querySelector(\'[aria-label="Recommendation update"]\').textContent',
        ),
      )
      .not.toBe('')
    const target = await popup.evaluate(
      'document.querySelector("#popup-recommendation-title").textContent',
    )
    const selected = library.rows.find(
      (row) => row.problem.title === target.trim(),
    )
    expect(
      selected,
      'The visible recommendation must identify a real seeded problem',
    ).toBeTruthy()
    const tabsBefore = new Set(extension.context.pages())
    await popup.click(nativeButton('Open Problem'))
    await expect
      .poll(() =>
        extension.context
          .pages()
          .find(
            (candidate) =>
              !tabsBefore.has(candidate) &&
              candidate.url().startsWith('https://leetcode.com/problems/'),
          ),
      )
      .not.toBeUndefined()
    const opened = extension.context
      .pages()
      .find(
        (candidate) =>
          !tabsBefore.has(candidate) &&
          candidate.url().startsWith('https://leetcode.com/problems/'),
      )
    expect(opened).toBeTruthy()
    expect(new URL(opened.url()).pathname).toBe(
      `/problems/${selected.problem.slug}/`,
    )
  } finally {
    await popup.close()
  }
})
