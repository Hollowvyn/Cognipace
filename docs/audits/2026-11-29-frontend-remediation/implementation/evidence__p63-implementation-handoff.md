# P63 controlled runtime errors implementation handoff

Fix ID: `extension-rpc-error-details`, rank 63. Affected pairs:
`stack-trace-exposure/dashboard`, `/overlay`, `/popup` (three distinct findings).
Implementation owner: `/root/gist_privacy`. Independent confirmation is pending;
this implementation report does not close the ledger item.

The baseline audit criterion and security review were read from the immutable
`frontend-audit-cd12f10f` corpus and `reviews/security.csv`, including the baseline
`evidence/security-error-transport.json`. The remedy is applied at the trusted
worker listener boundary, preserving the separate lightweight client transport.

## Result

- Both synchronous handler throws and rejected promises are converted before
  `@webext-core/messaging` invokes its installed `serialize-error` dependency.
  The wire failure has exactly `code` and controlled `message`. It contains no
  Error instance, stack, cause, custom field, request data or private message.
- Exact existing Notes archive-change and preview-limit guidance survives the
  library's actual serialization/deserialization. Controlled erasure/recovery
  guidance remains available. Unknown failures receive a fixed generic reply;
  quota and validation failures have controlled guidance.
- Worker diagnostics project only the registered method, allowlisted category,
  at most eight background bundle coordinates and three cause categories. They
  discard messages, function names, paths, URLs, headers and arbitrary fields.
  Hostile getters/prototypes, cyclic causes and failing loggers are contained.
- Shared UI error helpers trust only a declared public code and otherwise use
  caller-owned fixed fallback copy. The three-surface render boundary has a
  controlled retry view, surface chrome, explicit English/LTR language, an H2 in
  the overlay, and bounded/scrolled geometry. The render exception is not kept
  in boundary state or displayed.
- Overlay page-sync/watcher failures and saved-review next-step errors use fixed
  guidance rather than raw local exception messages. Successful work, drafts,
  recovery, request validation and sender authorization are preserved.

## Reviewable artifacts

- `evidence/p63-owned-paths.json`: 14 exact paths.
- `work/p63-final/`: frozen working source.
- `evidence/p63-final-source-sha256.json`: hashes of that source.
- `evidence/p63-owner-only-head.patch`: focused patch against
  `3b7b464d8d8e99d916a33121958ebb95cb03a7d1`; cached apply check passed without
  staging. It removes unrelated I/i18n caller migration from the two shared
  overlay hooks; fixed plain strings in the index version are replaced by the
  existing named catalog calls in the later I delta.
- `evidence/p63-owner-only-working.patch`: only this owner's edits against the
  I-present source snapshots. It is suitable for reconciling after an I caller
  commit. Do not apply both patches.
- `work/p63-owner-base/`, `work/p63-head-tree/` and
  `evidence/p63-owner-patch-metadata.json`: staging reconstruction inputs.

The new P63 modules intentionally consume the pure I/i18n core and requested
named message definitions. Those core/catalog files must exist in the commit
tree before this change is compiled. Parent owns ordering and staging.

Suggested focused commit:
`fix(security): contain runtime failures before extension transport`.

## Verification run

All commands used Node 24.20.0 with the task PATH through `rtk proxy env`.

- `npm exec -- vitest run src/app/providers/error-boundary.test.tsx src/extension/background/runtime-error-transport.test.ts src/utils/errors.test.ts src/features/settings/hooks/use-settings-draft.test.tsx src/features/sync/components/github-sync-connection-dialog.test.tsx src/features/notes/hooks/use-problem-notes-controller.test.tsx src/features/notes/components/note-markdown-preview.test.tsx src/app/popup/popup-shell.test.tsx src/app/dashboard/dashboard-shell-data.test.tsx`
  **87 tests / 9 files passed**: `p63-focused-final.log`.
- The first transport regression failed four of five cases before the guard,
  showing actual stack/cause/custom-property serialization; the render fallback
  regression failed all three surfaces before the fix. Logs:
  `p63-runtime-errors-red.log`, `p63-surface-errors-red.log`.
- `npm exec -- tsc --noEmit -p tsconfig.json` passed at the P63 integration
  snapshot (`p63-types-second.log`, empty with exit 0). A later whole-tree run
  found only concurrent Analytics I transform errors (`p63-types-final.log`);
  those were reported to the owning agent and corrected there. Parent must
  rerun the final combined tree.
- Focused `npm exec -- eslint` over all 12 P63 TypeScript paths passed:
  `p63-eslint-final.log`. Focused `npm exec -- prettier --check` over all 14
  paths passed: `p63-prettier-final.log`. `git diff --check` passed.
- A broader consumer attempt retained in `p63-focused-consumers.log` exposed
  stale parent-owned harnesses: the OverlaySession mock still targeted the old
  app-shell barrel and architecture tests read deleted `src/app/styles.css`.
  Parent was notified; no reserved test file was edited by this owner. The
  intentional Settings raw-error expectation was updated to private synthetic
  exceptions and controlled save/reset fallback assertions.

## Remaining gates

No mutable root build, dependency install, staging or commit was run by this
owner. Parent owns full validation, packaged build, independent review and
ledger reconciliation. A reviewer should inspect actual packaged replies for
authorized synthetic malformed input, all three visible surface fallbacks,
Notes stale/oversized-preview behavior and successful retry. No real secrets,
network writes or user data were used. These unit/fixture cases are agent
evidence, not human installed-extension smoke. The exact happy-path and edge
checklist is added to `docs/testing.md`; human proof remains pending.
