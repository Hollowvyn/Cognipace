# Summary metric followup

Implementation is frozen for coordinator commits and independent Gist review.

- Ranks23/53 (`locale-value-formatters`, `translation-message-catalog`), dashboard: actual Analytics headline counts now call the browser-preference number formatter. Sub-minute and sub-hour durations use complete named-placeholder catalog definitions. Source: `src/features/analytics/components/analytics-metric-row.tsx`, `src/lib/i18n/messages.ts`; regression: `src/features/analytics/components/analytics-metric-row.test.tsx`.
- Rank55 (`compact-small-type`), dashboard; also supports the Analytics rank11 reflow criterion: the summary card's implicit auto column became a shrinkable explicit column, and its three text children can wrap within that column. All text and authored font sizes remain intact. Source: `src/styles/analytics.css`.

Suggested focused commits: `fix(analytics): format summary counts and compact durations` (three TS paths), then `fix(analytics): wrap summary metrics at large default fonts` (CSS path).

The new actual-consumer assertions first reproduced four failures: German and Arabic grouped counts, and Arabic seconds/minutes. The resulting three-file Vitest run passes32/32. `i18n-summary-locale-red.json` and `i18n-summary-locale-green.json` retain both results. German compact examples and measured zero/hour cases remain covered.

`reviews/notes-analytics-high-ui/summary-layout-correction.json` reproduces the actual b0061c18 package at390px and Chrome158 default font32: document width435px. Injecting the two exact current source rules reduces it to390px with unchanged information and identical computed text sizes. The paired screenshots are in that directory. This is interim implementation evidence using injected CSS; it is not a final immutable-package approval. Gist must rerun the installed final package before closing rank55.

Commands (all used Node24.20.0 through the task PATH):

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx vitest run src/features/analytics/components/analytics-metric-row.test.tsx --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/i18n-summary-locale-red.json
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx vitest run src/features/analytics/components/analytics-metric-row.test.tsx src/lib/i18n/format.test.tsx src/lib/i18n/catalog-consumption.test.ts --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/i18n-summary-locale-green.json
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin REVIEW_DIST=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/test-results/frontend-remediation-2026-11-29/work/popup-cold-b0061c18/dist/chrome-mv3 PLAYWRIGHT_CORE=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/node_modules/playwright-core node test-results/frontend-remediation-2026-11-29/reviews/notes-analytics-high-ui/summary-layout-correction.mjs
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx eslint src/features/analytics/components/analytics-metric-row.tsx src/features/analytics/components/analytics-metric-row.test.tsx src/lib/i18n/messages.ts
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx stylelint src/styles/analytics.css
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx prettier --check src/features/analytics/components/analytics-metric-row.tsx src/features/analytics/components/analytics-metric-row.test.tsx src/lib/i18n/messages.ts src/styles/analytics.css
```

All green commands pass. Build/full matrix remain coordinator-owned; separate human happy-path/edge-case installed-extension smoke is still required.
