# Notes and Submission History Handoff

The Notes completion branch builds on the Phase 1 archive foundation in
`d93f7fcc`. It adds autosaving problem notes, forward submission capture,
retained feedback and implementations, saved AI references, and the Library
problem details and history pages. The Notes overlay and dashboard share the
same documents and conflict rules. Submission archiving is independent of
review automation and leaves Practice, scheduling, and track progress unchanged.

Independent reviewers accepted the capture/reconciliation corrections, editor
flows, and cross-surface navigation. [Design](../specs/2026-10-31-notes-and-submission-history-design.md)
[Roadmap](../plans/2026-10-31-notes-and-submission-history.md)
[Capture execution addendum](../plans/2026-11-28-notes-phase-2-execution-addendum.md)

## Local compatibility and recovery

- The extension exports full v7 archives and reads backup versions 1–7. Older
  import files trigger an explicit archive-replacement warning where applicable.
  Pending writes use the original leased command and fail after a reset or
  restore rotates the scope. Restore keeps exact study text and schedules while
  rekeying effective write scopes.
- Submission rows identify why code is unavailable. Current readers accept
  earlier v7 exports that omit this field. Earlier v7 builds with strict record
  validation may reject a newer file containing it. Keep the original profile
  and use a Notes-compatible build for recovery.
- Before release or rollback, export v7 and preserve the complete original
  browser profile. For a defective activation, use a compatible build that
  can keep the archive intact while disabling the affected interaction. Do
  not downgrade the physical database or seed over surviving data.
- Content-script requests are scoped to the actual HTTPS LeetCode sender and
  Chrome document. Runtime requests use Zod. Notes outbox invalidation is tied
  to the problem, and technical identity records alone do not schedule sync.
  Credentials and raw provider responses stay out of archived work and backups.

## Automated and installed verification

Commands run from the repository root:

```sh
rtk proxy npm run db:check
rtk proxy npm run lint
rtk proxy npm run check
rtk proxy npm run build
rtk proxy npm run format
rtk proxy npm run zip
rtk proxy npm run store:check
rtk proxy git diff --check
unzip -t dist/cognipace-2.3.1-chrome.zip
rtk proxy npx --offline prettier --check --ignore-path /dev/null docs/superpowers/README.md docs/superpowers/plans/2026-10-31-notes-phase-3-overlay-notes.md docs/superpowers/plans/2026-10-31-notes-phase-4-problem-details-and-release.md docs/superpowers/plans/2026-11-28-notes-phase-2-execution-addendum.md docs/superpowers/handoffs/2026-10-31-notes-release.md
rtk proxy npm test -- src/features/notes src/features/backup src/features/sync src/platform/db/composite-publication.test.ts src/extension/background/backup-replacement.test.ts src/extension/background/notes-handlers.test.ts src/extension/background/assessment-archive-service.test.ts src/extension/background/submission-archive-service.test.ts src/extension/background/submission-capture-leases.test.ts src/extension/background/register-handlers.test.ts src/extension/messaging.test.ts src/testing/architecture-boundaries.test.ts --maxWorkers=2
rtk proxy npm test -- src/app/dashboard/routes.test.tsx src/app/popup/popup-shell.test.tsx src/features/app-shell/hooks/use-popup-app-shell-controller.test.tsx src/features/app-shell/components/overview-screen.test.tsx src/features/problems/components/library/problem-library-screen.test.tsx src/features/tracks/components/track-problem-table.test.tsx src/features/tracks/components/tracks-screen.test.tsx src/platform/chrome/extension-pages.test.ts src/features/overlay-session/hooks/use-leetcode-submission-archive.test.ts src/testing/architecture-boundaries.test.ts
rtk proxy npm test -- src/features/backup/server/backup-transfer-service.test.ts src/extension/background/full-backup-service.test.ts src/features/backup/api/backup-api.test.tsx src/features/backup/components/data-management-screen.test.tsx src/extension/background/register-handlers.test.ts
rtk proxy npm test -- src/features/backup/api/backup-api.test.tsx src/features/backup/server/backup-transfer-service.test.ts
rtk proxy npm test -- src/features/backup/components/data-management-screen.test.tsx
rtk proxy npm test -- src/extension/background/full-backup-service.test.ts src/extension/background/replacement-restart.test.ts src/features/notes/notes-lifecycle.integration.test.ts src/features/notes/data/archive-generation-repository.test.ts src/lib/json-sha256.test.ts --maxWorkers=2
rtk proxy npm test -- src/testing/notes-scaling-fixtures.test.ts src/testing/notes-scaling.test.ts
rtk proxy env COGNIPACE_NOTES_SCALING=standard npm test -- src/testing/notes-scaling.test.ts
rtk proxy env COGNIPACE_NOTES_SCALING=stress npm test -- src/testing/notes-scaling.test.ts
rtk proxy env NODE_OPTIONS=--max-old-space-size=6144 COGNIPACE_NOTES_SCALING=stress npm test -- src/testing/notes-scaling.test.ts
```

The final repository check passed 4,700 tests across 316 suites, with 20
tests in five suites skipped by default. The separate Notes scale commands
exercise the opt-in cases for this feature. The focused lifecycle, recovery
and runtime run passed 757 tests. The
navigation and capture slice passed 225. Transfer cleanup, API, and runtime
regressions passed 233. The v7 lifecycle suite verifies
failed and accepted submissions, exact code and Markdown, both assessment
artifacts, inclusion, reflection, stale writes after replacement, and a
worker reopen with intact Practice. The simulated remote readback covers
exact, truncated and same-size altered responses using the real v7
serializer and restore preflight.

Chrome DevTools exercised the unpacked production build in disposable Chrome
158.0.8127.88 profiles on macOS. An intercepted synthetic LeetCode problem
provided controlled Run, Wrong Answer and Accepted states after the public
page returned a challenge. The fixture archived only the two submissions.
Both were correctly marked partial, with zero review and Practice rows.
The overlay and dashboard loaded the same note, and the second concurrent
editor kept its draft on conflict. Library details, popup recommendation,
the overlay history link, attempt deep links, and an imported feedback report and implementation worked
in the real extension. Removing the Saved AI reference left the original
report available in history. The selected attempt fit 392- and 320-pixel
viewports without horizontal page overflow. Clear local data succeeded in
the disposable profile. Restoring and re-exporting the checked-in v7 fixture
through Settings preserved the complete archive and meaningful Practice.

Thirty warm 2 KiB note edits in installed Chrome reached visible Saved at
616.8 ms p50, 627.1 ms p95, and 627.4 ms maximum. In the 10,000-submission
profile, another 30 edits reached 633.5 ms p50, 642.9 ms p95, and 643.0 ms
maximum. Chrome loaded the first 150 attempts in three 50-row pages.
A separate Node target
uses fake IndexedDB. The 1,000-row archive completed 10 exact export and
restore cycles at 1,283,214 bytes. Export was 259 ms p50 and 283 ms p95.
Complete import was 711 ms p50 and 723 ms p95. Maximum transfer chunk size
was 262,144 bytes. History read at most 51 metadata rows without payloads,
and ordinary note saves did not rewrite SQLite. The results are saved under
the local `test-results/notes-scaling/` directory.

The final Node stress process used a 6,144 MiB V8 old-space cap and
completed one exact 10,000-submission round trip. It exported a 219,581,163-byte
file in 10.05 s and imported it in 21.95 s, with 838 chunks each way and a
262,144-byte maximum. Archive and Practice comparisons passed. Fake
IndexedDB sampled approximately 6.02 GB resident memory and 4.68 GB JS
heap. Earlier default-heap and multi-cycle attempts exhausted the Node
heap. The runner now isolates each stress round trip in its own process.
The optional 10,000-row legacy alias timing was omitted from the final
stress command because an earlier fake IndexedDB run spent over six
minutes before transfer. It can be isolated with
`COGNIPACE_NOTES_LEGACY_ALIAS=1`. The 1,000-row legacy sample took 4.01 s
on its first alias repair.

The installed 10,000-submission stress fixture used 20 KiB of distinct code
per submission and a 219,579,154-byte v7 file. Settings preview took 21.83 s,
confirmation and restore 29.17 s, and immediate export 20.35 s. The downloaded
archive matched the original canonical SHA-256, including all 11,906 payloads
and 1,429 assessments, and meaningful Practice also matched. The sampled
peak was 5.96 GB of resident memory in one Chrome renderer process, observed
across the restore and export stages. Whole-file JSON parsing still consumes
substantial memory. The process estimate includes shared mappings.
The repeat in the populated profile also matched the archive and Practice
hashes. Its preview took 20.88 s, confirmation and restore 28.28 s, and
immediate export 21.02 s.

Earlier Chrome runs exposed retained spool charges and a V8 confirmation
memory failure. The fixes release completed chunks before responding, stream
transfer and identity hashes while preserving prior digest bytes, and verify
staged payloads in bounded reads. The interrupted native test evidence is
separate from the successful round trip.

Skipped `rtk proxy npm run db:generate` because no Drizzle schema or migration
changed. The build reports its existing large-chunk warning. The LeetCode
content script is 809 kB before compression. The package is
`dist/cognipace-2.3.1-chrome.zip`, SHA-256
`d38f23486e5f3e09d06b3f304e8c4e229887f6d9365ba8506b47c606e724cba5`.
The scale measurements above used the package before the restore status
copy correction.

## Local durability evidence for Drive

The approved Drive Phase 2 plan requires installed-extension proof for its
local durability prerequisite. The merged local durability PR still records
that human proof as pending. [Local durability PR #212](https://github.com/Hollowvyn/Cognipace/pull/212)
[Drive Phase 2 plan](../plans/2026-10-16-reliable-backup-phase-2-drive-data.md)

Chrome DevTools ran additional agent checks against the same packaged build
on Chrome 158.0.8127.88. Each workload used a separate disposable profile
with Sync and AI disabled. The test used the repository's deterministic FSRS
fixtures, the real Settings restore and export controls, and the trusted
dashboard Practice runtime. Each round trip matched all meaningful Practice
records, including cards and review history. Restore regenerates technical
write scopes and command receipts.

| Synthetic reviews | SQLite bytes | Save acknowledgement | Native IDB publication | Cold Practice read after worker restart |
| ----------------- | ------------ | -------------------- | ---------------------- | --------------------------------------- |
| 5,000             | 7,331,840    | 161 ms               | 11.7 ms                | 317 ms                                  |
| 50,000            | 66,134,016   | 956 ms               | 47.1 ms                | 2,116 ms                                |

These are single samples. Save timing spans the runtime request and its
durable reply. Publication timing spans the active-record write and native
IndexedDB transaction completion. DevTools aborted a real publication in
each profile. The command reported persistence pending, the previous active
snapshot survived, and retry and replay produced one durable review using
the same receipt. A worker restart reopened that review. A separate
50,000-review run stopped the worker before retrying a failed publication.
It reopened the prior revision and added the review once on explicit retry.

In another disposable profile, DevTools aborted the native transaction
that publishes a full Notes restore. Both the active and prior recovery
pairs stayed intact. After the service worker restarted and Settings
reloaded, **Retry saving** resumed the prepared restore without asking for
the file again. It published the core and archive together, advanced the
revision once, and kept the outgoing pair as recovery. The downloaded v7
archive matched the fixture's Notes and meaningful Practice records.
The first run exposed a status message that described the pending restore
as already restored. The rebuilt extension showed the pending message
before and after the worker restart, and displayed **Backup restored.**
after durable retry. The focused Data Management suite passed all 23 tests.

For this Notes completion goal, the user approved installed Chrome DevTools
checks with independent subagents as the acceptance evidence. The historical
human-proof record in PR #212 remains as originally recorded.
[Local durability checklist](../../testing.md#indexeddb-snapshot-scaling-and-installed-extension-proof)

## Google Drive and release

The data-backup implementation uses the full Notes v7 format and the existing
local replacement barrier. It adds optional Google authentication, exact
readback, durable upload staging, writer takeover and a separate legacy Gist
recovery path. See the
[Drive execution plan](../plans/2026-11-28-drive-backup-v7-execution.md).

### Installed Drive fixture evidence

Chrome 158.0.8127.88 ran separate disposable profiles with the packaged
Drive-enabled extension. Chrome DevTools supplied synthetic Chrome Identity
and routed only the Google API hostname to a pinned loopback HTTPS fixture.
The actual Chrome worker, IndexedDB, Drive transport, alarms, and browser
Settings ran from the package.

- The existing Settings page showed the exact verified local revision within
  30.068 s of Connect, through the automatic alarm. An interrupted final
  response was recovered by reopening the same profile and checking the
  reserved Drive file ID. No duplicate allocation or upload occurred.
- Changing the simulated Google account paused backup with zero remote
  writes. A historical restore recovered the original note and its archive,
  acquired writer generation 2 and published the new version. Replaying the
  completed restore made no cloud write.
- A 6,098,616-byte v7 file with 275 submissions was interrupted after the
  first 4,194,304 bytes. The restarted worker probed the original session and
  resumed exactly there. It created one file and verified both digests,
  archive and meaningful Practice.
- The 10,000-submission fixture produced a 219,579,154-byte v7 file and a
  219,579,541-byte envelope. The worker sent 53 bounded PUTs with 52 partial
  acknowledgements and did one media readback. Push through verification took
  32.858 s after the initial 47.097 s local import. The independent check
  matched both digests, all 10,000 submissions, 1,429 assessments, 715 AI
  inclusions, 11,906 payloads and meaningful Practice.
- In a separate extension build without an OAuth client, Chrome Settings
  opened normal local backup and legacy Gist controls with no Drive panel and
  no page exception.
- A production-mode rebuild of `a5783ec4` also passed a quota-failure restore
  in the installed extension. When the simulated provider rejected the
  takeover, Settings reported the completed local restore, kept the prior
  cloud revision marked verified, and preserved both existing cloud copies.
  After a Chrome restart, **Retry Drive backup** reused the reserved file ID
  and verified the v7 archive and Practice data. The active local dataset and
  revision stayed the same during retry.

### Current validation and package

```sh
rtk proxy env VITEST_MAX_WORKERS=4 npm run check
rtk proxy npm run format
rtk proxy npx prettier --check --ignore-path /dev/null docs/superpowers/plans/2026-11-28-drive-backup-v7-execution.md docs/superpowers/handoffs/2026-10-31-notes-release.md
rtk proxy npm run build
rtk proxy npm run store:check
rtk proxy npm run zip
rtk proxy unzip -t dist/cognipace-2.3.1-chrome.zip
rtk proxy git diff --check
rtk proxy env COGNIPACE_GOOGLE_OAUTH_CLIENT_ID=1234567890-testclient.apps.googleusercontent.com COGNIPACE_REQUIRE_DRIVE_BACKUP=1 npm run build -- --mode driveacceptance
rtk proxy env COGNIPACE_GOOGLE_OAUTH_CLIENT_ID=1234567890-testclient.apps.googleusercontent.com COGNIPACE_REQUIRE_DRIVE_BACKUP=1 sh -c 'npm run build && npm run store:check && npm run zip'
rtk proxy env COGNIPACE_REQUIRE_DRIVE_BACKUP=1 npm run build
```

The full check passed 4,835 tests across 324 suites. The default suite skips
20 opt-in tests in five suites. The final command is the expected
missing-client failure. The production ZIP
without a Google client has SHA-256
`24ad054a3dff9d7b0d5971922c4a7c99089aa12a15cd7cb50421aefb5d57ed23`.
The earlier full run exposed a legacy command fence regression and a timeout.
The fence was corrected to capture a dataset token only for Drive restores.
The isolated 43-test replacement rerun passed. Build output includes the
existing large-chunk warning. `npm run db:generate` was skipped because no
Drizzle schema or migration changed. GitHub release automation was validated
locally and no live dispatch was run.

The installed Chrome Web Store manifest's public key derives CogniPace's
stable extension ID, `nmgecfcafchohlpjkjjbgjijhedbbooi`. A disposable Chrome
profile loaded a copy of the current production-mode build under that ID and
its dashboard reported the expected app-file scope and optional grants.
GitHub listed zero repository variables and environments. The installed Store
manifest and the published GitHub release artifact contained no OAuth client.

Google Cloud's `cognipace` project has the Drive API enabled. **Chrome client
2** is registered to the Store ID. The project's audience is **Testing** with
one approved test account. An offline installed build under the Store ID
exported the seeded v7 archive and matched every archived collection and
meaningful Practice. The first disposable-profile live attempt stopped at
Chrome sign-in. Production release still requires production OAuth consent
and a live round trip under the Store ID.

### Live Google Drive verification

Chrome DevTools Auto Connect reused the signed-in main Chrome session. A
separate unpacked test copy used a dedicated Chrome OAuth client in the same
Testing project. The test copy omitted LeetCode content scripts to avoid
competing with the user's existing extension. Only synthetic data was uploaded.

- Chrome granted `drive.file` and the extension found no existing backup
  versions. Live Drive returned a resumable `Location` that included
  `session_crd`. The client initially rejected that URL before sending data.
  The fixed client validates and persists the optional opaque credential
  with the upload session and sends it only to the pinned Google upload
  endpoint. The regression test covers carrying it through a restart.
- Retry reused the staged file ID and verified one 6,099,030-byte Drive
  envelope for local revision 3. Editing the local note invalidated an older
  restore preview. A fresh preview and confirmation recovered the original
  note, kept a local recovery copy, and published and verified revision 5.
  Both Drive versions were available after restore.
- The v7 export after restore matched the pre-restore Notes archive digest
  and the fixture's meaningful Practice digest. It contained one note, 275
  submissions, 40 assessments, 20 saved AI inclusions, and 329 payloads.
  [Verified Drive settings](../evidence/notes/drive-live-test.png)

After the live Drive fix, `rtk proxy env VITEST_MAX_WORKERS=4 npm run check`
passed 4,838 tests across 324 suites. The default run skipped 20 opt-in tests.
`rtk proxy npm test -- src/platform/google/drive-client.test.ts src/features/sync/data/drive-backup-store.test.ts src/features/sync/server/drive-backup-service.test.ts --maxWorkers=2`
passed all 69 focused tests. The Drive-configured build passed `npm run build`
and `npm run store:check`. The default build also passed those commands,
`rtk proxy npm run zip`, and
`rtk proxy unzip -t dist/cognipace-2.3.1-chrome.zip`. The new default ZIP
SHA-256 is `ba5514acb87257d9669142ea3ce7aa28bdfab6bc88d697f02effa86a320772ad`.

The Google Cloud Branding form has empty homepage, privacy policy, terms, and
authorized-domain fields. The project's Data Access list is empty. See the
[Drive release checklist](../../release.md#drive-enabled-artifact) for the
remaining production consent configuration.

The earlier Chrome fixture tests used synthetic Identity and Drive responses.
LeetCode capture and AI quality evidence above also use controlled responses.

Chrome DevTools captured the [dashboard notes](../evidence/notes/dashboard.png),
[overlay editor](../evidence/notes/overlay.png),
[320 px submission history](../evidence/notes/history-320.png), and
[restore retry state](../evidence/notes/restore-quota.png) with synthetic data.

A normal build without the public client keeps local Notes, exports and Gist
recovery available. For a Drive-enabled release, set
`COGNIPACE_GOOGLE_OAUTH_CLIENT_ID` to the public Chrome client and
`COGNIPACE_REQUIRE_DRIVE_BACKUP=1` so packaging fails if it is omitted. The key
recovery plan remains a separate phase. No package was published.

### PR review follow-up

- Dashboard drafts now follow the dashboard document through route changes.
  Returning to a failed draft refreshes its scope before Retry can send the
  original command. A scope change still fences the old draft. The history
  and saved content use read access while acquiring an edit lease can fail.
- Editing a final reflection clears its merge confirmation. Reconciliation
  reuses exact immutable code and retains verified verdicts and diagnostics
  while both reflections stay available for review. The overlay keeps failed
  captures by attempt ID and shows expiry as a terminal state.
- Drive exposes independently eligible versions for verified local recovery
  when a sibling is damaged. An ambiguous folder holds cloud takeover and
  cleanup until a later safe retry. The alarm keeps the five-minute deadline
  through repeated autosaves and repairs a missing Chrome alarm on restart.

Chrome DevTools ran the production-mode extension in a disposable profile
with a synthetic v7 archive. A deferred save failed after navigation from
Library details. The reopened editor retained the draft, and Retry sent the
same command and lease and reached Saved. A second dashboard document rejected
edit-lease writes while the history still displayed archived code.
[Retained draft](../evidence/notes/review-draft-recovery.png) ·
[Readable history](../evidence/notes/review-readonly-history.png)

A Drive-enabled build also ran in disposable Chrome against a loopback Google
Drive fixture. A zero-byte sibling and a separate sibling with valid metadata
and invalid content each allowed local restore of the healthy version. Both
held cloud takeover with zero file allocations, uploads, or deletions. Retry
verified the new local revision in Drive after the fixture removed the
damaged sibling. The packed Chrome alarm timing was exercised in a focused
test with the 30-second floor. The follow-up used synthetic credentials and
data throughout.

`rtk proxy env VITEST_MAX_WORKERS=4 npm run check` passed 4,847 tests across
325 suites, including the retained pruning patch and new review regressions.
The default run skipped 20 opt-in tests in five suites. Formatting, the
default and Drive-configured `npm run build` and `npm run store:check`, and
`git diff --check` passed. The follow-up skipped `npm run db:generate`
because it changed neither the Drizzle schema nor migrations. Chrome used
synthetic data and a loopback provider for the new Drive failure cases.
