# H2 source verification

Implementer: `/root/high_ui`. Fix IDs: `library-dialog-focus`,
`dashboard-dialog-reflow`, `track-form-layout-shift`.

The original audit artifacts were read without modification. The Library tests
first ran against the original components: all five failed for the expected
reasons (Tab left the modal, background inertness was absent, and a pending
all-disabled dialog had no focus target). After implementation all five passed.
An additional successful-delete test confirms the Library heading receives
focus when its deleted launch button no longer exists.

The shared hook keeps the original launcher across rerenders, contains forward
and backward Tab, redirects programmatic external focus, excludes hidden,
inert, disabled and closed-disclosure contents, restores previous inert state
and body overflow, and preserves pending Escape guards. Library dialogs,
RouteModal, and backup confirmation share those mechanics. RouteModal and backup
confirmation now scroll their entire dialog inside a dynamic viewport bound;
Track actions are in normal flow, and pending Track forms reserve viewport
height instead of centering a tiny loading message.

## Commands run

All commands used Node 24.20.0 through
`rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin`.

```sh
node_modules/.bin/vitest run src/features/problems/components/library/problem-dialog-focus.test.tsx
# Before implementation: 5 failed; after implementation: 5 passed.

node_modules/.bin/vitest run src/components/ui/use-modal-focus.test.tsx src/features/problems/components/library/problem-dialog-focus.test.tsx src/features/problems/components/library/problem-library-screen.test.tsx src/app/dashboard/layout/route-modal.test.tsx src/features/tracks/components/track-form.test.tsx src/features/backup/components/backup-confirmation-dialog.test.tsx src/features/backup/components/data-management-screen.test.tsx
# 7 files passed, 96 tests passed.

node_modules/.bin/eslint src/components/ui/use-modal-focus.ts src/components/ui/use-modal-focus.test.tsx src/features/problems/components/library/problem-bulk-metadata-dialog.tsx src/features/problems/components/library/problem-confirmation-dialog.tsx src/features/problems/components/library/problem-dialog-focus.test.tsx src/app/dashboard/layout/route-modal.tsx src/app/dashboard/layout/route-modal.test.tsx src/features/tracks/components/track-form.tsx src/features/backup/components/backup-restore-panel.tsx src/features/backup/components/backup-confirmation-dialog.test.tsx
# Exit 0.

node_modules/.bin/prettier --write src/components/ui/use-modal-focus.ts src/components/ui/use-modal-focus.test.tsx src/features/problems/components/library/problem-bulk-metadata-dialog.tsx src/features/problems/components/library/problem-confirmation-dialog.tsx src/features/problems/components/library/problem-dialog-focus.test.tsx src/app/dashboard/layout/route-modal.tsx src/app/dashboard/layout/route-modal.test.tsx src/features/tracks/components/track-form.tsx src/features/backup/components/backup-restore-panel.tsx src/features/backup/components/backup-confirmation-dialog.test.tsx
```

## Remaining verification

This source evidence does not certify zoom geometry or layout stability. The
coordinator must build the packaged extension, verify Track create/edit at
320 × 200 CSS pixels by both keyboard and pointer, reach every backup
confirmation action, check Library focus cycles/Escape/return behavior, and
record cold-create/edit CLS under 0.1. Independent review must inspect the
actual implementation commit. Human happy-path and edge-case realtime smoke
with screenshots or recording remains a separate PR review/merge gate.
