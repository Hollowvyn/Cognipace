# Numeric presentation inventory case boundaries

The first hosted Check failed the complete numeric inventory at 8709.81 ms
against its 5000 ms case limit. It reported no numeric finding. This is a
static correctness inventory, separate from the packaged product startup and
interaction budgets.

The unchanged current guard traverses 197 eligible production sources and
191793 AST nodes from its complete 2371-source TypeScript Program. V8-covered
profiling attributes 3584 of 3754 ms to contextual type queries. Five measured
variants produced 3392–4057 ms; even cutting expression queries from 2837 to
1189 mostly shifted inference into symbol queries. None provides reliable
headroom for the hosted case. Do not implement those speculative shortcuts.

Use one named correctness case per eligible source, with the existing complete
Program and TypeChecker. Every current rule, canonical exception, callable
constraint proof and child visit remains unchanged. This improves failure
attribution; it does not claim a reduction in aggregate compiler work.

## Scope and decision

- Change only `src/lib/i18n/numeric-consumption.test.ts` and this phase plan.
- Build parameter data from the exact existing source-selection predicates,
  including the existing active-legacy-timer decision. Collection may enumerate
  sources; it performs no semantic queries or visitor work.
- Use sequential `it.each` tuple cases with `%s` titles containing the complete
  repository-relative file, avoiding object-property display truncation.
  Keep the default 5000 ms timeout for each case. Do not prewarm types,
  introduce concurrency, change exclusions or add name allowlists.
- Run the complete unchanged visitor inside each actual case callback. Keep its
  empty-findings assertion and diagnostic format. The conjunction of all file
  assertions is equivalent to the former assertion that their flattened
  findings array is empty.
- Keep both existing canonical-context and semantic callable-control tests
  unchanged. Avoid aggregate assertions that depend on fragile mutable
  cross-case/filter state; only the existing checker caches are shared.

The inventory's theoretical aggregate allowance increases from one 5-second
case to 197 such cases, currently 985 seconds. That is an explicit structural
test-design change, not an unchanged overall timeout or a performance
optimization. Actual total case duration, longest case and case count must be
reported. The unchanged full Check and coverage floors remain required.

## Inventory reconciliation

The earlier paired proof used an `a0d883e3` snapshot containing two additional
Program sources: the in-memory 21-counterexample module and an independent
reviewer's file under `src/testing/`. The latter was excluded by the existing
production predicate. The virtual control contains 679 AST nodes.

Both revisions select the identical 197 production paths. The earlier
192454-node count was 191775 production nodes plus 679 virtual-control nodes.
Later committed Retention changes add 18 production nodes: 16 in
`retention-map-chart.tsx` and two in `retention-card.tsx`. The current production
count is therefore 191793. No production source disappeared. Exact file hashes
and counts are recorded in the new evidence directory's
`numeric-guard-hosted-profile/prior-production-comparison.json` and
`prior-inventory-reconciliation.json`.

Before and after this partition, compare the **current** eligible paths and
ordering, Program sources, source hashes and visited-node counts exactly.

## Phase and validation

1. Independently accept this design and phase plan before editing the test.
2. Preserve the current original source and inventory evidence. Partition only
   the loop/case boundary; do not change the visitor or proof helpers.
3. Run paired original/partitioned experiments on the same current Program with
   the prior 21 typed negative controls. Require identical eligible paths,
   complete node counts, exact finding fingerprints and zero control syntax or
   semantic diagnostics. Keep canonical IDs, CSS, inputs and datetimes clean.
4. Run the maintained file under actual V8 coverage and its unchanged per-case
   limit. Report every case, total duration and longest duration. Run TypeScript,
   focused ESLint and Prettier checks.
5. In an ignored, isolated test-copy/CompilerHost fixture only, append an
   unformatted numeric JSX child to the last eligible production source. Run
   the actual named file case through Vitest. Its positive case must pass and
   its negative case must fail with that exact source/finding. Do not mutate a
   maintained production file or validation configuration.
6. Obtain independent SPEC then QUALITY review of the exact diff, paired
   inventory/counterexample evidence and actual coverage/late-source result.
   Commit the bounded change and rerun the required hosted Check. Preserve the
   original hosted failure and all measured experiments.

The current authority, human smoke requirement and all 98-fix audit accounting
remain unchanged. This phase changes validation structure only.
