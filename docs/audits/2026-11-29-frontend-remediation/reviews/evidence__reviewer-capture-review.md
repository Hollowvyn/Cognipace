# Independent capture cache review

Reviewer: `/root/audit_plan_review` (not the implementer). Fix98 `unbounded-capture-caches`; affected finding: `memory-leaks / overlay`. Baseline: cd12f10feb692980a503f7b8d5aa3fc5a0a2e2a3. Implementation: f9bd6dff02967f0520a6b686bcb69f4fffc38631; durable-consumer caller: 68fb73e2dd2f758ffe63f043bfcd02ca839c5e45. Reviewed committed sources and verified cache source/tests remain byte-identical to f9bd6dff at review tip34ba61ceaa2b7e772c05d606c681c03fa519ca01 (git diff empty).

## SPEC — source and focused behavior accepted; packaged repetition pending

Read the original prioritized remedy, overlay coverage assessment and complete `corpus/by-slug/memory-leaks.json`, plus baseline service. Baseline uses four unbounded Maps, retaining completed results and attempt aliases throughout the worker lifetime. New metadata/content/submission-ID/attempt caches have both count and serialized-byte caps. Reads refresh LRU ordering, replacement first removes the old byte contribution, oversized bodies are not retained, and oldest entries are evicted until both bounds hold. Count caps are64/16/32/32; byte caps512KiB/4MiB/4MiB/4MiB. This is bounded retention, not a precise heap-byte measurement.

The trusted archive handler releases only the attempt alias after `archive.status === saved`. Unsaved, missing/pending, identity-conflict, expired/stale scope and rejected promises cannot reach that condition. Durable archive publication produces saved only after upsert; an invalidation failure may safely acknowledge the already-durable capture. Retry keeps unsaved aliases, while later durable acknowledgement releases them. Bounded submission-ID recovery stays available for subsequent consumers. No new network, persistence, permissions or caller authority is introduced.

## QUALITY — accepted for reviewed paths

Independently ran Node24.20.0:

- `rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin npm run test -- src/features/leetcode-capture/server/leetcode-capture-service.cache.test.ts src/features/leetcode-capture/server/leetcode-capture-service.test.ts src/extension/background/register-handlers.test.ts` —3files176tests PASS. Covers repeated34attempts in one service lifetime, eviction of oldest ID/attempt aliases, retained newest IDs, oversize body bypass, partial-to-complete retry, explicit refresh, host isolation, exact matching and saved/unsaved caller acknowledgement.
- `npm run test -- src/extension/background/submission-archive-service.test.ts` —1file7tests PASS. Source reviewed for no-lease/invalid-lease, legacy-candidate, durable-save-with-invalidation-retry and conflict behavior.

No code objection. Packaged Chrome repetition over one worker lifetime remains a browser confirmation task at the later frozen tip; the original live LeetCode403 is not replaced by a claim of live-host evidence. This source/focused-test review alone does not claim that pending browser criterion or human smoke has passed.

## Packaged confirmation after worker correction — accepted

At frozen tipd1e34c3525370a78606ad990975f7569690e1a64, `reviewer-capture-browser.json` records3/3 checks PASS in Chrome158 with one continuously alive worker and a disposable profile. Real extension-isolated-world RPCs exercised70 distinct metadata/complete-statement keys,34 submitted-result IDs/attempt aliases, newest-key reuse and oldest-key refetches. An expired (non-saved) archive acknowledgement retained the cached result; a genuine durable synthetic archive saved acknowledgement released its attempt alias, and a subsequent pinned-ID consumer reused the bounded ID cache. The browser edge case is expired, not an invented unsaved acknowledgement; the distinct unsaved handler path is covered by the independently run unit tests. All LeetCode responses were a labelled local worker-fetch fixture, not live LeetCode.

SPEC and QUALITY accepted for `memory-leaks / overlay` at the corrected packaged tip; separate human smoke remains outstanding. Original startup-blocker evidence at a2e6ae41 is retained.
