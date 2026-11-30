# Installation erasure implementation handoff

Fix ID: `local-data-erasure` (rank 7).
Affected finding pairs: `right-to-erasure/dashboard`, `right-to-erasure/overlay`,
`right-to-erasure/popup`. Baseline reproduction is the original audit's
`evidence/privacy-browser.json` and privacy review. Original evidence is unchanged.
The design and retained-root inventory were recorded before implementation in
`installation-erasure-plan.md`.

## Implementation

Keep recoverable Clear local data and explain its recovery/credential retention.
Add a separate explicit Erase installation data confirmation. The background
requires the dashboard surface, a UUID command identity and the exact erasure
confirmation literal. It serializes the accepted operation, persists its phase,
aborts AI work/stops alarms, runs the existing durable reset with VACUUM before
fresh-core serialization, then atomically removes all historical IndexedDB
namespaces. Remove Chrome credentials, legacy snapshots/recoveries, sync metadata
and session storage; retain only a random nonpersonal completion epoch. The
existing Drive-enabled identity grant permits clearing this extension's token
cache; no remote deletion or new permission is introduced.

Normal queued, IndexedDB and Chrome writes remain fenced through cleanup and
worker reload. The marker resumes the accepted reset/purge/storage phase after
failure/restart. Retry remains available even when generic replacement recovery
is pending. Cached ordinary admission is synchronous; async preparation rechecks
the fence immediately before starting a storage write.

All three surface providers dispose their old UI and query payloads on the
trusted completion event. Extension pages clear their own Web Storage; the
epoch clears restored tabs before app mount. Content scripts preserve LeetCode
Web Storage. Runtime reload invalidates old extension contexts. Fresh dataset and
problem scopes reject old Notes/Practice commands. Ordinary reset/restore keeps
its existing recovery rules.

Retained IndexedDB inventory is exactly one fresh active head, one vacuumed core,
one fresh readiness marker, the technical epoch and fresh seed problem scopes.
No old notes, submissions, reports, payloads, roots, transfer sources, receipts,
outboxes, leases or Drive records remain. Logical deletion does not promise
physical disk/OS-backup overwrite. Remote copies and downloaded files remain.

## Validation actually run

Node 24.20.0 was selected for every command using this exact prefix:

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin
```

Final focused command:

```sh
npm exec -- vitest run src/platform/storage/installation-erasure-state.test.ts src/platform/db/installation-erasure.test.ts src/platform/chrome/installation-erasure-client.test.ts src/app/providers/installation-erasure-boundary.test.tsx src/features/backup/api/installation-erasure-contracts.test.ts src/features/backup/components/installation-erasure-panel.test.tsx src/features/backup/components/data-management-screen.test.tsx src/extension/background/installation-erasure-service.test.ts src/extension/background/installation-erasure-queue.test.ts src/extension/background/installation-erasure.integration.test.ts src/extension/background/problem-data-service.test.ts src/platform/secrets/secret-store.test.ts src/extension/background/register-handlers.test.ts src/extension/background/mutation-queue.test.ts --reporter=dot
```

**243 tests passed in 14 files** (`erasure-final-focused-tests.log`). Includes
real SQLite/IndexedDB/Chrome-shaped synthetic storage, restart after partial
Chrome removal, every phase/marker failure, atomic purge rollback/CAS, unexpected
active-content rejection, private-sentinel absence in the vacuumed binary,
stale accepted Practice/Notes commands, delayed secret saves, stale queued work,
surface disposal, host-storage preservation, confirmation/cancel and exact-ID
retry after response loss. The accepted-erasure Retry UI test first failed while
generic replacement recovery disabled its button; `erasure-retry-admission-red.log`
preserves that counterexample. Final focused tests include its correction.

Additional regression command:

```sh
npm exec -- vitest run src/platform/db/instance.test.ts src/platform/db/local-idb.test.ts src/platform/db/snapshot-idb.test.ts src/features/sync/data/sync-metadata-store.test.ts src/extension/background/due-notification.test.ts src/features/settings/components/settings-screen.test.tsx src/app/dashboard/routes.test.tsx --reporter=dot
```

Six files passed; the route file's four failing tests at that snapshot came from
concurrent Notes preview integration (`notes.parsePreview` was not yet handled by
its strict runtime mock). See `erasure-final-regression-tests.log`; the
coordinator owns route integration and must rerun it. Earlier regression failures
exposed array-only storage fixtures and fixed-microtask polling. Marker reads now
use standard key arrays; capacity fixtures provide the real Chrome `get` method;
queue tests wait for actual work rather than a fixed number of microtasks. Failed
and interrupted diagnostic logs were retained rather than presented as passes.

`npm run db:check` passed (`erasure-db-check.log`). Focused ESLint passed on all
touched sources (`erasure-final-eslint.log`); touched files were formatted
(`erasure-final-format.log`), and `git diff --check` passed. Full
`npm exec -- tsc --noEmit -p tsconfig.json` passed before concurrent Notes API
files landed; its latest run records only that in-progress integration's missing
`notes.parsePreview` protocol typing in `erasure-final-typecheck.log`.

## Shared cache fix hunk

Rank 98, `unbounded-capture-caches`: the submission handler now releases the
attempt alias only after `archive.status === 'saved'`. Unsaved responses retain
the retry cache. Both saved/unsaved handler tests pass inside the final focused
run. The cache implementation itself belongs to the overlay/capture implementer;
the coordinator must record both commits for this fix.

## Coordinator and independent gates

Before commit, coordinator review found two concrete defects in the first
implementation. Optional identity was excluded by the required-permission-only
check, and replay of a completed command after worker restart could start another
reset and remove fresh data. The new tests produced four failures before fixes
(`erasure-review-cases-red.log`). Cleanup now checks declared required/optional
identity and the current `permissions.contains` grant, without any permission
request. A matching completion epoch is acknowledged before reset/purge only
when no phase marker is pending. Real SQLite and Chrome-storage tests use a
completed UUID, create/persist a new problem and provider key, restart the service
and redeliver that UUID; the head, new records and key remain unchanged. A
published epoch with an unfinished matching marker still resumes cleanup.

The correction touches only `installation-erasure.ts`,
`installation-erasure-service.ts`, and their service/integration test files.
**42 tests passed across 7 focused files** in
`erasure-review-cases-green.log`; the four touched files pass focused ESLint and
formatting. The latest full type check records concurrent Notes fixture errors
in `messaging.test.ts` and `notes-preview-api.test.ts`, with no erasure errors.

No staging, commits, builds, installs or user-data deletion were performed by
this implementer. Commit the focused erasure change and have another agent
inspect its SHA against the baseline, retained inventory, phase boundaries,
protected gates and every affected surface. This handoff is implementation
evidence, not independent confirmation.

The coordinator owns integrated `npm run lint`, `npm run check`,
`npm run format`, `npm run build`, `npm run zip`, `npm run store:check`, packaged
Chrome verification and default/Drive manifest checks. Those full commands were
not duplicated by this subagent while shared integration was running.
`npm run db:generate` was skipped because no schema or migration SQL changes.

Packaged Chrome screenshots/storage inventories and human installed-extension
happy/edge smoke are still pending. The exact human checklist is
`docs/testing.md#installation-erasure-human-smoke`; automated or agent evidence
cannot satisfy it. Root must align Chrome Web Store disclosures with the new
local erasure and first-Gist-upload behavior. The 15 baseline unverified verdicts
remain separate from finding remediation accounting.
