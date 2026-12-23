import fs from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { decode } from '@jridgewell/sourcemap-codec'

const fail = (message) => new Error(`STARTUP_BOUNDARY_GATE: ${message}`)
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex')
const digest = /^[a-f0-9]{64}$/

function sourceName(source) {
  const normalized = `/${source.replaceAll('\\', '/')}`
  // A dependency can itself contain src/. Preserve its package identity first.
  for (const marker of ['/node_modules/', '/src/']) {
    const index = normalized.lastIndexOf(marker)
    if (index >= 0) return normalized.slice(index + 1)
  }
  return normalized.replace(/^\/(?:\.\.\/)*|^\//, '').replaceAll('\0', '')
}

function referencedModules(map) {
  if (
    !map ||
    typeof map !== 'object' ||
    map.version !== 3 ||
    !Array.isArray(map.sources) ||
    map.sources.some((source) => typeof source !== 'string') ||
    typeof map.mappings !== 'string'
  )
    throw fail('invalid private source map shape')
  const counts = new Map()
  for (const line of decode(map.mappings)) {
    for (const segment of line) {
      if (segment.length === 1) continue
      if (
        ![4, 5].includes(segment.length) ||
        !Number.isInteger(segment[1]) ||
        segment[1] < 0 ||
        segment[1] >= map.sources.length
      )
        throw fail('invalid mapped source reference')
      const source = sourceName(map.sources[segment[1]])
      counts.set(source, (counts.get(source) ?? 0) + 1)
    }
  }
  return [...counts].map(([source, mappingCount]) => ({ source, mappingCount }))
}

function requiredEntries(configuration) {
  return Object.entries(configuration.entries).filter(
    ([, settings]) => settings.forbiddenRetainedModules?.length,
  )
}

/** Consume final mappings only after binding both map and executable digests. */
export async function collectStartupOwnership(
  packagePath,
  packageReport,
  { privateRoot, revision, configuration },
) {
  const manifest = JSON.parse(
    await fs.readFile(path.join(privateRoot, 'manifest.json'), 'utf8'),
  )
  if (
    manifest.revision !== revision ||
    !Array.isArray(manifest.maps) ||
    !manifest.maps.length
  )
    throw fail('private map revision does not match the built source')
  const records = new Map()
  for (const record of manifest.maps) {
    if (!record || typeof record.file !== 'string' || records.has(record.file))
      throw fail('invalid or duplicated private map record')
    records.set(record.file, record)
  }
  const entries = {}
  for (const [name] of requiredEntries(configuration)) {
    const resources = []
    const initial = packageReport.entries[name].resources.filter(
      (item) => item.kind === 'javascript',
    )
    if (!initial.length)
      throw fail(`initial JavaScript closure is empty: ${name}`)
    for (const resource of initial) {
      const actual = hash(
        await fs.readFile(path.join(packagePath, resource.path)),
      )
      if (actual !== resource.sha256)
        throw fail(
          `startup executable changed after measurement: ${resource.path}`,
        )
      const record = records.get(`${resource.path}.map`)
      if (!record) {
        // Vite's generated runtime has no original source. Permit only its
        // reviewed bytes, rather than waiving all generated-looking filenames.
        if (
          !/^chunks\/rolldown-runtime-[A-Za-z0-9_-]+\.js$/.test(
            resource.path,
          ) ||
          !configuration.reviewedUnmappedRuntimeSha256?.includes(actual)
        )
          throw fail(`startup executable has no private map: ${resource.path}`)
        resources.push({
          path: resource.path,
          sha256: actual,
          generatedRuntime: true,
          modules: [],
        })
        continue
      }
      if (!digest.test(record.sha256) || record.javascriptSha256 !== actual)
        throw fail(`private executable digest mismatch: ${resource.path}`)
      const bytes = await fs.readFile(path.join(privateRoot, record.file))
      if (hash(bytes) !== record.sha256)
        throw fail(`private map digest mismatch: ${resource.path}`)
      const modules = referencedModules(JSON.parse(bytes.toString('utf8')))
      if (!modules.length)
        throw fail(
          `startup executable has no final source mappings: ${resource.path}`,
        )
      resources.push({
        path: resource.path,
        sha256: actual,
        mapSha256: record.sha256,
        modules,
      })
    }
    entries[name] = { resources }
    if (!resources.some((resource) => resource.modules.length))
      throw fail(`initial closure contains no mapped application code: ${name}`)
  }
  return { version: 1, revision, entries }
}

/** Safe metadata can travel to Docker; source text and maps never do. */
export async function verifyStartupOwnership(
  packagePath,
  packageReport,
  ownership,
  { revision, configuration },
) {
  if (ownership.version !== 1 || ownership.revision !== revision)
    throw fail('ownership report revision mismatch')
  for (const [name] of requiredEntries(configuration)) {
    const expected = packageReport.entries[name].resources.filter(
      (resource) => resource.kind === 'javascript',
    )
    const resources = ownership.entries?.[name]?.resources
    if (
      !expected.length ||
      !Array.isArray(resources) ||
      resources.length !== expected.length
    )
      throw fail(`ownership report omits initial resources: ${name}`)
    const seen = new Set()
    for (const resource of resources) {
      const measured = expected.find((item) => item.path === resource.path)
      if (
        !measured ||
        seen.has(resource.path) ||
        resource.sha256 !== measured.sha256 ||
        hash(await fs.readFile(path.join(packagePath, resource.path))) !==
          resource.sha256 ||
        !Array.isArray(resource.modules) ||
        resource.modules.some(
          (module) =>
            typeof module.source !== 'string' ||
            !Number.isInteger(module.mappingCount) ||
            module.mappingCount < 1,
        )
      )
        throw fail(`ownership report is stale or malformed: ${name}`)
      if (
        resource.generatedRuntime &&
        (!/^chunks\/rolldown-runtime-[A-Za-z0-9_-]+\.js$/.test(resource.path) ||
          !configuration.reviewedUnmappedRuntimeSha256?.includes(
            resource.sha256,
          ) ||
          resource.modules.length)
      )
        throw fail(`unreviewed generated runtime: ${resource.path}`)
      if (!resource.generatedRuntime && !digest.test(resource.mapSha256))
        throw fail(`ownership report lacks a bound map: ${resource.path}`)
      if (!resource.generatedRuntime && !resource.modules.length)
        throw fail(`ownership report has no final mappings: ${resource.path}`)
      seen.add(resource.path)
    }
    if (!resources.some((resource) => resource.modules.length))
      throw fail(`initial closure contains no mapped application code: ${name}`)
  }
  return ownership
}

export function assertStartupBoundaries(ownership, configuration) {
  const violations = []
  for (const [name, settings] of requiredEntries(configuration)) {
    const forbidden = settings.forbiddenRetainedModules.map(
      (pattern) => new RegExp(pattern),
    )
    for (const resource of ownership.entries[name].resources) {
      for (const module of resource.modules) {
        if (forbidden.some((pattern) => pattern.test(module.source)))
          violations.push(
            `${name}: ${module.source} remains in ${resource.path} (${module.mappingCount} final mappings)`,
          )
      }
    }
  }
  if (violations.length) throw fail(violations.join('\n'))
}
