# Independent coverage policy review

Accepted: `coverage-thresholds` (rank 56), all three `test-coverage/dashboard`, `/overlay`, `/popup` finding pairs.

Reviewer: `/root/gist_privacy`, independent of this coverage policy implementation. Exact immutable source: `a19ffc233f4ef681b6e71e4c5bc671a2b07f9288`. The `source/` git archive uses its own locked physical dependencies, not a shared node_modules symlink. Reviewed files were restored exactly after controls (`reviewed-source-hashes.json`). Original audit artifacts are unchanged.

## Policy and actual evidence

The required npm check collects V8 coverage from all owned production TypeScript/TSX, including untested files, excludes generated migration text/declarations/test fixtures, and runs a separately versioned no-regression CLI. The CLI checks four metrics per file and globally, independently inventories production source to reject omissions, applies 80/70/80/80 minimums to new files, rejects failed test reports, and forbids recording a baseline in CI. Existing CI invokes the required npm check. No remote CI execution is claimed.

An independent complete coverage replay at this exact SHA passed **5,128 tests** across **370 files**, with **21 expected skips**: three opt-in local scaling measurements and 18 live-provider evaluations. No benchmark flags or provider credentials were supplied. The actual CLI then passed all four metrics across **620 production files**. Coverage: statements 92.04%, branches 86.45%, functions 92.42%, lines 92.84%. Exact comparison with the committed per-file/global baseline is in `baseline-comparison.json`.

Independent actual-CLI controls all passed (`controls.json`, `controls.log`): the unchanged report exits 0; a per-file drop fails even with global improvement; omitted production source fails inventory; a failed test report fails; new uncovered production logic fails the minimum; CI baseline recording is rejected. Each rejection exits 1 with the expected policy reason. Controls restored the original reports and baseline.

## Commands and transparent first failure

All commands used Node 24.20.0/npm 11.19.0 through the approved RTK PATH prefix inside this isolated archive.

- `npm ci --ignore-scripts --prefer-offline --no-audit --no-fund` — passed (`npm-ci.log`).
- `npm run prepare:wxt` — passed (`prepare-wxt.log`).
- `npm run test:coverage` — initial default-concurrency run failed 2 timing checks (5,126 passed): the Settings H1 route missed the 1s async region deadline, and the 501-row archive copy exceeded its 5s test timeout. Log `coverage-positive.log`; full failed JSON preserved in `first-attempt/`. This is not treated as a successful run.
- `npm run test:coverage:gate` against that failed report — correctly rejected it (`coverage-failed-run-gate.log`).
- `npm exec -- vitest run src/app/dashboard/routes.test.tsx src/features/notes/data/archive-generation-repository.test.ts` — unchanged focused replay passed 108 tests/2 files in 7.2s (`two-file-focused-replay.log`).
- `npm run test:coverage -- --maxWorkers=2` — complete successful replay, no timeout/source/baseline changes (`coverage-bounded-workers.log`; successful raw reports remain in `source/test-results/coverage/`).
- `npm run test:coverage:gate` — passed (`coverage-gate-positive.log`).
- `node controls.mjs` from this review directory — all independent positive/negative CLI controls passed.

The initial timing failures remain a visible validation limitation; lower concurrency supports the contention diagnosis without silently weakening assertions. Parent-owned final validation must still report its actual default required-check result. Full build/store, packaged behavior, and mandatory separate human smoke are not substituted by this automation review. This acceptance confirms the original coverage finding, not every unrelated behavior solely from a general-suite pass.
