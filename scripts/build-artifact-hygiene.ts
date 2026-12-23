import { createHash } from 'node:crypto'
import {
  chmod,
  mkdir,
  readFile,
  readdir,
  rename,
  writeFile,
} from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { minify } from 'vite'

/** Keep debugging sources out of the distributable extension and Store ZIP. */
export async function finalizeProductionArtifacts(
  outDir: string,
  privateRoot: string,
  revision: string,
) {
  if (!/^[a-zA-Z0-9_-]+$/.test(revision))
    throw new Error('Invalid artifact revision')
  const destination = join(privateRoot, revision)
  await mkdir(destination, { recursive: true, mode: 0o700 })
  await chmod(privateRoot, 0o700)
  await chmod(destination, 0o700)
  const maps: { file: string; sha256: string; javascriptSha256: string }[] = []
  const helpers: { file: string; before: number; after: number }[] = []
  for (const file of await filesIn(outDir)) {
    const name = relative(outDir, file)
    if (name.endsWith('.map')) {
      const bytes = await readFile(file)
      const executable = await readFile(file.slice(0, -4))
      const target = join(destination, name)
      await mkdir(dirname(target), { recursive: true, mode: 0o700 })
      await rename(file, target)
      await chmod(target, 0o600)
      maps.push({
        file: name,
        sha256: hash(bytes),
        javascriptSha256: hash(executable),
      })
    } else if (name.endsWith('.html')) {
      const html = await readFile(file, 'utf8')
      const styles =
        html.match(/<link\b(?=[^>]*\brel=["']stylesheet["'])[^>]*>/g) ?? []
      if (styles.length) {
        const withoutStyles = styles.reduce(
          (text, style) => text.replace(style, ''),
          html,
        )
        const insertion = withoutStyles.search(
          /<script\b|<link\b(?=[^>]*\brel=["']modulepreload["'])/,
        )
        if (insertion >= 0)
          await writeFile(
            file,
            withoutStyles.slice(0, insertion) +
              styles.join('\n') +
              '\n' +
              withoutStyles.slice(insertion),
          )
      }
    } else if (/sqlite3-opfs-async-proxy[^/]*\.js$/.test(name)) {
      const source = await readFile(file, 'utf8')
      const result = await minify(name, source, {
        compress: { unused: false },
        codegen: { legalComments: 'inline' },
      })
      await writeFile(file, result.code)
      helpers.push({
        file: name,
        before: Buffer.byteLength(source),
        after: Buffer.byteLength(result.code),
      })
    }
  }
  const report = { revision, maps, helpers }
  await writeFile(
    join(destination, 'manifest.json'),
    JSON.stringify(report, null, 2) + '\n',
    { mode: 0o600 },
  )
  return report
}

function hash(value: Uint8Array) {
  return createHash('sha256').update(value).digest('hex')
}

async function filesIn(directory: string): Promise<string[]> {
  const result: string[] = []
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) result.push(...(await filesIn(path)))
    else result.push(path)
  }
  return result
}
