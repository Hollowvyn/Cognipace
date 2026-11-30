# Front-End Checklist remediation design and implementation plan

**Goal:** resolve all 98 shared fixes and 217 distinct findings from the
`cd12f10feb692980a503f7b8d5aa3fc5a0a2e2a3` audit, with focused Conventional
Commits, independent confirmation, packaged-browser evidence, and one draft PR
when human smoke is the only remaining review gate.

**Authorization:** the user explicitly directed implementation of the audit's
recommended remedies, independent subagent review, branch push and PR creation.
This is the approved remediation scope, not permission for new product scope.
Existing human authorization is retained; independent acceptance below is not
described as human testing or human design approval.

**Architecture:** retain `entrypoints -> app -> features -> platform/lib/components`.
Correct each behavior in its existing owner; use a small generic modal-focus
helper for shared accessibility mechanics. Keep runtime validation, background
secret ownership, durable archive replacement and existing sync guards intact.
No new Chrome grants, external destinations, accounts or hosted services.

**Tech stack:** WXT/MV3, React, TypeScript, TanStack, SQLite/Drizzle and Vitest.
Use Node 24.20.0 and npm 11.19.0 throughout.

## Evidence and accounting

Original audit files under `test-results/frontend-audit-cd12f10f` are immutable.
New output goes under `test-results/frontend-remediation-2026-11-29`.
The external `remediation-ledger.csv` is the working verification ledger; a
portable copy and final review evidence accompany the PR handoff. Its 98 rows
link to 220 fix/finding relationships. Parse `related_fix_ids` with `|`: the
three additional links are root causes of existing verdicts, not new findings.
The 15 baseline unverified pairs remain separately accounted for.

The initial clean checkout and fetched `origin/main` both equal the audit SHA.
The dedicated branch is `codex/frontend-audit-remediation`. Recheck upstream
before final integration and verify any intervening fix at its actual SHA.

## Design choices

1. Prefer targeted corrections following the recorded audit remedies. A broad
   component rewrite would enlarge regression risk; treating failures as mere
   documentation would leave the observed user harm in place.
2. Preserve Gist visibility as a strict verified value. Reject public or unknown
   destinations before every write. Existing-Gist connection performs no upload;
   new Gist creation sends only an empty placeholder until privacy is verified.
   The first archive transfer requires explicit user confirmation. Preserve
   dirty-local and changed-remote safeguards and report verification limits.
3. Contain modal focus and inert the background, restore launchers, and scroll
   the whole short dialog. Give the short overlay one reachable action-inclusive
   scroller. Transfer focus to a corresponding control after mode transitions;
   do not steal focus at initial page injection. Use system-color forced-colors
   focus outlines.
4. Separate recoverable active-data reset from explicit confirmed installation
   erasure. Test erasure and security with disposable synthetic data. Minimise
   runtime read models and allowlist user-facing RPC errors without leaking
   bodies, credentials or provider diagnostics.
5. Defer route/panel/chart work and give each surface only its required CSS.
   Bound previews, parsing and caches while preserving all reachable content and
   Markdown semantics. Add executable byte, interaction, accessibility, visual,
   coverage and mutation gates rather than reports that cannot fail.
6. Keep the compact visual identity while correcting text growth, directions,
   semantic structure, locale formatting and complete message/plural handling.
   Validate light/dark contrast, short/narrow viewports and keyboard behavior.

## Commit-sized phases and file ownership

Each line is an execution phase; split independent root causes into focused
commits. Fix ranks refer to the immutable prioritized CSV and exact IDs in the
ledger. No shared index, lockfile, build or file mutation runs concurrently.

- [ ] H1: rank 1, Gist visibility and first upload. Own `src/lib/github/api` and
  `src/features/sync` contracts/service/UI/tests. Synthetic private/public/missing
  visibility, create/connect, changed destination, explicit first upload and
  existing overwrite guards must pass before privacy closure.
- [ ] H2: ranks 2, 3, 15, Library and dashboard dialogs. Own generic modal focus,
  Library bulk/delete, RouteModal, Track form and backup confirmation. Verify
  Tab/Shift-Tab, Escape, confirm/cancel return focus, pending guards, inert
  background, cold form stability and all actions at 320 x 200 CSS pixels.
- [ ] H3/H4: ranks 4, 5, 6, overlay action scrolling/mode focus and shared forced
  colors. Own overlay shell, expanded frame and shared surface/base styles.
  Verify all mode transitions without provider/review side effects, short Solve
  footer access, and visible system outlines on all three surfaces.
- [ ] Privacy/runtime: ranks 7, 28, 41, 62, 63, 69, 75, 91, 93. Own backup/runtime/
  settings/secrets/reminders and matching docs after H1/H2. Verify reset versus
  confirmed full erasure, policy discovery, one chooser tab stop, minimal
  payloads, safe error envelopes, jitless startup, CSP, visible icon pixels and
  entered-key visibility without reading stored secrets.
- [ ] Dependencies/artifacts: ranks 8, 54, 61, 64, 67, 76, 77. Own package/lock,
  WXT/build scripts, HTML and release workflow. Update advisories, unify Slot,
  remove debug logging, keep hidden maps in SHA-keyed private artifacts outside
  public ZIP, minify the OPFS helper, and verify fallback and generated head order.
- [ ] Popup: ranks 9, 12, 27, 30, 34, 37, 50, 70, 79, 90. Own popup and app-shell
  popup controller/domain. Verify retry versus successful empty state, enlarged
  text, contraction from 360px, focus retention, shuffle announcements, accessible
  progress/heading/brand and compact target sizes. Coordinate dashboard pairs.
- [ ] Library/forms: ranks 10, 45, 51, 58, 72, 86, 87, 94. Own problem forms,
  Library and pagination. Verify combobox dismissal/relationships, first invalid
  focus, debounced results announcement/filtering, valid ARIA targets, table names,
  search landmarks and named pagination with announced position.
- [ ] Analytics: ranks 11, 33, 39, 80, 82, 92. Own Analytics charts/components/CSS.
  Verify growing summary cards, deferred offscreen charts, ordinary wheel/pinch,
  keyboard/single-click pan controls with announcements, readable instructions
  and fixed styling in CSS. Coordinate popup part of inline-style fix.
- [ ] Startup: ranks 13, 14, 22, 26. Own route imports, entrypoint styles, lazy
  expanded panels and package budgets after high UI work. Measure Overview,
  collapsed overlay and actual toolbar initial graphs and bounded interactions.
- [ ] Tracks: ranks 16, 21, 40, 95, 96, 97. Own Track preview/group tabs/draft
  utilities/collection/menu/strip. Page rows, mount disclosed contents, preserve
  keyboard list position, catch all storage failures, batch reads/writes and
  respect reduced motion. Rank 15 stays with H2; coordinate Library draft caller.
- [ ] Notes: ranks 17, 24, 85. Own Markdown preview and tests. Use bounded yielding
  parsing/rendering with pending state, preserving document-wide Markdown
  references; name empty anchors and identify insecure HTTP destinations.
- [ ] Test/tooling: ranks 18, 19, 43, 47, 56, 57, 65, 68. Own CI/config/scripts
  and targeted test corrections. Run packaged axe/e2e including native toolbar,
  practice persistence and recoverable per-surface errors; prove gates detect
  deliberate violations/mutations and version deterministic visual baselines.
- [ ] Overlay remaining: ranks 20, 25, 35, 36, 46, 48, 49, 59, 74, 78, 88, 98.
  Own overlay/capture components/hooks after H3. Verify text growth, headings,
  named keyboard dock position, host focus reveal, language, rating contrast/
  names/layout, timer semantics, drag batching and bounded caches. Distinguish
  fixture host evidence from signed-in live integration.
- [ ] Locale/design: ranks 23, 29, 53, 55, 60, 66, 73, 81. Own consumed locale/
  message helpers and shared CSS, with coordinated consumer edits after feature
  groups. Verify browser locale fallback, plural 0/1/2, dynamic text direction,
  reading-size/spacing, logical directions, perceptual ramps and merged padding.
- [ ] Dashboard/settings: ranks 31, 32, 38, 42, 44, 52, 71, 83, 84, 89. Own
  dashboard shell/route metadata/entry head/Overview/settings controls. Verify
  route titles/heading focus with modal restoration, print output, input contrast,
  Escape tooltip, favicon, type imports, reduced-motion transitions and long titles.

## Implementation and independent confirmation

For each phase: reproduce from the original evidence and actual corpus criteria,
write meaningful regression tests first for behavior, apply the smallest remedy,
run focused tests, inspect the diff, format touched files and create a focused
Conventional Commit. Styling and artifact changes use rendered/build evidence.
Update ledger implementation SHA immediately, leaving status unverified until a
different agent checks baseline, exact criterion, all surface pairs and resulting
commit. Reviewers are read-only and report objections, reproduction commands,
actual reviewed SHA and evidence. Resolve objections and re-review the new SHA.
The coordinator owns Git commits, shared config and the ledger to prevent races.

Independent final reconciliation compares all 98 IDs and 217 distinct findings
with commit history, 220 links, per-fix evidence and branch tip. A general green
suite is not finding confirmation. Do not silently close missing rendered proof.

## Validation and PR gate

Run focused Vitest paths and relevant packaged browser flows per commit. At the
integrated tip run `npm run db:check`, `npm run lint`, `npm run check`,
`npm run format`, `npm run build`, `npm run zip`, `npm run store:check`, the
production dependency audit, and new CSS/coverage/budget/mutation/browser gates.
Run default and Drive-enabled manifest checks for grant-affecting changes.
Record exact commands, versions, results and skipped commands with reasons.
`npm run db:generate` is skipped unless schema changes require new migrations.

Re-run native toolbar states, overlay Solve/AI/Notes and collapse/dock/restore,
dashboard dialogs, 400% zoom, enlarged fonts, keyboard and forced-colors checks
against the production package using disposable data. Try the live host; label
403 challenge and synthetic fixture evidence accurately. No live provider or
user-private data is needed for defensive privacy/security confirmation.

Human installed-extension happy-path and edge-case smoke plus screenshots or
recordings remain required before review/merge. Agent browser proof cannot
satisfy that gate. Prepare an exact surface/security/privacy checklist and leave
the requested single PR as draft when this is the only outstanding gate. Push
only the remediation branch; do not merge, deploy or publish a Store release.

## Corrective build phase for ranks14/22

The independent7c7fbc0e package review found that WXT inlined the source lazy
expanded-overlay import and its CSS into the initial content IIFE. The
coordinator accepted a production-only typed Vite override with one shared ESM
overlay graph and a classic fixed-path bootstrap, bounded to existing LeetCode
resource scopes. Follow the [concrete design and phase plan](2026-11-29-overlay-module-bundling.md);
independent design acceptance precedes production edits. Deferred execution alone
does not close these findings. A different reviewer must confirm emitted bytes,
browser requests, focus/recovery and every affected rule/surface pair.
