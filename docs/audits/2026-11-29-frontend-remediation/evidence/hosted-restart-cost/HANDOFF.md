# Hosted replacement Retry test follow-up

Implementation owner: `/root/gist_privacy`. Independent specification and
quality reviewer: `/root/final_independent`. Base:0b289db190f6337183cc03839fd0b41bc3bf806b.

## Diagnosis and change

The hosted Check's generic problem-delete case reached5002.20097ms against the
unchanged5000ms limit. Sibling reset/problem-reset cases took4762/4463ms. The
failed hosted report remains unchanged in `evidence/hosted-46352008346/`.

The initial suspicion of redundant fixture setup was rejected by measurement.
Timing-only V8 copies use the exact real modules, initial registered restore,
scope fault, new-document worker restart, registered Retry and original
assertions. All three snapshots are589824bytes. The deep byte matcher alone
takes1265/1229/1305ms; actual durable Retry takes204–278ms and the restarted
module boot32–35ms. Reusing the existing complete-byte helper takes
0.275/0.114/0.142ms. Complete old/native diagnostic production coverage maps have
zero differences, independently checked across626 entries by the reviewer.

Only maintained file: `src/extension/background/replacement-restart.test.ts`.
Its generic-loop byte assertion now calls the same-file native full-byte helper.
The helper retains typed kind and compares the entire exact byte window,
including length. Two controls added to its existing regression reject an
identical prefix with an extra byte and identical bytes with a wrong typed kind.
Existing corrupt-byte, cross-realm view-window, metadata and key controls remain.

All three command variants, full initial fixture, real registered handlers,
IndexedDB, scope-cutoff fault, module restart, original command/candidate IDs,
snapshot revision/archive/dataset/scopes, no repeated SQL and no-network checks
are unchanged. No timeout, hook, skip, source inventory, production behavior,
dependency or maintained configuration changes.

## Actual validation

Node24.20.0 was selected for every npm command with:

```sh
rtk proxy env PATH="${COGNIPACE_AUDIT_NODE24_BIN}:/opt/homebrew/bin:/usr/bin:/bin"
```

Commands after that prefix:

```sh
npm exec -- vitest run src/extension/background/replacement-restart.test.ts --testNamePattern='registered generic Retry restores' --coverage --coverage.reportsDirectory=test-results/frontend-remediation-2026-11-29/evidence/hosted-restart-cost/baseline-coverage --reporter=default --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/evidence/hosted-restart-cost/baseline-results.json
npm exec -- vitest run --config=test-results/frontend-remediation-2026-11-29/evidence/hosted-restart-cost/profile-refined.config.mts --testNamePattern='registered generic Retry restores' --coverage --reporter=default --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/evidence/hosted-restart-cost/profile-refined-results.json
npm exec -- vitest run --config=test-results/frontend-remediation-2026-11-29/evidence/hosted-restart-cost/profile-native.config.mts --testNamePattern='registered generic Retry restores' --coverage --reporter=default --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/evidence/hosted-restart-cost/profile-native-results.json
npm exec -- vitest run src/extension/background/replacement-restart.test.ts --coverage --coverage.reportsDirectory=test-results/frontend-remediation-2026-11-29/evidence/hosted-restart-cost/final-coverage --reporter=default --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/evidence/hosted-restart-cost/final-results.json
npm exec -- eslint src/extension/background/replacement-restart.test.ts
npm exec -- prettier --check src/extension/background/replacement-restart.test.ts
npm exec -- tsc --noEmit -p tsconfig.json
```

The original three-case local baseline passes with3791/2035/2002ms; this does
not replace or erase the hosted timeout. Paired diagnostic cases retain all
original paths and establish the isolated comparison cost. The final actual
maintained full-file run is **24PASS,0FAIL,0SKIP**. Generic reset/problem-reset/
problem-delete durations are761/773/730ms under the same5000ms limit. ESLint,
Prettier and whole-tree TypeScript checks pass. Logs, JSON, diagnostic copies,
coverage maps and the exact owner patch/hash are in this directory.

An initial ignored diagnostic copy missed two relative-module rebases and
failed resolution before collecting tests. `initial-resolution-*` retains that
setup failure; it is not performance evidence. Subsequent copies rebase all five
relative module paths to the same original background modules. Maintained source
was untouched until root and independent SPEC acceptance and paired measurement.

## Review and remaining gates

Root and independent SPEC accepted the exact narrow plan. Independent QUALITY
accepted source SHA256
`99aa9c92212ea3e5a47f67cd10223bdfed2095a5d0528ecc75381cedd9df7005`;
see `reviews/final-independent/hosted-restart-cost/REVIEW.md` and
`independent-review.json`. The resulting commit is recorded in `commit.json`.

Skipped here: `npm run lint` and `npm run check` are the coordinator's combined
full-tree/hosted gates, not replaced by focused results. `npm run build`,
`npm run zip`, `npm run store:check`, `npm run db:check` and `npm run db:generate`
were not repeated for this test-only assertion change: no product, package,
schema or migration source changed. The parent owns final canonical validation.
No new product smoke flow is introduced; the PR's existing mandatory human
happy-path/edge-case proof remains outstanding separately. No push, real-data
mutation or external ledger write was performed by this implementer.
