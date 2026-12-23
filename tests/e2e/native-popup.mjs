import { expect } from '@playwright/test'
import { observeNativePopupStartup } from './native-popup-startup.mjs'

/** The Chrome action is a separate native target, not a popup.html tab. */
export async function attachNativePopup(
  extension,
  anchor,
  { reloadForClock = true, captureStartup = false } = {},
) {
  await anchor.bringToFront()
  const startup = captureStartup
    ? await observeNativePopupStartup(extension)
    : null
  try {
    return await attachNativePopupTarget(extension, reloadForClock, startup)
  } finally {
    await startup?.abort()
  }
}

async function attachNativePopupTarget(extension, reloadForClock, startup) {
  await extension.worker.evaluate(() => chrome.action.openPopup())
  let target
  await expect
    .poll(async () => {
      target = (await extension.cdp.send('Target.getTargets')).targetInfos.find(
        (candidate) => candidate.url === `${extension.origin}/popup.html`,
      )
      return Boolean(target)
    })
    .toBe(true)

  const { sessionId } = await extension.cdp.send('Target.attachToTarget', {
    targetId: target.targetId,
    flatten: false,
  })
  const pending = new Map()
  const resourcePaths = []
  const resourceOrigins = new Set()
  let sequence = 0
  const receive = (event) => {
    if (event.sessionId !== sessionId) return
    const message = JSON.parse(event.message)
    if (message.method === 'Network.requestWillBeSent') {
      const url = new URL(message.params.request.url)
      if (url.protocol === 'chrome-extension:') {
        resourcePaths.push(url.pathname.slice(1))
        resourceOrigins.add(`${url.protocol}//${url.host}`)
      }
    }
    if (message.method === 'Runtime.exceptionThrown') {
      extension.failures.push(
        message.params.exceptionDetails.exception?.description ??
          message.params.exceptionDetails.text,
      )
    }
    const request = pending.get(message.id)
    if (!request) return
    clearTimeout(request.timeout)
    pending.delete(message.id)
    if (message.error) request.reject(new Error(message.error.message))
    else request.resolve(message.result)
  }
  extension.cdp.on('Target.receivedMessageFromTarget', receive)
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const id = ++sequence
      const timeout = setTimeout(() => {
        pending.delete(id)
        reject(new Error(`Native popup CDP timed out: ${method}`))
      }, 12_000)
      pending.set(id, { resolve, reject, timeout })
      extension.cdp
        .send('Target.sendMessageToTarget', {
          sessionId,
          message: JSON.stringify({ id, method, params }),
        })
        .catch((error) => {
          clearTimeout(timeout)
          pending.delete(id)
          reject(error)
        })
    })
  const evaluate = async (expression) => {
    const response = await send('Runtime.evaluate', {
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
  }
  await send('Runtime.enable')
  // Required before adding scripts/reloading: otherwise a recovery injection
  // can silently fail and the test would exercise the happy path twice.
  await send('Page.enable')
  await send('Network.enable')
  await send('Emulation.setEmulatedMedia', {
    features: [
      { name: 'prefers-reduced-motion', value: 'reduce' },
      { name: 'prefers-color-scheme', value: extension.theme },
    ],
  })
  await send('Page.addScriptToEvaluateOnNewDocument', {
    source: extension.clockScript,
  })
  if (reloadForClock) await send('Page.reload')
  else await evaluate(extension.clockScript)
  const popup = {
    targetId: target.targetId,
    resourcePaths,
    resourceOrigins,
    send,
    evaluate,
    async key(key, { shift = false } = {}) {
      const codes = { Enter: 13, Tab: 9, Escape: 27, ' ': 32 }
      const parameters = {
        key,
        code: key === ' ' ? 'Space' : key,
        windowsVirtualKeyCode: codes[key],
        modifiers: shift ? 8 : 0,
      }
      await send('Input.dispatchKeyEvent', {
        type: 'rawKeyDown',
        ...parameters,
      })
      if (key === 'Enter' || key === ' ') {
        const text = key === 'Enter' ? '\r' : ' '
        await send('Input.dispatchKeyEvent', {
          type: 'char',
          text,
          unmodifiedText: text,
          ...parameters,
        })
      }
      await send('Input.dispatchKeyEvent', { type: 'keyUp', ...parameters })
    },
    async focus(expression) {
      await evaluate(`(${expression}).focus()`)
    },
    async click(expression) {
      const point = await evaluate(`(() => {
        const element = (${expression});
        if (!element) throw Error('Native popup control missing');
        element.scrollIntoView({ block: 'center' });
        const bounds = element.getBoundingClientRect();
        return { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
      })()`)
      for (const type of ['mousePressed', 'mouseReleased']) {
        await send('Input.dispatchMouseEvent', {
          type,
          button: 'left',
          clickCount: 1,
          ...point,
        })
      }
    },
    async screenshot() {
      await evaluate('document.fonts.ready')
      const { data } = await send('Page.captureScreenshot', { format: 'png' })
      return Buffer.from(data, 'base64')
    },
    async close() {
      extension.cdp.off('Target.receivedMessageFromTarget', receive)
      for (const request of pending.values()) {
        clearTimeout(request.timeout)
        request.reject(new Error('Native popup closed'))
      }
      pending.clear()
      await extension.cdp
        .send('Target.closeTarget', { targetId: target.targetId })
        .catch(() => {})
    },
  }
  await expect
    .poll(() =>
      evaluate(
        'Boolean(document.querySelector(\'#popup-recommendation-title, [aria-label="Practice data recovery"]\'))',
      ),
    )
    .toBe(true)
  if (startup) {
    for (const resource of await startup.finish(target.targetId)) {
      resourcePaths.push(resource.path)
      resourceOrigins.add(resource.origin)
    }
  }
  return popup
}

export const nativeButton = (text) =>
  `[...document.querySelectorAll('button')].find(element => element.textContent.trim() === ${JSON.stringify(text)})`

export const nativeLabel = (label) =>
  `document.querySelector(${JSON.stringify(`[aria-label="${label}"]`)})`
