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

## Measured Notes provider continuation

The actual-mapping gate at `4e5e041c` confirms the first phase removed the Problem
Form/Library cluster. Dashboard shell still imports the Notes provider through
the Notes root barrel, retaining preview/history UI and a shared contract chunk
containing scheduling/backup code on both compact surfaces. Preserve this failing
package and the bound ownership report; do not waive the failure.

`/root/audit_plan_review` independently inspected the provider and registry/API
imports and accepted this concrete continuation before implementation:

1. Add `features/notes/drafts.ts` reexporting only the existing
   DashboardNotesDraftProvider; switch the dashboard shell to it.
2. Permit only this exact additional public entry in the architecture guard;
   keep root/client exports and draft context identity/lifetime intact.
3. Run the real draft lifecycle, dashboard routes and architecture checks. Build
   the immutable next commit and inspect actual final mappings before considering
   a deeper contract change. Independent review must confirm the final startup
   graphs and all original dashboard/popup finding pairs.

## Proven remaining type-import side effect

At `3f86603c` the exact mapping gate shows the Notes UI is gone but a shared
chunk still retains scheduling and backup initialization. The independent
reviewer traced `app-shell-api.ts`'s all-inline-type named import. Installed
Vite/Oxc with the actual absolute filename and tsconfig resolution emits a bare
side-effect import of the full contracts for that spelling; declaration-level
`import type` erases it. Both transform outputs are recorded in
`reviewer-inline-type-import-transform.json`.

The reviewer explicitly recommends this one proven declaration-only correction
before any bundling or contract surgery. Change that exact import, retain all
runtime transport/validation behavior, run focused App Shell/architecture tests
and remeasure actual final startup mappings at the resulting commit. The existing
strict emitted-graph gate is the meaningful failing-before regression; do not
replace it with a test that merely checks import spelling.

## Final measured Sync header edge

The exact `d982dc39` mapping gate confirms popup no longer retains forbidden
modules. Dashboard still imports Sync's full contract-initialization chunk via
the header's DashboardSyncActions root-barrel import. The reviewer inspected the
component/API/dialog chain and independently accepted a public `sync/header`
entry reexporting only the existing component, the exact caller/architecture
allowance and documentation. Keep all root/client exports and every Gist
confirmation/visibility/write safeguard intact. Run focused sync privacy/header
and architecture checks, then remeasure actual mappings before dashboard closure.
