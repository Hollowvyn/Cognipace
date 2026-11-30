# Independent startup review:13/34

Reviewer: `/root/audit_plan_review`. Reviewed product revision:
`fc5a1bf688f122f4972a344356e5ba35f03357cb`. This reviewer authored the overlay
module correction14/22 and does not approve those fixes here.

SPEC: objections remain for both `eager-dashboard-code` (four dashboard pairs:
code-splitting/import-on-interaction/js-file-size/page-weight) and
`eager-popup-code` (two popup pairs:code-splitting/scheduler-yield).

The immutable archive uses physical locked dependencies, Node24.20.0 and its
actual GITHUB_SHA. The original audit package evidence has1,920,025 initial JS
bytes for dashboard and890,359 for popup. Current recursive initial imports
contain1,092,715 and868,743 raw bytes respectively. Analytics component chunks
are absent from the dashboard initial closure, but management/Library code is
still retained. The popup still retains backup-normalization, topic taxonomy,
FSRS scheduler/adapter and problem-management UI.

`reviewer-startup-graphs-fc5a1bf6.json` records the exact transitive packaged
resources, byte lengths, hashes and private-map source inventories. To rule out
unused sourcesContent, `reviewer-popup-retained-mappings-fc5a1bf6.json` decodes the
actual generated mappings:ts-fsrs has20,747 mapped UTF-16 columns, its adapter
4,256, scheduler/correction2,273, topic seed8,278, backup normalization1,906 and
ProblemForm/fields/hooks6,656. These are proof of retained code, not independent
raw byte allocations.

QUALITY: preserve existing feature ownership and the worker validation boundary.
Narrow the public value imports rather than waive minification or graph checks.
Known roots include the Problems barrel imports for ProblemDifficultyBadge in
popup recommendation and dashboard Overview, full LeetCode imports in popup
controller, and runtime practice/backup contract edges. Module-level catalog and
schema calls make unrelated barrel reexports observable. After correction,
inspect actual emitted mapped code and startup requests, exercise each deferred
dialog, and retime the real native toolbar with disposable profiles. A general
suite pass alone cannot close these findings.

The exact fc5 packaged run separately passed actual native16px/32px geometry,
mode/recovery/destination journeys and real overlay-to-dashboard persistence.
These behavior checks do not remove the remaining startup-graph objection.
