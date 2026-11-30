# Independent rank7 review

Reviewer: `/root/high_ui`. I did not implement the erasure service, boundary, validity helper or provider teardown. Reviewed fix `local-data-erasure`, rule `right-to-erasure`, dashboard/overlay/popup: all3 affected pairs accepted at packaged source `fc5a1bf688f122f4972a344356e5ba35f03357cb`, including the correction in `14979f97`. Implementation began at `68fb73e2dd2f758ffe63f043bfcd02ca839c5e45`.

## Criteria and source

I read the original prioritized remedy, `corpus/by-slug/right-to-erasure.json`, privacy notes and browser evidence. The baseline reset left prior database roots/payloads, provider credentials and sync metadata recoverable. The remedy must preserve a distinct recoverable reset and expose confirmed complete local erasure, accurately describing remote copies separately.

The reviewed service uses a durable resumable marker, exclusive admission/write fences, fresh SQLite serialization after VACUUM, CAS-protected old-generation/archive-store purge, Chrome local/session cleanup, optional granted identity-cache cleanup, owned cache/capture cancellation, and a completion receipt that cannot replay erasure against later fresh data. Boundary events require a trusted extension sender. No host storage, extra Chrome grant, remote provider call or remote-copy deletion is added.

The initial implementation's missed-tab-message disposal assumption was not valid: WXT removes its UI only after a local validity read triggers invalidation. I reproduced retained private overlay DOM after a deliberately rejected delivery and real extension reload. The rejected storage-event proposal would have violated the existing TRUSTED_CONTEXTS boundary; it was not implemented.

The final correction uses the existing WXT context's250ms local validity interval and immediate visibility/focus/pageshow checks, with no worker IPC or storage access. The normal WXT removal unmounts React; AppProviders cancels/clears its owned query and mutation caches. Guards prevent a stale async mount after invalidation. Hidden timers can throttle; this checks completed/reloaded context invalidation, not an interrupted pending-marker read from the host.

## Actual packaged proof

All profiles are disposable, use synthetic private titles/notes/code/key/metadata and a synthetic LeetCode page, and block other HTTP. Native toolbar evidence uses the actual Chrome action target. No live account or provider/network erasure is claimed.

`browser.json` retains the original b0061c18 runs:

- Normal completion and forced Chrome-local cleanup interruption/retry: all IndexedDB stores and Chrome local are checked for the sentinel. Old archive stores are empty, only the fresh root/core/seed scopes remain, credentials/metadata/private Web Storage are removed, and no pending marker remains. The failed cleanup retains its marker and exposes a working Retry erasure. Actual reload is explicitly deferred8s only in these two storage-inspection profiles.
- Failed overlay delivery with actual reload: retained private DOM is the recorded negative case; it is not overwritten by corrected evidence.

`fc5a1bf6/browser.json` independently replays that exact delivery failure against the real corrected package with actual reload. Dashboard Notes, overlay Notes and the native popup first show the sentinel. After erase, the native popup reports disposal and closes, dashboard context closes, and the entire extension overlay host disappears; no private text/input remains. Host local/session values stay intact. The observer records removal403ms after confirmation, including erasure work. The content script still receives `Access to storage is not allowed from this context.` for Chrome local; the secret boundary was not relaxed.

Chrome158's CDP-loaded unpacked extension becomes disabled as an unsupported developer extension on runtime.reload. This prevents fresh post-reload page reopening in that harness; it does not prevent observing old-context disposal. The normal/retry storage proof deliberately precedes reload, while the final fault proof uses real reload. Neither is represented as human/store-installed restart proof.

## Validation

The current reviewed erasure/disposal command passes all12 focused files (see `fc5a1bf6/erasure-tests.json` for exact count/results). It covers real SQLite/archive purge, interrupted phases, idempotent receipts, stale write fences, boundary admission, contract/UI retry, actual WXT lifecycle callbacks, query cancellation/cache clearing and delayed responses. A separate focused4-file disposal command also passes (`fc5a1bf6/disposal-tests.json`). Prior deeper14-file254-test result is retained at the remediation root as `rank7-independent-tests.json`.

Exact final command (Node24.20.0):

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx vitest run src/extension/background/installation-erasure-service.test.ts src/extension/background/installation-erasure.integration.test.ts src/extension/background/installation-erasure-queue.test.ts src/platform/db/installation-erasure.test.ts src/platform/chrome/installation-erasure-client.test.ts src/platform/storage/installation-erasure-state.test.ts src/features/backup/api/installation-erasure-contracts.test.ts src/features/backup/components/installation-erasure-panel.test.tsx src/app/overlay/install-overlay-context-disposal.test.ts src/app/providers/app-providers.test.tsx src/app/overlay/overlay-entry-mount.test.tsx src/app/providers/installation-erasure-boundary.test.tsx --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/reviews/rank7-high-ui/fc5a1bf6/erasure-tests.json
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin REVIEW_DIST=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/test-results/frontend-remediation-2026-11-29/work/review-fc5a1bf6-source/dist/chrome-mv3 PLAYWRIGHT_CORE=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/node_modules/playwright-core REVIEW_SCENARIO=failed-overlay-delivery node test-results/frontend-remediation-2026-11-29/reviews/rank7-high-ui/replay-fc5.mjs
```

No implementation objection remains. Logical extension-owned erasure is not an OS/disk forensic-wipe claim; remote user-owned copies are separately disclosed. Human installed-extension happy-path/edge-case smoke and screenshot proof remain a distinct gate. The15 baseline unverified rows remain separate from these accepted findings.
