# Front-end audit: packaged regression gates

Status: design accepted by the coordinating agent on 2026-11-29 within the
user-approved original audit remedies. This phase implements ranks 18, 19, 26,
and 68: 4 shared fixes and 12 original finding/surface pairs.

The original audit directory remains immutable. These gates use disposable
profiles, a synthetic LeetCode fixture, the production extension package, and no
live credentials, AI calls, backup writes, additional permissions, or telemetry.

## Scope and ownership

This phase owns `tests/e2e/`, `playwright.config.mjs`, its versioned screenshot
baselines and byte/runtime budgets, and the packaged CI job. The coordinator
integrates package scripts, exact dependency pins, Vitest exclusion, and the CI
job into Required Checks. Root-owned CSS, build, mock, coverage, mutation, and
dependency remediation remains separate.

Use exact Playwright 1.65.1, axe-core 4.14.1, and es-module-lexer 2.1.0. The Linux
pixel runner is the official Playwright 1.65.1 Noble amd64 image, pinned by
manifest digest. Node remains 24.20.0 and npm remains 11.19.0. Every report records
the browser, platform, package SHA-256, source revision, and synthetic fixture.

## Implementation phases

1. Promote the proven CDP harness into maintained test infrastructure. Load the
   unpacked MV3 package in a disposable persistent Chromium context. Require a
   live service worker and successful real `app.getShellData` reply. Open the
   actual native Chrome action target; a popup tab alone is insufficient.
2. Drive UI persistence and recovery: save an overlay rating, wait for durable
   Saved, verify the attempt in the dashboard after reload; edit a problem note,
   reopen it and verify persisted Markdown; change the native popup mode and
   recommendation and follow its destination. Inject one controlled transient
   runtime fault on each surface, then recover through that surface's UI.
3. Run axe against the specified dashboard routes/dialogs, every overlay mode
   and tab, and native popup card states. Scope overlay scans to its owned open
   shadow tree. Fail unexpected WCAG A/AA violations without rule exclusions.
   Pair the scans with keyboard focus containment and handoff assertions.
4. Count per-entry initial transitive static JavaScript imports and CSS/font
   resources from the actual package. Deduplicate paths, include modulepreloads,
   reject missing or escaping local assets, and report worker/WASM separately.
   Keep numeric byte limits versioned and blocking. Measure three fresh-profile
   startup samples and representative settled interactions on the pinned runner.
   Calibrate runtime limits on three GitHub runner runs; label emulated local
   Docker measurements accurately and never update limits automatically.
5. Version Linux screenshots of dashboard dialogs, Notes/history and Analytics;
   collapsed, docked and expanded overlay; and native popup recommendation,
   active-track and freestyle cards. Cover narrow/wide supported sizes and
   light/dark themes. Fix time, locale, DPR, reduced motion and font readiness.
   CI fails a difference and saves expected/actual/diff artifacts. Baseline
   updates require an explicit local command and reviewer inspection.
6. Prove the actual gates reject an injected unnamed control, suppressed note
   persistence, oversized initial asset, startup overrun, and changed pixels.
   These controls run the same assertions used by the passing packaged suite.
   No negative-control mutation changes production source or original evidence.

## Validation and review

Run focused harness/gate checks, the packaged suite, and each deliberate negative
control before handoff. Then run the repository validation matrix through the
coordinator: `npm run lint`, `npm run check`, `npm run build`, `npm run zip`, and
the packaged/store checks. Record exact commands, counts and limitations.

A different agent must inspect the original rule criteria, review the exact
implementation commits and resulting package, and independently replay the
positive and negative gates. Passing this suite does not confirm unrelated audit
fixes. Human installed-extension happy-path/edge-case smoke and screen-reader
review remain separate required review gates; agent/browser evidence cannot
complete those checkboxes. Keep the requested PR draft if they alone remain.

## Accepted startup ownership supplement

The coordinator accepted a final-mapping gate after exact fc5 package evidence
showed retained popup management and FSRS code despite source-level lazy routes.
The gate binds the existing private map manifest's revision, map digest and
packaged JavaScript digest before decoding referenced mappings. It ignores
unused sourcesContent, preserves dependency package identity ahead of nested src
paths, and rejects configured dashboard/popup management, Analytics, backup and
FSRS roots. Empty map sets, initial closures or non-runtime final mappings fail.

Maps and source text stay outside the distributable and Docker input. The local
runner passes only a safe module-name/mapping-count report with executable hashes
to Docker; consumers verify that report against the actual package. One Vite
generated runtime has no map and is allowed only at its reviewed exact digest;
changed unmapped assets fail. Pin the already installed
`@jridgewell/sourcemap-codec`1.5.5 directly. Selfchecks cover stale/missing data,
vendor paths, unused map sources and a real emitted static management-import
regression. A different reviewer must confirm both this gate and the resulting
package, including the original failing fc5 control.

## Generated evidence and lint collection

The final local required check first failed with a Node heap error because
ESLint traversed immutable source archives beneath Git-ignored `test-results`.
The independent reviewer accepted excluding only that generated directory and
`.private-source-maps` via globalIgnores. Maintained source, scripts and packaged
tests stay included with unchanged lint assertions. Preserve the failed log and
rerun the exact required check; do not mask it with a heap or threshold change.
