import { posix } from 'node:path'
import { minify, type InlineConfig, type Plugin } from 'vite'
import type { Entrypoint } from 'wxt'

import {
  overlayStartupRecoveryCopy,
  runOverlayModuleBootstrap,
} from '../src/app/overlay/overlay-startup-recovery'

export const overlayBootstrapPath = 'content-scripts/leetcode.js'
export const overlayModulePath = 'content-scripts/leetcode-module.js'
export const overlayChunkPattern = 'content-scripts/overlay-modules/*.js'
export const overlayResourceMatches = [
  'https://leetcode.com/*',
  'https://www.leetcode.com/*',
]

type Chunk = {
  type: 'chunk'
  fileName: string
  imports: string[]
  dynamicImports: string[]
  moduleIds: string[]
  isEntry: boolean
}
type Asset = { type: 'asset'; fileName: string }

/** Fail the actual emitted graph, not merely the source spelling of lazy(). */
export function assertOverlayModuleGraph(
  bundle: Readonly<Record<string, Chunk | Asset>>,
) {
  const entry = bundle[overlayModulePath]
  if (!entry || entry.type !== 'chunk')
    throw new Error('OVERLAY_SPLIT_GATE: initial module is missing')
  const initial = new Set<string>()
  function visit(chunk: Chunk) {
    if (initial.has(chunk.fileName)) return
    initial.add(chunk.fileName)
    for (const imported of chunk.imports) {
      const name = bundle[imported]
        ? imported
        : posix.normalize(posix.join(posix.dirname(chunk.fileName), imported))
      const dependency = bundle[name]
      if (!dependency || dependency.type !== 'chunk')
        throw new Error(`OVERLAY_SPLIT_GATE: unresolved static module ${name}`)
      visit(dependency)
    }
  }
  visit(entry)
  const chunks = Object.values(bundle).filter(
    (file): file is Chunk => file.type === 'chunk',
  )
  for (const suffix of [
    '/features/overlay-session/components/modes/expanded/expanded-overlay-entry.tsx',
    '/features/notes/components/note-preview-renderer.ts',
    '/features/overlay-session/styles/expanded.css',
  ]) {
    const owner = chunks.find((chunk) =>
      chunk.moduleIds.some((id) =>
        id.replaceAll('\\', '/').split('?')[0]?.endsWith(suffix),
      ),
    )
    if (!owner)
      throw new Error(`OVERLAY_SPLIT_GATE: deferred module missing: ${suffix}`)
    if (initial.has(owner.fileName))
      throw new Error(
        `OVERLAY_SPLIT_GATE: deferred module is in the initial closure: ${suffix}`,
      )
    if (!owner.fileName.startsWith('content-scripts/overlay-modules/'))
      throw new Error(
        `OVERLAY_SPLIT_GATE: deferred chunk escapes its public namespace: ${owner.fileName}`,
      )
  }
  if (
    !chunks.some(
      (chunk) => initial.has(chunk.fileName) && chunk.dynamicImports.length,
    )
  ) {
    throw new Error(
      'OVERLAY_SPLIT_GATE: no real deferred import leaves the initial closure',
    )
  }
}

function moduleBoundaryPlugin(): Plugin {
  return {
    name: 'cognipace:isolated-overlay-module-boundary',
    async generateBundle(_options, bundle) {
      assertOverlayModuleGraph(bundle)
      const source = `void (${runOverlayModuleBootstrap.toString()})(chrome.runtime,document,location,${JSON.stringify(overlayStartupRecoveryCopy)},()=>import(chrome.runtime.getURL(${JSON.stringify(overlayModulePath)})));`
      const result = await minify(overlayBootstrapPath, source, {
        module: false,
        sourcemap: true,
        codegen: { legalComments: 'none' },
      })
      if (result.errors.length)
        throw new Error(
          'OVERLAY_SPLIT_GATE: generated classic bootstrap could not be minified',
        )
      this.emitFile({
        type: 'asset',
        fileName: overlayBootstrapPath,
        source: result.code,
      })
      if (result.map)
        this.emitFile({
          type: 'asset',
          fileName: `${overlayBootstrapPath}.map`,
          source: JSON.stringify(result.map),
        })
    },
  }
}

/** WXT's supported post-entry configuration hook; every other graph is untouched. */
export function configureOverlayEsmBuild(
  entrypoints: readonly Entrypoint[],
  config: InlineConfig,
): boolean {
  const entry = entrypoints[0]
  if (
    config.mode !== 'production' ||
    entrypoints.length !== 1 ||
    entry?.type !== 'content-script' ||
    entry.name !== 'leetcode' ||
    entry.options.world === 'MAIN'
  )
    return false
  const build = config.build
  const library = build?.lib
  const output = build?.rollupOptions?.output
  if (
    !build ||
    !library ||
    Array.isArray(output) ||
    !output ||
    typeof output !== 'object'
  ) {
    throw new Error(
      'OVERLAY_SPLIT_GATE: unexpected targeted WXT library configuration',
    )
  }
  library.formats = ['es']
  output.format = 'es'
  Reflect.deleteProperty(output, 'inlineDynamicImports')
  if ('codeSplitting' in output && output.codeSplitting === false)
    Reflect.deleteProperty(output, 'codeSplitting')
  output.entryFileNames = overlayModulePath
  output.chunkFileNames = 'content-scripts/overlay-modules/[name]-[hash].js'
  // Vite8's library ES default deliberately skips whitespace minification.
  // These chunks are final extension assets, rather than a reusable library.
  output.minify = true
  output.comments = false
  config.plugins ??= []
  config.plugins.push(moduleBoundaryPlugin())
  return true
}
