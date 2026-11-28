/** Requests a save 600 ms after typing or after 3,000 ms of continuous edits. */
export function createNoteSaveScheduler(requestFlush: () => void) {
  let trailing: ReturnType<typeof setTimeout> | undefined
  let maximum: ReturnType<typeof setTimeout> | undefined

  function cancel() {
    clearTimeout(trailing)
    clearTimeout(maximum)
    trailing = undefined
    maximum = undefined
  }

  function flush() {
    cancel()
    requestFlush()
  }

  return {
    schedule() {
      clearTimeout(trailing)
      trailing = setTimeout(flush, 600)
      maximum ??= setTimeout(flush, 3_000)
    },
    flush,
    cancel,
  }
}
