import { test, expect, launchExtension } from './extension.fixture.mjs'
import { seedStudyState } from './seed.mjs'
import { nativeButton } from './native-popup.mjs'

for (const theme of ['light', 'dark']) {
  for (const width of [1280, 320]) {
    test(`reviewed pixels ${theme} ${width} @visual`, async ({}, testInfo) => {
      test.setTimeout(180_000)
      expect(
        `${process.platform}-${process.arch}`,
        'Visual baselines require the pinned Linux amd64 runner',
      ).toBe('linux-x64')
      const extension = await launchExtension({ theme })
      let popup
      try {
        const { dashboard, host, root } = await seedStudyState(extension)
        await dashboard.setViewportSize({ width, height: 900 })
        await host.setViewportSize({ width, height: 900 })
        async function screenshot(name, target = dashboard) {
          await target.evaluate(() => document.fonts.ready)
          if (
            process.env.COGNIPACE_GATE_MUTATION === 'visual' &&
            name === 'library-bulk-dialog'
          ) {
            await target.evaluate(() => {
              document.querySelector('[role="dialog"]').style.backgroundColor =
                '#ff00ff'
            })
          }
          await expect(target, `VISUAL_GATE:${name}`).toHaveScreenshot(
            `${theme}-${width}-${name}.png`,
            {
              animations: 'disabled',
              caret: 'hide',
              scale: 'css',
              maxDiffPixels: 0,
              threshold: 0.2,
            },
          )
        }
        await dashboard.goto(`${extension.origin}/dashboard.html#/library`)
        await dashboard
          .getByRole('checkbox', { name: /^Select / })
          .nth(1)
          .check()
        await dashboard
          .getByRole('button', { name: 'Edit Metadata', exact: true })
          .click()
        await dashboard
          .getByRole('dialog', { name: 'Edit selected metadata', exact: true })
          .waitFor()
        await screenshot('library-bulk-dialog')
        await dashboard.keyboard.press('Escape')
        await dashboard.goto(`${extension.origin}/dashboard.html#/tracks/new`)
        await dashboard
          .getByRole('textbox', { name: 'Title', exact: true })
          .waitFor()
        await screenshot('track-editor')
        await dashboard.goto(
          `${extension.origin}/dashboard.html#/library/problems/two-sum`,
        )
        await dashboard.locator('textarea').first().waitFor()
        await dashboard
          .getByRole('button', { name: 'Preview', exact: true })
          .click()
        await dashboard.locator('[data-note-preview-state="ready"]').waitFor()
        await screenshot('notes-preview')
        await dashboard
          .getByRole('button', { name: 'Submission history', exact: true })
          .click()
        await expect(dashboard.getByText(/Accepted/).first()).toBeVisible()
        await screenshot('notes-history')
        await dashboard.goto(`${extension.origin}/dashboard.html#/analytics`)
        await dashboard.locator('[data-report-state="ready"]').waitFor()
        await expect(
          dashboard
            .locator('.cp-analytics-summary-card')
            .filter({
              has: dashboard.getByRole('heading', {
                name: 'Review days',
                exact: true,
              }),
            })
            .locator('strong'),
          'VISUAL_GATE:analytics must contain the real seeded review',
        ).toHaveText('1')
        const firstChart = dashboard
          .locator('[data-analytics-card-state]')
          .first()
        await firstChart.scrollIntoViewIfNeeded()
        await expect(firstChart).toHaveAttribute(
          'data-analytics-card-state',
          'active',
        )
        // At narrow widths summaries fill the first viewport. Capture the
        // intentional chart view after activation; never baseline a spinner.
        for (const card of await dashboard
          .locator('[data-analytics-card-state="active"]')
          .all()) {
          const headerAction = card.locator(
            '.cp-analytics-card-header .cp-analytics-card-control',
          )
          await expect(headerAction).toHaveCount(1)
          await expect(headerAction).toBeEnabled()
        }
        await screenshot('analytics')

        await host.bringToFront()
        await root
          .getByRole('button', { name: /^Collapse overlay$/i, exact: true })
          .click()
        await screenshot('overlay-collapsed', host)
        await root
          .getByRole('button', { name: /^Dock overlay$/i, exact: true })
          .click()
        await screenshot('overlay-docked', host)
        await root.getByRole('button', { name: /^Show overlay$/i }).click()
        await root
          .getByRole('button', { name: 'Open Review', exact: true })
          .click()
        for (const name of ['Solve', 'AI', 'Notes']) {
          await root.getByRole('tab', { name, exact: true }).click()
          await screenshot(`overlay-expanded-${name.toLowerCase()}`, host)
        }

        // The browser owns the toolbar dimensions. The second width fixture
        // still tests a real action rather than substituting a narrow popup tab.
        popup = await extension.popup(dashboard)
        async function waitForNativeAction(label) {
          await expect
            .poll(() =>
              popup.evaluate(`(() => {
                const button = ${nativeButton(label)};
                return Boolean(button && !button.disabled &&
                  button.getAttribute('aria-disabled') !== 'true');
              })()`),
            )
            .toBe(true)
          await popup.evaluate(
            `globalThis.__cpVisualAction = ${nativeButton(label)}; void 0`,
          )
          const state = `(() => {
            const button = globalThis.__cpVisualAction;
            const style = button ? getComputedStyle(button) : null;
            const animations = button?.getAnimations({ subtree: true }) ?? [];
            return {
              sameAction: Boolean(button?.isConnected && button === ${nativeButton(label)}),
              enabled: Boolean(button && !button.disabled && button.getAttribute('aria-disabled') !== 'true'),
              unfinishedAnimations: animations.filter(animation => animation.playState !== 'finished').length,
              opacity: style?.opacity,
              color: style?.color,
              background: style?.backgroundColor,
              animations: animations.map(animation => ({ playState: animation.playState, currentTime: animation.currentTime })),
            };
          })()`
          const before = await popup.evaluate(state)
          // Enabled can precede the final color/opacity transition and paint.
          // Observe that same real action; never change pixels to stabilize it.
          await expect
            .poll(() => popup.evaluate(state))
            .toMatchObject({
              sameAction: true,
              enabled: true,
              unfinishedAnimations: 0,
            })
          await popup.evaluate(`(async () => {
            await document.fonts.ready;
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          })()`)
          const after = await popup.evaluate(state)
          expect(after).toMatchObject({
            sameAction: true,
            enabled: true,
            unfinishedAnimations: 0,
          })
          await testInfo.attach(`native-settled-${label}`, {
            body: JSON.stringify({ label, before, after }, null, 2),
            contentType: 'application/json',
          })
        }
        for (const [name, control] of [
          ['active-track', null],
          ['freestyle', 'Start freestyle mode'],
        ]) {
          if (control) {
            await popup.click(nativeButton(control))
          }
          await waitForNativeAction(
            control ? 'Start study mode' : 'Start freestyle mode',
          )
          if (!control) {
            await popup.evaluate(`(() => {
              const heading = document.getElementById('popup-study-mode-title');
              const card = document.querySelector('[aria-labelledby="popup-study-mode-title"]');
              if (heading?.textContent.trim() !== 'Synthetic packaged track' || !card)
                throw Error('The seeded active-track card must be present');
              card.scrollIntoView({ block: 'center' });
            })()`)
            await waitForNativeAction('Continue track')
          }
          expect(
            await popup.screenshot(),
            `VISUAL_GATE:popup-${name}`,
          ).toMatchSnapshot(`${theme}-${width}-native-popup-${name}.png`, {
            maxDiffPixels: 0,
            threshold: 0.2,
          })
        }
        await popup.click(nativeButton('Extra Practice'))
        await waitForNativeAction('Open Extra Practice')
        expect(
          await popup.screenshot(),
          'VISUAL_GATE:popup-extra-practice',
        ).toMatchSnapshot(`${theme}-${width}-native-popup-extra-practice.png`, {
          maxDiffPixels: 0,
          threshold: 0.2,
        })
        expect(extension.failures).toEqual([])
        await testInfo.attach('visual-package-identity', {
          body: JSON.stringify(extension.metadata, null, 2),
          contentType: 'application/json',
        })
      } finally {
        await popup?.close()
        await extension.dispose()
      }
    })
  }
}
