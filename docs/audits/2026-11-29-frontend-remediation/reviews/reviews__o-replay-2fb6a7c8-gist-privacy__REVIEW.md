# Independent O-wave correction replay

Reviewer `/root/gist_privacy` replayed commit `2fb6a7c8f8362c4564fe804126ee38569fb60683` from a separate `git archive` source export, with Node 24.20.0, its own extension build and a disposable Chrome 158.0.8127.88 profile. The immutable baseline and mutable root build were untouched. This is synthetic fixture / agent evidence; signed-in live LeetCode and human smoke remain separate gates.

The two objections from the preceding `o-wave-cf7adba1-gist-privacy/REVIEW.md` are corrected. Combined with that earlier review, **11 O-wave fix IDs / 22 exact finding pairs are independently confirmed**. Rank 98 / memory-leaks/overlay remains held for a different reviewer to approve its saved-only caller integration at its actual commit. No baseline unverified rows are included in these counts.

| Fix                                                                                    | Correction replay                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 35 overlay-dock-position: draggable-accessibility/overlay; keyboard-navigation/overlay | At 200% root font, repeated Enter reaches an announced top with surface top **32px**, and every control remains in the viewport. Space moves down to80px; single click returns to32px. Repeated Enter returns to the correct48px bottom inset. Resizing to500px height reclamps the enlarged dock and keeps all controls reachable, then returning to900px preserves valid bounds.        |
| 48 overlay-rating-contrast: color-contrast/overlay                                     | All four selected ratings and all four unselected ratings were checked in default and hovered states, in both themes: **32 states /96 visible text color measurements**. Every text measurement passes4.5:1 at opacity1. Minimum light contrast **5.409:1**; minimum dark contrast **6.928:1**. Full alpha compositing ancestry is saved, including the corrected opaque card background. |
| 74 dock-drag-pointer-work regression                                                   | The corrected geometry still performs **one drag-owned geometry measurement** and **one transform style commit for40 same-frame pointer moves**. Isolated extension-world call stacks distinguish the emitted readDockBounds function A\_ from Floating UI getScale/detectOverflow measurements.                                                                                          |
| 88 overlay-rating-accessible-name regression                                           | Visible label/meaning/status remains exactly represented by its aria-labelledby IDs; a separate explanation remains in aria-describedby. This correction replay observed the truthful loading label rather than actual due dates because of the service-worker startup regression described below. Ready due-date naming was already confirmed at cf7adba1.                               |

`evidence/browser-replay.json` records all6 passing checks. Screenshots include `dock-200percent-{top,bottom,resized}.png` and every selected rating in both themes (`ratings-{light,dark}-selected-{0..3}.png`). A first harness run is preserved under `browser-replay-initial.*`; its CDP string escaping error was corrected, and its overly narrow ready-date assertion was replaced with a check appropriate for the contrast finding. The startup regression was investigated and escalated rather than treated as passing data readiness.

## Separate blocking integration regression

This package fails during service-worker module initialization with **ReferenceError: document is not defined**, at `background.js:171:173419`. CDP captures the exception before any data RPC completes. `genai.getHintConnection`, `sync.requestOpenCheck`, `leetcode.readProblemMetadata` and a direct read-only `practice.getDetails` call stay pending; the direct details request times out after8seconds. Chrome local storage is still empty. The overlay never gets a generation and does **not issue practice.previewReview**; persistent Estimating is a consequence of failed worker startup, not slow SQLite or a returned preview error.

The exact same synthetic fixture on the earlier frozen `cf7adba160038ad532d3818cfb126e073c1d2ce7` package reaches context, a known Two Sum generation and a successful `practice.previewReview` response in approximately2.2ms, with no worker exception. Original request/response identity and rating dates are captured in `evidence/preview-cf7adba1.json`; the broken package's worker exception and pending requests are in `evidence/preview-2fb6a7c8.json`. The earlier snapshot also supplies the ready-date accessible-name evidence. Root independently found the Notes parser's browser entity-decoder initialization and is correcting it. This review does not approve overall packaged runtime readiness; a new packaged replay is required after that fix.

## Validation

Passed build command, inside this review's frozen `work/source`:

```text
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin GITHUB_SHA=2fb6a7c8 npm run build
```

`evidence/build.log` records a successful production build with the existing large-chunk warning. Exact frozen source SHA is recorded in `snapshot.json`.

Passed **27 tests /3 files**, in `evidence/independent-corrections-tests.log`:

```text
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin npm exec vitest run src/features/overlay-session/components/modes/docked/docked-overlay.test.tsx src/features/overlay-session/components/modes/docked/use-docked-overlay-drag.test.tsx src/features/overlay-session/components/modes/expanded/expanded-overlay.test.tsx
```

Executed `work/replay-browser.mjs` and `work/preview-diagnostic.mjs` using the same Node PATH. The diagnostic is read-only; all fixture data belongs to disposable profiles. No real credentials, host accounts, remote writes, installation erasure or user data were used.

Not rerun here: `npm run check`, `npm run zip`, `npm run store:check` or human installed-extension smoke. Root owns the final matrix and resulting-tip reconciliation. Live-host validation remains limited by the original403 and the project's human happy-path/edge-case screenshot or screen recording requirement.
