# Dashboard enlarged-text phase handoff

Fix ID: `compact-small-type` (55), dashboard pair only. Independent design
acceptance: `gist_privacy`; final independent implementation review remains
theirs. Proposed focused commit: `fix(ui): reflow dashboard controls for enlarged text`.

Frozen production paths:

- `src/app/dashboard/dashboard-shell.tsx`
- `src/app/dashboard/navigation/dashboard-nav.tsx`
- `src/features/tracks/components/other-tracks-accordion.tsx`
- `src/features/settings/components/settings-row.tsx`
- `src/features/settings/components/settings-controls.tsx`
- `src/features/settings/components/settings-save-bar.tsx`
- `src/features/settings/components/settings-screen.tsx`
- `src/features/settings/components/sections/reminders-section.tsx`
- `src/features/settings/components/sections/advanced-review-section.tsx`

Focused tests: `src/features/settings/components/settings-row.test.tsx` and
one updated owned-reading expectation in `settings-screen.test.tsx`.
Accepted phase document:
`docs/superpowers/plans/2026-11-29-dashboard-large-text-reflow.md`.

Red evidence is the independent d982dc39 dashboard font32 inventory. The new
help tests fail on the previous implementation and pass with this change.
The final five-file focused suite contains 28 tests. Exact command:

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx vitest run src/features/settings/components/settings-row.test.tsx src/features/settings/components/settings-screen.test.tsx src/features/settings/components/settings-controls.test.tsx src/features/settings/components/sections/reminders-section.test.tsx src/features/tracks/components/track-actions.test.tsx --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/reviews/notes-analytics-high-ui/d982dc39/dashboard55-focused-tests-owned-final.json
```

Evidence is under `reviews/notes-analytics-high-ui/d982dc39/`:
`dashboard55-help-red.json`, `dashboard55-focused-tests-owned-final.json`,
`dashboard55-layout-probe.json`, `dashboard55-native-time.json`, screenshots,
and final type/ESLint logs. The browser probes apply transient accepted
layout styles to immutable d982dc39; they do not claim that package contains
the source correction or establish independent approval. The locale probe
sets browser contexts to en-US and de-DE; this macOS Chrome keeps the native
time editor's h:mm a format in both contexts, which is recorded explicitly.

The initial strict type/lint run found only syntax in the new test
(`exact` is unsupported by Testing Library's ByRoleOptions, and fake-timer
callbacks returned VitestUtils). Those were corrected before final checks.
Original logs remain alongside final results.

Initial 26-test phase checks passed; after independent interaction objections,
the final checks cover five files / 28 focused tests, whole-tree
`rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx tsc --noEmit`,
focused ESLint over the nine production paths and new test,
and Prettier check over those ten paths. Logs are
`dashboard55-types-owned-final.log`, `dashboard55-eslint-owned-final.log`, and
`dashboard55-format-final.log` (all exit 0). The standalone plan was formatted
with `rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx prettier --write --ignore-path /dev/null docs/superpowers/plans/2026-11-29-dashboard-large-text-reflow.md`.

The agent did not run `npm run check`, `npm run test:unit:coverage`,
`npm run test:e2e`, `npm run build`, or store package validation here because
root serializes the final matrix and combined package after this freeze.
Human smoke remains outstanding: font32 at 320/390, keyboard and pointer
navigation, Track New/Import/disclosure, Settings native time/picker and
numeric/range edits with Save/Discard/Reset, long help scroll/paused deadline,
Close/Escape return, and outside-focus dismissal. Attach human screenshots or
a recording; agent evidence does not satisfy that separate gate.

Final independent refinements before commit: DashboardNav explicitly reveals
each focused target with nearest scrolling. The help dialog receives focus on
explicit open; its whole trigger/dialog owner pauses the idle deadline during
focus/hover, including Close/reopen. The closing panel is inert and its Close
button leaves the tab order immediately. The new focused tests cover these
ownership and dismissal cases. A preliminary JSDOM run did not honor inert
for sequential Tab by itself; the explicit inactive Close tab index now
enforces the intended behavior in both the DOM contract and that test.
