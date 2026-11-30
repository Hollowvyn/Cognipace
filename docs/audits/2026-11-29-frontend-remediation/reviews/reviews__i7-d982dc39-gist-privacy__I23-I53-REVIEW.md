# Independent final value-formatting and message review

Accepted at `d982dc39f1560d672a254df0e3c57cf6d7360e3f`: `locale-value-formatters` (23) and `translation-message-catalog` (53), all nine exact rule/surface pairs:

- `currency-formatting/dashboard`, `/overlay`, `/popup`.
- `pluralization/dashboard`, `/overlay`, `/popup`.
- `translation-strings/dashboard`, `/overlay`, `/popup`.

Reviewer `/root/gist_privacy` is independent of this I implementation. Source/package provenance is `source-metadata.json` and `browser-package-metadata.json`: immutable git archive, every tracked file byte-identical before build, physical locked npm install, Node 24.20.0/npm 11.19.0, pinned GITHUB_SHA, successful production build, 93 frozen artifact hashes. The review-only independent probe was copied into `source/src/testing/` only after that completed build; production source/dist remain unchanged. No mutable root dist was used.

## Independent evidence

The unchanged independently authored `independent-i23-consumers.test.tsx` has SHA256 `fd485b9aebe4f0c04199c39bb84538327acc137826f4ad7b020b104a7c08b0f5`. At 2345 it produced 8 failed/1 passed tests (10 assertion failures); at this final SHA **all 9 pass** (`independent-i23-consumers.log`). It exercises actual Overview duration output, actual paged Practice table German/Arabic counts and ratios, Analytics readiness accessible name, and shared dashboard/overlay AI assessment score badges. The working mixed-duration branch was retained as a positive control.

The final typed source audit inventories raw numeric JSX/templates/String construction/method joins and follows displayed results into generic cells. All identified active display constructions now use locale formatters/message placeholders. Remaining raw numeric syntax belongs to canonical numeric inputs, DOM/cache/revision keys, SVG/CSS/HTTP/calendar syntax or unused legacy TimerDisplay, as classified in the previous immutable `NUMERIC-TEMPLATE-OBJECTIONS.md`; these are intentionally preserved. The final inventory is `numeric-templates.json`. Source review confirms the complete overlay Next-step category/difficulty message, explicit display-only direction/quality mappings and whole ordinal/score messages preserve technical keys and free-form user/AI content.

Additional focused regressions passed **69 tests/9 files** (`i7-focused-tests.log`): core formatter/cache/fallback/plural/message cases, actual whole-message reorder consumers, German/Arabic numeric list/outside-label cases, Notes and GitHub/Drive body copy, and assessment display quality/badge reorder. No installed translation or UI language selector is claimed: current catalog language is English, while numeric/date formatting respects browser preference.

The actual immutable Chrome package completed the **full font 16 and font 32 replay on dashboard, native toolbar popup and synthetic-host overlay** with no page/runtime errors (`browser-font16.json`, `browser-font32.json`). Both profiles record real disposable 0/1/2 review transitions and native 0/1/2-day streaks; the previous genuine Memory latest-median `1 reviews` failure is now absent. Overlay empty submissions plus singular/plural rating day guidance are checked; German date values and mixed Arabic/Hebrew Notes/titles remain readable and isolated. The native popup measures 360px at font 16 and 720px at font 32, while its 320px document variant fits. Settled light/dark selected/hover contrast remains at least 5.408588728357858 across sampled consumers.

## Exact commands

All use the approved RTK Node 24.20 PATH prefix.

- `npm ci --ignore-scripts --prefer-offline --no-audit --no-fund` — passed.
- `GITHUB_SHA=d982dc39f1560d672a254df0e3c57cf6d7360e3f npm run build` — passed once; shared package is read-only.
- `npm exec -- vitest run src/testing/independent-i23-consumers.test.tsx` — 9 passed.
- `npm exec -- vitest run src/lib/i18n src/testing/frontend-i18n.integration.test.tsx src/testing/frontend-numeric-i18n.integration.test.tsx src/styles/tokens.test.ts src/features/notes/components/note-editor.locale.test.tsx src/features/sync/components/drive-backup-panel.test.tsx src/features/leetcode-review-assistant/components/assessment-report.locale.test.tsx --maxWorkers=2` — 69 passed.
- `node numeric-templates.mjs` — completed; remaining candidates reviewed/classified.
- `REVIEW_SHA=d982dc39f1560d672a254df0e3c57cf6d7360e3f REVIEW_FONT=16 node browser.mjs`, then font 32 — both passed, serialized native window lifecycle.

## Scope and remaining gates

This closes the nine formatting/message pairs. The four prior independently accepted I fixes remain documented in `i7-14979f97-gist-privacy/ACCEPTED-PARTIAL.md`; a final I7 report will reconcile all 23 pairs once rank55 closes. Header/hero containment passes in this candidate, but a separate fresh no-submission Solve grid/timer min-content overflow remains open under 55 (`fresh-containment.json`); it is not waived by these formatting checks.

All profiles/data are disposable/synthetic. LeetCode host content/GraphQL is explicitly a local fixture; the original anonymous live-host403 and lack of a signed-in live flow are preserved limitations. General full-suite/build/store/CI result reporting remains parent-owned. Required human installed-extension happy-path, edge-case and realtime screenshot/recording smoke remains a separate gate and is not marked N/A or replaced by agent evidence. The 15 original baseline unverified rows are not included in these findings.
