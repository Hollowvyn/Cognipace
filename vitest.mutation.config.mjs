import { readFileSync } from 'node:fs'
import { mergeConfig } from 'vitest/config'
import base from './vitest.config.ts'

const { cases } = JSON.parse(
  readFileSync(
    new URL('./scripts/mutation-cases.json', import.meta.url),
    'utf8',
  ),
)
const id = process.env.COGNIPACE_MUTATION
const mutation = cases.find((item) => item.id === id)
if (id && !mutation) throw new Error(`Unknown mutation: ${id}`)

export default mergeConfig(base, {
  plugins: [
    {
      name: 'cognipace-scoped-mutation',
      enforce: 'pre',
      transform(source, filename) {
        if (
          !mutation ||
          !filename.split('?')[0].endsWith(`/${mutation.source}`)
        )
          return
        const count = source.split(mutation.find).length - 1
        if (count !== 1)
          throw new Error(`Mutation source drift: ${id} matched ${count} times`)
        process.stdout.write(`COGNIPACE_MUTATION_APPLIED:${id}\n`)
        return source.replace(mutation.find, mutation.replace)
      },
    },
  ],
  test: { coverage: { enabled: false } },
})
