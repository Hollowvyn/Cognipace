# Independent build, startup and security review

Reviewer: `/root/audit_plan_review`, independent of the root implementer.
Original audit evidence/criteria and committed changes were inspected. Static and
browser proof used the frozen exact-SHA package and private map directory built
from `a29e80948f7b68c0a9995034bc88618af57d79dc`.

## Spec compliance

Approved:

- `production-library-debug-logging`, `missing-production-source-maps`,
  `unminified-sqlite-opfs-helper`, `generated-head-css-order` at
  `e448a06241e1434216a02f64b9726365d56befa1`.
- `zod-jit-capability-probe`, `extension-csp-directives` at
  `bcba72935026b2f4ee5c95fe075760b97a4fd5f7`.
- `dashboard-tab-icon`, `extension-startup-fallback` at
  `a29e80948f7b68c0a9995034bc88618af57d79dc`.

The exact affected rule/surface pairs were checked: debug cleanup on dashboard
and popup; hidden maps/minification/jitless across dashboard/overlay/popup;
CSS order/CSP/startup fallback on dashboard and popup; favicon on dashboard.

The package contains no public map files or sourceMappingURL links. Nine maps are
retained outside dist under the exact SHA, with verified map and matching-JS
digests, directory mode 0700 and map mode 0600. A representative generated overlay
frame at `content-scripts/leetcode.js:148:40366` round-trips to
`src/features/overlay-session/components/overlay-shell.tsx:41`. This is a known
mapped-frame check, not a claim that a real user error was captured. The synthetic
invalid RPC was rejected; its transported error supplied no usable application
stack in this harness.

FSRS console.debug calls are absent from client startup chunks/content code.
SQLite worker/background diagnostics remain, preserving vendor failure paths.
The OPFS helper shrank from 32,289 to 13,115 bytes and retains the original
copyright-disclaimer/blessing and worker message effects. Both generated HTML
documents place their stylesheet before module and modulepreload tags.

Jitless setup is the first source import in all five execution worlds. The
regression test forbids Function construction and parses valid/invalid bounded
objects without a capability probe. Packaged dashboard startup and a rejected
synthetic runtime request produced zero unsafe-eval policy violations. The
unchanged WASM allowance still supports the real packaged database. Added base
and native form actions were defensively attempted against example.invalid in
dashboard and popup: both base-uri and form-action policy violations were
observed, with no navigation. Client-handled forms remained usable in the P/L
browser flow. No Chrome grants were added.

Chrome decoded the declared packaged SVG favicon into visible pixels. Blocking
the module bootstrap in both entrypoints left actionable static recovery copy;
both generated documents also contain the explicit noscript explanation.

## Implementation quality

Approved for those eight fixes at the commits above. Build postprocessing keeps
maps outside the extension package, verifies artifact identity in a manifest and
preserves vendor licensing. The security changes constrain existing behavior
without adding data destinations or permissions. UI bootstrap recovery remains
available when React does not start.

`reminder-transparent-icon` at `54ea4b75` was source-reviewed: the notification now
uses the existing `/icon-128.png`. **Its completion remains pending** the exact
configured-image decode/visible-alpha regression gate and transparent mutation
proof that the coordinator is adding. Do not mark that fix complete from this
report alone.

## Validation and limitations

Exact commands used Node 24.20.0 via:

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin
```

- `npm run test -- scripts/build-artifact-hygiene.test.mjs src/platform/validation/configure-zod.test.ts`
  passed three tests in two files.
- `node test-results/frontend-remediation-2026-11-29/work/reviewer-artifacts.mjs`
  passed ten artifact/browser checks, zero errors. Results:
  `reviewer-artifacts.json`, `reviewer-dashboard-recovery.png`,
  `reviewer-popup-recovery.png`.
- `npm run store:check` from `work/review-a29e8094-source` passed for the exact
  production manifest and four icon files.

No shared build/install/Git mutation was performed by this reviewer. Full final
check/build/zip and actual ZIP inspection remain the coordinator's integration
checks. Private map retention is local/manual under the documented release gate;
hosted runners discard their workspace and no public GitHub artifact upload is
claimed. A real captured-error symbolication workflow, optional Drive runtime,
live LeetCode/provider integration and human smoke are not claimed. The 15
baseline unverified rows remain separate from these findings.
