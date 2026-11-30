# Independent review of initial overlay and forced-colors fixes

Reviewer: `/root/audit_plan_review`, independent of the root implementer.

Reviewed original `cd12f10f` audit criteria/evidence and these implementation commits:

- `overlay-mode-focus`: `046b412d75abc35db30b4781001010cf4bdd9e1f`
- `overlay-short-viewport`: `de659419ec1334f199b5ea29d6ac334a62cebd16`
- `forced-colors-focus`: `b6f5d8f454ddfc383ef78e626ac9032c4971cb39`

The reviewed source/test/CSS files had no working-tree differences from
`b6f5d8f454ddfc383ef78e626ac9032c4971cb39` when independently checked.
The root's packaged build was used without rebuilding or modifying it.

## Spec compliance

**Passed the requested remedies on all affected rule/surface pairs.**

- `overlay-mode-focus`: `focus-management/overlay`, `focus-order/overlay`.
  The production package retained focus in five directly UI-triggerable mode
  transitions (collapsed/expanded, collapse, dock from either mode, restore to
  collapsed), with the expected corresponding control. Initial injection kept
  the pre-focused synthetic host button focused. All six state transitions,
  including docked-to-expanded used by asynchronous results, independently passed
  in the focused unit suite. No provider/review call was introduced by the effect.
- `overlay-short-viewport`: `zoom-reflow/overlay`. Actual Chrome page zoom of
  approximately 4 produced a 320 x 200 CSS-pixel viewport. Submit and I Couldn't
  Finish were pointer-hittable within that viewport; Tab from Submit reached the
  final action on screen. Keyboard activation saved a disposable failed review
  and exposed a reachable Restart control. This fixes the original bottom-269px
  unreachable action reproduced by the audit.
- `forced-colors-focus`: `focus-styles/dashboard`, `focus-styles/overlay`,
  `focus-styles/popup`. Forced-colors media was confirmed active. Dashboard home
  at 1280px and 390px, overlay tabs/actions at desktop and narrow size, and five
  keyboard-focused buttons in the native Chrome toolbar popup showed solid 2px
  system-color outlines with box-shadow suppressed. Screenshots were visually
  inspected. The popup was opened using `chrome.action.openPopup`, not as a tab.

## Implementation quality

**Mode-focus and forced-colors fixes pass. Short-viewport fix requires correction.**

P2 regression at `src/styles/surfaces.css:100`: moving scrolling to the outer
expanded aside below 36rem bypasses `ExpandedOverlay`'s existing per-tab scroll
tracking. The current architecture/design contract requires ordinary tab switches
to retain each panel's scroll position. Independently reproduced at 1280 x 500:
Solve's outer scroll was 150px with an inner scroll of zero; after AI and back to
Solve, outer and inner scroll were both zero. The body no longer has an internal
scroll range in that mode. Preserve tab-specific outer offsets or retain another
action-inclusive scroller that preserves the documented behavior, then re-review.

This objection does not negate the demonstrated original high-zoom remedy; it
prevents quality approval of a regression introduced by that remedy.

## Evidence and exact commands

- `rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin npm run test -- src/features/overlay-session/components/overlay-shell.test.tsx`
  passed: 23 tests, one file, Vitest 4.1.6, Node 24.20.0.
- `rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin node test-results/frontend-remediation-2026-11-29/work/reviewer-high.mjs`
  passed 25 packaged-browser checks, zero errors. Results:
  `reviewer-high-browser.json`; images `reviewer-overlay-400-solve.png`,
  `reviewer-overlay-forced-colors.png`, `reviewer-overlay-forced-colors-390.png`,
  `reviewer-dashboard-forced-colors.png`, `reviewer-dashboard-forced-colors-390.png`,
  `reviewer-popup-forced-colors.png`.
- `rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin node test-results/frontend-remediation-2026-11-29/work/reviewer-short-scroll.mjs`
  reproduced scroll-retention regression. Results: `reviewer-short-scroll.json`,
  `reviewer-short-tab-return.png`.
- `rtk proxy git diff b6f5d8f454ddfc383ef78e626ac9032c4971cb39 -- src/features/overlay-session/components/overlay-shell.tsx src/features/overlay-session/components/overlay-shell.test.tsx src/styles/base.css src/styles/surfaces.css`
  returned no differences.

Browser: Chrome 158.0.8127.88. All profiles and study data were disposable;
LeetCode response was synthetic. This review does not claim live editor/provider
integration, screen-reader speech or the required human smoke. Full matrix/build
commands were left to the coordinating root to avoid shared build mutations.
