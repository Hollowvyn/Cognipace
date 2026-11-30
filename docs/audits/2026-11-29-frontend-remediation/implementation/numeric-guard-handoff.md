# Numeric display inventory performance handoff

Frozen maintained path: `src/lib/i18n/numeric-consumption.test.ts` only.
Proposed focused commit:
`test(i18n): avoid redundant numeric type instantiation`.

The static inventory originally exhausted its unchanged 5000ms test budget
under full coverage (8362ms). Two independently accepted short-circuit
reorderings reduced unnecessary semantic queries, but actual focused V8
coverage still took 6331ms after a clean dependency verification. Both failed
runs remain in evidence; the first 7238ms run overlapped a same-lock shared
dependency reinstall and was repeated separately.

The accepted final guard retains its complete Program, source traversal,
numeric rules, canonical exceptions, and every child visit. It checks relevant
method names and existing canonical contexts before semantic work. For JSX
scalar expressions only, a callable's complete declared return contracts may
prove that a result is nonnumeric, avoiding per-call generic inference. A
string-constrained type parameter is safe under TypeScript's own contract;
numeric, uncertain, mixed, conditional and unconstrained returns retain the
original full expression query. The cache is keyed by exact callable type,
without a function-name allowlist.

Independent design/proof acceptance: `/root/gist_privacy`. The corrected paired
experiment uses immutable a0d883 source plus an in-memory control module. All
variants assert zero syntactic and semantic control diagnostics. Exact
2373 Program sources, 192454 visited nodes and all 21 typed negative findings
match. Canonical ids/CSS/input/dateTime and nonnumeric generic controls remain
clean. Cold scan: original 2745ms, short-circuit-only 2330ms, accepted constraint
proof 1300ms. Evidence:
`evidence/numeric-guard-constraint-profile-corrected/`.

The new maintained semantic helper test checks valid isolated TypeScript
declarations, primitive/string constraints, chained constraints, unknown and
mixed return types, selected overloads, both ternary branches, and a
misleading `formattedAsNumber` name. Its virtual source has zero syntactic or
semantic diagnostics.

Actual final focused V8 coverage passes all three tests under the original
5000ms budget: complete production inventory 4065.90ms, canonical controls
0.99ms, semantic helper controls 763.49ms. These are timing and guard checks;
the focused run does not claim production coverage percentages. Root's full
coverage run and policy gate remain authoritative.

Exact commands run from the shared checkout, using Node24.20.0:

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx vitest run src/lib/i18n/numeric-consumption.test.ts --coverage --coverage.reportsDirectory=test-results/frontend-remediation-2026-11-29/evidence/numeric-guard-coverage-final --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/evidence/numeric-guard-coverage-final-test-results.json
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx tsc --noEmit
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx eslint src/lib/i18n/numeric-consumption.test.ts
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx prettier --check src/lib/i18n/numeric-consumption.test.ts
```

All four exit 0. Final logs and structured test results are under
`evidence/numeric-guard-*final*`. Original full-run evidence and all failed
focused coverage outputs remain untouched. No timeout, validation config,
production source, dependency, lockfile, ledger or package build was changed.
Root owns the new full `npm run check`, branch commit and final independent
review. Product human smoke remains the separate existing review gate.
