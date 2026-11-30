# Remaining overlay source verification

Implementer `/root/high_ui`. Scope: ranks 20, 25, 35, 36, 46, 48, 49, 59, 74,
78, 88 and 98. The accepted bounded plan is [overlay-plan.md](./overlay-plan.md).

## Implemented source behavior

| Fix ID                           | Implementation and focused proof                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `overlay-collapsed-sizing`       | The collapsed row wraps, grows vertically and reserves a timer width in font-relative units. Root owns the required scalable surface height/width, short-viewport scrolling and minimum 44px targets in shared CSS.                                                                                                                                                                                                                                                                                     |
| `overlay-heading-outline`        | The expanded complementary panel is named by its H2 problem heading, beneath the host H1. Solve/AI/Notes use H3 headings; Solve sections and hints nest consistently. Three tab-state tests check the owned outline and named relationship.                                                                                                                                                                                                                                                             |
| `overlay-dock-position`          | Named Move dock up/down controls work by click, Enter or Space through native buttons, retain focus and announce the resulting position. Unit tests confirm no restore action occurs during positioning. Root owns the three-button stack's short-viewport CSS bound.                                                                                                                                                                                                                                   |
| `overlay-obscures-host-focus`    | A focus/scroll/resize observer temporarily makes the overlay invisible and inert only when it completely covers the focused host control, preserving host keyboard focus. Moving to an uncovered or partly covered control restores the overlay. Tests retain all initial-injection and six mode-transition focus assertions and check no review/provider or dock command is called.                                                                                                                    |
| `overlay-language`               | The extension-owned frame explicitly declares English and LTR chrome. Dynamic problem titles use bidi isolation. The frame's language/direction is checked in the component test.                                                                                                                                                                                                                                                                                                                       |
| `overlay-rating-contrast`        | Secondary rating meaning/date text uses full opacity and inherited semantic foreground, removing the failing opacity reductions. Rendered light/dark, selected/hover contrast remains a browser measurement.                                                                                                                                                                                                                                                                                            |
| `overlay-rating-layout`          | Rating labels, meanings and dates wrap instead of truncating. The rail defaults to two columns; root owns the container query restoring four columns when the panel is wide enough. A 40% text-expansion fixture remains required browser proof.                                                                                                                                                                                                                                                        |
| `descriptive-link-names`         | Up-next Open includes the destination title in its accessible name. The actual destination URL and same-tab behavior remain tested. Root owns the matching dashboard edit callers and cross-listed pairs.                                                                                                                                                                                                                                                                                               |
| `dock-drag-pointer-work`         | A gesture reads bounds once, keeps pointer changes in refs and publishes one React transform update per animation frame. Resize refreshes the cached bound. The regression reproduces three old geometry reads, then verifies one gesture read, one pending frame, deferred final offset and drag-click suppression.                                                                                                                                                                                    |
| `overlay-timer-semantics`        | Both timers expose a legal named `timer` role with live announcements off; timestamps and elapsed text remain unchanged.                                                                                                                                                                                                                                                                                                                                                                                |
| `overlay-rating-accessible-name` | Names are derived from visible rating, meaning and short-date elements through `aria-labelledby`. Full date explanations use `aria-describedby`. The original regression failed because the visible past short date was absent from the name; the corrected test verifies name and description separately.                                                                                                                                                                                              |
| `unbounded-capture-caches`       | All four caches have entry and conservative serialized-byte limits with recent-use ordering. Metadata is capped at 64 entries/512 KiB; content at 16/4 MiB; ID and attempt results at 32/4 MiB each. Oversized entries are returned without retention. Tests cover each count cap, oversized bodies, combined-body byte pressure, refresh/identity safety and consumer alias release with pinned-ID recovery. Root's trusted-handler owner integrates release only after saved archive acknowledgement. |

The first focused overlay run reproduced five language/timer/heading failures;
a separate estimate test reproduced the name mismatch. The first dock run
reproduced absent position controls and three geometry reads per pointer burst.
The first cache run reproduced four missing count/byte bounds. Existing behavior
tests were retained; heading-name queries were updated for the new named H2.

## Commands run

Prefix all commands with
`rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin`.

```sh
node_modules/.bin/vitest run src/features/overlay-session src/features/leetcode-capture/server
# 21 maintained files, 344 passing tests; raw output: overlay-tests.log.

node_modules/.bin/eslint src/features/overlay-session/components src/features/overlay-session/hooks/use-host-focus-reveal.ts src/features/leetcode-capture/server/leetcode-capture-service.ts src/features/leetcode-capture/server/leetcode-capture-service.cache.test.ts
# Exit 0 after correcting ref/state separation in the dock hook and consumer.

node_modules/.bin/tsc --noEmit -p tsconfig.json
# Exit 0 on the current shared checkout.
```

Touched files were formatted using pinned Prettier. No build, install, Git,
shared-style, permission, schema or runtime-contract mutation was performed by
this implementer. The coordinator serializes those operations.

## Required independent and browser evidence

This source run is not rendered geometry or contrast certification. Root must
apply the accepted shared CSS and dashboard/handler caller patches, then collect
packaged evidence for narrow/enlarged collapsed controls, all dock actions,
drag/resize bounds, host-focus reveal, Solve/AI/Notes headings and timer markup,
light/dark rating contrast and 40% expansion at 320px. Keep the source and caller
commits together in each relevant ledger row.

The host-focus component test uses synthetic geometry. A packaged synthetic
LeetCode host can verify owned rendering and input behavior; it cannot establish
signed-in live-host integration. The anonymous live host's baseline 403 and the
15 original unverified audit pairs remain separate from finding completion.
Screen-reader speech and human realtime happy-path/edge-case smoke with visual
proof remain independent PR-review/merge gates.
