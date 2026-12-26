---
name: cognipace-agent-workflow
description: Use when CogniPace work touches product behavior, architecture/runtime/data/UI/sync/GenAI, CI/release/governance, validation, PR/issue workflow, or local agent skills.
---

# CogniPace Agent Workflow

Use this shared repo-local router before domain or implementation skills for
non-trivial CogniPace work. An explicitly invoked autonomous selector loads it
immediately.
`docs/agent-governance.md` is the canonical workflow authority; this skill is a
router and collaborative entrypoint. Preserve any explicitly selected mode.

## Start Here

1. Read the relevant parts of `docs/agent-governance.md` and follow the
   branch and worktree rules. Match the request to its affected surfaces.
2. For scoped work, implement directly and verify against the validation
   matrix. Use a short plan in chat when helpful. Reuse settled decisions.
3. Reserve the full Superpowers workflow for explicit requests. No optional
   skill is a prerequisite. Bring in independent reviewers for high-risk
   changes and give parallel workers disjoint ownership.
4. Follow `docs/agent-governance.md#workflow-modes`. Default to collaborative
   mode. Preserve explicit autonomy and later switches through delegation.

## Hard Gates

- Protect the user's work and retain required scope and release approvals.
- Do not hide skipped validation or failed validation.
- Do not expand account, auth, backend, hosted-service, generic SaaS, sync,
  Chrome permission, or secret-handling behavior without explicit approval.
- Do not treat historical `docs/superpowers/*` artifacts as current authority
  when current docs disagree.
- Do not duplicate or override the canonical validation matrix.
- Do not mark manual smoke testing or visual proof as N/A for behavior-changing
  code. Agents must prepare the checklist, and the human engineer must run
  happy-path and edge-case realtime smoke tests with screenshot or screen
  recording proof before PR review or merge.

## Skill Routing

- Use `cognipace-bulletproof-react` for ownership, runtime boundaries, React
  architecture, feature placement, import direction, popup responsibilities,
  dashboard responsibilities, or overlay responsibilities.
- Use Context7 for current library, framework, SDK, API, CLI, or cloud-service
  documentation questions.
- Use implementation-specific skills only when the work reaches that boundary:
  `vitest`, `zod`, `drizzle-orm`, `drizzle-migrations`, `tanstack-query`, or
  relevant React composition skills.

## Validation Router

Use `docs/agent-governance.md#validation-selection`. Handoffs for edits must
list exact commands run, exact commands skipped, skipped-command reasons, and
remaining validation risk.

## Handoff Checklist

Use the current PR and issue templates as source of truth. Do not duplicate
template text here. For agent-authored changes, fill the template with
validation, risk, release impact, rollback notes, and visual/manual proof when
relevant. For behavior-changing code, visual/manual proof is required; N/A is
only acceptable for docs/governance-only work that does not touch app behavior.

## Common Mistakes

| Mistake                                                           | Correction                                                                                          |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Using `cognipace-bulletproof-react` for every governance question | Use it only for architecture, ownership, runtime-boundary, and surface-boundary decisions.          |
| Copying the validation matrix into this skill                     | Keep the matrix in `docs/agent-governance.md`; route agents there.                                  |
| Resetting autonomy when the shared router loads                   | Preserve explicit selection through phases and subagents; only an explicit later switch changes it. |
| Treating urgency or a subagent request as autonomous selection    | Keep collaborative mode unless autonomy is explicitly selected.                                     |
| Treating a planning artifact as current authority                 | Check current product, architecture, testing, design, contribution, and governance docs first.      |
| Saying validation was skipped without naming commands             | List exact skipped commands and reasons.                                                            |
