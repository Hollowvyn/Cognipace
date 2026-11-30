# Compact startup imports: ranks 13 and 34

The independent production review at `fc5a1bf6` found retained Problem Form,
Library management and scheduling code in the popup and Overview startup graphs.
Actual initial JavaScript was 868,743 bytes for popup and 1,092,715 bytes for
dashboard. Source-map generated ranges establish retention; they are not byte
allocations. This follow-up remains inside the original audit remediation scope.

## Design and alternatives

The existing badge consumers import the Problems root barrel, which also exports
the deferred management screens and their observable module initialization.
Expose `features/problems/badges` as a small public presentation entrypoint
reexporting only the existing difficulty badge and helpers. Use it in the popup
recommendation and dashboard Overview. Use the existing pure problem URL leaf
for URL creation in those startup consumers. Keep feature ownership, rendering,
runtime validation and public root exports intact.

A shared-components move would reverse ownership; exporting components through
`client.ts` would violate that entrypoint's contract. Broad pure annotations or
runtime schema surgery are unnecessary before measuring these narrow changes.
Only if the next emitted graph still retains a concrete unrelated root will a
separate, independently accepted phase change that root.

## Plan and acceptance

1. Add the public badge leaf and narrowly permit it in the architecture guard;
   document its presentation-only boundary.
2. Replace the two badge imports and startup URL imports. Run architecture and
   focused popup/Overview tests, TypeScript and lint.
3. Build an immutable production package and inspect actual initial transitive
   graphs and retained module ranges. Compare original measured values.
4. An independent reviewer checks every dashboard/popup rule pair at the actual
   commit, including behavior and a permanent emitted-graph negative control.

`/root/audit_plan_review` independently inspected the existing badge, URL leaf,
barrel and architecture restrictions and accepted this concrete first phase
before implementation. Do not infer acceptance of any later contract split.

Full integrated checks, packaged native toolbar and dashboard flows remain
required. Agent evidence remains separate from human installed-extension
happy-path/edge-case smoke and visual proof required before review or merge.
