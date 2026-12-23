# Independent mutation gate review

Accepted: `mutation-testing` (rank65), all three `mutation-testing/dashboard`, `/overlay`, `/popup` finding pairs.

Reviewer: `/root/gist_privacy`, independent of the gate/test implementation. Exact immutable commit: `e45438ae07472061bbec480a96dfc5d1ee6362d1`. Source under `source/` is a git archive with its own locked physical dependencies; reviewed gate sources match the commit after controls (`reviewed-source-hashes.json`). Original audit artifacts are unchanged.

The original weak dashboard boundary is now tested using six eligible items with exact expected five-item order. The gate injects six versioned, single-match production-source changes spanning dashboard queue cap, overlay tab/rating/context-query behavior, and popup recommendation/extra-practice behavior. Every mutation must be applied, produce the intended assertion failure, and meet the 100% threshold. Configuration drift and collection errors cannot count as kills. The npm required check includes this gate; existing CI invokes that check and the required-checks aggregate enforces it. Source inspection does not claim a remote CI run.

## Independent execution

All commands ran using Node 24.20.0 and npm 11.19.0 via the approved RTK environment prefix, inside this isolated snapshot:

- `npm ci --ignore-scripts --prefer-offline --no-audit --no-fund` — passed (`npm-ci.log`).
- `npm run prepare:wxt` — passed (`prepare-wxt.log`).
- `npm run test:mutation` — passed (`mutation-positive.log`). Baseline 116 passing assertions across 5 actual test files; all 6 actual source mutations rejected. Each mutation has exactly one intended assertion failure. Logs/JSON preserved in `positive-artifacts/`.
- `node controls.mjs` from this review directory — passed (`controls.log`, `controls.json`). The actual gate rejects a surviving no-op mutation (applied=true, score 0%, exit 1), missing source match (applied=false, score 0%, exit 1), and missing target assertion (score 0%, exit 1). Each has its own logs/artifacts. The reviewed mutation configuration was restored exactly.

The score is explicitly a six-mutant behavior-boundary sample, not a repository-wide effectiveness percentage. Full `npm run check`, build/store, packaged flows, and human smoke remain parent-owned final validation gates; they were not rerun for this narrowly scoped automation review. The original finding is verified by actual correct/incorrect behavior discrimination rather than a general-suite pass alone.
