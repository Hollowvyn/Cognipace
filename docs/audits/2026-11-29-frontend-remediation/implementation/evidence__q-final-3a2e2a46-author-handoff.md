# Final Q author handoff — 3a2e2a46

Source is frozen. This is author evidence for independent review, not self-approval of authored fixes. No maintained Q source or baseline edits remain. The baseline PNG commit is `1deb20a3fa066061c07552d191e0d76d3b0274d9`; the exact product package reviewed below is `3a2e2a4690c3dc2efa81c186147550a75c3925cc`.

The immutable package is `test-results/frontend-remediation-2026-11-29/packages/final-3a2e2a46/source/dist/chrome-mv3`. Parent provenance confirms 1763 archived blobs, 94 packaged hashes and exact private-map revision binding. Runs use Node 24.20.0/npm 11.19.0, pinned Playwright 1.65.1 Chromium revision 1255 and the versioned Noble Docker digest. The local runner is Linux amd64 emulated on macOS arm64. Synthetic LeetCode DOM and disposable extension profiles/data are explicit; no live GitHub credentials or remote archive writes were used. Local synthetic archive writes run through the owning handlers. Date-based fixture elapsed 0 is synthetic; performance clocks/timers remain live.

The full 21 run finished 18 passed/3 failed. All 3 axe cases, 6 module cases, 4 persistence/native journeys, the configured reminder asset and 4 visual cases passed. The only failures are the unchanged runtime limits under local emulation: dashboard interaction samples 200.6/205/184.4ms against 200ms; popup startup 1734.58/1998.48/2035.76ms against 2000ms; overlay startup 2917.04/2624.32/2702.36ms against 2000ms. Dashboard startup 2439.68/2575.47/2452.35ms passed its 3000ms limit. No cap, timeout or assertion was relaxed. The three independent hosted native-x64 matrix executions remain the normative runtime/calibration gate.

| Evidence                                                    | Exact path                                           |
| ----------------------------------------------------------- | ---------------------------------------------------- |
| Full21 JSON, attachments and HTML                           | `test-results/packaged-linux/run-1796010573846`      |
| Full command log                                            | `evidence/q-final-3a2e2a46-full.log`                 |
| All cases and raw timing/observed resource summaries        | `evidence/q-final-3a2e2a46-summary.json`             |
| 52 reviewed image source/package/clock/hash provenance      | `evidence/visual-baseline-provenance-a74b0125.json`  |
| 52-image author review                                      | `evidence/visual-baseline-review-a74b0125.csv`       |
| Exact 2 approved wide Library deltas/50 unchanged           | `evidence/visual-a74-approved-hash-delta.json`       |
| Final unchanged 52 comparison and unchanged expected hashes | `evidence/visual-unchanged-comparison-3a2e2a46.json` |
| All control outcomes and paths                              | `evidence/q-final-3a2e2a46-controls-summary.json`    |

Five current-package controls passed their positive prerequisite and rejected the actual deliberate regression through the unchanged gate:

| Control         | Report directory                                                  | Rejection marker                                                   |
| --------------- | ----------------------------------------------------------------- | ------------------------------------------------------------------ |
| Accessibility   | `test-results/packaged-linux/run-1796010897704/packaged-controls` | `AXE_GATE:library`                                                 |
| Persistence     | Same directory                                                    | `PERSISTENCE_GATE: note must survive`                              |
| Visual pixels   | `test-results/packaged-linux/run-1796011057915/packaged-controls` | `VISUAL_GATE:library-bulk-dialog`                                  |
| Initial bytes   | `test-results/packaged-linux/run-1796011118472/packaged-controls` | `BYTE_BUDGET_GATE:`                                                |
| Configured icon | `test-results/packaged-linux/run-1796011145614/packaged-controls` | `REMINDER_ASSET_GATE: configured image must contain visible alpha` |

The startup control's positive prerequisite failed the unchanged 200ms limit at 205.7ms. Its negative mutation was therefore correctly not run or claimed at this source. The original all-controls failure, raw positive log and samples are preserved in `run-1796010897704`; the remaining three controls were then run individually. The existing earlier a74 startup positive/negative pair remains historical proof, not final 3a runtime closure.

The visible-pixel positive used the notification's actual configured `/icon-128.png`; the negative replaced that same packaged resource with a valid decoded 128×128 fully transparent PNG. The visual negative altered the actual Library dialog to magenta and was rejected by its real screenshot gate. No pixel masks, rule ignores, color/opacity filters, screenshot tolerance changes or product-source mutations were introduced. All 52 expected baseline hashes stayed unchanged in the final comparison (`maxDiffPixels:0`, existing `threshold:0.2`). Fresh final_independent has separately viewed all 52 full-size PNGs and accepted their content; human realtime smoke is still separate and pending.

The first command used `rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin GITHUB_SHA=3a2e2a4690c3dc2efa81c186147550a75c3925cc npm run test:packaged:linux -- --package=<absolute immutable path above>`. The same environment ran `npm run test:packaged:linux -- --package=<same> --controls`. A sequential Python runner under `rtk proxy env` then ran that npm command separately with `--controls --only=visual`, `--controls --only=bytes` and `--controls --only=asset`, preserving one log/report per command. No browser jobs remain open.

Independent closure is requested for `accessibility-regression-tests` (3 pairs), `packaged-extension-e2e` (3), `visual-regression-baselines` (3) and `reminder-transparent-icon` (1), based on the exact criteria and current evidence. `per-surface-performance-budget` (3) must retain its hosted runtime/calibration limitation until the three normative matrix jobs pass. The separately authored product 14/22 module/style split also requires fresh independent confirmation; author handoff/design and actual six-case module proof are available. The 15 original baseline unverified rows remain distinct from findings and are not reclassified by this evidence.
