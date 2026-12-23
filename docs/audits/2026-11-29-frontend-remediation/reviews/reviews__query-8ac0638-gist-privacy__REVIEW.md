# Independent review: overlay-query-mock

Reviewer: `/root/gist_privacy`, independent of implementation owner `/root`.
Accepted fix ID `overlay-query-mock` (rank 47), one distinct pair:
`mock-best-practices/overlay`, at exact commit
`8ac0638847a38f285b55c7e3752d631d0e5196a9`.

The immutable baseline finding, reproduction log and `mock-best-practices`
criterion were inspected. The baseline suite replaced the production query
hook, key factory and enablement policy, allowing a real disabled-query regression
to survive. The new suite partially mocks only navigation from the public client
entry and imports the actual query hook/key/function. Shell responses are stubbed
at the runtime transport. Strict minimal shell fixtures are projected for the
production response contract.

The new case proves that an unknown slug sends no shell read, a known slug
enables exactly one correctly scoped runtime request, the response is cached
under the production key and tagged invalidation refetches new context. Existing
session behavior continues to use that same real boundary.

## Independent positive and negative controls

All commands ran with Node 24.20.0 through the task's `rtk proxy env PATH=...`.
The positive and both controls are separate Git archives of the reviewed commit,
with read-only node_modules symlinks and their own `npm run prepare:wxt` output.
No root product/CI file was edited.

- Positive `npm exec -- vitest run src/features/overlay-session/hooks/use-leetcode-overlay-session.test.tsx src/testing/architecture-boundaries.test.ts`:
  **74 tests / 2 files passed**, including all 56 real-boundary session cases.
  Evidence: `positive-tests.log`.
- Independent disabled-query control changes only the actual
  `useOverlayAppShellData` production option to `enabled: false`. Running the
  new named regression fails on expected `ready` versus actual
  `syncing-problem`; evidence `disabled-query-negative.log`.
- Independent wrong-key control changes only the actual production query key.
  The same regression fails because the expected real-key cache entry is absent;
  evidence `wrong-key-negative.log`.

Both controls use:
`npm exec -- vitest run src/features/overlay-session/hooks/use-leetcode-overlay-session.test.tsx -t 'loads only after a known slug and refetches through the production app-shell key'`.
Each expected negative exits 1 with one failure and 55 skipped cases, establishing
that the regression reaches production policy rather than a reimplementation.

This review does not approve P62/P63 implementation, authored in part by this
reviewer. Their incidental assertions passing in this suite are integration
evidence only; another independent reviewer must close those fix IDs. No browser
or human smoke claim is made by this test-boundary review; final packaged and
human gates remain with root.
