# Independent review: outdated-runtime-dependencies

Reviewer `/root/gist_privacy`, independent of the dependency implementation
owner `/root`. Accepted the dependency remediation at exact commit
`6bc3ba1c709c33b3f2f5134828156c1c022811ce`, including the earlier runtime updates
and UTC compatibility corrections present in that tree. Fix ID
`outdated-runtime-dependencies` (rank 8) covers six distinct pairs:
`dependency-audit/dashboard`, `/overlay`, `/popup` and `js-libraries/dashboard`,
`/overlay`, `/popup`.

The original security/performance reviews, baseline advisory JSON and dependency
paths, prioritized remedy, and both actual corpus criteria were inspected.
The baseline had four affected production package entries, including one
critical and two high entries; package advisories alone did not establish that
their vulnerable paths were reachable on a surface.

## Dependency and toolchain proof

The reviewed package and lockfile came from a Git archive, with their hashes in
`source-metadata.json`. No install, lockfile rewrite, root build or product/CI
edit was performed. A read-only symlink supplies the already-installed modules;
the selected installed tree agrees with the reviewed lock. Audits are run
against the frozen lockfile itself.

- Independent full `npm audit --package-lock-only --json`: exit 0, zero
  vulnerabilities; `npm-audit-full.json`.
- Independent production `npm audit --package-lock-only --omit=dev --json`:
  exit 0, zero vulnerabilities; `npm-audit-production.json`.
- `npm ls dompurify zod seroval undici drizzle-kit @esbuild-kit/core-utils esbuild @vitest/coverage-v8 vitest playwright @playwright/test axe-core stylelint stylelint-config-standard --all --json`:
  exit 0; `installed-tree.json`. Audited production resolutions are DOMPurify
  3.5.0, Zod 4.6.7, Seroval 1.8.2 and Undici 7.30.2.
- Drizzle Kit remains 0.31.11, with its existing compatible declared release
  line. The focused override raises only the deprecated loader's nested esbuild
  to 0.25.12; no breaking Drizzle downgrade is used. Direct added verification
  packages are pinned and Vitest/V8 coverage both resolve 4.1.12. Comparing this
  commit to its parent finds no changed production resolution version.
- The weekly, manually runnable full-lockfile workflow uses the committed
  Node/npm versions, locked installation and a moderate-or-higher failure gate.
  It coexists with required PR dependency-diff review for runtime and development
  scopes. Workflow source and existing required-check aggregation were reviewed;
  a remote GitHub execution is not claimed before this branch is pushed.

## Compatibility and packaged verification

Commands ran in frozen `source/`, using
`rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin`:

- `npm run db:check`: passed; `drizzle-compatibility.log`, proving the
  overridden loader still reads the actual TypeScript Drizzle configuration.
- `npm run typecheck`: passed, including WXT preparation; `typecheck.log`.
- `GITHUB_SHA=6bc3ba1c709c33b3f2f5134828156c1c022811ce npm run build`:
  passed; `build.log`. The existing large-chunk warning is retained. All 83
  packaged artifact hashes are in `build-hashes.json`.
- `npm exec -- vitest run src/lib/leetcode/content/problem-content-reader.test.ts src/lib/leetcode/content/problem-content-reader.worker.test.ts src/platform/chrome/extension-pages.test.ts src/features/sync/api/drive-backup-contracts.test.ts src/features/backup/api/backup-contracts.test.ts src/features/notes/api/notes-preview-contracts.test.ts src/features/notes/server/note-markdown-parser.worker.test.ts src/lib/utc-iso-sort-key.test.ts src/lib/utc-iso-datetime.test.ts`:
  **141 tests / 9 files passed**, including sanitizer, no-DOM worker, route,
  bounded contract and UTC compatibility cases; `dependency-compatibility-tests.log`.

`browser.mjs` loaded this exact package in a fresh disposable Chrome profile.
Overview, Library, Tracks, Analytics and Settings routes plus the typed shell
request completed. The real `chrome.action.openPopup()` target loaded its shell,
recommendation and navigation. On a clearly labeled synthetic LeetCode fixture,
context/estimated dates and Solve, AI and Notes tabs completed. No page error was
recorded. This is agent/package evidence, not signed-in live LeetCode or human
smoke. Browser output and screenshots were inspected.

## Separate integration limitations and objections

- Visual inspection of the real default-font native popup exposed persistent
  preferred-width shrinkage (127px at this SHA; prior d1e build 171px), despite
  successful data/module loading. That geometry is **not accepted as usable** by
  this review. Root was notified and owns a separate popup correction. Detailed
  native root/body/main, DPR, zoom and CSS-variant probes plus screenshots are
  retained here. These do not indicate a dependency advisory or runtime library
  regression; the issue remains part of overall UI remediation.
- Initial browser attempts used an incorrect Settings heading and opened the
  fixture before context reset settled; those attempts are retained under
  `initial-*`. Final successful flow uses the real heading and settled context.
  The early Settings screenshot also captures a route transition and is not
  final layout proof.
- Initial archive preparation failed on the system Python tarfile API; audit
  scratch files from the empty source are explicitly named
  `invalid-empty-source-*` and excluded. An initial compatibility test attempt
  lacked generated `.wxt/tsconfig.json`; it is retained as
  `dependency-compatibility-unprepared.log`. The prepared rerun above passed.
- Parent owns final branch-tip full checks, zip/store checks, popup geometry
  re-review and the separate human installed-extension happy-path/edge-case smoke
  with redacted screenshot or recording proof. The original live-host 403
  limitation remains. This report does not close those overall gates.
