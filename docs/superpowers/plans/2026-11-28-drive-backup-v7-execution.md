# Drive Backup Phase 2 Execution With Notes v7

This addendum applies the [approved Drive design](../specs/2026-10-16-reliable-drive-backup-and-key-recovery-design.md)
and [Phase 2 plan](2026-10-16-reliable-backup-phase-2-drive-data.md) to the
Notes completion branch. It covers Google Drive data backup through the
approved `drive.file` grant, version selection, restore, and cutover. The
owner explicitly selected Chrome DevTools and independent subagent review as
this goal's acceptance process. The installed local-durability evidence in
the [Notes handoff](../handoffs/2026-10-31-notes-release.md) permits Phase 2
implementation to proceed. A disposable Chrome test with fake provider
responses can prove extension behavior. Live Google consent and a real remote
round trip remain separate outcomes to verify when a registered client is available.

## Transport and archive contract

- `src/platform/google/drive-client.ts` owns versioned Drive file operations.
  Use exact Google HTTPS endpoints with caller-provided in-memory OAuth token.
  List only app-marked folders and data objects, traverse page tokens, and
  reject incomplete listings. Request explicit metadata projections. Validate
  provider responses and upload session URLs and use bounded bodies and
  timeouts. Validate file parents, MIME type, trash state and app markers
  before accepting an object as a backup or pruning it. Start uploads with a
  preallocated Drive file ID and use resumable
  upload in 4 MiB chunks. This supports full-size Notes backups under the
  existing 256 MiB transfer limit and retries a verified ID after a lost reply.
  Apply the acknowledged offset from Drive's 308 Range, reject redirects,
  and reconcile an existing ID after 409 by reading and verifying that ID.
  A packaged Chromium fixture must prove that a 308 without a Location
  reaches the Range handler. An upload response supplies the file identity.
  Byte-for-byte readback decides whether the upload succeeded. [Drive upload guide](https://developers.google.com/workspace/drive/api/guides/manage-uploads)
  [Drive generated file IDs](https://developers.google.com/workspace/drive/api/reference/rest/v3/files/generateIds)
- `src/features/sync/domain/drive-backup-envelope.ts` owns a strict format-1
  data envelope around an exact v7 full backup. The envelope has `formatVersion: 1`,
  `kind: 'data'`, `backupSchemaVersion: 7`, `createdAt` and the exact inner
  UTF-8 byte length and SHA-256. The envelope and Drive private file properties
  bind the operation ID, writer generation, device ID and local revision. The
  file properties also carry the SHA-256 of the encoded outer envelope.
  Bound the inner backup at 256 MiB and give the outer envelope at most
  4 KiB of framing. Verify both digests, the exact downloaded size, v7 restore
  preflight and matching metadata. Stream JSON into bounded Blob parts with the existing
  incremental SHA helper and preserve raw archive code, reports and notes.
  Select the highest generation and then revision for one writer. Conflicting
  writers at the same generation, two hashes at the same revision, and reused
  operation IDs with contradictory identities require an explicit decision.
- Use these integration seams. `createDriveClient(accessToken, { fetch? })`
  exposes `getAccountId()`, `listFolders()`, `createFolder()`,
  `listDataFiles(folderId)`, `allocateFileId()`, `getFile(id)`,
  `uploadFile({id,folderId,name,appProperties,blob})`,
  `downloadFile(id, expectedSize)`, and `deleteFile(id)`. File metadata
  includes `id`, `createdTime`, `size`, `appProperties`, `parents`,
  `trashed` and `mimeType`. Feature
  helpers prepare an upload Blob and properties, parse and verify downloads
  against remote metadata, classify versions and choose retention candidates.
  Keep retry/session capability data in trusted service memory and omit it
  from UI responses, logs, and backups.

## Worker, account and actions

- WXT config enables approved optional Google permissions and a single OAuth
  scope only when the public Chrome OAuth configuration is present. An explicit
  Drive release build requires that configuration. Existing local builds
  continue to work without Google. The dashboard requests permissions and
  interactive Chrome consent during Connect. The background obtains its own
  noninteractive token and binds it to Google's opaque Drive account ID.
  Account or permission changes pause pending jobs. No OAuth token crosses a
  runtime message or enters storage owned by CogniPace.
- Use a separate Drive service and a strict durable technical job beside the
  current local head. Read `revision > lastVerifiedRevision` on startup and
  mutation to repair missed alarms. Use 30 seconds of quiet with a five-minute
  upper bound. Snapshot the exact head under the mutation gate and release the
  gate before network work. Persist the operation ID, preallocated file ID and
  a bounded byte spool before sending the request, so lost responses can reuse
  the same ID and bytes after restart. Jobs have single-worker admission,
  bounded retries and a visible pause for authentication, quota, corruption,
  or conflict. Stage the maximum supported backup in chunks so no IDB value
  approaches the maximum IPC record size. Read back the exact file before
  calling the existing exact-revision acknowledgement. Recheck account,
  operation ownership and verified head before acknowledging. A newer local
  revision remains pending. A Drive-specific first-verification record keeps
  old Gist acknowledgements from skipping the initial Drive upload or
  triggering its cutover. Validate discovered versions before using them for
  head selection or deletion. Prune confirmed backups after verification and
  retain the latest three, seven daily and four weekly, with at least two
  verified versions when available.
- Use dashboard-only runtime contracts and the existing Notes backup
  replacement barrier. Connect lists available versions and requires a
  direction before a remote version could overwrite active local data.
  Preview binds selected ID, digest, account and local revision. Restore
  retains a prior local recovery pair. An explicit historical restore or
  takeover publishes a higher writer generation. If local restore succeeds and
  cloud takeover fails, persist this distinction and pause automatic backup
  until takeover is retried. A clean profile with remote versions prompts for
  restore. It never uploads an empty profile in response to initial discovery.
- Preserve existing Gist recovery. Request the approved optional raw Gist
  host on the explicit large-file recovery path and validate exact host,
  redirects, size and v7 preflight. Preserve the pre-cutover Gist safety
  behavior until its uploads can be fully verified. Disable all automatic
  Gist actions when the install has recorded its first verified Drive file.
  The local Notes experience stays available during remote failures.

## Legacy Gist recovery and automatic cutover

Explicit Gist Connect and Pull can request the approved optional raw host
when the provider reports truncated CogniPace content. The worker checks the
grant before fetching the exact selected Gist and fixed file revision from
`gist.githubusercontent.com`. Raw reads omit the GitHub credential, reject
redirects, and require the complete provider-reported size and valid UTF-8.
GitHub's raw endpoint supports files through ten megabytes. Larger files
require Git clone outside the extension.

Connecting an existing raw Gist validates its full envelope and stores the
association without initializing, uploading, or replacing local data. Pull
uses the existing v7 preflight, exact source identity and confirmation
barrier. Before Drive has a verified file, automatic Gist behavior retains
its existing inline-only safeguards. A durable first Drive verification
stops automatic Gist checks and writes, including an already-fetched
automatic pull awaiting replacement admission. Explicit Gist recovery
remains available. Legacy Gist uploads retain their existing unverified
status unless the transport supplies complete exact readback.

## Phase-sized acceptance

1. **Transport and envelope.** Own the platform Drive client and its test,
   and the feature envelope and its test as disjoint slices. Run focused
   Vitest with real v7 fixtures and fake fetch responses. Verify resumable
   reads and writes, bounded byte size, exact digest and metadata, invalid
   hosts, truncated input, conflict detection and operation replay.
2. **Drive service and alarm.** Own feature service and job tests, storage
   and runtime composition. Use `exportDurableFullBackup` under the
   existing mutation gate and the exact-revision API in `snapshot-idb.ts`.
   Prove local revisions remain pending during network work, worker restarts
   reconstruct pending jobs, lost responses reuse one file, restore tokens
   fail after change, and failures never clear the last verified file.
3. **Dashboard and cutover.** Own dashboard-only API, Backup Settings
   panel, small status contracts and Gist automatic gating. Verify an
   explicit Connect, discovery, initial backup, restore preview, force
   actions and cutover preserve local data and hide technical details.
4. **Acceptance.** Run focused tests, `npm run check`, `npm run format`,
   `npm run build`, and `npm run zip`. In an isolated, installed extension,
   use Chrome DevTools to exercise pending states, restart, wrong account,
   restore, and exact v7 verification. Record which responses came from a
   fixture and any live Google tests separately. Keep the production release
   open until the registered target completes verified readback and restore.

## Phase 2 worker implementation

- `src/platform/google/drive-permissions.ts` owns the exact approved grant
  and the Chrome dashboard connection gesture. `wxt.config.ts` conditionally
  declares that grant from `COGNIPACE_GOOGLE_OAUTH_CLIENT_ID`. An explicit
  Drive release build sets `COGNIPACE_REQUIRE_DRIVE_BACKUP=1` and fails
  without a valid public client configuration. Dashboard consent stays in the
  extension page. `src/extension/background/google-auth.ts` obtains a
  noninteractive token and uses Drive `about.get` to prove the current account
  for each operation. Provide an injectable auth adapter for tests, with
  fixed safe errors and no credential-bearing result in extension messaging.
- `src/features/sync/data/drive-backup-store.ts` owns one Zod-checked
  technical state and an upload spool in existing IndexedDB `records`.
  Include bound account/folder, writer device and generation, first verified
  file, last Drive verification, pending window, retry counter and due time,
  pending upload identity, and restore takeover state. Stage binary chunks
  with the reserved operation ID and store an atomic completion marker
  before network upload. Resume only a complete spool. A lost or partial
  staging operation can be removed before any network request begins.
  Preserve a complete spool until verification or an explicit replacement
  of the rejected operation. Keep a fixed maximum of one spool per
  installation and delete it after the durable acknowledgement.
- `src/features/sync/server/drive-backup-service.ts` owns upload/readback,
  discovery, retention, version direction and safe public status. Treat
  native Google responses and bound folder objects as untrusted. Confirm the
  remote head from verified files. Reject empty installs trying implicit
  overwrite and differing writers in the same generation. Each upload
  reserves the Drive ID and persists the bytes. Restart checks that exact ID
  first and verifies the original digest. Check the remote head again after
  upload and before local acknowledgement. Newer unverified local edits
  remain scheduled and the first Drive verification has its own state even
  when Gist previously acknowledged the global head. A trusted Drive adapter
  and a local restore dependency keep the service tests independent from
  Chrome and SQLite initialization.
- `src/extension/background/drive-backup-job.ts` owns alarm repair and
  change notifications. Compute due time from the last changed head,
  earliest pending change and persisted backoff. Schedule the existing
  alarm adapter for 30 seconds of quiet and no more than five minutes of
  uninterrupted local edits. Reconstruct a missed notification from the
  current head on startup. Serialize Drive actions independently of the
  shared DB mutation queue. Pause on account mismatch, unavailable consent,
  quota, corrupted backups or head conflict. Back off retryable transport
  errors from 1 to 60 minutes. Keep network calls outside the database gate.
- `src/extension/background/register-handlers.ts` composes the service,
  exact-revision acknowledgement, and the existing local restore kind through
  the current durable replacement owner. Bind Drive confirmation to file ID,
  digest, account and local revision. Persist the requested cloud takeover
  before local replacement. Resume the local outcome from its command fence
  after worker restart. An explicit restore that changes writer generation
  acknowledges cloud takeover only after the new immutable backup is read
  back. Keep both local and cloud states visible when those steps diverge.
  Tie automatic Gist suppression to the first durable Drive verification.
- Run focused store, service, auth and scheduling tests before wiring the
  dashboard. Include pending work with a prior global acknowledgement,
  exact-ID retry after a lost reply, local changes during upload, absent or
  corrupt staged chunks, higher remote generation during upload, account
  switch, failed local publication, and restored data with cloud takeover
  pending. Include unchanged sync/orchestration tests once wired.

### Worker restart and verification details

- Verify governing remote contenders from exact provider bytes before comparing
  heads. An existing verification receipt can be reused only for the same
  destination, file ID, provider version, size and outer digest. A missing
  provider version requires another download. Earlier generations do not
  govern the current writer. Validate their metadata for contradictory reuse
  of operation identity and preserve unknown files during retention.
- Keep Drive restore bound to the existing restore confirmation and an exact
  Drive source identity. A durable takeover intent precedes local publication.
  Record the published dataset token in the existing command fence so recovery
  can check it after restart or ongoing local writes. A separate replacement
  after publication stops the older takeover and requires a new explicit
  decision. Retry a still-current takeover with the original epoch.
- Keep cleanup pending separate from a verified backup receipt. Recheck
  retention against the current provider list and preserve unverified files.
  Retain two independently verified files before deleting any eligible file.

### Resuming a partial upload

- Keep the provider's bounded opaque session identifier in the same private
  IndexedDB spool as the exact account, destination, generated file ID and
  bytes. The existing spool identity must match before a session can be saved
  or replaced. The session stays outside status, logs, backups and UI.
- The client reconstructs only the validated Google upload endpoint. Persist
  the session before the first PUT, then probe the original session on worker
  restart. Apply the server's acknowledgement as the next byte offset. If the
  session expires, check the reserved file ID before replacing the session.
  A transient failure keeps the original session available.
- Test with separate client instances, an interrupted partial upload and a
  committed upload with a lost response. Assert that a restart preserves the
  generated file ID, avoids resending an acknowledged chunk, and still checks
  completed file bytes before acknowledging its local revision.
