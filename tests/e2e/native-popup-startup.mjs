/** Browser-level auto-attach requires flat session routing. This separate,
 * loopback-only CDP connection observes the disposable popup before it runs;
 * ordinary Playwright/native interaction retains its existing connection. */
export async function observeNativePopupStartup(extension) {
  const endpoint = new URL(extension.debuggerEndpoint)
  if (endpoint.protocol !== 'ws:' || endpoint.hostname !== '127.0.0.1')
    throw new Error(
      'Native startup observer requires a disposable loopback CDP',
    )
  const socket = new WebSocket(endpoint)
  const pending = new Map()
  const targets = new Map()
  const tasks = []
  const failures = []
  let sequence = 0
  let closed = false
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++sequence
      const timeout = setTimeout(() => {
        pending.delete(id)
        reject(new Error(`Native startup CDP timed out: ${method}`))
      }, 12_000)
      pending.set(id, { resolve, reject, timeout })
      try {
        socket.send(JSON.stringify({ id, method, params, sessionId }))
      } catch (error) {
        clearTimeout(timeout)
        pending.delete(id)
        reject(error)
      }
    })
  const rejectPending = () => {
    for (const request of pending.values()) {
      clearTimeout(request.timeout)
      request.reject(new Error('Native startup CDP connection closed'))
    }
    pending.clear()
  }
  let known
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data))
    const request = pending.get(message.id)
    if (request) {
      clearTimeout(request.timeout)
      pending.delete(message.id)
      if (message.error) request.reject(new Error(message.error.message))
      else request.resolve(message.result)
      return
    }
    if (message.method === 'Target.attachedToTarget') {
      const { sessionId, targetInfo, waitingForDebugger } = message.params
      const task = (async () => {
        try {
          // The native action is initially `other` with an empty URL, then
          // becomes `page`. Its final target ID/type/owned URL is checked below.
          if (
            ['other', 'page'].includes(targetInfo.type) &&
            !known.has(targetInfo.targetId)
          ) {
            targets.set(sessionId, { targetInfo, resources: [] })
            await send('Network.enable', {}, sessionId)
          }
        } finally {
          // Unexpected targets must never remain paused by measurement.
          if (waitingForDebugger)
            await send('Runtime.runIfWaitingForDebugger', {}, sessionId)
        }
      })().catch((error) => failures.push(error.message))
      tasks.push(task)
    }
    if (message.method === 'Network.requestWillBeSent') {
      const target = targets.get(message.sessionId)
      if (!target) return
      const url = new URL(message.params.request.url)
      if (url.protocol === 'chrome-extension:') {
        target.resources.push({
          path: url.pathname.slice(1),
          origin: `${url.protocol}//${url.host}`,
        })
      }
    }
  })
  socket.addEventListener('close', rejectPending)
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error('Native startup CDP connection timed out')),
      12_000,
    )
    socket.addEventListener(
      'open',
      () => {
        clearTimeout(timeout)
        resolve()
      },
      { once: true },
    )
    socket.addEventListener(
      'error',
      () => {
        clearTimeout(timeout)
        reject(new Error('Native startup CDP connection failed'))
      },
      { once: true },
    )
  }).catch((error) => {
    socket.close()
    throw error
  })
  const stop = async () => {
    if (closed) return
    closed = true
    try {
      await Promise.all(tasks)
      await send('Target.setAutoAttach', {
        autoAttach: false,
        waitForDebuggerOnStart: false,
        flatten: true,
      })
    } finally {
      rejectPending()
      socket.close()
    }
  }
  try {
    known = new Set(
      (await send('Target.getTargets', { filter: [{}] })).targetInfos.map(
        (target) => target.targetId,
      ),
    )
    await send('Target.setAutoAttach', {
      autoAttach: true,
      waitForDebuggerOnStart: true,
      flatten: true,
      filter: [{ type: 'other' }, { type: 'page' }, { exclude: true }],
    })
  } catch (error) {
    await stop()
    throw error
  }
  return {
    abort: stop,
    async finish(targetId) {
      try {
        await Promise.all(tasks)
        if (failures.length) throw new Error(failures.join('; '))
        const info = (await send('Target.getTargets')).targetInfos.find(
          (target) => target.targetId === targetId,
        )
        if (
          info?.type !== 'page' ||
          info.url !== `${extension.origin}/popup.html`
        )
          throw new Error('Native startup observer did not identify the action')
        const observed = [...targets.values()].find(
          (target) => target.targetInfo.targetId === targetId,
        )
        if (!observed)
          throw new Error('Native startup observer missed the cold action')
        return observed.resources
      } finally {
        await stop()
      }
    },
  }
}
