# Independent P62/P63 review

Reviewer `/root/high_ui`. Accepted at immutable packaged source `d982dc39f1560d672a254df0e3c57cf6d7360e3f`:

- `excess-shell-data`: `data-minimisation` on dashboard, overlay and popup —3 pairs.
- `extension-rpc-error-details`: `stack-trace-exposure` on dashboard, overlay and popup —3 pairs.

I did not implement these read-model projections, the public error policy or the transport/boundary containment. I authored separate i18n formatting used by some callers; this review does not self-approve those I fixes.

## Baseline and source

I checked the original prioritized remedies, privacy/security verdicts and captured payload/error-transport evidence. Baseline overlay bootstrap transferred full historical practice logs; ordinary popup/Overview obtained unused settings and queue data. Background failures were serialized by the installed messaging library with internal Error properties.

The final shell contracts and service explicitly project consumed fields. Popup settings contain appearance and study mode, queue preview is capped at3, and Overview has a capped5-item preview plus due count/progress. Dashboard appearance has its own small endpoint. Overlay receives normalized scheduling/timing plus a latest-attempt projection with five fields; histories/free-text logs remain in the explicit detail endpoint. The owning worker still uses existing internal services; this is a surface-transfer minimization claim, not a claim that every internal database query was redesigned.

The worker-only listener wrapper contains synchronous throws and rejected handler results before the messaging serializer. Its plain error DTO has an allowlisted code and a controlled message. It ignores supplied messages/custom fields even when the code is known. Diagnostics retain only method/category and bounded background coordinates/cause categories; hostile accessors, cyclic causes and logging failures are contained. Clients accept only declared public codes and otherwise choose fixed fallbacks. Not-found/recovery/Notes exceptions preserve their typed semantics. The render boundary stores only a failed flag and uses controlled retry copy rather than retaining/rendering the thrown Error.

## Actual packaged evidence

`d982dc39/shell-privacy-errors.json` and its three screenshots use one fresh disposable Chrome158 profile, repository synthetic backup extended to five private practice logs, a synthetic local provider model/key, and a synthetic LeetCode host. Other HTTP is blocked; no real provider/account/request or third-party disclosure test is used.

Actual Chrome RPC was invoked from the dashboard, real isolated content-script context and actual native toolbar target. All three shell replies omit the private history/model/key sentinel. Dashboard has no full settings or queue collection; popup has only appearance/practice settings and<=3 preview entries; overlay latest attempt has only elapsedSeconds/id/isCorrect/rating/reviewedAt and no log/history. An authorized on-demand detail request still returns all5 authored histories, proving data was projected rather than deleted. Instrumented actual Overview startup calls `app.getShellData`, `settings.getAppearance`, `sync.getStatus` and `sync.requestOpenCheck`, with no full `settings.getSettings` call.

For transport, a temporary worker clock dependency throws an Error with a synthetic private message, cause, local filename, Authorization field and custom payload. Each actual surface receives exactly `{err:{code:'CP_REQUEST_FAILED',message:'CogniPace could not complete this action. Try again.'}}`; no stack/cause/name/custom field or private sentinel crosses the boundary. This uses the existing registered handler, not an added test endpoint. The dependency is restored afterward.

With the fault active, the dashboard shows fixed Overview failure/Retry guidance, the expanded overlay shows the controlled action error, and the native toolbar shows the controlled message plus practice recovery/Retry. No private error text appears. Removing the fault and reloading recovers the surfaces. Query retry states are allowed to settle before assertions. An earlier Intl-method fault did not trigger because that formatter path was already cached; `shell-privacy-errors-clock-setup.json` preserves that harness setup attempt separately. It is not a product failure or sanitized-error pass.

## Focused validation

`d982dc39/security-privacy-tests.json`:264/264 tests across11 files passed in the physically installed immutable d982 source. This includes real serializer/deserializer bytes, all-three-surface render fallbacks, typed recovery/not-found behavior, replacement restart safety, caller fixed-message handling, popup load/retry and summary projections.

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npx vitest run src/features/app-shell/server/app-shell-service.test.ts src/extension/background/register-handlers.test.ts src/features/practice/api/practice-api.test.tsx src/extension/background/runtime-error-transport.test.ts src/app/providers/error-boundary.test.tsx src/utils/errors.test.ts src/features/notes/hooks/use-problem-notes-controller.test.tsx src/app/popup/popup-shell.test.tsx src/features/app-shell/hooks/use-popup-app-shell-controller.test.tsx src/features/problems/server/problems-service-errors.test.ts src/extension/background/replacement-restart.test.ts --reporter=json --outputFile=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/test-results/frontend-remediation-2026-11-29/reviews/notes-analytics-high-ui/d982dc39/security-privacy-tests.json
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin REVIEW_SHA=d982dc39f1560d672a254df0e3c57cf6d7360e3f REVIEW_DIST=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/test-results/frontend-remediation-2026-11-29/reviews/i7-d982dc39-gist-privacy/source/dist/chrome-mv3 PLAYWRIGHT_CORE=/Users/tobiolutimehin/.codex/worktrees/ux-pattern-inventory/cognipace-v2/node_modules/playwright-core node test-results/frontend-remediation-2026-11-29/reviews/notes-analytics-high-ui/shell-privacy-errors.mjs
```

No implementation objection remains for62/63. User-supplied diagnostic data was synthetic and local. Human installed-extension happy-path/edge-case smoke remains a separate required gate, and the15 baseline unverified rows remain separate from these accepted findings.
