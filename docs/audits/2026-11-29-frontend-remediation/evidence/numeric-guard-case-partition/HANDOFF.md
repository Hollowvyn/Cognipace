# Numeric inventory validation handoff

Committed `04361d9f9cd968e4554075c47527b62a73baf9a4` (`test(i18n): attribute numeric inventory failures by source`). Exactly two paths changed: the existing numeric test and its independently accepted case-boundary plan. No push or external-ledger write was performed.

The first hosted Check failed the monolithic inventory at 8709.81ms; the second failed it at 6417.3ms. Neither reported a numeric finding. Both raw hosted failures remain preserved. Five measured semantic shortcuts did not provide reliable headroom, so none was implemented.

The final change preserves the complete Program and exact source predicates, visitor, canonical exceptions, callable proofs and both existing control-test bodies. It registers 197 sequential named production cases with full unique source paths. Each retains the default 5000ms limit. This explicitly increases the inventory's theoretical aggregate allowance from 5000ms to 197×5000ms=985000ms. It changes correctness-test boundaries and attribution; it does not claim to reduce compiler work or preserve the former aggregate allowance. All type queries remain inside the actual source callbacks. There is no prewarm, concurrent case execution, new exclusion, name allowlist or mutable case-filter accounting state.

Final actual V8 coverage result:199/199 cases pass, including 197 production cases and the two unchanged semantic controls. Production case durations total 3385.25ms; the longest source case is 281.71ms. All cases total 4057.28ms; the longest helper is 671.33ms. The reported file span is 4061.33ms; JSON run start through the last case is 13951.33ms, including unchanged runner collection/Program construction. These are focused guard results; its AST inspection executes no app implementation, so its 0% production coverage is expected and does not certify coverage floors. The full hosted Check remains required.

Evidence in this directory:

- `protected-bodies-final.json`: exact source SHA256 `e95611ee5452a62def78f062cf07badf5065f2783fc1dd3e4b19add689879cc1`; initialization, visitor, proof helpers and both control bodies byte-identical; source-selection condition ASTs identical.
- `paired-final-comparison.json`, `original-final.json`, `partitioned-final.json`: exact current Program/source ordering and per-file node counts; 197 production sources/191793 nodes. With one virtual control the Program has 2372 sources and visits 192472 nodes. All 21 findings exactly match each other and the prior reviewed fingerprints; the virtual source has zero syntax/semantic diagnostics. Canonical identifiers, CSS, native input and datetime exceptions remain clean.
- `coverage-final-test-results.json`, `coverage-final-summary.json`, `coverage-final.log`: actual maintained 199-case V8 run with full unique labels and unchanged per-case limit. Earlier object-label/truncation evidence remains preserved separately; final labels use direct string formatting without global formatter changes.
- `late-positive-results.json`: all200 isolated cases pass, comprising the maintained 199 plus a fixture-validity case.
- `late-negative-results.json`, `late-source-control-summary.json`:199 pass and exactly one failure in `formats typed numbers before constructing presentation strings: src/features/problems/components/library/problem-row-actions.tsx`, reporting the synthetic 123456 numeric child. The fixture-validity case passes. A copied test and CompilerHost append the sentinel only in memory; no maintained production source or validation configuration was mutated. The complete negative exit 1 is expected proof.
- `typecheck.log`, `eslint.log`, `prettier.log`: all commands exit 0.

The earlier 2373-source/192454-node proof is reconciled in `../numeric-guard-hosted-profile/prior-inventory-reconciliation.json` and `prior-production-comparison.json`. It included a 679-node virtual control and a reviewer-only source under `src/testing/`. Both revisions select the same 197 production paths. Later Retention commits add 18 production nodes, explaining 191775→191793; no production source disappeared.

Exact validation commands used Node 24.20.0 under the required RTK prefix and pinned PATH:

```sh
node test-results/frontend-remediation-2026-11-29/evidence/numeric-guard-case-partition/original-final.mjs
node test-results/frontend-remediation-2026-11-29/evidence/numeric-guard-case-partition/partitioned-final.mjs
npx vitest run src/lib/i18n/numeric-consumption.test.ts --coverage --coverage.reportsDirectory=test-results/frontend-remediation-2026-11-29/evidence/numeric-guard-case-partition/coverage-final --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/evidence/numeric-guard-case-partition/coverage-final-test-results.json
npx vitest run --config test-results/frontend-remediation-2026-11-29/evidence/numeric-guard-case-partition/late-source-positive-final.config.mts --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/evidence/numeric-guard-case-partition/late-positive-results.json
npx vitest run --config test-results/frontend-remediation-2026-11-29/evidence/numeric-guard-case-partition/late-source-negative-final.config.mts --reporter=json --outputFile=test-results/frontend-remediation-2026-11-29/evidence/numeric-guard-case-partition/late-negative-results.json
npx tsc --noEmit
npx eslint src/lib/i18n/numeric-consumption.test.ts
npx prettier --check src/lib/i18n/numeric-consumption.test.ts docs/superpowers/plans/2026-11-29-numeric-inventory-case-boundaries.md
```

All command paths are relative to the clean checkout. The control configs isolate only their copied tests; maintained validation config is unchanged.

Fresh `/root/final_independent` accepted design/SPEC before implementation and final QUALITY after independently matching source bodies, raw paired records, V8 cases and the actual late-source positive/negative result. Its report is `reviews/final-independent/numeric-case-partition/REVIEW.md` with `independent-review.json`; committed-blob binding follows the supplied SHA. A new full `npm run check` was not repeated locally because the coordinator owns the required clean hosted Check with all integrated fixes; earlier native failures remain visible. No full-coverage pass is claimed by this focused handoff. Human product smoke remains separate and pending.
