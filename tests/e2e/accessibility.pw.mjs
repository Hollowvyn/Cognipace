import { test, expect } from './extension.fixture.mjs'
import { auditPage, auditNative } from './accessibility.mjs'
import { nativeButton } from './native-popup.mjs'
import { seedStudyState } from './seed.mjs'

test('axe dashboard routes, editors, Library dialogs and keyboard containment @a11y', async ({
  extension,
}, testInfo) => {
  test.setTimeout(180_000)
  const { dashboard: page } = await seedStudyState(extension)
  const routes = [
    ['overview', '/', 'Overview'],
    ['library', '/library', 'Library'],
    ['tracks', '/tracks', 'Tracks'],
    ['analytics', '/analytics', 'Analytics'],
    ['settings', '/settings', 'Settings'],
  ]
  for (const [name, route, heading] of routes) {
    await page.goto(`${extension.origin}/dashboard.html#${route}`)
    await page
      .getByRole('heading', { name: heading, exact: true, level: 1 })
      .waitFor()
    // Wait for loaded Settings rather than accepting only its pending shell.
    if (name === 'settings')
      await page
        .getByRole('heading', { name: 'Data Management', exact: true })
        .waitFor()
    if (name === 'analytics')
      await page.locator('[data-report-state="ready"]').waitFor()
    if (name === 'library' && process.env.COGNIPACE_GATE_MUTATION === 'a11y') {
      await page.evaluate(() => {
        const button = document.createElement('button')
        button.id = 'negative-control-unnamed-action'
        document.querySelector('main').append(button)
      })
    }
    await auditPage(page, name, testInfo)
  }
  for (const [name, route] of [
    ['problem-editor', '/library/problems/two-sum/edit'],
    ['track-editor', '/tracks/bytebytego-coding-patterns-101/edit'],
    ['new-track', '/tracks/new'],
    ['track-import', '/tracks/import'],
  ]) {
    await page.goto(`${extension.origin}/dashboard.html#${route}`)
    if (name === 'track-import')
      await page
        .getByRole('heading', { name: 'Import tracks', exact: true })
        .waitFor()
    else await page.getByRole('dialog').waitFor()
    if (name !== 'track-import')
      await page.getByRole('textbox', { name: 'Title', exact: true }).waitFor()
    await auditPage(page, name, testInfo)
  }
  await page.goto(
    `${extension.origin}/dashboard.html#/library/problems/two-sum`,
  )
  await page.locator('textarea').first().waitFor()
  await auditPage(page, 'notes-write', testInfo)
  await page.getByRole('button', { name: 'Preview', exact: true }).click()
  await page.locator('[data-note-preview-state="ready"]').waitFor()
  await auditPage(page, 'notes-preview', testInfo)
  await page
    .getByRole('button', { name: 'Submission history', exact: true })
    .click()
  await auditPage(page, 'notes-history', testInfo)

  await page.goto(`${extension.origin}/dashboard.html#/library`)
  await page
    .getByRole('checkbox', { name: /^Select / })
    .nth(1)
    .check()
  const launcher = page.getByRole('button', {
    name: 'Edit Metadata',
    exact: true,
  })
  await launcher.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', {
    name: 'Edit selected metadata',
    exact: true,
  })
  await expect(
    dialog.getByRole('button', { name: 'Cancel', exact: true }),
  ).toBeFocused()
  for (const key of ['Tab', 'Shift+Tab', 'Shift+Tab', 'Tab']) {
    await page.keyboard.press(key)
    expect(
      await dialog.evaluate((element) =>
        element.contains(document.activeElement),
      ),
    ).toBe(true)
  }
  await auditPage(page, 'library-bulk-dialog', testInfo)
  await page.keyboard.press('Escape')
  await expect(launcher).toBeFocused()
  await page
    .getByRole('button', { name: 'Delete Problems', exact: true })
    .click()
  await auditPage(page, 'library-delete-dialog', testInfo)
  await page.keyboard.press('Escape')
})

test('axe extension-owned overlay modes and keyboard mode handoffs @a11y', async ({
  extension,
}, testInfo) => {
  const seeded = await seedStudyState(extension)
  await seeded.host.close()
  await seeded.dashboard.close()
  const { page, root } = await extension.overlay()
  await page.locator('#host-before').focus()
  await expect(page.locator('#host-before')).toBeFocused()
  await auditPage(page, 'overlay-collapsed', testInfo, { overlay: true })
  const open = root.getByRole('button', { name: 'Open Review', exact: true })
  await open.focus()
  await page.keyboard.press('Enter')
  const solve = root.getByRole('tab', { name: 'Solve', exact: true })
  await solve.waitFor()
  await expect(
    root.getByRole('button', { name: /^Collapse overlay$/i }),
  ).toBeFocused()
  for (const tab of ['Solve', 'AI', 'Notes']) {
    await root.getByRole('tab', { name: tab, exact: true }).click()
    if (tab === 'Notes') {
      await root.getByRole('button', { name: 'Preview', exact: true }).click()
      await root.locator('[data-note-preview-state="ready"]').waitFor()
    }
    await auditPage(page, `overlay-expanded-${tab.toLowerCase()}`, testInfo, {
      overlay: true,
    })
  }
  await root
    .getByRole('button', { name: /^Dock overlay$/i, exact: true })
    .click()
  await expect(
    root.getByRole('button', { name: /^Show overlay$/i }),
  ).toBeFocused()
  await auditPage(page, 'overlay-docked', testInfo, { overlay: true })
  await root.getByRole('button', { name: /^Show overlay$/i }).press('Enter')
  await expect(
    root.getByRole('button', { name: 'Open Review', exact: true }),
  ).toBeFocused()
  await root
    .getByRole('button', { name: 'Open Review', exact: true })
    .press('Enter')
  await expect(
    root.getByRole('button', { name: /^Collapse overlay$/i }),
  ).toBeFocused()
  await root
    .getByRole('button', { name: /^Collapse overlay$/i, exact: true })
    .click()
  await expect(
    root.getByRole('button', { name: 'Open Review', exact: true }),
  ).toBeFocused()
  expect(
    await page
      .locator('cognipace-overlay')
      .evaluate((host) => Boolean(host.shadowRoot)),
  ).toBe(true)
  await page.setViewportSize({ width: 1280, height: 800 })
  const zoom = await extension.worker.evaluate(async (url) => {
    const tab = (await chrome.tabs.query({})).find(
      (candidate) => candidate.url === url,
    )
    if (tab?.id === undefined)
      throw new Error('ZOOM_GATE: synthetic overlay tab not found')
    await chrome.tabs.setZoom(tab.id, 4)
    return { tabId: tab.id, factor: await chrome.tabs.getZoom(tab.id) }
  }, page.url())
  // Chrome's zoom-level conversion can return 4 as the adjacent double.
  expect(
    Math.abs(zoom.factor - 4),
    'ZOOM_GATE: actual tab zoom must be 400%',
  ).toBeLessThanOrEqual(Number.EPSILON * 4)
  await expect
    .poll(
      () => page.evaluate(() => ({ width: innerWidth, height: innerHeight })),
      { message: 'ZOOM_GATE: actual 400% viewport must settle at 320x200' },
    )
    .toEqual({ width: 320, height: 200 })
  await testInfo.attach('overlay-400-percent-zoom', {
    body: Buffer.from(
      JSON.stringify({
        ...zoom,
        ...(await page.evaluate(() => ({
          width: innerWidth,
          height: innerHeight,
        }))),
      }),
    ),
    contentType: 'application/json',
  })
  await root.getByRole('button', { name: 'Open Review', exact: true }).click()
  await root.getByRole('tab', { name: 'Solve', exact: true }).click()
  const submit = root.getByRole('button', { name: 'Submit', exact: true })
  await submit.focus()
  await page.keyboard.press('Tab')
  const lastAction = root.getByRole('button', {
    name: "I Couldn't Finish",
    exact: true,
  })
  await expect(lastAction).toBeFocused()
  const bounds = await lastAction.boundingBox()
  expect(bounds.y).toBeGreaterThanOrEqual(0)
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(200)
})

test('axe actual native popup recommendation, active-track, freestyle and extra-practice @a11y', async ({
  extension,
}, testInfo) => {
  const { dashboard: page } = await seedStudyState(extension)
  const popup = await extension.popup(page)
  try {
    await auditNative(popup, 'popup-active-track', testInfo)
    await popup.focus(nativeButton('Start freestyle mode'))
    await popup.key('Enter')
    await expect
      .poll(() =>
        popup.evaluate(`Boolean(${nativeButton('Start study mode')})`),
      )
      .toBe(true)
    await auditNative(popup, 'popup-freestyle-recommendation', testInfo)
    // Extra practice remains a read-only recommendation mode.
    const extra = await popup.evaluate(
      `Boolean(${nativeButton('Extra Practice')})`,
    )
    if (extra) {
      await popup.evaluate(
        `globalThis.__cpExtraPracticeTrigger = ${nativeButton('Extra Practice')}; void 0`,
      )
      await popup.click(nativeButton('Extra Practice'))
      await popup.evaluate(`globalThis.__cpExtraPracticeState = () => {
        const trigger = globalThis.__cpExtraPracticeTrigger;
        const action = ${nativeButton('Open Extra Practice')};
        const style = trigger ? getComputedStyle(trigger) : null;
        const animations = trigger?.getAnimations() ?? [];
        return {
          sameTrigger: Boolean(trigger?.isConnected && trigger === ${nativeButton('Extra Practice')}),
          triggerEnabled: Boolean(trigger && !trigger.disabled && trigger.getAttribute('aria-disabled') !== 'true'),
          actionEnabled: Boolean(action && !action.disabled && action.getAttribute('aria-disabled') !== 'true'),
          unfinishedAnimations: animations.filter(animation => animation.playState !== 'finished').length,
          opacity: style?.opacity,
          color: style?.color,
          background: style?.backgroundColor,
          animations: animations.map(animation => ({playState: animation.playState, currentTime: animation.currentTime})),
        };
      }; void 0`)
      // Disabled can clear before its opacity transition has finished. Wait for
      // the same requested UI state, then let unchanged axe judge its colors.
      await expect
        .poll(() => popup.evaluate('__cpExtraPracticeState()'))
        .toMatchObject({
          sameTrigger: true,
          triggerEnabled: true,
          actionEnabled: true,
          unfinishedAnimations: 0,
        })
      await testInfo.attach('native-extra-practice-settled', {
        body: JSON.stringify(
          await popup.evaluate('__cpExtraPracticeState()'),
          null,
          2,
        ),
        contentType: 'application/json',
      })
      await auditNative(popup, 'popup-extra-practice', testInfo)
    } else {
      // Fail a missing supported state rather than silently reducing coverage.
      throw new Error('Expected popup Extra practice control was not rendered')
    }
  } finally {
    await popup.close()
  }
})
