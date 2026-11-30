import assert from 'node:assert/strict'
import stylelint from 'stylelint'

const options = {
  configFile: new URL('../stylelint.config.mjs', import.meta.url).pathname,
  codeFilename: 'src/styles/gate-control.css',
}
const valid = await stylelint.lint({
  ...options,
  code: '@theme inline { --color-example: oklch(0.5 0.1 120); }\n@source "../app";\na { color: var(--color-example); }',
})
assert.equal(
  valid.errored,
  false,
  valid.results
    .flatMap((result) => result.warnings.map((warning) => warning.text))
    .join('\n'),
)
const invalid = await stylelint.lint({
  ...options,
  code: 'a { invented-frontend-property: 10px; }',
})
assert.equal(
  invalid.errored,
  true,
  'The required CSS gate accepted an unknown property.',
)
assert.ok(
  invalid.results.some((result) =>
    result.warnings.some((warning) => warning.rule === 'property-no-unknown'),
  ),
)
process.stdout.write(
  'CSS gate accepts Tailwind and rejects a genuine unknown property.\n',
)
