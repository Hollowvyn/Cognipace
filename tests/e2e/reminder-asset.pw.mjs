import { test, expect, rpc } from './extension.fixture.mjs'

test('the exact configured reminder icon decodes with visible pixels @asset', async ({
  extension,
}, testInfo) => {
  const { page: host, root } = await extension.overlay()
  await root.getByRole('button', { name: 'Open Review', exact: true }).click()
  await root.getByRole('button', { name: /^Good/ }).click()
  await root.getByRole('button', { name: 'Submit', exact: true }).click()
  await root.getByRole('button', { name: 'Restart', exact: true }).waitFor()
  const page = await extension.dashboard('/settings')
  await extension.worker.evaluate(() => {
    const OriginalDate = Date
    const now = OriginalDate.parse('2026-12-15T12:00:00Z')
    globalThis.Date = class extends OriginalDate {
      constructor(...args) {
        super(...(args.length ? args : [now]))
      }
      static now() {
        return now
      }
    }
    globalThis.__cpReminderNotifications = []
    // Capture the actual background-generated options without showing an OS
    // notification or relying on the headless runner's desktop notification UI.
    chrome.notifications.create = async (id, options) => {
      globalThis.__cpReminderNotifications.push({ id, ...options })
      return id
    }
  })
  await rpc(page, 'settings.updateSettings', {
    surface: 'dashboard',
    patch: { reminders: { daily: { enabled: true, time: '00:00' } } },
  })
  await expect
    .poll(() =>
      extension.worker.evaluate(
        () => globalThis.__cpReminderNotifications.length,
      ),
    )
    .toBe(1)
  const notification = await extension.worker.evaluate(
    () => globalThis.__cpReminderNotifications[0],
  )
  expect(notification.id).toBe('due-review-reminder')
  expect(notification.type).toBe('basic')
  const decoded = await page.evaluate(async (configured) => {
    const url = configured.startsWith('chrome-extension:')
      ? configured
      : chrome.runtime.getURL(configured)
    const image = new Image()
    image.src = url
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.drawImage(image, 0, 0)
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
    let visiblePixels = 0
    for (let index = 3; index < pixels.length; index += 4)
      if (pixels[index] > 0) visiblePixels++
    return {
      configured,
      url,
      width: canvas.width,
      height: canvas.height,
      visiblePixels,
    }
  }, notification.iconUrl)
  await testInfo.attach('reminder-configured-icon', {
    body: JSON.stringify(decoded, null, 2),
    contentType: 'application/json',
  })
  expect(
    decoded.visiblePixels,
    'REMINDER_ASSET_GATE: configured image must contain visible alpha',
  ).toBeGreaterThan(0)
  expect(decoded.width).toBeGreaterThan(0)
  expect(decoded.height).toBeGreaterThan(0)
})
