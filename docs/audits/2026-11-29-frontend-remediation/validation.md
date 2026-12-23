# Validation and remaining review gates

Toolchain: Node 24.20.0, npm 11.19.0. Local commands ran in the dedicated
remediation checkout. Raw command/source/toolchain/exit metadata is indexed in
[validation-runs.json](validation-runs.json); focused commands and exact
reproductions are also retained in the independent reports and handoffs.

## Local required matrix

| Exact command                                                                                                                          | Result and scope                                                                                                                                                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                                                                                                         | PASS, final whole-tree run; generated audit/source-map archives excluded, maintained source/scripts/e2e included.                                                                                                                                    |
| `npm run typecheck`                                                                                                                    | PASS; WXT preparation plus complete TypeScript check.                                                                                                                                                                                                |
| `npm run check`                                                                                                                        | PASS on native hosted run 46356867635 at reviewed `3df84d48`: 5,413 passed, 21 expected opt-in skips, zero failures. All 626 production-file/global floors and all six source-mutation controls pass. Earlier failed attempts remain recorded below. |
| `npm run build`                                                                                                                        | PASS, default production package;94 frozen file hashes and1763 matching Git source blobs.                                                                                                                                                            |
| `npm run zip`                                                                                                                          | PASS;1,914,052-byte Chrome ZIP,94 entries. No maps, private directories, source tree, node_modules or test-results. SHA-256 `14bacc89c55f161d98630f54f3e022741eb4eda2de3db806cea0881e5b1b773e`.                                                      |
| `npm run store:check`                                                                                                                  | PASS for default package and again after restoring default configuration.                                                                                                                                                                            |
| `env COGNIPACE_GOOGLE_OAUTH_CLIENT_ID=cognipace-audit.apps.googleusercontent.com COGNIPACE_REQUIRE_DRIVE_BACKUP=1 npm run build`       | PASS synthetic configured-Drive build; no sign-in, real credentials or remote activity.                                                                                                                                                              |
| `env COGNIPACE_GOOGLE_OAUTH_CLIENT_ID=cognipace-audit.apps.googleusercontent.com COGNIPACE_REQUIRE_DRIVE_BACKUP=1 npm run store:check` | PASS configured-artifact validation.                                                                                                                                                                                                                 |
| `env -u COGNIPACE_GOOGLE_OAUTH_CLIENT_ID -u COGNIPACE_REQUIRE_DRIVE_BACKUP npm run build`                                              | PASS; default artifact restored after the synthetic configuration.                                                                                                                                                                                   |
| `npm run test:build-hygiene`                                                                                                           | PASS, 2 artifact-policy tests.                                                                                                                                                                                                                       |
| `npm run test:mutation`                                                                                                                | PASS, all 6 real source-transform mutations rejected by their intended assertions,100% of the versioned sample. This is not a repository-wide mutation score.                                                                                        |
| `npm audit --audit-level=low`                                                                                                          | PASS,0 advisories.                                                                                                                                                                                                                                   |
| `npm audit --omit=dev --audit-level=low`                                                                                               | PASS,0 production advisories.                                                                                                                                                                                                                        |
| `GITHUB_SHA=f6970adcc56010fbc7c134f839c01837c34f30eb npm run test:package-budget`                                                      | PASS on the root default artifact actually built at that revision. No source-revision mismatch is suppressed.                                                                                                                                        |
| `node --test tests/e2e/package-budget.selfcheck.mjs tests/e2e/startup-ownership.selfcheck.mjs`                                         | PASS, 11 executable byte/map/ownership positive and negative checks.                                                                                                                                                                                 |
| `npm run format`                                                                                                                       | PASS, whole-tree formatting including the curated evidence snapshot.                                                                                                                                                                                 |

The root default artifact is equivalent to the independently frozen 3a2e2a46
product. Subsequent changes are test/harness corrections, documentation and the
52 reviewed PNGs; the 94 shipped file hashes remain identical.
The strict byte/map gate is always supplied the artifact's actual source SHA.

## Exact packaged replay

The immutable package used by the final local browser runs is:

```text
${COGNIPACE_AUDIT_CHECKOUT}/test-results/frontend-remediation-2026-11-29/packages/final-3a2e2a46/source/dist/chrome-mv3
```

With `GITHUB_SHA=3a2e2a4690c3dc2efa81c186147550a75c3925cc` and that exact
`--package` path, commands include:

```sh
npm run test:packaged:linux -- --package="${COGNIPACE_AUDIT_CHECKOUT}/test-results/frontend-remediation-2026-11-29/packages/final-3a2e2a46/source/dist/chrome-mv3"
npm run test:packaged:linux -- --package="${COGNIPACE_AUDIT_CHECKOUT}/test-results/frontend-remediation-2026-11-29/packages/final-3a2e2a46/source/dist/chrome-mv3" --controls
npm run test:packaged:linux -- --package="${COGNIPACE_AUDIT_CHECKOUT}/test-results/frontend-remediation-2026-11-29/packages/final-3a2e2a46/source/dist/chrome-mv3" --controls --only=visual
npm run test:packaged:linux -- --package="${COGNIPACE_AUDIT_CHECKOUT}/test-results/frontend-remediation-2026-11-29/packages/final-3a2e2a46/source/dist/chrome-mv3" --controls --only=bytes
npm run test:packaged:linux -- --package="${COGNIPACE_AUDIT_CHECKOUT}/test-results/frontend-remediation-2026-11-29/packages/final-3a2e2a46/source/dist/chrome-mv3" --controls --only=asset
```

The recorded local full run used the original v1 limits. It passed 18
functional/visual cases: all three owned axe surfaces, six module/loading/recovery
flows, four durable journeys, the configured notification asset and four
screenshot comparisons covering all 52 images. Three runtime cases failed their
then-current emulation limits: dashboard interaction 200.6 ms versus 200 ms,
popup startup 2,035.76 ms versus 2,000 ms and overlay startup 2,917.04 ms versus
2,000 ms. Raw observations and failures remain recorded. These amd64-on-arm64
measurements did not calibrate the later native limits.

The actual controls require a passing unmodified prerequisite before accepting
a deliberately broken variant. The original local startup prerequisite failed
at 205.7 ms; its negative was correctly not claimed. Those local runs used the
original v1 limits. The manually reviewed native calibration subsequently
tightened startup to 1,000 ms and interaction to 100 ms on every surface.

All three native jobs in
[run 46356867635](https://github.com/Hollowvyn/Cognipace/actions/runs/46356867635)
now pass all 21 main cases and all six actual positive-to-negative control types:
accessibility, persistence, startup, visual pixels, initial bytes and the
configured reminder image. Each surface has nine fresh-profile observations.
The tested merge `329f06583acb3a0fa034aaade1c28d684864a328` and branch
`3df84d484879735a00eb8e05ef00454c917381ef` have the same verified tree.
Native source/package/browser bindings and every intended failure cause are
independently recorded in the final native review. Static byte/font limits,
axe rules, PNGs, masks and comparison thresholds remain unchanged.

Focused fixture follow-ups also pass: three real Chrome endpoint controls,
four visual cases matching all 52 PNGs, the actual magenta pixel rejection and
a real 600 ms native-action animation that the unchanged readiness barrier
waits through before matching the original narrow PNGs. Main Chrome DevTools
was available; the required pinned harness supplied disposable package/native
action verification. Actual commands and file hashes are in the indexed reports.

## Retained failures and corrections

- The first final formatting check reported two safe-error test fixture
  line-wrap warnings. Only wrapping/trailing commas were formatted; the
  canaries, assertions and runtime behavior remain unchanged. The warning
  result is retained alongside the repeated whole-tree formatting result.

- The first required check exhausted Node's heap while ESLint traversed copied
  audit source archives. Generated-only exclusions corrected that discovery
  error; maintained source and all rules remain checked. Final lint passes.
- Actual axe found visible/accessibility-name mismatches and a native re-enable
  transition. Visible action names were corrected, and scans now observe the
  same final enabled controls after their actual transitions finish. Axe still
  judges their unchanged colors; no color/opacity filter is used.
- The first visual fixture waited on an offscreen lazy chart before scrolling,
  used a live isolated-world Date, and captured a pending toolbar mode. Each
  issue has measured evidence and a reviewed readiness/clock correction.
  Analytics must include the real seeded review. The native active-track
  capture must actually contain its card. Earlier generations are retained.
- Two intentional wide Library backdrop deltas came from approved pager wrap
  and table scroll; the modal itself is unchanged. Independent reviewers viewed
  expected/actual/diff images before approving exactly2 replacements;50 hashes
  stayed identical. Final unchanged3a comparison matches all 52.
- The initial numeric guard optimization retained valid typed controls and
  complete traversal/rules. Its focused three-case V8 run passed within the
  existing five-second limit, while the early loaded-host full run timed out.
  The failed report could not establish the coverage gate, although all 626
  measured file/global floors met the baseline diagnostically. Actual CLI
  controls rejected that failed report. The subsequent native failures and
  accepted case-boundary change are documented below.

The first complete hosted Check retained two timeouts (5,215 passed, two
failed, 21 expected skips). The second retained one (5,216 passed, one failed,
21 skips). The restart case used a recursive deep comparison over a 589,824-byte
SQLite snapshot. Reusing its existing native complete-byte/type/view-window
helper preserves every byte and assertion while bringing all three generic
Retry cases below 0.8 seconds locally. Full 24-case V8 proof and unchanged
production coverage maps were independently reviewed.

The remaining static inventory timeout was addressed by the
[accepted case-boundary plan](../../superpowers/plans/2026-11-29-numeric-inventory-case-boundaries.md).
It registers 197 sequential named production cases using the same complete
Program, checker, source selection, visitor, helpers and two semantic controls.
All type queries stay inside measured callbacks. Per-case defaults remain five
seconds; the theoretical inventory-wide allowance explicitly increases from
five to 985 seconds. This is a validation-structure tradeoff, not a claimed
compiler speed improvement or an unchanged aggregate budget. Exact paths,
191,793 production nodes and all 21 counterexample fingerprints match. Final
focused V8 proof passes 199 cases; a valid late-source control passes positively
and fails exactly its named source after mutation. Focused AST inspection has
0% app execution coverage by design; only the complete hosted Check establishes
the production coverage result above.

## Opt-in and skipped commands

- `npm run db:generate` was not run: no database schema or migration SQL changed.
  `db:check` ran in every complete check attempt. The changed code-hint Zod
  schema is a runtime payload contract, not a database migration.
- `COGNIPACE_AI_EVAL=1 npx vitest run src/features/leetcode-review-assistant/server/code-analysis-provider-evaluation.test.ts` was not run.
- `COGNIPACE_AI_EVAL=1 npx vitest run src/features/leetcode-review-assistant/server/code-hint-provider-evaluation.test.ts` was not run.
- `COGNIPACE_AI_EVAL=1 COGNIPACE_AI_IMPLEMENTATION_EVAL=1 npx vitest run src/features/leetcode-review-assistant/server/code-implementation-provider-evaluation.test.ts` was not run.

Those 18 live-provider evaluations require separately configured private
provider/model/key values. This defensive remediation uses synthetic data and
local provider regressions; it does not read app secrets or call live providers.
They remain the expected live-evaluation skips, separate from findings.

The 3 default scaling skips were additionally exercised at immutablea19 with
standard options:4 checks across 3 files passed in 117.73 s. The exact executable
was `npm exec -- vitest run src/testing/fsrs-scaling-benchmark.test.ts src/testing/snapshot-idb-scaling.test.ts src/testing/notes-scaling.test.ts`, with
`COGNIPACE_SCALING=standard`, `COGNIPACE_IDB_SCALING=standard` and
`COGNIPACE_NOTES_SCALING=standard`. This is earlier exact-SHA standard evidence,
not a claim that those benchmarks ran again at the final tip.

Optional stress/diagnostic variants were outside the selected audit validation
scope. Standard workloads, recovery/persistence regressions and the large-draft
UI probe provide the selected coverage; higher-load capacity is not claimed:

```sh
COGNIPACE_SCALING=stress npx vitest run src/testing/fsrs-scaling-benchmark.test.ts
COGNIPACE_SCALING=single-card npx vitest run src/testing/fsrs-scaling-benchmark.test.ts
COGNIPACE_IDB_SCALING=stress npx vitest run src/testing/snapshot-idb-scaling.test.ts
COGNIPACE_NOTES_SCALING=stress npx vitest run src/testing/notes-scaling.test.ts
COGNIPACE_NOTES_SCALING=standard COGNIPACE_NOTES_LEGACY_ALIAS=1 npx vitest run src/testing/notes-scaling.test.ts
```

## Final hosted checks and review waiver

The complete hosted Check, Build, Format, Dependency Review, all three pinned
browser jobs and Required Checks pass for the verified integrated source in
[run 46356867635](https://github.com/Hollowvyn/Cognipace/actions/runs/46356867635).
All 626 owned production-file/global floors pass. The measured totals are:
92.12% statements, 86.6% branches, 92.55% functions, 92.93% lines. The versioned six-mutant sample is fully killed; this is
100% of that selected sample, not a repository-wide mutation score.

The evidence publication commit changes reports only. Its resulting-tip checks
are linked from [PR #224](https://github.com/Hollowvyn/Cognipace/pull/224).
The branch is not merged or released.

The task owner explicitly waived separate human smoke proof for this
remediation on 2026-11-30; see [review gates](review-gates.md). No human testing
is claimed. The [installed-extension checklist](manual-smoke.md) is retained as
optional follow-up. Anonymous LeetCode HTTP 403, synthetic-host scope, assistive
technology, native option-menu keyboard confirmation and the three Settings
floating-label axe incomplete contrast checks remain accurately labeled.
The 15 original unverified assessments remain separate from fixed findings.
