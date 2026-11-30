# Final independent I objections: implementation handoff

All implementation paths below are frozen. Gist remains independent reviewer; this handoff does not approve the author's changes.

## Catalog and actual consumer corrections (ranks23/53)

Suggested commit: `fix(i18n): complete reordered messages and metric values`.

- `src/features/analytics/components/analytics-metric-row.tsx` and `.test.tsx`: browser-preference counts, complete compact seconds/minutes messages, German/Arabic regressions for large counts and short durations.
- `src/features/analytics/components/cards/backlog-card.tsx` and `.test.tsx`: browser-preference backlog count, German/Arabic regressions.
- `src/features/problems/components/library/problem-library-columns.tsx`, `src/features/tracks/components/track-problem-table.tsx`: complete Expand/Collapse problem messages allow title/action reordering.
- `src/features/analytics/components/memory-practice-views.tsx`, `recall-ratings-views.tsx`, `workload-views.tsx`: complete quartile, partial-bucket and spoken Backlog observation messages; retain observation/status/provenance and technical model keys.
- `src/features/tracks/components/track-form.tsx`, `.test.tsx`: one complete rich group title/count message provides both visible copy with a literal separator and the full Select accessible name. New/edit cases preserve both title and visible count. Existing exact group-selection test names now include the count. Root owns the two matching `routes.test.tsx` selector updates.
- `src/lib/i18n/messages.ts`: consumed complete definitions; obsolete bare Expand/Collapse and private suffix definitions removed.
- `src/lib/i18n/catalog-consumption.test.ts`: guards template expressions as well as `+` concatenations involving catalog messages.
- NEW `src/testing/catalog-reordering.integration.test.tsx`: five actual-consumer regressions replace complete English patterns with reordered forms and exercise Library/Tracks expansion, Memory quartile/partial-bucket, Recall partial-bucket, and Backlog live-announcement consumers.

Evidence: four metric locale failures, two backlog locale failures, five reordered consumer failures and the exact seven source-template sites were reproduced before correction. `i18n-template-final-tests.json` passes115/115 across8 maintained files; `i18n-summary-backlog-locale-green.json` passes38/38. The read-only TypeScript numeric JSX inventory now returns[] in `evidence/numeric-display-inventory.json` (only its stated scalar-union scope, not a complete localization proof). ESLint and touched Prettier pass. A first whole-tree typecheck caught an optional discriminated test prop; the fixture now uses the existing conditional-prop pattern and the final `npx tsc --noEmit` passes.

## Large-text layout correction (rank55; Analytics also supports rank11)

Suggested commit: `fix(ui): reflow summary and overlay content at large text`.

- `src/styles/analytics.css`: explicit shrinkable inner summary column plus wrapping h2/strong/p; font sizes unchanged.
- `src/styles/surfaces.css`: narrow-container overlay header rows, wrapping header controls and text; expanded buttons can grow and wrap.
- `src/features/overlay-session/components/modes/expanded/overlay-header.tsx`: stable styling attributes only.
- `src/features/overlay-session/components/modes/expanded/overlay-context-strip.tsx`: wrapping status items with complete visible content.

Actual Chrome158/defaultFont32 interim evidence uses the existing immutable b0061c18 production package and explicitly injects the exact new source styles/classes. It is not an immutable corrected-package approval:

- Analytics390px: document435px before,390px after; all content/computed text sizes unchanged. `reviews/notes-analytics-high-ui/summary-layout-correction.{mjs,json}`, paired screenshots.
- Synthetic LeetCode320px: owned frame256px/scroll350px before,256px/scroll254px after; host320px/scroll320px. Host textarea is explicitly sized to the fixture viewport to avoid confusing host intrinsic overflow with extension overflow. All five tested header/Notes actions retain focus, visible center hit and target>=44px; all three tabs still select by keyboard. `reviews/notes-analytics-high-ui/overlay-font-correction.{mjs,json}`, paired screenshots. Context async loading is allowed to settle before text-preservation comparison.

Existing expanded/tab/entry focused tests pass28/28 (`i18n-overlay-wrap-tests.json`). Both CSS files pass Stylelint. Gist must replay all affected surfaces in the next immutable final package before closure.

## Commands

Commands use `rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin`:

```sh
npx vitest run src/testing/catalog-reordering.integration.test.tsx src/lib/i18n/catalog-consumption.test.ts src/features/tracks/components/track-form.test.tsx src/features/tracks/components/track-problem-table.test.tsx src/features/problems/components/library/problem-library-screen.test.tsx src/features/analytics/components/memory-practice-views.test.tsx src/features/analytics/components/recall-ratings-views.test.tsx src/features/analytics/components/workload-views.test.tsx --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/i18n-template-final-tests.json
npx vitest run src/features/analytics/components/analytics-metric-row.test.tsx src/features/analytics/components/cards/backlog-card.test.tsx src/lib/i18n/format.test.tsx src/lib/i18n/catalog-consumption.test.ts --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/i18n-summary-backlog-locale-green.json
npx vitest run src/features/overlay-session/components/modes/expanded/expanded-overlay.test.tsx src/features/overlay-session/components/modes/expanded/overlay-tabs.test.tsx src/features/overlay-session/components/modes/expanded/expanded-overlay-entry.test.tsx --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/i18n-overlay-wrap-tests.json
node test-results/frontend-remediation-2026-11-29/work/numeric-display-inventory.mjs
npx stylelint src/styles/analytics.css src/styles/surfaces.css
npx tsc --noEmit
```

ESLint/Prettier were run on the explicit touched paths. The two browser scripts use `REVIEW_DIST=.../work/popup-cold-b0061c18/dist/chrome-mv3` and local pinned `PLAYWRIGHT_CORE=.../node_modules/playwright-core`. Full build/store/matrix remain coordinator-owned. Human installed-extension happy-path/edge-case smoke remains separately required.
