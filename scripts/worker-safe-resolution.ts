import { fileURLToPath } from 'node:url'

// This package's browser export creates a DOM element at module initialization.
// Its supported worker/default export performs the same lookup using a table.
// MV3 background scripts have no document; keep other packages' conditions intact.
export const workerSafeAliases = {
  'decode-named-character-reference': fileURLToPath(
    new URL(
      '../node_modules/decode-named-character-reference/index.js',
      import.meta.url,
    ),
  ),
}
