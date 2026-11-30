# Independent review: css-linting

Reviewer: `/root/gist_privacy`, independent of the implementation owner `/root`.
Accepted fix ID `css-linting` (rank 57), three distinct pairs:
`styles-lint/dashboard`, `styles-lint/overlay`, `styles-lint/popup`.

Reviewed implementation `d636f45053e9c6845d583e8afb61419366dc9e64` and
correction `e2ecdc2efe4dfd0ac421c19cf2f449c6f1c1f5d3`. Final replay used an exact
Git archive of the correction, Node 24.20.0 and a read-only shared node_modules
symlink. Root product/CI files and the original audit were untouched.

The original `styles-lint` corpus criterion, prioritized remedy, baseline
package check and affected surface ownership were inspected. The committed
`lint:css` command covers every owned `src/**/*.css` file, including the three
entry styles and deferred overlay/Analytics styles; `owned-stylesheets.json`
records that set. The standard semantic rules remain enabled, with explicit
Tailwind directives/functions allowed and existing formatting conventions
delegated to Prettier. Both lint and its failure controls are required steps in
`npm run check`; the existing required CI check invokes that script.

The earlier exact implementation did not pass: `d636f450` had five
`color-hex-length` failures in committed `src/styles/tokens.css`, even though the
mutable working tree had passed. This objection and the failing log are retained
in `../css-d636f450-gist-privacy/`. The correction changes exactly those five
`#ffffff` spellings to equivalent `#fff` values. The other source changes only
move the utilities import before Tailwind references and canonicalize equivalent
black spelling; no palette value or interaction behavior changes.

## Independent replay

Commands ran in this review's frozen `source/`, prefixed with
`rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin`:

- `npm run lint:css`: exit 0, `css-lint.log`.
- `npm run lint:css:controls`: exit 0, `css-controls.log`; configured Tailwind
  positive accepted and genuine unknown property rejected.
- `npm exec -- stylelint ../positive.css --config stylelint.config.mjs --max-warnings 0 --formatter json`:
  exit 0, no warnings; `positive-result.json`.
- `npm exec -- stylelint ../negative.css --config stylelint.config.mjs --max-warnings 0 --formatter json`:
  expected exit 2, specifically `property-no-unknown`; `negative-result.json`.

The exact required `npm run check` was also attempted at `d636f450`. Database
check and typecheck passed; ESLint stopped on eleven unrelated integration-test
issues before the CSS steps could run. The exact command, failures and ownership
were reported to root; `../css-d636f450-gist-privacy/required-check.log` preserves
the result. This review accepts the corrected CSS finding and wiring, not a
claim that the complete required check is green. Parent owns that final branch
gate and the overall packaged/human smoke matrix.
