# Independent review wave 2

Reviewer: `/root/audit_plan_review`. The reviewer implemented none of these fixes.

Original evidence and criteria came from the immutable `cd12f10f` audit. Browser
verification used the exact `afb1176f8a45f04986474e02919541ee3f7b2510` archive,
built by the coordinator with Node 24.20.0 and locked dependencies, at
`work/review-afb1176-source/dist/chrome-mv3`. The reviewer-specific harness loads
that immutable package; it does not use the coordinator's mutable `dist`.

## Spec compliance

- **Pass — overlay-short-viewport**, corrected in
  `a7b25618f7b7baff560d5af9c67f25d88f3d72a1` following
  `de659419ec1334f199b5ea29d6ac334a62cebd16`.
  `zoom-reflow/overlay`: actual 4x browser zoom produces 320 x 200 CSS pixels.
  Both Solve actions are pointer-hittable and the final action is reachable by
  Tab. The prior review's short-mode tab-retention regression is fixed:
  Solve outer offset 150 -> AI offset 0 -> Solve offset 150.
- **Pass — dashboard-dialog-reflow** at
  `229fce454efb07f5d11f9045ae29340331c86a67`.
  `focus-not-obscured/dashboard`, `zoom-reflow/dashboard`: both cold create and
  edit Track dialogs expose Title and CANCEL at actual 320 x 200. Clear local
  data confirmation exposes Cancel, Export backup first and Clear local data
  to pointer and keyboard. Tab/Shift+Tab stays in the confirmation, and Escape
  restores the launcher. No active archive reset was performed for this check.
- **Pass — track-form-layout-shift** at the same `229fce45` commit.
  `cumulative-layout-shift/dashboard`: cold create CLS was approximately 0.00850
  and cold edit was 0 in this run, both below 0.1, versus the audit's 0.16375
  centered-shell shift. Values are local disposable-package measurements.
- **Partial — library-dialog-focus** at
  `f176621973a4b6f5299b21fff41e71fe034080bf`.
  Pairs: `focus-not-obscured/dashboard`, `focus-order/dashboard`,
  `interstitials/dashboard`, `modal-accessibility/dashboard`.
  Both bulk and delete dialogs contain repeated keyboard cycles, inert the pager
  and background, and restore their launchers after settled Escape and Cancel.
  Successful delete uses a logical Library heading fallback. Successful bulk
  metadata update clears selection and removes its launcher, leaving focus on
  BODY; correction and independent re-review are required. The cross-listed
  `focus-not-obscured/dashboard` verdict also depends on the combobox and
  dashboard-reflow fixes; one root-cause approval is not whole-verdict closure.
- **Pass — gist-visibility-before-write** at
  `afb1176f8a45f04986474e02919541ee3f7b2510`.
  `data-minimisation/dashboard`: source verifies strict private visibility and
  identity at the service boundary and again in the HTTP update adapter. New
  destination creation sends a fixed non-archive placeholder. Existing
  destination connection sends no archive; first transfer requires explicit
  destination-bound confirmation. Automatic, public/unknown, changed-identity,
  dirty-local and remote-overwrite cases are covered by defensive synthetic
  tests. In the package, a stubbed GitHub client produced only five synthetic
  GETs, no writes: private connection, first-upload disclosure/cancel, later
  public and missing visibility blocks all passed. The existing excess-shell-data
  root cause for the same verdict remains separate.
- **Pass — outdated-runtime-dependencies** and **duplicate-radix-slot** at
  `83b4cc9e021a775474a77f73192504309f649996`.
  Pairs: `dependency-audit`, `js-libraries` and `duplicate-js`, each across
  dashboard/overlay/popup. The exact lockfile's production audit reports zero
  vulnerabilities at every severity. One installed/locked Slot 1.5.0 is deduped
  through Tooltip and Primitive. Version 1.5.0 no longer uses the named
  `SlotClone` factory: one equivalent `radix.slottable` symbol/factory-error
  marker occurs in the shared chunk, and one in the overlay content bundle.
  There is no second copy in the dashboard or popup chunk graph. The scheduled
  full-lockfile scan is present with pinned actions and the project toolchain.

## Implementation quality

Approved: corrected short overlay, dashboard dialog reflow, Track CLS, Gist
privacy/first consent, audited production dependency patches and Slot deduplication.

Library modal quality remains blocked by successful bulk update dropping focus
to BODY at `problem-bulk-metadata-dialog.tsx`'s `useModalFocus` call. The launcher
is removed by `onClearSelection`, but that call supplies no fallback focus.
Use a meaningful current Library target and re-test the real owning screen.

Rapid Escape while the launcher tooltip is exiting can dismiss that tooltip
first; after 500ms both modal types close and restore correctly. This timing
observation was separated from the reproduced bulk-success blocker.

The Gist fix preserves background-only stored-token access, Zod request parsing,
sender policy and existing overwrite guards. Only a synthetic disposable token
was entered, after the worker's GitHub fetch path was replaced. The browser
reviewer blocks every non-GET GitHub request and never confirms archive upload.
No Chrome grants or external services were added by these fixes.

## Commands, results and limitations

All commands used Node 24.20.0 through this prefix:

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin
```

- `npm run test -- src/components/ui/use-modal-focus.test.tsx src/features/problems/components/library/problem-dialog-focus.test.tsx src/app/dashboard/layout/route-modal.test.tsx src/features/backup/components/backup-confirmation-dialog.test.tsx src/features/overlay-session/components/modes/expanded/expanded-overlay.test.tsx`
  passed 32 tests in five files before the later bulk-fallback correction.
- `npm run test -- src/features/sync/server/sync-service.test.ts src/features/sync/api/sync-contracts.test.ts src/features/sync/components/github-sync-panel.test.tsx src/features/sync/components/github-sync-connection-dialog.test.tsx src/features/sync/components/dashboard-sync-actions.test.tsx src/lib/github/api/github-client.test.ts src/lib/leetcode/content/problem-content-reader.test.ts`
  from the frozen source passed 114 tests in six files; the service suite could
  not load its WASM because Vite rejected the symlinked parent `node_modules`
  path. This was a frozen-test harness filesystem issue, not a passing suite.
- `npm run test -- src/features/sync/server/sync-service.test.ts` from the root
  checkout after excluding archived `test-results` suites passed 81 tests in one
  file. Its service/test source had no changes from the reviewed SHA. An earlier
  substring-filter run selected the archive as well and duplicated those 81
  tests; duplicate results are not counted as additional coverage.
- `npm audit --omit=dev --json` from the frozen source returned exit 0, zero
  production advisories. `npm ls @radix-ui/react-slot --all` showed one deduped
  Slot 1.5.0. See `reviewer-dependencies.json` for artifact/lock markers.
- `node test-results/frontend-remediation-2026-11-29/work/reviewer-wave2-browser.mjs`
  passed 17 checks and reproduced the single bulk-success focus objection.
- `node test-results/frontend-remediation-2026-11-29/work/reviewer-library-diag-settled.mjs`
  independently reproduced that objection and confirmed settled Escape behavior.
- `node test-results/frontend-remediation-2026-11-29/work/reviewer-gist-browser.mjs`
  passed five synthetic-network package checks with zero errors.

Results: `reviewer-wave2-browser.json`, `reviewer-library-diag-settled.json`,
`reviewer-gist-browser.json`, `reviewer-dependencies.json` and adjacent reviewer
screenshots. The first wave2 run was aborted when a coordinator rebuild began;
it is preserved separately and is not used as completion proof.

Full build/lint/check/zip/store and hosted workflow execution were left to the
coordinator to avoid shared mutations. Production advisory status is established;
separate development advisories and final full-lockfile status still need final
integration accounting. LeetCode was a synthetic host and no real AI provider was
called. None of this is the required human smoke or screen-reader speech proof.
