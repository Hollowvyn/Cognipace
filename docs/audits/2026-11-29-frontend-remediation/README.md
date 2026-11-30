# Front-End Checklist remediation

This branch implements the audit remedies across the dashboard, LeetCode
overlay and actual toolbar popup. Independent review has accepted96 fixes/211 findings; the two hosted gates
remain pending; the [working verification index](fix-verification.md) and
[ledger](remediation-ledger.csv) identify accepted and pending fixes. This
working report is completed before the requested pull request handoff.

## Scope and accounting

| Item                                                    |                             Count |
| ------------------------------------------------------- | --------------------------------: |
| Shared fixes                                            |      98 (6 high,46 medium,46 low) |
| Distinct original findings                              |   217 (12 high,94 medium,111 low) |
| Fix-to-finding links                                    |                               220 |
| Original rule/surface assessments                       | 1158 (386 rules across3 surfaces) |
| Original unverified assessments, separate from findings |                                15 |

The three extra links represent additional causes of existing verdicts.
A cross-listed finding closes only after every required fix is independently
accepted. The [original coverage](baseline/coverage.csv),
[prioritized remedies](baseline/prioritized-fixes.csv),
[original report](baseline/REPORT.md) and
[unverified rows](baseline/unverified.csv) preserve that distinction.

The audited baseline is
`cd12f10feb692980a503f7b8d5aa3fc5a0a2e2a3` (merged PR223). Commands, edits
and verification use the dedicated clean task checkout and
`codex/frontend-audit-remediation`. The saved WebStorm checkout and its
unrelated local edits are preserved. The787 portable audit records still match the
provided ZIP byte-for-byte; its SHA-256 is
`6132379826a10b16c0dcb233cac5ac298afcc584b771af9fdb5307d6b4135955`.
See the [original integrity manifest](baseline/integrity.json). The original
audit also retains1021 separately documented tooling-input files (uBlock and
axe), outside that portable ZIP inventory; no unexplained extras were found.

## Resulting behavior

- Gist destinations must have verified private visibility before each write.
  Connecting an existing Gist does not upload; first archive upload requires
  explicit confirmation. Existing local-dirty and changed-remote safeguards
  remain separate decisions.
- Library and dashboard dialogs contain focus and return it to their launchers.
  Enlarged text,400% zoom, wrapped navigation, table controls and settings help
  preserve reachable actions. Overlay mode changes transfer focus deliberately;
  forced-colors focus remains visible.
- Explicit installation erasure removes private local generations, credentials,
  drafts and cached views while preserving host editor/Web Storage. Interrupted
  erasure fences writes and resumes. Recoverable active-data reset stays distinct.
- Minimal runtime projections omit unused model/history/log data. Controlled
  user-facing errors preserve private causes internally and provide recovery.
  Security and privacy checks use synthetic data and local regression fixtures.
- Overview, popup and collapsed overlay load smaller entry graphs. Analytics
  charts/styles/fonts and expanded overlay/Markdown work load when needed.
  Deferred loading, failure/reload and focus handoff remain reachable.
- Notes yield during large parsing/rendering, preserve source Markdown and
  document-wide semantics, name empty links and identify insecure HTTP links.
- Charts expose valid markup, meaningful descriptions and keyboard/single-pointer
  navigation. Native wheel/pinch remain available. Retention keeps readable
  axes/plot space and stable geometry through loading,modes and errors.
- Browser-locale numeric/date/unit formatting, complete messages/plurals,
  direction isolation, scalable text and spacing are exercised on all surfaces.
  The shipped message catalog remains English; no additional language is claimed.
- Required quality gates now cover complete owned-source coverage, real
  source-mutation detection, CSS validity, packaged persistence/recovery/axe,
  initial bytes/module ownership, performance, reviewed pixels and decoded
  reminder-icon visibility. Deliberate regressions must fail the actual gates.

## Evidence and commit sequence

The [focused commit sequence](commit-sequence.md) maps this broad remediation
to reviewable Conventional Commits. The ledger records implementation SHA,
independent reviewer, reviewed SHA and exact rule/surface evidence for each ID.
The [evidence index](evidence-index.json) links selected independent reports;
rejected and partial reports remain historical proof, not acceptance claims.
Published Markdown may have formatting normalization. Original report hashes
and final published hashes identify both copies.

The versioned [52 screenshot baselines](../../../tests/e2e/baselines/linux-amd64)
are synthetic agent/CI evidence. They do not replace the separate human smoke
requirement. Raw local evidence is kept apart from the original audit under
`test-results/frontend-remediation-2026-11-29`; private source maps, browser
profiles, data exports and copied source checkouts are excluded from publication.

## Verification limits and human review

Follow the exact [human happy-path and edge-case checklist](manual-smoke.md)
and attach screenshots or a screen recording before review or merge. It
includes signed-in LeetCode, real toolbar states, overlays/modes/AI/Notes,
recovery and erasure, native option menus, enlarged text, high zoom, keyboard
and assistive technology. Agent, axe, screenshot and CI results are separate.
The pre-existing Notes/archive and remote-backup release gates also remain.

Anonymous HTTP probes of both LeetCode hostnames returned403. Synthetic host
fixtures prove owned extension behavior; they do not prove authenticated live
integration or the real catalog links. The15 baseline unverified rows remain
separate, including screen-reader/live-link cases. The native page-size menu
needs human confirmation: agent keyboard/pointer pagination succeeded, while
headless menu key attempts were retained and a DOM selectOption fallback was
labeled accurately for the30-row behavior check.

Local Linux runs use pinned amd64 Chrome inside Docker on an arm64 Mac. Their
emulated overlay startup breach remains in the evidence. Normative performance
calibration requires all9 observations per surface from3 independent hosted
matrix jobs with the exact source/package/browser metadata. Caps are not
silently relaxed. Hosted calibration and final matrix status are recorded in
the completed validation report before the final handoff. The loaded Mac
full check also retained compiler/static-inventory and integration timeouts;
all failures are reported separately from clean hosted-CI results. The real
Track styling-boundary regression found in that run was corrected with
component-owned variants and the unchanged architecture assertion passes.

## Release and recovery

The PR uses a Conventional fix title, so squash merge signals a patch release.
No database schema/migration or persisted backup format changes are introduced.
Chrome permissions, host grants and API destinations are preserved. Packaged
lazy JavaScript resources are disclosed only to the existing LeetCode origins;
static module URLs are the documented compatibility tradeoff for Chromium
relative-module loading, while CSS keeps dynamic URLs. Runtime sender checks,
Zod boundaries, secret ownership and existing sync guards remain enforced.

The branch is not merged or released. Roll back the remediation commit set to
restore previous behavior; do not restore erased installation data from hidden
local generations. Downloaded/remote backups remain separate user-controlled
copies. Keep the PR draft until required human smoke proof is attached.
