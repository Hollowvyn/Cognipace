# Independent local specification and quality decision

Reviewer: `/root/final_independent`, with no implementation authorship. Product source/package is `3a2e2a4690c3dc2efa81c186147550a75c3925cc`; reviewed branch tip is `f8b0733bac87053f1b572ecc438adcac6b5a94cd`. Specification review was completed first (`SPEC-REVIEW.md`), followed by actual independent browser and gate execution.

## Accepted

**Six complete fixes / 25 exact original rule-surface pairs are accepted:**

- 14 `shared-surface-styles`: all 12 dashboard, overlay and popup pairs.
- 18 `accessibility-regression-tests`: all three surfaces.
- 19 `packaged-extension-e2e`: all three surfaces.
- 22 `eager-overlay-code`: all three overlay pairs.
- 68 `visual-regression-baselines`: all three surfaces.
- 91 `reminder-transparent-icon`: its dashboard reminder pair.

`q-final-pairs.csv` enumerates every pair, criterion, reviewed revision and decision. Combined with the independently inspected prior 90 fixes / 186 distinct findings, these decisions permit **96 accepted fixes / 211 distinct findings**. Ranks 26 and 56 remain held below. The full baseline has 220 links to 217 distinct findings, with 15 separate unverified rows; these counts are not interchangeable.

## Independent execution and behavior

The exact final immutable package passed **14/14 packaged cases** in pinned Linux Chromium, using disposable data and separate synthetic renderer/worker HTTP fixtures. The actual browser was Chrome 159.0.8154.6; all normal package identities name the complete product SHA above. Raw report: `replay/test-results/packaged-linux/run-1796011228829/packaged-extension/results.json`; log: `replay/independent-core-final-3a2.log`; extracted proof: `core-independent-summary.json`.

Those cases include actual toolbar target geometry, long text at 32px root font, mode focus/recovery and destination; a durable overlay review reflected exactly once in the dashboard after reload; Notes failed-save recovery, exact Markdown after route reopening/reload and ready Preview; deferred module network absence then loading, reuse, focus and explicit reload after three genuine module faults; unrelated-origin denial; and the actual configured notification image.

There were **22 axe scans and zero unexpected violations**, with no disabled rules or filtered findings. One incomplete color-contrast check remains for human review: the floating Easy, Medium and Hard target-minute labels in Settings. The engine could not determine their background because of partial overlap. The exact selectors are `label[for="easy-target-minutes"]`, `label[for="medium-target-minutes"]` and `label[for="hard-target-minutes"]`. Human proof must inspect these; this report does not silently convert an incomplete check to a pass.

Actual pending guidance appeared in **37.4ms**, with moved host focus preserved. The native 32px popup had 735px viewport and scroll width, an unclamped complete long title and fully reachable focused Continue action. Native Extra Practice reached the same enabled trigger/action, opacity 1 and no unfinished animation before unchanged axe ran. The actual `/icon-128.png` notification resource decoded at 128x128 with **7,676 visible pixels**.

Five actual maintained gates independently accepted the normal condition, then rejected the deliberate defect: unnamed action, suppressed durable note write, altered Library pixels, an oversized initial JS file and a valid fully transparent configured icon. Raw reports are under `replay/test-results/packaged-linux/run-1796011452958/packaged-controls/`; `independent-selected-results.json` and each `independent-<name>-results.json` preserve the results. The exact maintained `negative-controls.mjs` digest is `489e3b9001c72c66c4e42dd44e704d250f5e1db935df945d942ed71065e60002`. The review-only wrapper selects these five unchanged CLI controls; no assertion, cap, pixel threshold, positive prerequisite or source was changed. Runtime/startup was explicitly withheld locally for the recorded failed prerequisite.

All **52 actual full PNGs** were directly viewed independently, plus the two prior wide Library images. Exactly two intended inert-backdrop pager/table-scroll changes were accepted; 50 were byte-identical. The same expected PNGs were hash-checked in the independent replay snapshot. Q's full exact-package comparison passed all 52 unchanged pixels; my independent actual visual control also accepted its normal 13-image state and rejected changed pixels with the same gate. Details: `VISUAL-REVIEW.md`, `visual-independent-review.csv`, and Q's `visual-unchanged-comparison-3a2e2a46.json`.

The final static preflight passes raw initial JS 785329/651241/761060B and CSS 94631/49255/49603B for dashboard/popup/overlay, with zero initial fonts and no forbidden startup owners. Actual module requests confirm expanded JS/styles are deferred and reused. The graph counts every recursive initial import, without claiming gzip as local transport. Eleven independently rerun static graph/ownership controls passed. All 1,763 Git source blobs, including one symlink target, and all 94 package hashes independently match (`final-package-identity.json`).

## Held gates and limitations

**26 `per-surface-performance-budget` remains held for three normative hosted runner executions**, including the normal startup prerequisite and its actual negative control. The local exact-package full run passed 18 functional/visual cases and failed all three strict timing cases under amd64 emulation; Q's separate startup-positive control also failed at 205.7ms against 200ms. These failures remain recorded. No startup-negative success is claimed at this final package and no limit was raised.

**56 `coverage-thresholds` remains held for a clean successful final hosted Check.** Eight new actual CLI controls pass against unchanged policy and the genuine successful 5,128-test a19 report: per-file drop despite global gain, missing production source, failed report, new uncovered file and CI baseline-recording are rejected. The actual final local 5,202-pass / 15-failure report is also rejected. The current 626-file percentages meeting floors diagnostically cannot substitute for successful tests. Root corrected the real architecture failure at this product SHA; remaining local timeouts are retained, with their environmental diagnosis awaiting clean hosted execution. See `coverage-cli-independent-controls.json`.

The Track ownership repair independently passed the unchanged 24-case final browser inventory after source/spec inspection, then quality review (`TRACK-OWNERSHIP-REVIEW.md`). Prior Notes post-module proof was located at `reviews/notes-analytics-high-ui/fc5a1bf6/notes-browser.json` and checked directly; its formal report was stale. That proof covers the original 20,791-character/220-item draft at 4x CPU, pending real input, zero long tasks, HTTPS empty-link names, HTTP suppression and H2/H4 headings on both surfaces. Its criteria source is unchanged.

The original anonymous LeetCode page returned 403; synthetic fixture success is not authenticated/live-host integration. Human installed-extension happy/edge smoke, screen-reader speech, the three Settings incomplete labels and screenshots/recording remain separate required review gates. No human waiver or merge readiness is claimed. The 15 baseline unverified rows remain separately retained. Root owns final lint/check/build/zip/Store/Drive and hosted commands; this reviewer did not duplicate those shared mutations.

## Exact principal commands

Each command used `rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin` and the stated work directory. Logs preserve complete output.

From this review directory:

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin REVIEW_SHA=3a2e2a4690c3dc2efa81c186147550a75c3925cc REVIEW_DIST=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/test-results/frontend-remediation-2026-11-29/packages/final-3a2e2a46/source/dist/chrome-mv3 PLAYWRIGHT_CORE=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/node_modules/playwright-core node dashboard-final.mjs > dashboard-final.log 2>&1
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin python3 coverage-controls.py > coverage-controls.log 2>&1
```

From `replay/`:

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin node --test tests/e2e/package-budget.selfcheck.mjs tests/e2e/startup-ownership.selfcheck.mjs > independent-selfchecks.log 2>&1
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin GITHUB_SHA=3a2e2a4690c3dc2efa81c186147550a75c3925cc node tests/e2e/run-linux.mjs --package=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/test-results/frontend-remediation-2026-11-29/packages/final-3a2e2a46/source/dist/chrome-mv3 --grep=@modules\|@journey\|@a11y\|@asset > independent-core-final-3a2.log 2>&1
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin GITHUB_SHA=3a2e2a4690c3dc2efa81c186147550a75c3925cc node tests/e2e/run-independent-linux.mjs --package=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/test-results/frontend-remediation-2026-11-29/packages/final-3a2e2a46/source/dist/chrome-mv3 --controls > independent-five-controls-final-3a2.log 2>&1
```

Earlier failed setup attempts are retained: one missing Docker executable in the original PATH, then an intentional exit 143 during npm installation to honor root's CPU hold. Neither reached the browser or is presented as a passing replay. Final commands above include the Docker path and passed.
