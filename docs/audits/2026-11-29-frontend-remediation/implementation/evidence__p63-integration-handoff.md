# Typed recovery and minimized-response integration correction

Owner `/root/gist_privacy`; independent review is required for these corrections.
This owner does not independently approve P63, P62 or rank7.

`p63-integration-owner-head.patch` contains 13 owner paths against
`ef5ea069ab3f47575ad6e1610729944b41b0322c`. Cached apply check passed without
staging. Frozen files, hashes and ownership are recorded by
`p63-integration-metadata.json` and `work/p63-integration-final/`.

## Behavior preserved

- Existing composite admission failures and the eight intentional replacement
  validation/resumption errors declare `CP_RECOVERY_REQUIRED`. Internal Errors
  retain their original messages and causes. Public RPC replies contain only
  the code and fixed Settings-recovery guidance; restart tests separately assert
  precise internal causes and unchanged local roots. This corrects a real loss
  of recovery guidance found by the full integration run.
- Transfer-owner mismatches remain denied, mapped to `CP_INVALID_REQUEST`
  rather than exposing internal capability-policy copy. No authorization,
  storage admission or queue behavior changes.
- Problems service declares `CP_PROBLEM_NOT_FOUND`; the details route uses that
  code rather than parsing sanitized display text. The existing missing-problem
  page and navigation return without creating catalog or Notes data. High_ui
  owns the matching route error fixture; its behavior assertions are unchanged.
- Overview and Settings tests now throw synthetic private details and expect
  controlled fallback text while preserving recommendation/retry checks.
- Practice mutation fixtures use the actual minimal command response; explicit
  detail fixtures remain full for detail-only methods.
- The GenAI publication test now faults the explicit presence-refresh function.
  Its publication callback verifies the synthetic key is durably readable before
  the refresh rejects. The former first-raw-storage-read fault had moved earlier
  to erasure admission, incorrectly failing before any write/publication.

## Evidence

Node 24.20.0 via the task's `rtk proxy env PATH=...` was used throughout.

Valid red: `p63-integration-typed-errors-red.log` has four failures before the
typed correction (two public codes, transfer classification, service not-found).
First integration run was 107/108; the remaining preview-identity recovery case
identified the additional intentional resumption errors, not a reason to weaken
their guidance. Both logs are retained.

Final command:

```text
npm exec -- vitest run src/extension/background/runtime-error-transport.test.ts src/features/problems/server/problems-service-errors.test.ts src/extension/background/replacement-restart.test.ts src/features/app-shell/components/overview-screen.test.tsx src/features/settings/components/settings-screen.test.tsx src/features/practice/api/practice-api.test.tsx src/features/genai/server/genai-settings-service.test.ts src/app/dashboard/routes.test.tsx
```

**188 tests / 8 files passed**, `p63-integration-second.log`. These exercise the
installed serialize-error bytes and prove no stack, cause, private message or
custom field crosses the new public codes. Existing restart data preservation,
failure/retry and route assertions remain.

- `npm exec -- tsc --noEmit -p tsconfig.json`: exit0,
  `p63-integration-types.log`.
- `npm exec -- eslint src/platform/errors/public-runtime-error.ts src/extension/background/runtime-errors.ts src/extension/background/runtime-error-transport.test.ts src/platform/db/composite-publication.ts src/extension/background/replacement-restart.test.ts src/extension/background/replacement-resume.ts src/features/problems/server/problems-service.ts src/features/problems/server/problems-service-errors.test.ts src/app/dashboard/screens/problem-details-page.tsx src/features/app-shell/components/overview-screen.test.tsx src/features/settings/components/settings-screen.test.tsx src/features/practice/api/practice-api.test.tsx src/features/genai/server/genai-settings-service.test.ts`:
  exit0, `p63-integration-eslint.log`.
- Prettier write ran on those same 13 paths; `p63-integration-format.log`.
- Focused `git diff --check` passed. No build, install, staging or commit ran for
  this integration correction. Root owns the final broad and packaged gates.

## Authority-doc sentences for root integration

The public error boundary preserves recovery semantics with explicit codes:
`CP_RECOVERY_REQUIRED` directs the user to Settings while detailed internal
replacement errors/causes remain private, and `CP_PROBLEM_NOT_FOUND` drives the
recoverable missing-problem route without parsing user-facing display text.
Transfer-owner capability denials return the controlled invalid-request message.

Human smoke additions: open an unknown problem address and confirm the
not-found/Back to Library view without creation; on disposable corrupt replacement
metadata confirm safe recovery guidance, preserved roots and continued write
fencing. Agent synthetic serialization/restart tests do not complete human smoke.
