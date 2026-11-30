# Library and form remediation

Implementer `/root/high_ui`. Fix IDs: `problem-editor-combobox`,
`library-result-announcement`, `problem-editor-validation`,
`dashboard-aria-targets`, `dashboard-table-names`,
`library-filter-on-every-keystroke`, `library-search-landmark`,
`table-pagination-semantics`, `track-collection-list`.

The first regression run failed nine tests for the expected original defects
while 128 existing tests passed. Two additional create/edit Track-group
disclosure tests failed against stale `aria-controls` references before that
fix. After excluding frozen review snapshots from discovery, final focused
verification passed 137 maintained tests across seven test files;
see [raw output](./library-forms-tests.log).

## Behavior and cross-listed surfaces

- Problem labels now expose a real combobox/listbox relationship, omit references
  while the popup is unmounted, keep options out of the Tab sequence, and close
  on Tab, focus exit and Escape. Pointer option selection retains input focus.
- Problem validation focuses the first invalid input and removes corrected
  errors and stale descriptions without waiting for another submit.
- Library input updates immediately; the row filter applies after 150 ms of
  settled input. Facet filter memoization excludes typing-only changes so the
  expensive filtered row model remains unchanged during the burst. A persistent,
  polite atomic region announces debounced singular/plural/zero result counts.
- Named search landmarks cover Library and Track form search. Named captions
  cover Library and Track group tables; the active Track caller includes its
  track/group name. Shared pagination exposes a named navigation landmark and
  announces its visible range on change.
- Reference checks cover open/closed label inputs, Library filter disclosures,
  Track form groups, All tracks, and Track previews. Every emitted reference
  points to an existing unique ID. Track articles are wrapped by real list items
  in a named collection list.

## Exact focused commands

Prefix each command with
`rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin`.

```sh
node_modules/.bin/vitest run src/features/problems/components/form/problem-label-input.test.tsx src/features/problems/components/form/problem-form.test.tsx src/features/problems/components/library/problem-library-screen.test.tsx src/features/problems/components/library/use-problem-library-table.test.tsx src/features/tracks/components/track-problem-table.test.tsx src/features/tracks/components/track-form.test.tsx src/features/tracks/components/tracks-screen.test.tsx
node_modules/.bin/vitest run src/features/tracks/components/track-form.test.tsx -t 'allows every group to collapse'
node_modules/.bin/eslint src/components/ui/table-pagination.tsx src/features/problems/components/form src/features/problems/components/library src/features/tracks/components/active-track-workspace.tsx src/features/tracks/components/other-tracks-accordion.tsx src/features/tracks/components/track-problem-table.tsx src/features/tracks/components/track-problem-table.test.tsx src/features/tracks/components/track-form.tsx src/features/tracks/components/track-form.test.tsx src/features/tracks/components/tracks-screen.test.tsx
```

Focused ESLint exited 0 after correcting timer test callbacks to return void.
Touched files were formatted with the pinned Prettier. Packaged narrow/zoom
combobox visibility, large-catalog interaction timing, browser accessibility
tree and announcement behavior remain for independent browser verification.
Screen-reader speech and human realtime smoke remain separate requirements.
