# Assessment output recovery implementation plan

The approved [design](../specs/2026-11-28-assessment-output-recovery-design.md)
covers the submitted-code assessment in one phase. Use Vitest native-wire
fixtures with the pinned AI SDK and verify the overlay using its existing
controller and component.

## Reproduce and recover

1. Add an authored Group Anagrams regression through
   `src/features/leetcode-review-assistant/server/code-analysis-recovery.test.ts`.
   Exercise the real `analyzeCode` and SDK, substituting only the provider
   wire. Verify a fenced report and omitted Consider are accepted after one
   request, malformed/truncated/inconsistent output retries once, and a mixed
   outage/output failure cannot take a third request.
2. Add assessment-only output recovery in `src/lib/ai/types.ts` and
   `src/lib/ai/generate-json.ts`. Classify finished JSON parse failures,
   validation failures, and token cutoffs using SDK error types and finish
   reasons. Use a fixed instruction on the second attempt and the existing
   transport retry budget and abort signal.
3. Preprocess the optional note and run the existing consistency check in the
   generation schema at `src/features/leetcode-review-assistant/server/code-analysis-service.ts`.
   Keep the transmitted schema and the runtime report contract identical.
4. Update the overlay controller and tests under
   `src/features/overlay-session/hooks/use-leetcode-code-analysis*` for
   Retry/Settings after unusable output or refusal. Retain the existing
   request identity, cancellation behavior and review workflow.

## Verification and handoff

- Run the new native-wire and overlay tests before and after implementation.
  Also run the existing adapter, feature service, runtime service and overlay
  component tests.
- Run `npm run lint`, `npm run check`, `npm run build` and Prettier for touched
  files. Document the Group Anagrams happy path and provider failure smoke
  cases and record which evidence came from fixtures or a live provider.
- Open the requested draft PR. The reviewer can take it out of draft after the
  required human installed-extension smoke and attached proof.
