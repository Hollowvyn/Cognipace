# Independent T/D/popup corrections review

Reviewer: `/root/audit_plan_review` (independent of these root-authored fixes).
Reviewed tip: `7c7fbc0ebf20758d3c4c35c92134c0f79864eb87`, archived and built in
`work/review-7c7fbc0e-source` with Node24.20.0 and the matching committed lockfile.
The earlier failing counterexamples remain unchanged in the remediation evidence.

## SPEC

**Accepted** rank31 `dashboard-document-titles`: both `meta-title/dashboard` and
`title-unique/dashboard`. Earlier route/Notes/history assertions already passed;
the record-editor duplicate cause is now independently corrected at
`b535c7904b92f397ca3b386bde5377cd4b440cb0`. Real packaged pages produced four distinct
loaded titles: `Edit: Two Sum`, `Edit: Climbing Stairs`,
`Edit: ByteByteGo Coding Patterns 101`, and `Edit: Grind 75`, each with the
CogniPace suffix. Evidence: `reviewer-record-titles-corrected.json`.

**Accepted** rank38 `print-surface-chrome`: `css-print/dashboard` and
`css-print/overlay`. The initial implementation `0dd11dae` required corrections
`2d49f76b65a9f374dafc7fac13ead3527edd05f6` and
`015b34afe9a92494e80363b16b77fd23a48771a2`. Eight digital button-style anchors,
including Open on LeetCode, Back to Library and Edit metadata, are hidden in
print; dashboard reading content remains. The overlay remains hidden after the
entry CSS split. A 1,144-character fenced code line now has client/scroll width
1278/1278, `white-space: pre-wrap`, `overflow: visible`, and retains its final
`END-OF-LONG-LINE` sentinel. I rendered and visually inspected the corrected PDF:
the entire line wraps legibly, including that final sentinel. Evidence:
`reviewer-print-controls-corrected.json`, `reviewer-print-long-code-corrected.json`,
`reviewer-print-long-code-corrected.pdf`, and
`reviewer-print-long-code-corrected-page.png`.

The earlier T/D/popup report accepted 22 complete fixes /34 original rule/surface
pairs. With these two corrections, this independent wave accepts **24 complete
fixes /38 original pairs**, with previously identified partial portions of ranks
21 and80 kept separate. My authored Analytics/Notes work is not self-approved.
The original15 unverified audit rows remain separate from findings.

## QUALITY

Accepted. Loaded title ownership follows actual dialog headings and preserves
existing focus restoration. Print rules remain scoped to the dashboard/overlay,
hide digital controls and preserve text, including long fenced source. I found
no remaining objection for these two fixes at the reviewed tip.

Worker readiness was independently verified with a successful real
`app.getShellData` RPC and loaded Notes UI; four loaded editor routes also
required real data. Packaged Chrome was158.0.8127.88, disposable data only.

Exact commands run (all through `rtk proxy`; Node24.20.0 PATH):

- `GITHUB_SHA=7c7fbc0ebf20758d3c4c35c92134c0f79864eb87 npm run build` in the archived source.
- `PLAYWRIGHT_CORE=<checkout>/node_modules/playwright-core node test-results/frontend-remediation-2026-11-29/work/reviewer-record-titles-7c7fbc0e.mjs`.
- `PLAYWRIGHT_CORE=<checkout>/node_modules/playwright-core node test-results/frontend-remediation-2026-11-29/work/reviewer-print-code-edge-7c7fbc0e.mjs`.
- `PLAYWRIGHT_CORE=<checkout>/node_modules/playwright-core node test-results/frontend-remediation-2026-11-29/work/reviewer-print-controls-7c7fbc0e.mjs`.
- `pdftoppm -f 1 -singlefile -scale-to 1200 -png test-results/frontend-remediation-2026-11-29/evidence/reviewer-print-long-code-corrected.pdf test-results/frontend-remediation-2026-11-29/evidence/reviewer-print-long-code-corrected-page` followed by image inspection.

The build passed with large-chunk and Tailwind CSS sourcemap warnings recorded
in its output. Full-suite checks are coordinator-owned and were not repeated for
this bounded independent replay. Human installed-extension smoke, physical
printing and screen-reader review remain separate pending human evidence.
