# Tracks remediation source evidence

Implementer `/root/high_ui`. Fix IDs: `unbounded-track-preview`,
`track-group-tabs`, `track-draft-storage-errors`, `track-menu-layout-reads`,
`track-strip-reduced-motion`. `track-collection-list` and the cross-listed
table/search/disclosure work were implemented in the preceding Library phase.

Initial tests reproduced five original failures: 61 rows mounted instead of a
25-row page, unhandled storage write/read/accessor exceptions, and three
immediate layout measurements for three scroll events. Two further tests
reproduced three tabbable tabs instead of one and smooth scrolling despite
reduced-motion preference.

## Resulting behavior

- Open Track previews mount at most 25 rows per disclosed group. Closed group
  contents are unmounted. Named Previous/Next controls reach every row; ordered
  list start and item positions retain global numbering. Page changes focus the
  list and reveal its first row. A 61-row regression checks all three pages and
  the second group's mount/unmount cycle.
- Track groups use one roving Tab stop with wrapping Left/Right arrows,
  Home/End, `aria-selected`, unique reciprocal tab/panel relationships, and
  hidden inactive panels. Only the selected table mounts. Single-group tracks
  keep their existing layout without unnecessary tabs.
- Previously named generic Tracks containers now use meaningful group roles,
  or omit redundant labels already supplied by visible headings. Progress
  naming belongs to the group containing its counts and progress bar.
- Drafts handle storage getter, read, write, parse and removal failures. A
  maximum of 16 in-memory drafts preserves the current selection, with the
  existing one-hour validity. The form explains that an unavailable browser
  store requires keeping the tab open or reselecting after reload. Missing
  copies offer Return to Library. Cleanup failure neither rejects a successful
  track save nor resurrects its completed draft in the current realm.
- Group-menu width settles before intrinsic height measurement. Scroll/resize
  work is coalesced into animation frames; intrinsic height is cached during
  scrolling, listeners are passive, and pending work is cancelled on unmount.
  The existing modal-shrink geometry test waits for the frame and retains the
  original top/bottom bounds. A dedicated test checks coalescing and read counts.
- Explicit group-strip scrolling is instant under reduced motion and retains
  smooth behavior otherwise. Automatic selected-tab reveal remains `auto`.

## Commands

Use Node 24.20.0 with prefix
`rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin`.

```sh
node_modules/.bin/vitest run src/features/tracks/components src/features/tracks/utils/library-selection-track-draft.test.ts
# 9 maintained test files, 104 passing tests. Raw output: tracks-tests.log.

node_modules/.bin/eslint src/features/tracks/components src/features/tracks/utils/library-selection-track-draft.ts src/features/tracks/utils/library-selection-track-draft.test.ts
# Exit 0.
```

Touched files were formatted with the pinned Prettier. No install, build,
shared stylesheet, schema, runtime payload or sync changes were made here.

## Remaining proof and cross-listed criteria

Independent review must inspect the actual commit and repeat the relevant
packaged browser flows: large preview pagination and native disclosures,
keyboard tab/panel navigation, narrow menu resize/scroll, blocked storage, and
reduced-motion scrolling. Browser DOM/performance measurements, screen-reader
speech and human realtime smoke remain separate evidence.

`track-group-tabs` also owns the audit's `broken-html/dashboard` and
`w3c-compliant/dashboard` verdicts. Those baseline rows include Analytics chart
attributes and body-inserted styles as well as Tracks markup. The coordinator
was notified; the Analytics owner must triage those diagnostics and rerun the
local Nu validator on rendered Tracks, Tracks/Import and Analytics before all
four rule/surface pairs can be independently closed.
