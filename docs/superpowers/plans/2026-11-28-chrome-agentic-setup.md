# Chrome Agentic Setup Implementation Plan

**Goal** Adopt Google's Chrome Web Store handoff for CogniPace.

**Approved design** The root `CHROMEWEBSTORE.md` owns the listing, disclosure
answers, asset inventory, and reviewer instructions. The existing release runbook
keeps the operational steps. Both agent guides require maintaining the root
file during extension work.

## Implementation

1. Create `CHROMEWEBSTORE.md` from the existing store copy. Use
   `docs/product.md`, `PRIVACY.md`, and the two generated manifests to update
   feature claims and justify each permission, host grant, and Drive OAuth scope.
   Record existing listing assets and distinguish GitHub release history from
   Store submission status.
2. Keep distribution, migration, update, rollback, and deferred automation
   in `docs/chrome-web-store.md`. Update the handoff links in
   `CONTRIBUTING.md` and `docs/release.md`. Add the same maintenance
   instruction to `AGENTS.md` and `CLAUDE.md`.
3. Run the checks below. Compare the root permission tables against the union of
   the generated default and Drive-enabled manifest declarations. Treat the
   placeholder OAuth client as a build fixture. Restore the default build
   after verification.

## Validation

```sh
rtk proxy npx prettier --check AGENTS.md CLAUDE.md CHROMEWEBSTORE.md CONTRIBUTING.md docs/chrome-web-store.md docs/release.md
rtk proxy npx prettier --ignore-path /dev/null --check docs/superpowers/plans/2026-11-28-chrome-agentic-setup.md
rtk proxy git diff --check
rtk proxy npm run build
rtk proxy npm run store:check
rtk proxy env COGNIPACE_GOOGLE_OAUTH_CLIENT_ID=ci-manifest-check.apps.googleusercontent.com COGNIPACE_REQUIRE_DRIVE_BACKUP=1 npm run build
rtk proxy env COGNIPACE_GOOGLE_OAUTH_CLIENT_ID=ci-manifest-check.apps.googleusercontent.com COGNIPACE_REQUIRE_DRIVE_BACKUP=1 npm run store:check
```

The Google Developer Knowledge MCP connection is a separate local tooling step
that requires a restricted key from an approved Google Cloud project.
