# Superpowers Planning Artifacts

This folder contains planning artifacts created through Superpowers workflows. These files are useful history, but they are not the first source of truth for current product behavior or architecture.

## Current Authority

- Current product behavior and scope: [`docs/product.md`](../product.md)
- Current architecture and change recipes: [`docs/architecture.md`](../architecture.md)
- Manual testing and validation: [`docs/testing.md`](../testing.md)
- UI and interaction direction: [`design.md`](../../design.md)
- Agent operating rules: [`AGENTS.md`](../../AGENTS.md)

## Specs

- [`specs/2026-10-31-agent-workflow-modes-design.md`](./specs/2026-10-31-agent-workflow-modes-design.md): approved collaborative default and explicit autonomous selector sharing governance, independent agent review, and unchanged scope and human smoke gates.

- [`specs/2026-10-31-notes-and-submission-history-design.md`](./specs/2026-10-31-notes-and-submission-history-design.md): approved overlay, submission history, saved AI, and full backup design. Phase 1 shipped its archive foundation. The Notes completion branch adds the local experience. See the Notes release handoff for current verification and release dependencies.
- [`specs/2026-10-16-reliable-drive-backup-and-key-recovery-design.md`](./specs/2026-10-16-reliable-drive-backup-and-key-recovery-design.md): user-approved written design for durable local saves, versioned Google Drive data backups, explicit force and restore recovery, Gist migration, and separate Google-account-protected key recovery; covered by the three plans below.
- [`specs/2026-10-31-ai-data-flow-efficiency.md`](./specs/2026-10-31-ai-data-flow-efficiency.md): approved and implemented measured data-flow improvements: safe metrics, compact provider input and feedback-first/on-demand code in PR #214, plus exact snapshot interning in #203; human extension and live-provider proof remain pending.

- [`specs/2026-10-30-free-model-assessment-reliability-design.md`](./specs/2026-10-30-free-model-assessment-reliability-design.md): approved concise assessments, bounded recovery for all assessment providers/models and safe evaluation failure records; live-provider and human proof remain required.

- [`specs/2026-10-12-overlay-baseline-pr-cleanup-design.md`](./specs/2026-10-12-overlay-baseline-pr-cleanup-design.md): approved design to compact PR #211's raw startup evidence, correct readiness classification, bound observational timing, and rerun a reproducible packaged baseline; written spec awaiting user review.

- [`specs/2026-10-12-responsive-leetcode-overlay-startup-design.md`](./specs/2026-10-12-responsive-leetcode-overlay-startup-design.md): approved progressive overlay startup with early manual timing, concurrent local context and remote metadata reads, deferred secondary data, measured latency targets, and unchanged review and upsert durability. Phase 1 baseline is recorded; behavior phases still need separate plans.

- [`specs/2026-10-05-analytics-performance-layout-design.md`](./specs/2026-10-05-analytics-performance-layout-design.md): approved Value first direction, weighted Performance, cumulative paired Recall, ten equal cards in Overview and Details, target-relative timing, strict backlog color boundary, and 30/90/All time with available young history. The final prototype adds four selected-period activity totals and quiet fixed card states. Backlog stays Last 30 days, Upcoming Next 14 days, and tooltip cleanup is deferred. Implementation, independent reviews, automated gates and desktop state proof are complete; human installed-extension smoke/proof remains pending before PR review or merge. See the dated handoff.

- [`specs/2026-10-05-adaptive-code-hints-design.md`](./specs/2026-10-05-adaptive-code-hints-design.md): approved replacement of problem-only hint batches with complete editor snapshots, one hint per request, fixed Light/Medium/Heavy order and three successful turns; implementation and human/provider proof tracked in its plan and handoff.

- [`specs/2026-10-05-active-ai-provider-design.md`](./specs/2026-10-05-active-ai-provider-design.md): approved active-provider summary, separate Save & make active / Make active and Test connection actions, and reuse of independently saved provider keys. Human installed-extension smoke remains pending.

- [`specs/2026-10-04-openrouter-provider-design.md`](./specs/2026-10-04-openrouter-provider-design.md): approved optional OpenRouter BYOK connection and host permission, suggested editable `openrouter/free`, explicit free preset, protected key storage, structured reports, and routed-model metadata; implemented with independent SPEC/QUALITY reviews, passing automated gates and production-component browser proof; live full-report/generated-code and human installed-extension proof remain pending.

- [`specs/2026-10-04-tabbed-overlay-and-ai-hints-design.md`](./specs/2026-10-04-tabbed-overlay-and-ai-hints-design.md): design and written spec approved for focused Solve / AI / reserved Notes tabs and separate progressive, session-only hints; both phases implemented locally with independent task reviews, passing automated checks, and production-component fixture proof; human installed-extension smoke/proof and live hint-provider quality remain pending.

- [`specs/2026-10-04-analytics-combined-outcomes-restoration.md`](./specs/2026-10-04-analytics-combined-outcomes-restoration.md): user-requested additive restoration of the pooled first-recorded outcome chart beside Recall, preserving every new difficulty/time/mix view.

- [`specs/2026-10-04-analytics-problem-solving-design.md`](./specs/2026-10-04-analytics-problem-solving-design.md): approved expansion of New Problem Success into one section for difficulty outcomes, recorded time, and difficulty mix; implemented as Problem Solving with passing automated checks and production-component browser proof; human installed-extension smoke remains pending.

- [`specs/2026-10-03-leetcode-code-analysis-design.md`](./specs/2026-10-03-leetcode-code-analysis-design.md): approved Option A specification; all ten tasks implemented with independent SPEC/QUALITY passes and final automated validation on 2026-10-04; live provider, generated-code, and human installed-extension proof pending.

- [`specs/2026-10-04-analytics-retention-landscape-design.md`](./specs/2026-10-04-analytics-retention-landscape-design.md): approved full eligible memory landscape, exact status marks, complete overlap/keyboard/Table access and box zoom with reset.

- [`specs/2026-10-03-overview-daily-time-design.md`](./specs/2026-10-03-overview-daily-time-design.md): approved fourth Overview card for saved elapsed time from today's local-date assessments, including repeats and failures.

- [`specs/2026-10-03-fsrs-remediation-design.md`](./specs/2026-10-03-fsrs-remediation-design.md): approved eight-priority FSRS remediation design covering reliable saves/corrections, recorded profiles, daily scheduling, queue and preview behavior, preserving upgrades, measured local scaling and an evaluated personalization pilot. A–G merged in PRs #190, #196, #198, #205, #207, #208 and #209. The October 10 Phase E decision keeps native `maximum_interval: 180`, accepts ordered results up to 183 days, and preserves existing longer dates until genuine review. A–G human installed-extension proof remains pending. H stopped at its packaged feasibility gate and retained defaults without product changes.

- [`specs/2026-10-03-next-question-group-design.md`](./specs/2026-10-03-next-question-group-design.md): user-requested popup/dashboard chapter correction and local workspace browsing that reopens on the next question's group.

- [`specs/2026-10-03-analytics-first-attempts-and-repeat-recall-design.md`](./specs/2026-10-03-analytics-first-attempts-and-repeat-recall-design.md): historical first-recorded outcomes, independent first-attempt goals, and repeat-only paired Recall foundation, with its preview preserved verbatim; the standalone two-rate renderer is restored alongside Difficulty And Recorded Time by the October 4 additive correction. Required human installed-extension smoke remains pending.
- [`specs/2026-10-03-analytics-practice-ratings-merge-design.md`](./specs/2026-10-03-analytics-practice-ratings-merge-design.md): approved merged Practice Rhythm chart with exact stacked shares, independent completed-review line, saved Success target, and interval union; its three-card layout is historical context superseded by the first-attempt/repeat pair above.
- [`specs/2026-10-02-analytics-chart-targets-design.md`](./specs/2026-10-02-analytics-chart-targets-design.md): approved independent saved Recall/Review Success goals, compact graph editors, Settings/backup/configured sync ownership, and unchanged FSRS behavior; implemented with automated/fixture proof; human extension smoke remains pending.
- [`specs/2026-10-02-analytics-layout-polish-design.md`](./specs/2026-10-02-analytics-layout-polish-design.md): earlier four-chart historical treatment and exact design snapshots, retained as implementation history; its layout was superseded by first-attempt/repeat work and the current Difficulty And Recorded Time section.
- [`specs/2026-10-02-analytics-recall-approved-design.md`](./specs/2026-10-02-analytics-recall-approved-design.md): exact approved Recall source, screenshots, and checksums.
- [`specs/2026-10-02-analytics-memory-practice-approved-design.md`](./specs/2026-10-02-analytics-memory-practice-approved-design.md): exact approved fitted Memory Strength and earlier Practice Rhythm snapshots, preserved as historical context.
- [`specs/2026-10-02-analytics-ratings-mix-approved-design.md`](./specs/2026-10-02-analytics-ratings-mix-approved-design.md): exact earlier standalone Ratings Mix snapshot, missing-period hatch, and segment labels, preserved as historical context.

- [`specs/2026-10-02-track-editor-external-progress-design.md`](./specs/2026-10-02-track-editor-external-progress-design.md): approved vertical Track editor, Change button menu, and opt-in continuous external progress, including preserving migrations and backup v5.
- [`specs/2026-09-26-topics-foundation-library-filtering-design.md`](./specs/2026-09-26-topics-foundation-library-filtering-design.md): approved design for typed topic relationships, deterministic aliases, preserving upgrades, and Library filtering by descendants with Any/All matching.
- [`specs/2026-09-26-non-destructive-content-import-design.md`](./specs/2026-09-26-non-destructive-content-import-design.md): approved design implemented in this branch for a versioned JSON content format, additive problem/track/company/topic imports, read-only previews, partial validation, and atomic database application; human browser proof remains pending before merge.
- [`specs/2026-09-13-private-chrome-web-store-release-design.md`](./specs/2026-09-13-private-chrome-web-store-release-design.md): approved design for a private trusted-tester Chrome Web Store item, Recall Stack listing assets, accurate privacy and permission disclosures, Store build validation, manual first publication, and natural update proof.
- [`specs/2026-09-13-editorconfig-baseline-design.md`](./specs/2026-09-13-editorconfig-baseline-design.md): approved design for adding an editor-neutral file-property baseline while keeping Prettier, ESLint, and TypeScript responsibilities separate.
- [`specs/2026-09-13-ordered-track-next-design.md`](./specs/2026-09-13-ordered-track-next-design.md): approved design for keeping the active track's Next target in explicit group/problem order while leaving FSRS due-review urgency in the separate review loop.
- [`specs/2026-09-13-active-track-group-auto-reveal-design.md`](./specs/2026-09-13-active-track-group-auto-reveal-design.md): approved design for automatically revealing the restored or newly selected active group tab with nearest-edge alignment while preserving manual group-strip scrolling.
- [`specs/2026-09-12-formatting-baseline-design.md`](./specs/2026-09-12-formatting-baseline-design.md): approved design for defining the maintained Prettier surface, excluding generated and historical artifacts, and applying one behavior-neutral normalization pass before CI formatting becomes required.
- [`specs/2026-09-12-dependency-ci-modernization-design.md`](./specs/2026-09-12-dependency-ci-modernization-design.md): approved staged design for restoring a deterministic Node/npm and CI baseline, updating npm and GitHub Actions dependencies in risk-sized batches, isolating major migrations, and adding low-noise Dependabot automation.
- [`specs/2026-09-12-github-sync-token-helper-design.md`](./specs/2026-09-12-github-sync-token-helper-design.md): approved design for a compact GitHub Sync token helper that opens a fine-grained token form with a local-date name, no expiration, and only Gists write access prefilled.
- [`specs/2026-09-01-track-simple-recall-design.md`](./specs/2026-09-01-track-simple-recall-design.md): approved design for aligning track completion with simple FSRS recall so `hard`, `good`, and `easy` advance active-track progress while `again` remains incomplete.
- [`specs/2026-08-22-analytics-dashboard-system-design.md`](./specs/2026-08-22-analytics-dashboard-system-design.md): approved future-state design for the nine-view Analytics dashboard, shared chart system, metric contracts, evidence/date/scale rules, Chart/Table parity, accessibility, and phased migration boundary.
- [`specs/2026-06-08-agent-governance-drift-audit-design.md`](./specs/2026-06-08-agent-governance-drift-audit-design.md): Phase F design for adding a lightweight file-path-based drift audit checklist to the canonical agent governance doc after the first hardened release cycle, without adding new scheduled automation yet.
- [`specs/2026-06-08-github-governance-templates-design.md`](./specs/2026-06-08-github-governance-templates-design.md): approved design for reinstating concise GitHub PR and issue templates, direct Bug/Task type labels, Project auto-add expectations, PR hygiene checks, stale PR handling, and workflow hardening before agent-specific enforcement.
- [`specs/2026-06-07-agent-governance-phase-c-validation-smoke-design.md`](./specs/2026-06-07-agent-governance-phase-c-validation-smoke-design.md): Phase C design for making validation selection and smoke reporting easier to apply from the canonical agent governance doc without duplicating validation authority into root agent guides.
- [`specs/2026-06-07-cognipace-agent-workflow-skill-design.md`](./specs/2026-06-07-cognipace-agent-workflow-skill-design.md): Phase B design for adding a concise CogniPace workflow skill that routes agents through governance, skill selection, validation, and PR-ready handoffs without duplicating the canonical governance doc.
- [`specs/2026-06-07-cognipace-agent-governance-design.md`](./specs/2026-06-07-cognipace-agent-governance-design.md): companion design for strict CogniPace AI-agent workflow across Codex, Claude, and future agents, including required skills, validation matrix, PR/issue standards, and enforcement path.
- [`specs/2026-06-07-repo-hardening-governance-design.md`](./specs/2026-06-07-repo-hardening-governance-design.md): master design for strict repository-hardening governance, including phased CI, branch protection, PR hygiene, release, dependency, and security automation.
- [`specs/2026-06-07-nonblocking-leetcode-open-sync-design.md`](./specs/2026-06-07-nonblocking-leetcode-open-sync-design.md): approved design for moving surface-open GitHub Gist checks out of the LeetCode, popup, and dashboard startup request path and into coalesced background scheduling.
- [`specs/2026-06-07-closed-issue-rescue-and-smoke-lab-design.md`](./specs/2026-06-07-closed-issue-rescue-and-smoke-lab-design.md): approved design for the closed-issue rescue pass and hidden dashboard smoke lab covering Analytics, queue aliases, due notifications, GenAI provider path, background smoke, and docs alignment.
- [`specs/2026-06-07-post-analytics-stabilization-design.md`](./specs/2026-06-07-post-analytics-stabilization-design.md): approved design for stabilizing post-Analytics work across runtime policy, Analytics wiring, GenAI trusted secrets, AI permission gating, notification permission documentation, and docs alignment.
- [`specs/2026-05-31-github-sync-settings-ux-design.md`](./specs/2026-05-31-github-sync-settings-ux-design.md): approved visual direction for simplifying GitHub Sync Settings into a connection summary plus connect/manage dialog, with clear connected versus auto-sync paused wording.
- [`specs/2026-05-31-nonblocking-gist-open-check-design.md`](./specs/2026-05-31-nonblocking-gist-open-check-design.md): approved approach for changing surface-open Gist checks into lightweight runtime scheduling so popup, dashboard, and overlay startup never wait on background sync I/O.
- [`specs/2026-05-31-auto-gist-sync-design.md`](./specs/2026-05-31-auto-gist-sync-design.md): approved design for automatic safe GitHub Gist sync with alarm-backed auto-push, clean auto-pull on surface open, reusable scheduler foundations, and manual force pull/push precedence.
- [`specs/2026-05-29-topic-graph-standardization-design.md`](./specs/2026-05-29-topic-graph-standardization-design.md): approved design for standardizing problem topics into a topic graph with stored aliases, multiple parent topics, LeetCode topic seeding, migration cleanup, backup/sync support, and analytics-ready rollups.
- [`specs/2026-05-26-directional-gist-sync-design.md`](./specs/2026-05-26-directional-gist-sync-design.md): approved design for replacing the vague GitHub Gist `Sync now` action with explicit manual pull and push actions, dashboard header shortcuts, and focused sync tests. Use as implementation history; verify current behavior against `docs/product.md` and source code.
- [`specs/2026-05-26-github-gist-sync-design.md`](./specs/2026-05-26-github-gist-sync-design.md): approved design for GitHub Gist pseudo-sync, reusable local secrets, and shared external API transport. Use as implementation history; verify current behavior against `docs/product.md` and source code.
- [`specs/2026-05-27-track-owned-progress-design.md`](./specs/2026-05-27-track-owned-progress-design.md): approved design for replacing group-owned track progress with track/problem-owned progress and correction-aware review reconciliation.
- [`specs/2026-05-24-docs-architecture-design.md`](./specs/2026-05-24-docs-architecture-design.md): approved design for the compact docs architecture. Current for this docs pass.
- [`specs/2026-05-24-tracks-phase-3-design.md`](./specs/2026-05-24-tracks-phase-3-design.md): Tracks phase 3 design artifact. Use as implementation history; verify current behavior against `docs/product.md` and source code.

## Plans

- [`plans/2026-10-31-notes-and-submission-history.md`](./plans/2026-10-31-notes-and-submission-history.md): roadmap, shared contracts, phase dependencies, coverage map and release requirements for local and remote backup.
- [`plans/2026-10-31-notes-phase-1-archive-and-recovery.md`](./plans/2026-10-31-notes-phase-1-archive-and-recovery.md): preserving record-level IndexedDB archive, shared revisions, trusted editing, matching core/archive reset/recovery, v7 backup, bounded runtime transfers and safe technical cleanup.
- [`plans/2026-10-31-notes-phase-2-submission-and-ai-retention.md`](./plans/2026-10-31-notes-phase-2-submission-and-ai-retention.md): independent forward submission capture, identity/enrichment, pinned code, retained feedback and optional implementation, saved-AI collection CAS and no Practice side effects.
- [`plans/2026-10-31-notes-phase-3-overlay-notes.md`](./plans/2026-10-31-notes-phase-3-overlay-notes.md): existing Notes tab, flexible safe Markdown, 600/3000 ms autosave, revision conflicts, owned navigation flush and complete saved AI disclosures.
- [`plans/2026-10-31-notes-phase-4-problem-details-and-release.md`](./plans/2026-10-31-notes-phase-4-problem-details-and-release.md): notes-first details page, full cursor history/reflections, cross-surface entry points, archive-scale/remote compatibility tests and required human release proof.
- [`plans/2026-11-28-notes-phase-2-execution-addendum.md`](./plans/2026-11-28-notes-phase-2-execution-addendum.md): Phase 2 implementation contract for watcher attribution, scoped archive writes, retained assessment proof, and reconciliation.

- [`plans/2026-10-31-agent-workflow-modes.md`](./plans/2026-10-31-agent-workflow-modes.md): phase-sized docs/governance and skill implementation with baseline, scenario evaluation, validator, and independent-review evidence.

- [`plans/2026-10-16-reliable-backup-phase-1-local-durability.md`](./plans/2026-10-16-reliable-backup-phase-1-local-durability.md): implementation plan for durable binary local snapshots, interrupted migration, save acknowledgment, recoverable replacement, and scaling proof.
- [`plans/2026-10-16-reliable-backup-phase-2-drive-data.md`](./plans/2026-10-16-reliable-backup-phase-2-drive-data.md): implementation plan for Google connection, versioned and verified one-way Drive data backup, restart-safe worker, force/restore actions, and Gist cutover.
- [`plans/2026-10-16-reliable-backup-phase-3-key-recovery.md`](./plans/2026-10-16-reliable-backup-phase-3-key-recovery.md): implementation plan for separate opted-in key backup, startup reconciliation, owner checks, explicit recovery, cleanup, and deletion.
- [`plans/2026-10-30-free-model-assessments.md`](./plans/2026-10-30-free-model-assessments.md): focused assessment implementation and validation plan, separate from the hint sequence PR.

- [`plans/2026-10-12-overlay-baseline-pr-cleanup.md`](./plans/2026-10-12-overlay-baseline-pr-cleanup.md): phase-sized plan to compact PR #211 startup evidence, repair classification and timing retention, rerun the packaged baseline, and update the draft PR.

- [`plans/2026-10-12-responsive-overlay-phase-1-baseline.md`](./plans/2026-10-12-responsive-overlay-phase-1-baseline.md): Phase 1 timing and disposable packaged 5,000-review baseline implemented. Page-stage results are measured; worker/renderer attribution and live Submit comparison remain pending. See the [handoff](./handoffs/2026-10-12-responsive-overlay-phase-1-baseline.md).
- [`plans/2026-10-05-analytics-history-window-foundation.md`](./plans/2026-10-05-analytics-history-window-foundation.md): implemented and independently reviewed pure selection, raw-history bounds, bounded calendar intervals and fixed daily backlog foundation; 69 focused tests and the required full check pass. Runtime/service/route/readiness integration is implemented in the following phase.
- [`plans/2026-10-05-analytics-history-runtime-integration.md`](./plans/2026-10-05-analytics-history-runtime-integration.md): implemented and independently reviewed public selections, explicit report frames, paired Recall dates with shared-calendar readiness, nominal comparisons, independent workload frames, and truthful selected activity through validated messages; 3,172 tests and build pass. Weighted models and compact UI are implemented in the following completed phases.
- [`plans/2026-10-05-analytics-weighted-presentation.md`](./plans/2026-10-05-analytics-weighted-presentation.md): shared weighted Performance, cumulative paired Recall, normalized Time, sixteen-cell topic evidence, and natural cumulative trend geometry before compact production composition.
- [`plans/2026-10-05-analytics-compact-card-foundation.md`](./plans/2026-10-05-analytics-compact-card-foundation.md): fixed card geometry, measured plots, bounded exact paging, and persistent fitting goal surfaces.
- [`plans/2026-10-05-analytics-compact-card-adapters.md`](./plans/2026-10-05-analytics-compact-card-adapters.md): all ten production adapters, retaining advanced outcomes/time/Mix, paired Recall, exact evidence, complete Retention interactions and independent workload scopes.
- [`plans/2026-10-05-analytics-page-assembly-proof.md`](./plans/2026-10-05-analytics-page-assembly-proof.md): completed four period headlines, ten-card grid, quiet query/action states, desktop production proof, authority-doc alignment and pending human extension smoke checklist.
- [`plans/2026-10-06-fsrs-phase-d-reliable-reviews.md`](./plans/2026-10-06-fsrs-phase-d-reliable-reviews.md): approved-scope implementation plan for frozen review commands, atomic receipts/track effects, single-event guarded Update, durable acknowledgement and overlay retry after merged Phase C.
- [`plans/2026-10-10-fsrs-phase-e-daily-scheduling.md`](./plans/2026-10-10-fsrs-phase-e-daily-scheduling.md): independently reviewed and implemented Phase E plan for native daily scheduling, calendar eligibility, automatic and explicit practice queues, historical Analytics provenance, live due equality, reminders, preservation and proof. The [handoff](./handoffs/2026-10-10-fsrs-phase-e-daily-scheduling.md) records automated gates and pending human extension proof.
- [`plans/2026-10-10-fsrs-phase-f-native-previews.md`](./plans/2026-10-10-fsrs-phase-f-native-previews.md): Phase F native four-rating preview plan for genuine Submit and original-context Update, read-only Practice/runtime boundaries, Overlay lifecycle, validation and pending human proof.
- [`plans/2026-10-10-fsrs-phase-g-local-scaling.md`](./plans/2026-10-10-fsrs-phase-g-local-scaling.md): reviewed Phase G plan for deterministic local-growth fixtures, supporting in-process samples, disposable packaged Chrome measurement, preservation checks, measured changes and pending human proof.
- [`plans/2026-10-11-fsrs-phase-h-personalization.md`](./plans/2026-10-11-fsrs-phase-h-personalization.md): reviewed Phase H local optimizer feasibility, bounded-history, evaluation and activation gates; execution stopped at Gate 1 and retained defaults.

- [`plans/2026-10-05-adaptive-code-hints.md`](./plans/2026-10-05-adaptive-code-hints.md): complete editor bridge, single-turn contracts and adaptive generation, overlay history and per-click requests, documentation and validation.

- [`plans/2026-10-05-active-ai-provider.md`](./plans/2026-10-05-active-ai-provider.md): scoped controller, Settings UI, integration tests, documentation, and validation for explicit provider activation and independent testing.

- [`plans/2026-10-05-openrouter-provider.md`](./plans/2026-10-05-openrouter-provider.md): six-task implementation plan for shared contracts and trusted keys, the native OpenRouter adapter, runtime/permission boundaries, free/custom Settings flow, privacy/Store documentation, and automated/live/human validation. Implementation and automated gates are complete; the dated record keeps live/generated-code and human installed-extension proof pending.

- [`plans/2026-10-04-overlay-focused-tabs.md`](./plans/2026-10-04-overlay-focused-tabs.md): Phase 1 selected-tab lifecycle, ShadowRoot keyboard navigation, mounted panels, Solve-only footer, and disabled AI explanation implemented and independently reviewed; automated checks and production-component fixture proof passed, human installed-extension smoke pending. See the [handoff](./handoffs/2026-10-04-overlay-focused-tabs.md).

- [`plans/2026-10-04-overlay-ai-hints.md`](./plans/2026-10-04-overlay-ai-hints.md): Phase 2 progressive session-only hints implemented and independently reviewed; final automated checks and production-component fixture proof passed. Human installed-extension smoke/proof and live provider quality remain pending; saved Notes remains deferred. See the [handoff](./handoffs/2026-10-04-overlay-ai-hints.md).

- [`plans/2026-10-04-analytics-combined-outcomes-restoration.md`](./plans/2026-10-04-analytics-combined-outcomes-restoration.md): combined chart restoration, canonical pooled counts, dashboard integration and focused/visual validation.

- [`plans/2026-10-04-analytics-problem-solving-inputs.md`](./plans/2026-10-04-analytics-problem-solving-inputs.md): first implementation phase exposing stored difficulty/timing metadata and complementary raw first/later cohorts without changing the visible page.

- [`plans/2026-10-04-analytics-problem-solving-model.md`](./plans/2026-10-04-analytics-problem-solving-model.md): second phase aggregating raw difficulty outcomes, recorded-time distributions, Mix accounting, current references and prior evidence through the existing validated summary.

- [`plans/2026-10-04-analytics-problem-solving-ui.md`](./plans/2026-10-04-analytics-problem-solving-ui.md): third phase replacing the old renderer with shared difficulty controls, paired Trend/Compare views and Mix, production-component proof, authority-doc alignment and required human extension smoke.

- [`plans/2026-10-03-leetcode-code-analysis.md`](./plans/2026-10-03-leetcode-code-analysis.md): completed ten-task execution map across capture, report/runtime, and overlay/retirement/evaluation tooling; final automated gates passed, with provider/generated-code/human proof still unchecked.

- [`plans/2026-10-04-analytics-retention-landscape.md`](./plans/2026-10-04-analytics-retention-landscape.md): complete-cohort contract and feature-local interactive scatter implementation, lean regressions, production-component proof and required human extension smoke.

- [`plans/2026-10-03-overview-daily-time.md`](./plans/2026-10-03-overview-daily-time.md): Practice read-model total, Overview contract/presentation, validation, and required human smoke proof.

- [`plans/2026-10-04-fsrs-phase-c-storage-restore.md`](./plans/2026-10-04-fsrs-phase-c-storage-restore.md): reviewed and executed Phase C plan for additive evidence storage, frozen v1–v5 backup readers, v6 preflight, opaque identities, fresh lifecycle generations and replacement publication retry; full checks/build passed and human smoke/visual proof remains pending.
- [`plans/2026-10-04-fsrs-phase-b-scheduling-evidence.md`](./plans/2026-10-04-fsrs-phase-b-scheduling-evidence.md): executed plan for complete immutable profiles, detached codecs, captured-context correction and guarded legacy estimates; five tasks reviewed, sparse-history repair verified, automated/build checks passed and human compatibility proof pending. No schema or daily activation.
- [`plans/2026-10-03-fsrs-remediation.md`](./plans/2026-10-03-fsrs-remediation.md): dependency and acceptance map for all eight FSRS findings; foundation precedes daily experience, including Phase E's configured 180-day interval policy, measured local growth and the optimizer pilot. A–G have detailed phase plans; H requires its own code-level plan against verified predecessors.
- [`plans/2026-10-03-fsrs-phase-a-preserving-baseline.md`](./plans/2026-10-03-fsrs-phase-a-preserving-baseline.md): executed preservation plan merged in PR #190 for the frozen through-0009 baseline, independent recovery, populated singleton upgrade/reopen and background preparation guard; the handoff retains exact validation and historical proof status.

- [`plans/2026-10-03-next-question-group.md`](./plans/2026-10-03-next-question-group.md): focused service and workspace regression plan for membership-derived chapter guidance, local tabs, and required human extension smoke.

- [`plans/2026-10-03-analytics-cleanup.md`](./plans/2026-10-03-analytics-cleanup.md): approved deletion pass for superseded renderers and their tests, unused chart metadata, summary fallback, and duplicate cache/Settings test setup; exact approved visual artifacts remain preserved.
- [`plans/2026-10-03-analytics-first-attempts-and-repeat-recall.md`](./plans/2026-10-03-analytics-first-attempts-and-repeat-recall.md): phased cohort/API, Settings goals, and graph implementation plan for the approved first-attempt/repeat split; executed with independent specification/code-quality review and preserved production-component proof; human installed-extension smoke remains pending.
- [`plans/2026-10-03-analytics-practice-ratings-merge.md`](./plans/2026-10-03-analytics-practice-ratings-merge.md): approved phase-sized plan for the pure interval join, merged chart, dashboard composition, automated validation, production-component proof, and required human installed-extension smoke.
- [`plans/2026-10-02-analytics-compact-target-editors.md`](./plans/2026-10-02-analytics-compact-target-editors.md): user-directed refinement to one small input per graph, independent partial saves, current counterpart constraints, and refreshed production-component proof.
- [`plans/2026-10-02-analytics-chart-targets.md`](./plans/2026-10-02-analytics-chart-targets.md): approved phase-sized implementation plan for the saved pair, target-aware models/cache, compact editors, validation, and required human extension smoke; execution complete with human extension smoke pending.
- [`plans/2026-10-02-analytics-historical-charts.md`](./plans/2026-10-02-analytics-historical-charts.md): completed implementation plan for the first four historical charts, inspection, tables, scoped layout, and validation.

- [`plans/2026-10-02-track-editor-phase-1.md`](./plans/2026-10-02-track-editor-phase-1.md): full-width groups and questions, accessible Change menu, and external progress form fields.
- [`plans/2026-10-02-track-editor-phase-2.md`](./plans/2026-10-02-track-editor-phase-2.md): appended migration, preserving v7/v8 upgrades, backup v5, and additive import compatibility.
- [`plans/2026-10-02-track-editor-phase-3.md`](./plans/2026-10-02-track-editor-phase-3.md): shared effective completion, correction/reset behavior, provenance, validation, and handoff.
- [`plans/2026-09-26-topics-implementation.md`](./plans/2026-09-26-topics-implementation.md): master implementation map for the approved topic foundation and Library filtering design, linking three ordered phase plans.
- [`plans/2026-09-26-topics-phase-1-preserving-upgrades.md`](./plans/2026-09-26-topics-phase-1-preserving-upgrades.md): implementation plan for retaining existing snapshots, recognizing supported upgrades, and publishing staged data only after preparation and validation succeed.
- [`plans/2026-09-26-topics-phase-2-foundation.md`](./plans/2026-09-26-topics-phase-2-foundation.md): implementation plan for canonical identities, aliases, typed relationships, reconciliation, backup v4, and Library read models.
- [`plans/2026-09-26-topics-phase-3-library.md`](./plans/2026-09-26-topics-phase-3-library.md): implementation plan for alias search, descendant inclusion, Any/All topic filtering, selected actions, and Library smoke proof.
- [`plans/2026-09-26-non-destructive-content-import.md`](./plans/2026-09-26-non-destructive-content-import.md): master execution map implemented in this branch through the format/planner, persistence/runtime, and Settings/validation phases; human browser proof remains pending before merge.
- [`plans/2026-09-26-content-import-phase-1-contract-and-planner.md`](./plans/2026-09-26-content-import-phase-1-contract-and-planner.md): implemented in this branch: public version-1 schema, six templates, tolerant normalization, and deterministic additive planning.
- [`plans/2026-09-26-content-import-phase-2-persistence-and-runtime.md`](./plans/2026-09-26-content-import-phase-2-persistence-and-runtime.md): implemented in this branch: owner-scoped catalog/curriculum persistence, atomic apply, stale previews, dashboard runtime authorization, and snapshot retry.
- [`plans/2026-09-26-content-import-phase-3-settings-and-validation.md`](./plans/2026-09-26-content-import-phase-3-settings-and-validation.md): implemented in this branch: Settings workflow, request-race protection, diagnostics/templates, and docs; automated checks are recorded in the handoff and human browser proof remains pending before merge.
- [`plans/2026-09-13-ci-hardening-rollout-2-actions-dependency-review.md`](./plans/2026-09-13-ci-hardening-rollout-2-actions-dependency-review.md): phase-sized implementation plan for immutably pinning every external GitHub Action, adding pull-request dependency vulnerability review, and extending the stable aggregate before branch protection activation.
- [`plans/2026-09-13-private-chrome-web-store-readiness.md`](./plans/2026-09-13-private-chrome-web-store-readiness.md): test-first implementation plan for Recall Stack extension icons, Store package validation, private listing/privacy material, real product screenshots, manual first publication, and natural update proof, with WXT-native submission automation deferred until the manual path succeeds.
- [`plans/2026-09-13-editorconfig-baseline.md`](./plans/2026-09-13-editorconfig-baseline.md): implementation plan for adding a root, editor-neutral file-property baseline alongside the maintained Prettier baseline in PR #159.
- [`plans/2026-09-13-active-track-group-auto-reveal.md`](./plans/2026-09-13-active-track-group-auto-reveal.md): test-first implementation plan for revealing the restored or newly selected active track group tab with nearest-edge alignment while preserving manual group-strip scrolling.
- [`plans/2026-09-12-formatting-baseline.md`](./plans/2026-09-12-formatting-baseline.md): phase-sized implementation plan for defining the maintained Prettier surface, applying one exact mechanical normalization pass, and proving the result is stable before CI formatting becomes required.
- [`plans/2026-09-12-dependency-ci-phase-1-toolchain-baseline.md`](./plans/2026-09-12-dependency-ci-phase-1-toolchain-baseline.md): test-first implementation plan for pinning Node/npm, repairing the lockfile, aligning the Chrome alarm type, and making current CI and release builds use the same toolchain.
- [`plans/2026-09-12-github-sync-token-helper.md`](./plans/2026-09-12-github-sync-token-helper.md): test-first implementation plan for a compact GitHub Sync token helper with a local-date name, no expiration, and only Gists write access prefilled.
- [`plans/2026-09-01-track-simple-recall.md`](./plans/2026-09-01-track-simple-recall.md): test-first implementation plan for counting `hard`, `good`, and `easy` as active-track recall completion across contracts, persistence, migration, backup compatibility, and review-correction flows.
- [`plans/2026-08-22-analytics-dashboard-system.md`](./plans/2026-08-22-analytics-dashboard-system.md): master execution map for the approved Analytics dashboard, split into five linked phase-sized implementation plans covering foundation, historical outcomes, ratings/topics, current-state diagnostics, and workload/integration.
- [`plans/2026-06-08-agent-governance-drift-audit.md`](./plans/2026-06-08-agent-governance-drift-audit.md): implementation plan for adding the Phase F drift audit checklist to the canonical agent governance doc and marking the historical Phase F status implemented.
- [`plans/2026-06-08-github-governance-templates.md`](./plans/2026-06-08-github-governance-templates.md): implementation plan for concise GitHub PR and Bug/Task issue templates, labels, Project auto-add, PR hygiene, stale PR handling, and path-based area labeling.
- [`plans/2026-06-07-agent-governance-phase-c-validation-smoke.md`](./plans/2026-06-07-agent-governance-phase-c-validation-smoke.md): implementation plan for adding the Phase C validation-selection guide and smoke-reporting clarification to the canonical agent governance doc.
- [`plans/2026-06-07-cognipace-agent-workflow-skill.md`](./plans/2026-06-07-cognipace-agent-workflow-skill.md): implementation plan for adding the concise CogniPace workflow skill, writing-skills RED/GREEN/REFACTOR checks, and minimal root doc references.
- [`plans/2026-06-07-nonblocking-leetcode-open-sync.md`](./plans/2026-06-07-nonblocking-leetcode-open-sync.md): implementation plan for moving surface-open GitHub Gist checks out of the LeetCode, popup, and dashboard startup request path.
- [`plans/2026-06-07-closed-issue-rescue-and-smoke-lab.md`](./plans/2026-06-07-closed-issue-rescue-and-smoke-lab.md): implementation plan for the closed-issue rescue and hidden smoke lab work.
- [`plans/2026-06-07-post-analytics-stabilization.md`](./plans/2026-06-07-post-analytics-stabilization.md): implementation plan for the post-Analytics stabilization pass.
- [`plans/2026-05-31-github-sync-settings-ux.md`](./plans/2026-05-31-github-sync-settings-ux.md): implementation plan for simplifying GitHub Sync Settings into a connection summary plus connect/manage dialog, with connected versus auto-sync paused semantics.
- [`plans/2026-05-31-auto-gist-sync.md`](./plans/2026-05-31-auto-gist-sync.md): implementation plan for alarm-backed automatic safe Gist sync, clean open checks, retry policy, scheduler foundations, and manual force pull/push guardrails.
- [`plans/2026-05-29-topic-graph-standardization.md`](./plans/2026-05-29-topic-graph-standardization.md): implementation plan for the approved topic graph foundation, including stored aliases, multiple parent topics, LeetCode taxonomy seeding, capture persistence, migration cleanup, and backup/sync compatibility.
- [`plans/2026-05-27-track-owned-progress.md`](./plans/2026-05-27-track-owned-progress.md): implementation plan for replacing group-owned track progress with track/problem-owned progress, correction-aware review reconciliation, and backup compatibility.
- [`plans/2026-05-26-directional-gist-sync.md`](./plans/2026-05-26-directional-gist-sync.md): implementation plan for directional manual GitHub Gist pull/push actions, dashboard header shortcuts, and sync test cleanup.
- [`plans/2026-05-26-github-gist-sync.md`](./plans/2026-05-26-github-gist-sync.md): implementation plan for GitHub Gist pseudo-sync, reusable local secrets, shared external API transport, and LeetCode API transport cleanup.
- [`plans/2026-05-24-docs-architecture.md`](./plans/2026-05-24-docs-architecture.md): implementation plan for this docs pass. Current while the docs pass is in progress.
- [`plans/2026-05-24-tracks-phase-3.md`](./plans/2026-05-24-tracks-phase-3.md): Tracks phase 3 implementation plan. Historical once the feature has landed.
- [`plans/2026-05-23-problems-mvp.md`](./plans/2026-05-23-problems-mvp.md): Problems MVP implementation plan. Historical once the feature has landed.

## Reading Guidance

Use these files to understand why work was shaped a certain way. Before changing product behavior, architecture, or tests, check the current docs and source code first.

## Handoffs

- [`handoffs/2026-10-31-notes-phase-1.md`](./handoffs/2026-10-31-notes-phase-1.md): Phase 1 archive persistence/recovery, exact automated validation, deterministic synthetic v7 fixture and pending required human installed-extension proof.
- [`handoffs/2026-10-31-notes-release.md`](./handoffs/2026-10-31-notes-release.md): local Notes and history implementation, verification, recovery and open production release gates.

- [`handoffs/2026-10-31-notes-planning.md`](./handoffs/2026-10-31-notes-planning.md): completed full Notes planning, 31 tasks across four unexecuted phases, inline design/plan review, exact document validation/skips, preserved package edits and outstanding implementation/release gates.

- [`handoffs/2026-10-12-responsive-overlay-phase-1-baseline.md`](./handoffs/2026-10-12-responsive-overlay-phase-1-baseline.md): committed-source packaged warm/cold startup measurements, [validated compact evidence](./evidence/responsive-overlay/overlay-startup-standard.json), attribution limits, reproducible smoke steps and pending human installed-extension proof.

- [`handoffs/2026-10-05-analytics-performance-layout.md`](./handoffs/2026-10-05-analytics-performance-layout.md): completed Analytics implementation, exact final checks, production-component proof, and required pending human extension smoke.
- [`handoffs/2026-10-04-fsrs-phase-c-storage-restore.md`](./handoffs/2026-10-04-fsrs-phase-c-storage-restore.md): reviewed evidence storage, v6 backup and recoverable replacement with real preserving migration, repaired collision/cache/import-boundary findings, exact validation and a runnable human fault-smoke procedure; installed-extension proof remains pending with the owner's October 5 decision to merge then test after backing up.

- [`handoffs/2026-10-05-adaptive-code-hints.md`](./handoffs/2026-10-05-adaptive-code-hints.md): reviewed snapshot-bound adaptive hints, exact automated results, mocked production-component proof, and pending human editor/provider gates.

- [`handoffs/2026-10-04-overlay-ai-hints.md`](./handoffs/2026-10-04-overlay-ai-hints.md): reviewed Phase 2 source, exact final/historical checks, progressive-hint fixture proof, pending human installed-extension smoke and live provider quality, and release/recovery notes.

- [`handoffs/2026-10-04-overlay-focused-tabs.md`](./handoffs/2026-10-04-overlay-focused-tabs.md): Phase 1 reviewed source revision, exact automated results, production-component ShadowRoot fixture proof, pending human installed-extension smoke, and release/recovery notes; Phase 2 has since been implemented locally in its separate handoff.

- [`handoffs/2026-10-03-leetcode-code-analysis.md`](./handoffs/2026-10-03-leetcode-code-analysis.md): final reviewed source, exact automated results and commands, parser/deadline fixes, supplemental fixtures, and pending live provider/generated-code/human proof; no PR review/merge readiness claimed.

- [`handoffs/2026-10-03-leetcode-code-analysis-design-handoff.md`](./handoffs/2026-10-03-leetcode-code-analysis-design-handoff.md): approved written spec, three phase plans, planning checks, and remaining implementation/model/human proof.

- [`handoffs/2026-10-04-analytics-retention-landscape.md`](./handoffs/2026-10-04-analytics-retention-landscape.md): full-cohort Retention Map with box zoom, complete inspection, validation/browser proof and pending human extension smoke.

- [`handoffs/2026-10-03-overview-daily-time.md`](./handoffs/2026-10-03-overview-daily-time.md): daily recorded time implementation, validation evidence, and pending human installed-extension smoke.

- [`handoffs/2026-10-04-fsrs-phase-b-scheduling-evidence.md`](./handoffs/2026-10-04-fsrs-phase-b-scheduling-evidence.md): reviewed scheduling-evidence/correction foundation, sparse-history repair, exact validation and compatibility limits; human installed-extension smoke pending before review/merge.

- [`handoffs/2026-10-03-fsrs-phase-a-preservation.md`](./handoffs/2026-10-03-fsrs-phase-a-preservation.md): shipped through-0009 preservation and independent recovery, populated upgrade/failure/retry/reopen evidence, required automated checks and human installed-extension smoke pending; priorities 1–7 and the rest of 8 remain future work.

- [`handoffs/2026-10-03-next-question-group.md`](./handoffs/2026-10-03-next-question-group.md): membership-derived chapter guidance, local workspace browsing, regression evidence, and required human extension smoke proof.

- [`handoffs/2026-10-03-analytics-first-attempts-and-repeat-recall.md`](./handoffs/2026-10-03-analytics-first-attempts-and-repeat-recall.md): first-recorded outcome rates, independent saved goals, repeat-only paired Recall, validation and production-component screenshots, and required human installed-extension smoke pending before review or merge.

- [`handoffs/2026-10-03-analytics-practice-ratings-merge.md`](./handoffs/2026-10-03-analytics-practice-ratings-merge.md): merged chart implementation, interval and visibility validation, production-component proof, and required human installed-extension happy-path and edge-case smoke pending before review or merge.
- [`handoffs/2026-10-02-analytics-compact-target-editors.md`](./handoffs/2026-10-02-analytics-compact-target-editors.md): single-target compact controls, safe partial saves, review and validation results, and new fixture screenshots; human installed-extension smoke remains pending.
- [`handoffs/2026-10-02-analytics-chart-targets.md`](./handoffs/2026-10-02-analytics-chart-targets.md): saved graph goals, pair validation, cache/reset race fixes, automated checks and production-component proof; human installed-extension smoke remains pending.

- [`handoffs/2026-10-02-analytics-historical-charts.md`](./handoffs/2026-10-02-analytics-historical-charts.md): implemented charts, automated validation, component screenshots, and pending human extension smoke.

- [`handoffs/2026-10-02-track-editor-external-progress.md`](./handoffs/2026-10-02-track-editor-external-progress.md): implementation, validation evidence, compatibility and rollback notes, and required human smoke proof.

## Audits

- [CogniPace UX pattern inventory](./audits/2026-11-29-ux-pattern-inventory.md) maps the current study surfaces and compares three directions for the next design pass.

- [`audits/2026-06-07-closed-issues-1-6-11-17.md`](./audits/2026-06-07-closed-issues-1-6-11-17.md): closed-issue rescue audit for issues 1, 6, 11, and 17.

- [`handoffs/2026-10-06-fsrs-phase-d-reliable-reviews.md`](./handoffs/2026-10-06-fsrs-phase-d-reliable-reviews.md): Phase D captured context, frozen commands, atomic receipts/track effects, guarded corrections and durable snapshot proof; final independent SPEC/QUALITY and 3,290 tests passed. PR #205 merged while its body still recorded human installed-extension proof as pending.
- [`handoffs/2026-10-10-fsrs-phase-f-native-previews.md`](./handoffs/2026-10-10-fsrs-phase-f-native-previews.md): Phase F native Submit/Update four-rating previews, read and async-state proof, validation, review repairs and pending installed-extension visual proof.
- [`handoffs/2026-10-10-fsrs-phase-g-local-scaling.md`](./handoffs/2026-10-10-fsrs-phase-g-local-scaling.md): Phase G deterministic workloads, restore batching, local and disposable packaged evidence, measured boundaries, validation, review repairs, [merged PR #209](https://github.com/Hollowvyn/Cognipace/pull/209) and pending human proof.
- [`handoffs/2026-10-11-fsrs-phase-h-personalization.md`](./handoffs/2026-10-11-fsrs-phase-h-personalization.md): Phase H official package and synthetic packaged Chrome evidence, failed parity/clean-install gates, inconclusive cancellation probe, defaults-retained decision, A–H traceability and validation limits.
