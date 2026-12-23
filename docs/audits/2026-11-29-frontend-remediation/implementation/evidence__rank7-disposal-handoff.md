# Rank7 missed-notification disposal followup

Implementation owner `/root/gist_privacy`; independent review remains required.
The revised plan was accepted by `/root/high_ui` after its actual packaged
`b0061c18` reproduction: rejected overlay notification plus extension reload left
private overlay DOM and textarea values, while trusted pages were disposed.
Its content-script probe also confirmed local-storage access is denied.
Evidence: `reviews/rank7-high-ui/browser.json`.

The directly observed bug must not be hidden by broadening secret-area access.
This correction reads no Chrome storage, adds no public storage signal or worker
IPC, and preserves the entire `TRUSTED_CONTEXTS` boundary and existing erasure
fences/recovery. Host storage, editor contents and navigation are untouched.

## Focused source

Root committed the source and Q's entry wiring as
`14979f97b53b3fef52c0657d0c40d4fe8f1f3cff` while this handoff was assembling.
`rank7-disposal-owner-head.patch` is now a review diff for the four owner paths
already present in that commit; do not apply it to HEAD. A cached reverse check
confirmed it is present without changing the index. Frozen source is in
`work/rank7-disposal-final/` with recorded hashes. The initial forward-check had
an empty patch because the concurrent commit already matched the source.

- `installOverlayContextDisposal(ctx)` installs one WXT-owned 250ms interval plus
  local visibility/focus/pageshow checks. WXT's interval checks `ctx.isValid`
  before invoking its callback; that getter detects invalid extension context
  and invokes the shadow UI's existing invalidation/removal callback. The design
  deliberately does not rely on a callback running after invalidation.
- AppProviders cancels pending queries and clears its owned query/mutation
  caches on teardown. Late read resolution cannot repopulate those caches.
- `/root/audit_plan_review` owns the content entry. Its committed wiring calls
  the helper before asynchronous UI preparation and rechecks `ctx.isInvalid`
  before mount. No entry edit is included in this owner's review diff. The final
  module package still requires independent replay.

The current public WXT API was fetched through Context7 and compared with
installed0.21.3 source: [ContentScriptContext API](https://wxt.dev/api/reference/wxt/utils/content-script-context/classes/contentscriptcontext),
`node_modules/wxt/dist/utils/content-script-context.mjs` and
`content-script-ui/shadow-root.mjs`. Actual framework objects are used by the
regressions rather than a permissive fake of invalidation semantics.

## Validation

Node24.20.0 through the task's `rtk proxy env PATH=...` was used.

- Valid red-before log `rank7-disposal-red.log`: all10 new tests fail against a
  no-op helper and the old provider teardown. Failures show real UI remaining,
  no invalidation and retained active reads/caches; no import/setup error.
- `npm exec -- vitest run src/app/overlay/install-overlay-context-disposal.test.ts src/app/providers/app-providers.test.tsx src/app/providers/installation-erasure-boundary.test.tsx`:
  **14 tests / 3 files passed**, `rank7-disposal-green.log`. Cases cover actual
  WXT runtime.id invalidation at250ms, each lifecycle event before a delayed
  tick, interval/listener cleanup, initially invalid contexts, all three provider
  teardowns, aborted in-flight query signals, no late cache resurrection and
  unchanged host Web Storage/editor values. Runtime send/connect mocks stay
  unused.
- `npm exec -- tsc --noEmit -p tsconfig.json`: exit0,
  `rank7-disposal-types.log`.
- `npm exec -- eslint src/app/overlay/install-overlay-context-disposal.ts src/app/overlay/install-overlay-context-disposal.test.ts src/app/providers/app-providers.tsx src/app/providers/app-providers.test.tsx`:
  exit0, `rank7-disposal-eslint-final.log`.
- Prettier write ran on those four paths; formatting logs retained. Focused
  `git diff --check` passed. An initial unnecessary test type assertion was
  corrected; its first lint failure remains recorded.

No build, install, staging or commit ran for this followup. Root/Q own module
integration, final checks and packaged build; High owns independent blocked-event
replay and rank7 approval. This owner cannot independently approve its own fix.

## Honest disposal limit and authority-doc text for root

On a responsive foreground event loop, the intended disposal latency is the
existing100ms extension reload delay plus the next local250ms validity tick,
approximately350ms after successful completion. This is a target derived from
the schedule, not yet an observed packaged bound. Hidden timers may throttle;
visibility/focus/pageshow checks recheck locally when the page is presented.
There is no periodic background message or keepalive.

This is completion/reload disposal. It does not claim that an untrusted content
script can observe a pending marker inside restricted local storage. Existing
pending-erasure fencing, explicit recovery and the trusted runtime notification
remain in place. Keep separate interruption/restart proofs. Human smoke must
include a missed notification, pending recovery, host-editor preservation and
fresh data after reload; agent/unit/package evidence does not replace it.
