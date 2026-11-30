# Validation and remaining review gates

Toolchain: Node24.20.0, npm11.19.0. Local commands ran in the dedicated
remediation checkout. Raw command/source/toolchain/exit metadata is indexed in
[validation-runs.json](validation-runs.json); focused commands and exact
reproductions are also retained in the independent reports and handoffs.

## Local required matrix

| Exact command                                                                                                                          | Result and scope                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`                                                                                                                         | PASS, final whole-tree run; generated audit/source-map archives excluded, maintained source/scripts/e2e included.                                                                                                                                                                                                                                                                                                                           |
| `npm run typecheck`                                                                                                                    | PASS; WXT preparation plus complete TypeScript check.                                                                                                                                                                                                                                                                                                                                                                                       |
| `npm run check`                                                                                                                        | Final local attempted run at101ad18:5202 passed,15 failed,21 opt-in skips. One real Track styling-boundary failure was corrected at3a2e2a46; unchanged18 architecture cases +49 Tracks tests pass. Fourteen5s timeouts remain recorded across loaded-host compiler/static inventories, Practice integration and one UI case. No timeout/assertion waiver. Clean hosted Check must pass the unchanged complete command before gate56 closes. |
| `npm run build`                                                                                                                        | PASS, default production package;94 frozen file hashes and1763 matching Git source blobs.                                                                                                                                                                                                                                                                                                                                                   |
| `npm run zip`                                                                                                                          | PASS;1,914,052-byte Chrome ZIP,94 entries. No maps, private directories, source tree, node_modules or test-results. SHA-256 `14bacc89c55f161d98630f54f3e022741eb4eda2de3db806cea0881e5b1b773e`.                                                                                                                                                                                                                                             |
| `npm run store:check`                                                                                                                  | PASS for default package and again after restoring default configuration.                                                                                                                                                                                                                                                                                                                                                                   |
| `env COGNIPACE_GOOGLE_OAUTH_CLIENT_ID=cognipace-audit.apps.googleusercontent.com COGNIPACE_REQUIRE_DRIVE_BACKUP=1 npm run build`       | PASS synthetic configured-Drive build; no sign-in, real credentials or remote activity.                                                                                                                                                                                                                                                                                                                                                     |
| `env COGNIPACE_GOOGLE_OAUTH_CLIENT_ID=cognipace-audit.apps.googleusercontent.com COGNIPACE_REQUIRE_DRIVE_BACKUP=1 npm run store:check` | PASS configured-artifact validation.                                                                                                                                                                                                                                                                                                                                                                                                        |
| `env -u COGNIPACE_GOOGLE_OAUTH_CLIENT_ID -u COGNIPACE_REQUIRE_DRIVE_BACKUP npm run build`                                              | PASS; default artifact restored after the synthetic configuration.                                                                                                                                                                                                                                                                                                                                                                          |
| `npm run test:build-hygiene`                                                                                                           | PASS,2 artifact-policy tests.                                                                                                                                                                                                                                                                                                                                                                                                               |
| `npm run test:mutation`                                                                                                                | PASS, all6 real source-transform mutations rejected by their intended assertions,100% of the versioned sample. This is not a repository-wide mutation score.                                                                                                                                                                                                                                                                                |
| `npm audit --audit-level=low`                                                                                                          | PASS,0 advisories.                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `npm audit --omit=dev --audit-level=low`                                                                                               | PASS,0 production advisories.                                                                                                                                                                                                                                                                                                                                                                                                               |
| `GITHUB_SHA=f6970adcc56010fbc7c134f839c01837c34f30eb npm run test:package-budget`                                                      | PASS on the root default artifact actually built at that revision. No source-revision mismatch is suppressed.                                                                                                                                                                                                                                                                                                                               |
| `node --test tests/e2e/package-budget.selfcheck.mjs tests/e2e/startup-ownership.selfcheck.mjs`                                         | PASS,11 executable byte/map/ownership positive and negative checks.                                                                                                                                                                                                                                                                                                                                                                         |
| `npm run format`                                                                                                                       | PASS, whole-tree formatting including the curated evidence snapshot.                                                                                                                                                                                                                                                                                                                                                                        |

The root default artifact is equivalent to the independently frozen3a2e2a46
product; subsequent changes are harness documentation and the52 reviewed PNGs.
The strict byte/map gate is always supplied the artifact's actual source SHA.

## Exact packaged replay

The immutable package used by the final local browser runs is:

```text
/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/test-results/frontend-remediation-2026-11-29/packages/final-3a2e2a46/source/dist/chrome-mv3
```

With `GITHUB_SHA=3a2e2a4690c3dc2efa81c186147550a75c3925cc` and that exact
`--package` path, commands include:

```sh
npm run test:packaged:linux -- --package=<immutable-path>
npm run test:packaged:linux -- --package=<immutable-path> --controls
npm run test:packaged:linux -- --package=<immutable-path> --controls --only=visual
npm run test:packaged:linux -- --package=<immutable-path> --controls --only=bytes
npm run test:packaged:linux -- --package=<immutable-path> --controls --only=asset
```

The final full run passed18 functional/visual cases: all3 owned axe surfaces,
6 module/loading/recovery flows,4 durable journeys, the configured notification
asset, and4 screenshot comparisons covering all52 images. The3 runtime cases
failed their unchanged local-emulation limits: dashboard interaction200.6ms
versus200ms; popup startup2035.76ms versus2000ms; overlay startup2917.04ms
versus2000ms. Raw timing observations and failures are preserved. These local
amd64-on-arm64 Docker measurements do not calibrate native hosted limits.

The actual controls require a passing unmodified prerequisite before accepting
a deliberately broken variant. A local startup prerequisite failed at205.7ms;
its negative was correctly not claimed. Hosted CI must supply the complete
startup positive-to-negative pair. Five non-runtime controls now independently pass positive-to-negative
verification: accessibility, persistence, visual pixels, initial bytes and the
configured reminder image. Runtime control remains for hosted CI. No expected pixels, masks, tolerances,
axe rules or runtime limits are relaxed to obtain a pass.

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
  stayed identical. Final unchanged3a comparison matches all52.
- The whole-source numeric inventory was optimized with matched valid typed
  controls and unchanged traversal/rules, rather than a name allowlist. Its
  focused V8 run passes3 tests within the existing5s budget, but the loaded-host
  complete run still times out. That failed complete run cannot establish or
  pass the coverage gate, even though all626 measured file/global floors meet
  the previous baseline diagnostically. Independent actual CLI controls reject
  the failed report and seven other positive/negative scenarios.

## Opt-in and skipped commands

- `npm run db:generate` was not run: no database schema or migration SQL changed.
  `db:check` ran in every complete check attempt. The changed code-hint Zod
  schema is a runtime payload contract, not a database migration.
- `COGNIPACE_AI_EVAL=1 npx vitest run src/features/leetcode-review-assistant/server/code-analysis-provider-evaluation.test.ts` was not run.
- `COGNIPACE_AI_EVAL=1 npx vitest run src/features/leetcode-review-assistant/server/code-hint-provider-evaluation.test.ts` was not run.
- `COGNIPACE_AI_EVAL=1 COGNIPACE_AI_IMPLEMENTATION_EVAL=1 npx vitest run src/features/leetcode-review-assistant/server/code-implementation-provider-evaluation.test.ts` was not run.

Those18 live-provider evaluations require separately configured private
provider/model/key values. This defensive remediation uses synthetic data and
local provider regressions; it does not read app secrets or call live providers.
They remain the expected live-evaluation skips, separate from findings.

The3 default scaling skips were additionally exercised at immutablea19 with
standard options:4 checks across3 files passed in117.73s. The exact executable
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

## Human and hosted gates

The [human smoke checklist](manual-smoke.md) remains pending and must include
happy paths, edge cases and screenshot/recording proof. Agent/CI proof cannot
complete it. Anonymous LeetCode403 results, synthetic fixtures and the native
page-size option-menu limitation are labeled explicitly. The15 original
unverified assessments remain separately listed; they are not fixed findings.

Clean hosted Check, all3 pinned browser matrix jobs and their9 observations per
surface remain required. Their exact source/run/attempt/sample metadata,
full test results, actual controls and performance calibration are added here
before the final handoff. A draft PR enables those required CI executions; it
is left for the user to review and is not merged or released.
