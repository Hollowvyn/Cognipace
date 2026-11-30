# Packaged extension regression gates

These tests load `dist/chrome-mv3` into a fresh temporary Chromium profile for
each case. They use synthetic LeetCode HTML and worker responses, real packaged
UI, real runtime authorization and real local persistence. They never use a
personal Chrome profile, live credentials, hosted services, or remote archive
writes. Synthetic local submission archives are persisted through the real
handlers in disposable installations.
The original audit evidence is not a screenshot baseline and is never changed.

Use Node24.20.0 and npm11.19.0. Install dependencies with `npm ci` and build with
`npm run build`. The CI job pins Playwright1.65.1, its Chromium revision and the
Linux amd64 Noble image by digest. `app.getShellData` must return through the real
worker before a rendered screen can count as passing.

## Run the same Linux pixels locally

Docker Desktop must be running. Only a copied source/config subset, the synthetic
baselines and the unpacked package are mounted into the disposable container.
Node24.20.0 is checksum-pinned on top of the browser image; no personal HOME or
browser profile is mounted.

```sh
rtk proxy npm run test:packaged:linux
rtk proxy npm run test:packaged:linux -- --grep '@journey|@a11y'
rtk proxy npm run test:packaged:linux -- --controls
```

For an immutable package outside `dist`, pass `--package=/absolute/package/path`
and set `GITHUB_SHA` to that package's actual source revision. The runner records
the package file hashes. Linux reports copy back to
`test-results/packaged-linux/`; disposable source/profile data is removed.

Direct commands on the pinned Linux CI runner:

```sh
rtk proxy npm run test:package-budget
rtk proxy node --test tests/e2e/package-budget.selfcheck.mjs
rtk proxy node --test tests/e2e/startup-ownership.selfcheck.mjs
rtk proxy npm run test:packaged
rtk proxy npm run test:packaged:controls
```

## What blocks a regression

- The native Chrome action is driven through its actual target. A popup.html tab
  cannot substitute for this journey. Study-mode focus, shuffle announcements,
  shell failure/retry, a destination tab, actual cold window geometry at16px and
  32px default text, and a320px document are checked.
- The overlay's actual rating and Submit controls must recover from a transport
  fault, receive durable Saved, and produce exactly one persisted dashboard
  review after reload. The dashboard note must recover, save and retain its exact
  Markdown across route reopening and page reload.
- The real overlay module graph must omit expanded UI/style bytes while
  collapsed, show an immediate loading state during a deliberately pending
  module, transfer keyboard focus after loading and reuse the chunk on reopen.
  Every packaged module remains denied on an unrelated synthetic origin. Missing
  files, module evaluation faults and rejected asynchronous startup must show
  generic recovery and reopen successfully after an explicit page reload.
- Axe scans loaded routes, editor/dialog states, Notes/history, every overlay
  mode/tab, and native popup states. Overlay scans include only the owned shadow
  tree. No rule is disabled; violations fail. Incomplete checks are attached for
  human review. Keyboard checks include modal containment/restoration, mode
  handoffs, and reachable final Solve actions at actual400% Chrome zoom.
- `budgets.json` sets blocking raw JavaScript, CSS, font, startup and interaction
  limits per surface. The static graph follows recursive static imports and
  modulepreloads, plus explicitly named initial route modules and WXT's injected
  shadow stylesheet. Deferred route chunks are excluded. Real initial browser
  resources must be covered by that graph. Embedded font bytes have a separate
  decoded budget and remain included in their physical CSS size. Worker/WASM
  resources are reported separately. Gzip is not claimed as a local-file transfer.
- Startup ownership rejects management, backup and scheduling modules retained
  in dashboard/popup initial code. It reads final referenced source-map mappings,
  binds both map and JavaScript hashes to the recorded build revision, and ignores
  unused sourcesContent. Maps stay private; Docker receives only a safe ownership
  report bound to the package files. Every initial JavaScript file requires a map
  except one reviewed Vite runtime with a pinned digest; changed unmapped bytes
  fail. Reports live in `test-results/packaged-preflight`, separately from the
  Playwright output directory that is cleared when tests begin.
- Visual tests compare versioned Linux screenshots for dashboard dialogs,
  populated Notes/history/Analytics, all overlay modes/tabs, and native toolbar
  cards, in light/dark themes and wide/narrow fixtures. Time, locale, DPR, fonts
  and motion are deterministic. Unexpected pixels fail with diff artifacts.
- Deliberate negative controls must first pass their normal assertion and then
  fail that same gate after an unnamed control, suppressed persistence, startup
  delay, changed pixels, oversized real initial file or transparent configured
  reminder icon is introduced. The reminder probe decodes the exact URL passed
  to the real background notification call. No product source is mutated by these
  controls.

Runtime calibration uses three fresh-profile samples per surface on each of three
pinned GitHub runner executions in the CI matrix. Inspect those raw samples and explicitly review the
chosen limits. Limits never update automatically. Local Docker timing is labeled
with its host and whether amd64 emulation is involved; it does not replace the
GitHub runner calibration.

The [reviewed native-runner record](calibration/hosted-46352008346.json) binds all
nine samples per surface to the original reports, tested merge and identical
94-file package. It supports the manually chosen 1000 ms startup and 100 ms
interaction limits. Representative interactions are dashboard Library
navigation/focus, native popup Shuffle and the collapsed overlay timer toggle.
These limits do not describe every app interaction. A calibration change must
pass the next three hosted matrix executions and all six real gate controls;
their positive prerequisites must pass before deliberate faults are tested.

## Review or update screenshot baselines

An intentional change needs an explicit update on the same Linux runner:

```sh
rtk proxy npm run test:packaged:linux -- --grep '@visual' --update-snapshots
```

Review every changed PNG and the corresponding actual behavior, then commit the
approved images with the change. CI refuses baseline updates. It uploads failing
actual/expected/diff images and JSON/HTML reports; artifact upload does not turn a
failed job into success. Required Checks must include the packaged job.

## Separate human review gate

Agent/CI evidence does not satisfy installed-extension smoke or assistive
technology review. A human engineer must record the actual packaged version,
Chrome/OS and screen reader, and attach screenshots or a recording before review
or merge. Keep these unchecked until that evidence exists:

- [ ] Dashboard: keyboard-open Library bulk/delete and record editors, verify
      named headings, reading order, containment and logical focus return; edit a
      note, reload, inspect Preview/history, then exercise one failed read/save
      and Retry with the draft preserved. Repeat narrow/400% and large text.
- [ ] Overlay: retain initial host focus; traverse collapsed/docked/expanded
      Solve/AI/Notes by keyboard; confirm tab/panel and mode announcements, long
      Notes preview and safe links, visible forced-colors focus, and reachable
      final Solve actions at400%. Save a review, recover an induced failure,
      reload and confirm exactly one durable attempt in the dashboard.
- [ ] Actual toolbar: read recommendation/active-track/freestyle/extra-practice
      states with a screen reader; verify polite shuffle and progress text,
      mode-switch focus, complete long titles at200% text, startup failure/Retry,
      and the correct opened destination.
- [ ] Review axe incomplete checks and contrast/name/focus observations against
      those flows. Record results and exact evidence; do not mark human proof N/A.
