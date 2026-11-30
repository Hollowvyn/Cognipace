import {
  mkdtemp,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { finalizeProductionArtifacts } from './build-artifact-hygiene.ts'

const roots = []
afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true })),
  )
})

describe('production artifact hygiene', () => {
  it('keeps maps in a private revision artifact and orders CSS before executable/preloaded JS', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cognipace-artifacts-'))
    roots.push(root)
    const dist = join(root, 'dist')
    const privateRoot = join(root, 'private')
    await mkdir(dist)
    await writeFile(join(dist, 'dashboard.js'), 'throw new Error("synthetic")')
    await writeFile(
      join(dist, 'dashboard.js.map'),
      JSON.stringify({
        version: 3,
        sources: ['source.ts'],
        sourcesContent: ['throw new Error("synthetic")'],
        names: [],
        mappings: 'AAAA',
      }),
    )
    await writeFile(
      join(dist, 'dashboard.html'),
      '<head><title>Practice</title><script type="module" src="dashboard.js"></script><link rel="modulepreload" href="shared.js"><link rel="stylesheet" href="dashboard.css"></head>',
    )
    const report = await finalizeProductionArtifacts(
      dist,
      privateRoot,
      'synthetic-sha',
    )
    expect(report.maps).toHaveLength(1)
    expect(await readdir(dist)).not.toContain('dashboard.js.map')
    expect(
      JSON.parse(
        await readFile(
          join(privateRoot, 'synthetic-sha', 'dashboard.js.map'),
          'utf8',
        ),
      ).sourcesContent,
    ).toEqual(['throw new Error("synthetic")'])
    const html = await readFile(join(dist, 'dashboard.html'), 'utf8')
    expect(html.indexOf('rel="stylesheet"')).toBeLessThan(
      html.indexOf('<script'),
    )
    expect(html.indexOf('rel="stylesheet"')).toBeLessThan(
      html.indexOf('rel="modulepreload"'),
    )
    expect(report.maps[0]?.javascriptSha256).toMatch(/^[a-f0-9]{64}$/)
  })

  it('minifies the SQLite helper without dropping licensing or worker effects', async () => {
    const root = await mkdtemp(join(tmpdir(), 'cognipace-artifacts-'))
    roots.push(root)
    const dist = join(root, 'dist')
    await mkdir(dist)
    const name = 'sqlite3-opfs-async-proxy-fixture.js'
    await writeFile(
      join(dist, name),
      '/*! @license SQLite public domain */\n\nself.onmessage = function (event) {\n const value = event.data;\n self.postMessage(value);\n};\n',
    )
    const report = await finalizeProductionArtifacts(
      dist,
      join(root, 'private'),
      'synthetic-sha',
    )
    const result = await readFile(join(dist, name), 'utf8')
    expect(result).toContain('@license SQLite public domain')
    expect(result).toContain('onmessage')
    expect(result).toContain('postMessage')
    expect(report.helpers[0].after).toBeLessThan(report.helpers[0].before)
  })
})
