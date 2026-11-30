# Front-End Checklist remediation

Independent review accepted all **98 shared fixes and 217 distinct findings**
across the dashboard, LeetCode overlay and actual toolbar popup. The
[verification ledger](remediation-ledger.csv),
[finding index](finding-verification.csv) and
[focused commit sequence](commit-sequence.md) record the implementation,
reviewed source and evidence. [PR #224](https://github.com/Hollowvyn/Cognipace/pull/224)
records the completed remediation. The task owner waived the separate human
smoke-proof gate; see [review gates](review-gates.md).

## Scope and original evidence

| Item                                                    |                              Count |
| ------------------------------------------------------- | ---------------------------------: |
| Shared fixes                                            |      98: 6 high, 46 medium, 46 low |
| Distinct original findings                              |   217: 12 high, 94 medium, 111 low |
| Fix-to-finding links                                    |                                220 |
| Original rule/surface assessments                       | 1,158: 386 rules across 3 surfaces |
| Original unverified assessments, separate from findings |                                 15 |

Three extra links represent additional causes of existing verdicts. A finding
closes after every required `fix_id` and `related_fix_ids` cause is independently
accepted. The [original coverage](baseline/coverage.csv),
[prioritized remedies](baseline/prioritized-fixes.csv) and
[unverified rows](baseline/unverified.csv) preserve that distinction.

The audited baseline is `cd12f10feb692980a503f7b8d5aa3fc5a0a2e2a3`, merged
PR #223. Upstream remained at that revision when the remediation source was
verified. Commands and edits use the dedicated clean task checkout and
`codex/frontend-audit-remediation`; unrelated edits in the saved WebStorm
checkout were preserved.

All 787 portable original records still match the provided audit ZIP. Its
SHA-256 is `6132379826a10b16c0dcb233cac5ac298afcc584b771af9fdb5307d6b4135955`.
The original directory also retains 1,021 documented uBlock/axe tooling inputs
outside that portable inventory. This public folder is a selected subset;
original-document internal links resolve in the unpacked portable audit. See
the [link-scope explanation](baseline/README.md) and
[original integrity record](baseline/integrity.json).

## Resulting behavior

- Gist writes require verified private visibility. Connecting an existing Gist
  does not upload. First full-archive upload identifies the destination and
  requires explicit confirmation; local-dirty and changed-remote safeguards
  retain their own decisions.
- Library and dashboard dialogs contain focus and return it to their launchers.
  Actions remain reachable at 400% zoom and enlarged text. Overlay mode changes
  transfer focus deliberately, and forced-colors focus remains visible.
- Explicit installation erasure removes private local generations, credentials,
  drafts and cached views while preserving host editor/Web Storage. Interrupted
  erasure fences writes and resumes. Recoverable active-data reset remains a
  separate operation.
- Minimal runtime projections omit unused model/history/log data. Controlled
  user-facing failures provide recovery while retaining private causes within
  their owning internal context. Security and privacy regressions use synthetic
  data and local provider fixtures.
- Overview, popup and collapsed overlay load smaller entry graphs. Charts,
  styles/fonts and expanded overlay/Markdown work load when needed; deferred
  loading, module failures, Reload and focus handoff remain usable.
- Notes yield during large parsing/rendering, preserve source Markdown and
  document-wide semantics, name empty links and identify insecure HTTP links.
- Charts expose valid markup, descriptions and keyboard/single-pointer
  navigation. Ordinary wheel/pinch remain available. Retention retains readable
  axes and plot space through loading, modes and failures.
- Browser-locale numbers, dates, units, complete messages/plurals, direction
  isolation and scalable text are exercised across the surfaces. The shipped
  message catalog remains English.
- Blocking gates cover owned-source coverage, source mutations, CSS validity,
  packaged persistence/recovery/axe, initial bytes/module ownership, runtime
  budgets, reviewed pixels and decoded reminder-icon visibility. Deliberate
  regressions must fail the actual gates after their positive prerequisites pass.

## Verification

The integrated source at `3df84d484879735a00eb8e05ef00454c917381ef` passed
[hosted run 46356867635](https://github.com/Hollowvyn/Cognipace/actions/runs/46356867635).
Its tested merge tree was independently matched to the branch tree. The 94
shipped files match the independently frozen `3a2e2a46` product package.

- Complete `npm run check`: **5,413 passed, 21 expected opt-in skips, zero failures**. All 626 production files and
  global four-metric floors pass; source-mutation controls also pass.
- All three pinned native Linux jobs pass their 21 packaged cases and all six
  actual positive-to-negative gate controls. Each surface has nine fresh-profile
  timing observations across the three jobs. Startup stays within 1,000 ms and
  the representative interaction within 100 ms; byte/font limits remain fixed.
- All 52 reviewed PNGs match. Independent review viewed each remediation baseline,
  approved two intended wide-Library backdrop updates and verified that the
  other 50 initial remediation-baseline hashes stayed unchanged. Final replay
  matches all 52.
- Build, ZIP, default/configured-Drive store validation, lint, TypeScript,
  formatting, artifact hygiene, budget selfchecks and dependency audits pass.
  Exact commands, revisions, failures and skips are in [validation](validation.md).

Earlier failures remain part of the evidence. Local amd64-on-arm64 timings were
not used to calibrate native budgets. The first two hosted runs exposed immediate
zoom/endpoint reads and a native screenshot taken during a button transition;
the corrected fixtures observe the real viewport, endpoint, action and paint.
Actual closed-browser/IO counterexamples and a real running-to-finished native
animation verify those barriers without changing PNGs or comparison thresholds.

The restart fixture now uses the existing complete-byte/type/view-window
comparison for its full SQLite snapshot. The numeric static inventory uses
197 sequential named source cases, preserving the full Program, every visitor
rule, 197 source paths, 191,793 production nodes and all 21 counterexample
findings. Each case retains five seconds; its theoretical aggregate allowance
explicitly increases from five to 985 seconds. This changes validation
boundaries and attribution. It does not claim to reduce compiler work. All 199
focused cases pass, and an actual valid late-source mutation fails exactly its
named case. The [accepted plan](../../superpowers/plans/2026-11-29-numeric-inventory-case-boundaries.md)
and independent report retain that tradeoff.

The [evidence index](evidence-index.json) identifies original and published
hashes for selected reports. Earlier rejected or partial reports are historical
records; current acceptance is determined by the final ledger and reconciliation.
Published Markdown may be formatted. Raw evidence remains separate from the
original audit in `test-results/frontend-remediation-2026-11-29`; private maps,
browser profiles, data exports and copied source checkouts are excluded from
publication. Later report-only commits and their checks are visible in the PR.

## Human review and limits

The task owner explicitly waived human smoke proof for this remediation on
2026-11-30. No human proof is claimed. The retained
[installed-extension checklist](manual-smoke.md) is optional follow-up;
[review gates](review-gates.md) records the task-scoped override of the earlier
repository requirement. Earlier frozen reports predate that instruction.

Anonymous LeetCode probes returned HTTP 403. Synthetic-host fixtures verify
owned extension behavior; authenticated live-host integration and real catalog
links require human proof. The 15 original unverified assessments stay separate.
Native page-size option-menu keyboard confirmation and the three Settings
floating-label axe incomplete contrast checks are explicitly included in the
human checklist. The existing Notes/archive and remote-backup release gates
also remain in effect.

## Release and recovery

The Conventional `fix` PR title signals a patch release on squash merge. No
database schema/migration, persisted backup format, Chrome permission or host
grant changed. Lazy JavaScript resources are disclosed only to existing
LeetCode origins; static module URLs are the documented Chromium loading
tradeoff, while CSS keeps dynamic URLs. Sender checks, Zod contracts, secret
ownership and existing sync guards remain enforced.

The branch is not merged or released. Reverting the remediation commit set
restores prior behavior; erased installation data must not be silently restored
from hidden local generations. Downloaded and remote backups remain separate
user-controlled copies. The PR is left for the user's review after publication checks.

<!-- published-path-normalization -->

Published copies also use documented [path normalization](path-normalization.md).
Personal machine paths are display variables; portable shell examples quote task-specific
variables. Original raw-source and current published hashes remain separate, and older
branch history is not rewritten.
