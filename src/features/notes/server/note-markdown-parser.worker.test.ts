// @vitest-environment node
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { build } from 'vite'
import { expect, it } from 'vitest'
import { workerSafeAliases } from '../../../../scripts/worker-safe-resolution'

async function bundle(aliases: Record<string, string>) {
  const result = await build({
    configFile: false,
    publicDir: false,
    logLevel: 'silent',
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('../../../', import.meta.url)),
        ...aliases,
      },
    },
    build: {
      write: false,
      minify: false,
      target: 'chrome158',
      lib: {
        entry: fileURLToPath(
          new URL('./note-markdown-parser.ts', import.meta.url),
        ),
        name: 'NotePreviewWorker',
        formats: ['iife'],
      },
    },
  })
  const output = Array.isArray(result) ? result[0] : result
  if (!output || !('output' in output))
    throw new Error('Expected an in-memory bundle.')
  const script = output.output.find((output) => output.type === 'chunk')
  if (!script || script.type !== 'chunk')
    throw new Error('Expected worker JavaScript.')
  return script.code
}

it('starts the browser-resolved Markdown bundle without DOM globals and decodes entities', async () => {
  const context: {
    TextEncoder: typeof TextEncoder
    URL: typeof URL
    NotePreviewWorker?: {
      parseNoteMarkdown: (text: string) => {
        tokens: Array<{ kind: string; value?: string }>
      }
    }
  } = { TextEncoder, URL }
  runInNewContext(await bundle(workerSafeAliases), context, { timeout: 5000 })
  const result = context.NotePreviewWorker!.parseNoteMarkdown(
    '**&copy;** &#x1F680; &notit;',
  )
  expect(
    result.tokens
      .filter((token) => token.kind === 'text')
      .map((token) => token.value)
      .join(''),
  ).toBe('© 🚀 &notit;')
})

it('retains a negative control for the DOM-dependent browser decoder', async () => {
  const script = await bundle({})
  expect(() => {
    runInNewContext(script, { TextEncoder, URL }, { timeout: 5000 })
  }).toThrow('document is not defined')
})
