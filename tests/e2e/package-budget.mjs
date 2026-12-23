import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'
import { init, parse } from 'es-module-lexer'
import { JSDOM } from 'jsdom'
import { execFileSync } from 'node:child_process'
import {
  collectStartupOwnership,
  verifyStartupOwnership,
  assertStartupBoundaries,
} from './startup-ownership.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
export const budgetPath = new URL('./budgets.json', import.meta.url)
export const budgets = JSON.parse(await fs.readFile(budgetPath, 'utf8'))

function localAsset(reference, parent) {
  if (/^(data:|https?:|blob:)/i.test(reference)) return null
  const clean = reference.split(/[?#]/, 1)[0]
  const normalized = path.posix.normalize(
    clean.startsWith('/')
      ? clean.slice(1)
      : path.posix.join(path.posix.dirname(parent), clean),
  )
  if (
    normalized === '..' ||
    normalized.startsWith('../') ||
    path.posix.isAbsolute(normalized)
  ) {
    throw new Error(`Package asset escapes its root: ${parent} -> ${reference}`)
  }
  return normalized
}

async function filesIn(directory, relative = '') {
  const output = []
  for (const entry of await fs.readdir(path.join(directory, relative), {
    withFileTypes: true,
  })) {
    const filename = path.posix.join(relative, entry.name)
    if (entry.isDirectory())
      output.push(...(await filesIn(directory, filename)))
    else if (entry.isFile()) output.push(filename)
    else throw new Error(`Unexpected symbolic package asset: ${filename}`)
  }
  return output.sort()
}

export async function measurePackage(packagePath, configuration = budgets) {
  await init
  const available = await filesIn(packagePath)
  const manifest = JSON.parse(
    await fs.readFile(path.join(packagePath, 'manifest.json'), 'utf8'),
  )
  const entries = {}
  for (const [name, settings] of Object.entries(configuration.entries)) {
    const resources = new Map()
    async function add(filename, kind) {
      if (!filename || resources.has(filename)) return
      if (!available.includes(filename))
        throw new Error(`Missing ${name} startup asset: ${filename}`)
      const source = await fs.readFile(path.join(packagePath, filename))
      const resource = {
        path: filename,
        kind,
        bytes: source.byteLength,
        sha256: createHash('sha256').update(source).digest('hex'),
      }
      resources.set(filename, resource)
      if (kind === 'javascript') {
        const [imports] = parse(source.toString('utf8'), filename)
        for (const imported of imports) {
          // Dynamic route/interaction chunks are only initial when explicitly
          // named below and confirmed by the real browser resource cross-check.
          if (imported.d !== -1) continue
          if (!imported.n)
            throw new Error(`Unresolved static import in ${filename}`)
          const dependency = localAsset(imported.n, filename)
          if (!dependency) throw new Error(`Remote startup import: ${filename}`)
          await add(
            dependency,
            dependency.endsWith('.css') ? 'css' : 'javascript',
          )
        }
      } else if (kind === 'css') {
        const text = source.toString('utf8')
        for (const match of text.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/g)) {
          const reference = match[2]
          if (reference.startsWith('data:')) {
            const embedded = reference.match(
              /^data:(?:font\/|application\/(?:font|x-font))[^,]*;base64,(.+)$/,
            )
            if (embedded) {
              const font = Buffer.from(embedded[1], 'base64')
              const sha256 = createHash('sha256').update(font).digest('hex')
              resources.set(`embedded-font:${sha256}`, {
                path: `embedded-font:${sha256}`,
                kind: 'font',
                bytes: font.byteLength,
                sha256,
                embeddedIn: filename,
              })
            }
            continue // physical encoded bytes are also included in CSS bytes
          }
          const dependency = localAsset(reference, filename)
          if (!dependency)
            throw new Error(`Remote startup CSS asset: ${reference}`)
          if (/\.(woff2?|ttf|otf)$/i.test(dependency))
            await add(dependency, 'font')
        }
        for (const match of text.matchAll(
          /@import\s+(?:url\()?\s*['"]([^'"]+)['"]/g,
        )) {
          const dependency = localAsset(match[1], filename)
          if (!dependency) throw new Error(`Remote CSS import: ${match[1]}`)
          await add(dependency, 'css')
        }
      }
    }
    if (settings.html) {
      const html = await fs.readFile(
        path.join(packagePath, settings.html),
        'utf8',
      )
      const document = new JSDOM(html).window.document
      for (const script of document.querySelectorAll('script[src]')) {
        await add(
          localAsset(script.getAttribute('src'), settings.html),
          'javascript',
        )
      }
      for (const link of document.querySelectorAll(
        'link[rel="modulepreload"]',
      )) {
        await add(
          localAsset(link.getAttribute('href'), settings.html),
          'javascript',
        )
      }
      for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
        await add(localAsset(link.getAttribute('href'), settings.html), 'css')
      }
      for (const link of document.querySelectorAll(
        'link[rel="preload"][as="font"]',
      )) {
        await add(localAsset(link.getAttribute('href'), settings.html), 'font')
      }
      document.defaultView.close()
    }
    if (settings.manifestContentScripts) {
      const scripts = manifest.content_scripts?.filter((script) =>
        script.matches?.some((match) => match.includes('leetcode.com')),
      )
      if (!scripts?.length)
        throw new Error('No LeetCode manifest content entry')
      for (const script of scripts) {
        for (const filename of script.js ?? [])
          await add(filename, 'javascript')
        for (const filename of script.css ?? []) await add(filename, 'css')
      }
    }
    for (const expression of settings.additionalInitialJavaScript) {
      const pattern = new RegExp(expression)
      const matches = available.filter((filename) => pattern.test(filename))
      if (matches.length !== 1)
        throw new Error(
          `Expected one ${name} initial module for ${expression}; got ${matches.length}`,
        )
      await add(matches[0], 'javascript')
    }
    // WXT cssInjectionMode:'ui' fetches this stylesheet into the ShadowRoot;
    // it deliberately does not appear in manifest.content_scripts[].css.
    for (const filename of settings.additionalInitialCss ?? [])
      await add(filename, 'css')
    const list = [...resources.values()].sort((a, b) =>
      a.path.localeCompare(b.path),
    )
    entries[name] = {
      javascriptBytes: list
        .filter((item) => item.kind === 'javascript')
        .reduce((total, item) => total + item.bytes, 0),
      cssBytes: list
        .filter((item) => item.kind === 'css')
        .reduce((total, item) => total + item.bytes, 0),
      fontBytes: list
        .filter((item) => item.kind === 'font')
        .reduce((total, item) => total + item.bytes, 0),
      resources: list,
    }
  }
  const background = manifest.background?.service_worker
  const workerAndWasm = available.filter(
    (filename) => filename === background || filename.endsWith('.wasm'),
  )
  const separateRuntime = []
  for (const filename of workerAndWasm)
    separateRuntime.push({
      path: filename,
      bytes: (await fs.stat(path.join(packagePath, filename))).size,
    })
  return { measurement: configuration.measurement, entries, separateRuntime }
}

export function assertBudgets(report, configuration = budgets) {
  const exceeded = []
  for (const [name, entry] of Object.entries(report.entries)) {
    for (const [metric, limit] of [
      ['javascriptBytes', 'maxJavaScriptBytes'],
      ['cssBytes', 'maxCssBytes'],
      ['fontBytes', 'maxFontBytes'],
    ]) {
      if (!Number.isFinite(configuration.entries[name][limit]))
        throw new Error(`Missing numeric ${name}.${limit}`)
      if (entry[metric] > configuration.entries[name][limit]) {
        exceeded.push(
          `${name}.${metric}: ${entry[metric]} > ${configuration.entries[name][limit]}`,
        )
      }
    }
  }
  if (exceeded.length)
    throw new Error(`BYTE_BUDGET_GATE:\n${exceeded.join('\n')}`)
}

export function assertInitialResources(name, observed, report) {
  for (const [kind, pattern] of [
    ['javascript', /\.js(?:$|[?#])/],
    ['css', /\.css(?:$|[?#])/],
  ]) {
    if (
      report.entries[name].resources.some(
        (resource) => resource.kind === kind,
      ) &&
      !observed.some((filename) => pattern.test(filename))
    )
      throw new Error(
        `INITIAL_GRAPH_GATE:${name} startup ${kind} was not observed`,
      )
  }
  const expected = new Set(
    report.entries[name].resources.map((resource) => resource.path),
  )
  const unexpected = [...new Set(observed)].filter(
    (filename) =>
      /\.(js|css|woff2?|ttf|otf)(?:$|[?#])/.test(filename) &&
      !expected.has(filename),
  )
  if (unexpected.length)
    throw new Error(
      `INITIAL_GRAPH_GATE:${name} startup loaded unbudgeted resources: ${unexpected.join(', ')}`,
    )
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const packagePath = path.resolve(
    process.env.COGNIPACE_EXTENSION_PATH ?? path.join(root, 'dist/chrome-mv3'),
  )
  const report = await measurePackage(packagePath)
  const reportDirectory = path.resolve(
    process.env.COGNIPACE_REPORT_ROOT ??
      path.join(root, 'test-results/packaged-preflight'),
  )
  await fs.mkdir(reportDirectory, {
    recursive: true,
  })
  await fs.writeFile(
    path.join(reportDirectory, 'package-budgets.json'),
    JSON.stringify(report, null, 2) + '\n',
  )
  assertBudgets(report)
  const revision =
    process.env.GITHUB_SHA ??
    execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
    }).trim()
  const options = { revision, configuration: budgets }
  const ownership = process.env.COGNIPACE_STARTUP_OWNERSHIP_REPORT
    ? await verifyStartupOwnership(
        packagePath,
        report,
        JSON.parse(
          await fs.readFile(
            process.env.COGNIPACE_STARTUP_OWNERSHIP_REPORT,
            'utf8',
          ),
        ),
        options,
      )
    : await collectStartupOwnership(packagePath, report, {
        ...options,
        privateRoot:
          process.env.COGNIPACE_PRIVATE_MAP_ROOT ??
          path.resolve(packagePath, '../..', '.private-source-maps', revision),
      })
  await fs.writeFile(
    path.join(reportDirectory, 'startup-ownership.json'),
    JSON.stringify(ownership, null, 2) + '\n',
  )
  assertStartupBoundaries(ownership, budgets)
  console.log(
    JSON.stringify(
      {
        revision,
        entries: Object.fromEntries(
          Object.entries(report.entries).map(([name, entry]) => [
            name,
            {
              javascriptBytes: entry.javascriptBytes,
              cssBytes: entry.cssBytes,
              fontBytes: entry.fontBytes,
            },
          ]),
        ),
        ownership: 'No forbidden retained startup modules',
        reports: reportDirectory,
      },
      null,
      2,
    ),
  )
}
