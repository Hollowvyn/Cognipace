# Overlay14/22 corrective implementation handoff

Author: `/root/audit_plan_review`. Production source is frozen for coordinator
commit and independent review. This author cannot approve ranks14/22.

## Exact owned source paths

- `scripts/overlay-esm-build.ts` (new): targeted production isolated-entry hook,
  final ES minification, one graph, actual static-closure assertion, emitted
  classic bootstrap and private map.
- `wxt.config.ts`: hook and exact JavaScript WAR declaration, static JS URLs;
  existing dynamic CSS, grants, hosts, CSP and MAIN editor preserved.
- `src/app/overlay/overlay-startup-recovery.ts` and `.test.ts` (new): cataloged
  generic recovery, explicit reload, stale/runtime/route guards, no focus theft,
  owned body/shadow host and disposal.
- `src/app/overlay/overlay-entry-mount.test.tsx` (new): real WXT invalidation
  while asynchronous preparation is pending, valid mount and navigation race.
  Production entry wiring was already included in14979f97.
- `src/testing/overlay-esm-build.test.ts` (new): exact hook predicate,
  fail-closed config, actual emitted/shared-instance execution and a real build
  regression that forces IIFE and fails the same split assertion.
- `src/features/notes/client.ts` (new) and
  `src/features/overlay-session/hooks/use-leetcode-overlay-session.ts`: lightweight
  value-hook entry; component prop type remains an erased Notes import.
- `scripts/validate-store-build.mjs` and `.test.mjs`: independent literal
  resource/host/flag checks; missing files, broadened paths, worker/maps, wrong
  JS/CSS flags rejected; default and Drive cases.
- `docs/architecture.md`,
  `docs/superpowers/plans/2026-11-29-overlay-module-bundling.md`, and the appended
  corrective-phase paragraph in the master remediation plan.

The current uncommitted `src/lib/i18n/messages.ts` compact-time additions and
Analytics edits belong to `/root/high_ui`, not this phase. Root owns package,
coverage and CI. Q's separate `tests/e2e`/Playwright source remains the next gate
commit; its new `overlay-modules.pw.mjs` provides permanent packaged proof for
this phase and depends on that harness.

## Design and compatibility evidence

Coordinator and `/root/high_ui` independently accepted the original phase and
the explicit static-JS compatibility addendum before production changes. The
initial `use_dynamic_url:true` run failed: Chrome redirected the UUID module to
the static extension origin, then rejected relative shared imports. Those
failures remain in `overlay-esm-development-browser.log` and
`overlay-esm-development-diagnostic-second.log`. The accepted correction keeps
CSS dynamic and permits only the same JS paths on the two existing LeetCode
origins. Its stable-ID probeability tradeoff is recorded in the plan.

## Verification actually run

All commands use Node24.20.0 through `rtk proxy env PATH=...`.

- `npm run test -- src/app/overlay/overlay-entry-mount.test.tsx src/app/overlay/overlay-startup-recovery.test.ts src/testing/overlay-esm-build.test.ts src/features/overlay-session/hooks/use-leetcode-overlay-session.test.tsx src/features/notes src/app/overlay/install-overlay-context-disposal.test.ts`:272/38 pass before the final minification/store-policy correction; log
  `overlay-esm-focused-final.log`.
- `npm run test -- src/testing/overlay-esm-build.test.ts src/app/overlay/overlay-entry-mount.test.tsx src/app/overlay/overlay-startup-recovery.test.ts scripts/validate-store-build.test.mjs`:51/4 pass after those corrections;
  `overlay-esm-boundary-verified-tests.log`.
- Final body-host correction:11/2 recovery/mount tests pass;
  `overlay-esm-recovery-final-tests.log`.
- Focused typed ESLint and full `npx tsc --noEmit`:pass;
  `overlay-esm-lint-final.log`, `overlay-esm-types-final.log`.
- Isolated development-source production default and synthetic Drive builds:
  pass; actual store validator passes both. Logs
  `overlay-esm-development-build-final.log`,
  `overlay-esm-final-development-store.log`,
  `overlay-esm-development-drive-build.log`,
  `overlay-esm-development-drive-store.log`.
- `node tests/e2e/run-linux.mjs --package=test-results/frontend-remediation-2026-11-29/work/overlay-esm-development-source/dist/chrome-mv3 --grep=@modules`:
  all5 pass in pinned Linux Chromium/Node24 Docker; synthetic DOM/worker data,
  actual extension worker/RPC handshake, real keyboard/mode transitions, no host
  focus theft, expanded JS/style deferred until expansion, exact resources denied
  to an unrelated synthetic origin, and missing/evaluation/async-startup failure
  controls followed by explicit reload recovery. Log
  `overlay-esm-final-development-browser.log`; report
  `test-results/packaged-linux/run-1796001446258`.

The module-network attachment is extracted at
`overlay-esm-development-actual-module-network.json`:763,221 initial JS bytes,
15,210 expanded style bytes loaded through the deferred chunk; both the static
extension and dynamic stylesheet UUID origins are recorded. The initial static
closure includes the real module and every shared import. Origin probes are
extracted at `overlay-esm-development-resource-origin-boundary.json`.

## Remaining gates

Development builds are explicitly labeled, not exact committed-source claims.
The final recovery host's insertion into body was unit verified after that
development browser run. Build an immutable exact-SHA package after commit and
replay the5 module tests, every affected14/22 pair and general full validation
with a different reviewer. Q axe/journeys/visual baselines/negative controls and
hosted-runner timing calibration continue on that final package. Human installed
extension happy/edge smoke with visual proof remains separate and required.
