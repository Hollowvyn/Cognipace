import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { Script } from 'node:vm'
import { pathToFileURL } from 'node:url'
import { execFileSync } from 'node:child_process'
import { afterEach, describe, expect, it } from 'vitest'
import { build, type InlineConfig } from 'vite'
import type { Entrypoint } from 'wxt'

import {
  configureOverlayEsmBuild,
  overlayBootstrapPath,
  overlayModulePath,
} from '../../scripts/overlay-esm-build'

const directories: string[] = []
afterEach(async () => {
  await Promise.all(
    directories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

const entry = (
  name = 'leetcode',
  world: 'ISOLATED' | 'MAIN' = 'ISOLATED',
): Entrypoint => ({
  type: 'content-script',
  name,
  inputPath: '/src/leetcode.content.tsx',
  outputDir: '/dist',
  options: { world },
})
function config(mode = 'production'): InlineConfig {
  return {
    mode,
    build: {
      lib: { entry: '/fixture.js', name: 'fixture', formats: ['iife'] },
      rollupOptions: { output: { entryFileNames: overlayBootstrapPath } },
    },
  }
}

describe('production isolated-overlay module boundary', () => {
  it('changes only the exact production isolated entry group', () => {
    for (const [entries, mode] of [
      [[entry('leetcode-editor', 'MAIN')], 'production'],
      [[entry('leetcode', 'MAIN')], 'production'],
      [[entry()], 'development'],
      [[entry(), entry('other')], 'production'],
    ] as const) {
      const options = config(mode)
      const before = structuredClone(options)
      expect(configureOverlayEsmBuild(entries, options)).toBe(false)
      expect(options).toEqual(before)
    }
    const options = config()
    expect(configureOverlayEsmBuild([entry()], options)).toBe(true)
    expect(options.build?.lib && options.build.lib.formats).toEqual(['es'])
  })

  it('fails closed for unexpected target builder shape', () => {
    expect(() =>
      configureOverlayEsmBuild([entry()], { mode: 'production' }),
    ).toThrow(/OVERLAY_SPLIT_GATE/)
  })

  async function fixture(forceInlining: boolean) {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'cp-overlay-esm-'))
    directories.push(directory)
    const files = {
      'entry.js': `import { shared } from './shared.js'; globalThis.initialShared = shared; export default Promise.resolve(); export const expand = () => import('./src/features/overlay-session/components/modes/expanded/expanded-overlay-entry.tsx');`,
      'shared.js': 'export const shared = { singleton: true };',
      'src/features/overlay-session/components/modes/expanded/expanded-overlay-entry.tsx': `import {shared} from '../../../../../../shared.js'; import style from '../../../styles/expanded.css?inline'; import {renderer} from '../../../../notes/components/note-preview-renderer'; export const ExpandedOverlayEntry = () => ({shared, style, renderer});`,
      'src/features/overlay-session/styles/expanded.css':
        '.expanded{color:rebeccapurple}',
      'src/features/notes/components/note-preview-renderer.ts':
        'export const renderer = "synthetic-preview-renderer";',
    }
    for (const [filename, source] of Object.entries(files)) {
      await mkdir(path.dirname(path.join(directory, filename)), {
        recursive: true,
      })
      await writeFile(path.join(directory, filename), source)
    }
    const options = config()
    options.root = directory
    options.configFile = false
    options.publicDir = false
    options.logLevel = 'silent'
    options.build!.lib = {
      entry: path.join(directory, 'entry.js'),
      name: 'fixture',
      formats: ['iife'],
    }
    options.build!.outDir = path.join(directory, 'out')
    options.build!.sourcemap = 'hidden'
    configureOverlayEsmBuild([entry()], options)
    if (forceInlining && options.build?.lib) {
      options.build.lib.formats = ['iife']
      const output = options.build.rollupOptions?.output
      if (output && !Array.isArray(output)) output.format = 'iife'
    }
    await build(options)
    return directory
  }

  it('emits a real initial module, deferred UI/CSS/renderer and a classic minified loader', async () => {
    const directory = await fixture(false)
    const loader = await readFile(
      path.join(directory, 'out', overlayBootstrapPath),
      'utf8',
    )
    const initial = await readFile(
      path.join(directory, 'out', overlayModulePath),
      'utf8',
    )
    expect(() => new Script(loader)).not.toThrow()
    expect(loader).toContain(overlayModulePath)
    expect(loader).not.toContain('private token')
    expect(loader.split('\n').length).toBeLessThan(5)
    expect(initial).not.toContain('synthetic-preview-renderer')
    expect(initial).not.toContain('rebeccapurple')
    expect(initial).toMatch(/import\(/)
    expect(initial.split('\n').length).toBeLessThan(5)
    // Execute the actual emitted graph outside Vitest's source module runner.
    const moduleUrl = pathToFileURL(
      path.join(directory, 'out', overlayModulePath),
    ).href
    const probe = `const initial = await import(${JSON.stringify(moduleUrl)}); const expanded = await initial.expand(); if (expanded.ExpandedOverlayEntry().shared !== globalThis.initialShared) throw Error('duplicate shared instance'); console.log('single shared instance');`
    expect(
      execFileSync(process.execPath, ['--input-type=module', '-e', probe], {
        encoding: 'utf8',
      }),
    ).toContain('single shared instance')
  })

  it('rejects the actual build when a configuration regression inlines deferred bytes', async () => {
    await expect(fixture(true)).rejects.toThrow(/OVERLAY_SPLIT_GATE/)
  })
})
