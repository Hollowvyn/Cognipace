# Independent Analytics review

Reviewer: `/root/high_ui`, independent of the Analytics implementation.
Final reviewed product revision:
`a74b01250e1475a0a8cdc41f56a7978f6567cb8c`.

Accepted the following affected dashboard pairs. These are nine pair-level
checks, not nine additional distinct findings; the two markup checks are
supplemental Analytics root causes for cross-listed verdicts.

| Fix                                | Rule/surface                                      | Decision                            |
| ---------------------------------- | ------------------------------------------------- | ----------------------------------- |
| 33 `eager-offscreen-analytics`     | `import-on-visibility`, dashboard                 | Accepted                            |
| 33 `eager-offscreen-analytics`     | `lazy-loading`, dashboard                         | Accepted                            |
| 39 `retention-map-wheel`           | `scrolljacking`, dashboard                        | Accepted                            |
| 39 `retention-map-wheel`           | `viewport-zoom`, dashboard                        | Accepted                            |
| 80 `static-inline-styles`          | `embedded-or-inline-css`, dashboard               | Accepted; popup reviewed separately |
| 82 `analytics-instruction-density` | `reading-level`, dashboard                        | Accepted                            |
| 92 `retention-map-pan`             | `draggable-accessibility`, dashboard              | Accepted                            |
| 21 `track-group-tabs`              | `broken-html`, dashboard / Analytics supplement   | Accepted supplement only            |
| 21 `track-group-tabs`              | `w3c-compliant`, dashboard / Analytics supplement | Accepted supplement only            |

This reviewer authored the Track group work and some separate
internationalization/type changes. This report does not approve the Track
portion of fix 21, fix 11, or authored fix 55. Those require their assigned
independent reviewers.

## Baseline and source review

Read the original prioritized remedies, rule criteria and saved evidence for
visibility imports/lazy loading, scrolling/zoom, inline styles, short chart
instructions, drag alternatives and HTML conformance. The baseline mounted
the lower charts immediately, captured ordinary wheel gestures, required drag
to pan, and combined scope/navigation instructions. Source review covered
deferred card activation and recovery, chart/markup adapters, map controls,
controller clamping, descriptions and chart CSS.

The final package is the physically installed, immutable build at
`../final-a74b0125-gist-privacy/source/dist/chrome-mv3`, with exact source and
94 artifact hashes in that review directory's `browser-package-metadata.json`.
The final runner outputs record the complete revision above. Earlier complete
positive runs remain under `42459f3a/` and are bound to that package's metadata. No package mutation
or injected sizing/font styles were used for the final acceptance runs.

## Actual packaged behavior

`a74b0125/analytics-browser.json` records disposable Chrome with a synthetic
repository backup and one real manual Good review submitted through the
packaged overlay. The LeetCode document/metadata is a synthetic host fixture;
all other HTTP traffic was blocked. This is neither signed-in live-host nor
human smoke evidence.

All ten shells reserve space. Initially only the four near the viewport mount;
the lower six have no SVGs, and lower Retention/Backlog/Upcoming modules are
not requested. Approaching the viewport loads the packaged module and chart.
Scrolling away and back retains the inspected map view.

Actual keyboard and single-pointer actions pan right, left, up and down and
announce the new durability/recall ranges. Reset restores the complete view.
An ordinary 280px wheel event scrolls the dashboard by 280px without changing
the map. Ctrl-wheel is not prevented. A real CDP touch pinch changes the page
scale from 1 to approximately 1.25 while preserving the map viewport.

The Retention scope/control list has six separate items and the workload list
has four; loaded chart description references resolve. The fixed rating key
uses computed CSS rather than a repeated inline gradient. After every card
activates, the actual page snapshot passes the unchanged local Nu26.11.28
validator with zero unfiltered errors (`analytics-nu.json`).

## Retention geometry and recovery

The first review exposed a 6px plot region. Subsequent independent checks
exposed overflowing controls and, after Y-axis auto measurement, a remaining
1.6484375px X-axis label clip. Negative evidence remains under `4e5e041c/`,
`d982dc39/` and `a0d883e3/`.

The final cause was measured exactly: Recharts' body-level measurement span
used system-ui (100d width 53.90625px at 24px), while the chart rendered
Analytics Nunito Sans (57.203125px). The half-width mismatch explains the edge
clip. The accepted final source aligns the measurement font with the rendered
chart font; it preserves text, size, ticks, domains and chart margins.

`a74b0125/retention-final.json` independently verifies all four combinations
of Chrome default font 16/32px and viewport 1280/390px. Every rendered axis
tick fits the SVG with no overlap. The SVG is 240px high and the plot clip is
186px high. All seven map actions fit their groups, including the 196px-wide
group at 390px/font32.

Placeholder, Overview, Details, Selection, forced lazy-module failure and
successful recovery retain the same card heights: 736, 896, 1472 and 2560px
for the four cases. Later-card positions remain unchanged. Eight settled
samples per case retain the same card, SVG and document heights with no
ResizeObserver loop errors. Captured non-input CLS totals are 0.00015–0.03949
and arise during initial page/font/header loading; this report does not claim
zero page-wide CLS. Direct activation/mode/error geometry remains stable.

## Commands and remaining gates

Final browser commands used Node 24.20.0, the immutable package path above,
and the pinned local Playwright dependency:

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin REVIEW_SHA=a74b01250e1475a0a8cdc41f56a7978f6567cb8c REVIEW_DIST=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/test-results/frontend-remediation-2026-11-29/reviews/final-a74b0125-gist-privacy/source/dist/chrome-mv3 PLAYWRIGHT_CORE=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/node_modules/playwright-core node test-results/frontend-remediation-2026-11-29/reviews/notes-analytics-high-ui/retention-final.mjs
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin REVIEW_SHA=a74b01250e1475a0a8cdc41f56a7978f6567cb8c REVIEW_DIST=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/test-results/frontend-remediation-2026-11-29/reviews/final-a74b0125-gist-privacy/source/dist/chrome-mv3 PLAYWRIGHT_CORE=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/node_modules/playwright-core node test-results/frontend-remediation-2026-11-29/reviews/notes-analytics-high-ui/analytics-browser-final.mjs
```

The second runner invokes the exact local Nu jar against its full loaded DOM.
Earlier focused Analytics/model/markup checks passed 83 tests at fc5; root's
final validation matrix covers the resulting branch tip. This reviewer did
not duplicate `npm run check`, Store builds or all packaged suites; root owns
those final commands. Human happy-path/edge-case smoke with screenshots or a
recording remains a separate gate. The 15 baseline unverified rows are not
converted into findings or silently closed by these automated/agent results.
