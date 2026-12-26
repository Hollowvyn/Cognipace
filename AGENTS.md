# Agent Operating Guide

This is the Codex-facing root guide for CogniPace. Follow
`docs/agent-governance.md` for the full lifecycle, skill rules, validation
matrix, PR/issue rules, release expectations, and skipped-validation policy.

## Working on a change

Read the relevant sections of the authority docs below. Use
`cognipace-agent-workflow` first for non-trivial work. For a scoped fix or
approved feature, inspect the code, implement, review the diff and verify it.
Use a short plan in chat if useful. A full Superpowers workflow is opt-in.

Collaborative mode is the default. Ask about unresolved product or design
decisions. Explicit autonomous mode delegates routine choices within scope.
See `docs/agent-governance.md#workflow-modes` for the boundaries of both modes.

## Hard Gates

- Keep existing scope, safety, review and release requirements.
- Use `cognipace-bulletproof-react` for ownership, runtime, React architecture,
  feature placement, popup, dashboard, or overlay boundary decisions.
- Do not hide skipped validation or failed validation.
- List exact validation commands run and exact commands skipped with reasons.
- For behavior-changing code, do not mark manual smoke testing or visual proof
  as N/A. The human engineer must run happy-path and edge-case realtime smoke
  tests and attach screenshot or screen recording proof before PR review or
  merge.
- Use Conventional Commit titles and PR-ready summaries for agent-authored
  changes.

## Skills

Use repo-local skills under `.agents/skills` when they match the work:

- `.agents/skills/cognipace-agent-workflow/SKILL.md` for non-trivial CogniPace
  workflow, validation, PR/issue, governance, and agent-process work.
- `.agents/skills/cognipace-autonomous-workflow/SKILL.md` for explicit autonomous
  mode selection; it loads the shared router and canonical governance.
- `.agents/skills/cognipace-bulletproof-react/SKILL.md` for CogniPace
  architecture ownership, runtime boundaries, dependency direction, and
  popup/dashboard/overlay responsibility decisions.

## Context7

For library, framework, SDK, API, CLI, or cloud-service documentation requests,
use Context7 MCP. Resolve the library ID first, then query the current docs.
Use this even for familiar tools because current syntax and migration guidance
may have changed.

Do not use Context7 for refactoring, scripts from scratch, business-logic
debugging, code review, or general programming concepts.

## Authority

- `docs/product.md` owns current product behavior and scope.
- `docs/architecture.md` owns current technical structure and change recipes.
- `docs/testing.md` owns manual smoke flows and validation expectations.
- `design.md` owns current visual and interaction direction.
- `CONTRIBUTING.md` owns contribution and release expectations.
- `docs/agent-governance.md` owns cross-agent workflow, validation, PR, issue,
  and release-impact rules.
- `docs/superpowers/*` files are planning artifacts unless current docs say
  otherwise.

## Chrome Web Store

Whenever creating or changing the Chrome extension, review and maintain
[`CHROMEWEBSTORE.md`](CHROMEWEBSTORE.md). Use Google's `chrome-extensions`
skill for the format. Keep the listing, permission justifications, privacy
disclosures, assets, and reviewer instructions aligned with the shipped
behavior and generated production manifest. Review both the default and
Drive-enabled manifests when a change affects Chrome grants. Follow the
[Store runbook](docs/chrome-web-store.md) for submission steps.

## Safety Rules

- Do not revert unrelated user work.
- Do not add account, auth, backend, team, hosted service, or generic SaaS
  behavior without explicit approval.
- Do not add or expand sync behavior without explicit approval.
- Do not expand Chrome permissions without explicit approval.
- Validate runtime payloads with Zod.
- Keep database writes behind the owning feature repository or service.
- Keep dependency direction: `entrypoints -> app -> features -> platform/lib/components`.
- Prefer existing feature patterns over new architecture layers.
- Keep docs honest about current behavior and validation actually run.

## Change Guidance

- For runtime, database, route, feature mutation, popup, dashboard, overlay,
  sync, GenAI, secret, release, CI, or governance changes, follow
  `docs/agent-governance.md` and `docs/architecture.md`.
- For product behavior and testing expectations, follow `docs/product.md` and
  `docs/testing.md`.
- For visible UI changes, follow `design.md` and existing component patterns.

## Validation

Use the validation matrix in `docs/agent-governance.md`.

For docs-only changes, run Prettier on the touched Markdown files. For
substantial code, run focused tests first and then the required full commands
for the change type. For database changes, run the relevant Drizzle/database
checks. Always report skipped validation with reasons.
