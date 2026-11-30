# Independent I7 review: partial acceptance

Reviewer: `/root/gist_privacy` (independent of I implementation).
Reviewed immutable source/package: `14979f97b53b3fef52c0657d0c40d4fe8f1f3cff`.
Source and its isolated production build are under `source/`. The original audit is unchanged.

## Accepted: 4 fix IDs, 11 rule/surface findings

| Fix ID                     | Rank | Exact accepted pairs                                                                        | Independent evidence                                                                                                                                                                                                                                                                                                                              |
| -------------------------- | ---- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user-content-direction`   | 29   | `direction-attribute/dashboard`, `direction-attribute/overlay`, `direction-attribute/popup` | `browser-font16.json`: actual saved Arabic/Hebrew dashboard/overlay Notes resolve to RTL under `dir=auto`; mixed-direction custom title/track values isolated; native popup track title resolves RTL while English chrome stays LTR. Arabic host document does not override English overlay direction. Desktop and 320/390px captures included.   |
| `directional-spacing`      | 60   | `logical-properties/dashboard`, `logical-properties/overlay`, `logical-properties/popup`    | Source inspection of logical content alignment/spacing plus `browser-font16.json`: dashboard sidebar border moves inline-end under RTL; native popup header order mirrors under RTL; overlay explicitly retains LTR content on an Arabic RTL host with isolated RTL note text. Viewport anchoring remains intentional physical placement.         |
| `perceptual-palette`       | 66   | `color-oklch/dashboard`, `color-oklch/overlay`, `color-oklch/popup`                         | `palette.json`: 116 primitive semantic hex-to-OKLCH conversion pairs across theme selectors have exact Chrome Canvas RGBA equivalence (max channel delta 0). `browser-font16.json` settled light/dark consumer samples, all four selected/hover rating states, minimum sampled contrast 5.408588728357858; 148 text samples, no contrast failure. |
| `design-token-duplication` | 73   | `css-custom-properties/dashboard`, `css-custom-properties/overlay`                          | `tokens.json`: live shared-space override changes Analytics card padding 16→24px; collapsed and expanded overlay frame edges and available dimensions track the same inset, 288→272px at viewport320; dock scroll margin and available height track the token while its intentional 24px bottom remains. All six overlay mode/value states pass.  |

These 11 pairs are distinct baseline findings, not additional unverified rows. This report does not approve this reviewer's own privacy/runtime implementations.

## Still open: 3 fix IDs, 12 rule/surface findings

`locale-value-formatters` (23), `translation-message-catalog` (53), and `compact-small-type` (55) remain open pending immutable corrections and independent replay. Current concrete objections:

- Analytics raw large counts / compact duration values and backlog count need locale formatting.
- Library/Track disclosure accessible names and remaining Analytics composed tooltip/bucket/status messages need complete named-placeholder templates.
- At default browser font32px, Analytics overflows (390px document→435px), and the 320px overlay title/difficulty and mode row overflow (256px frame→350px scroll width).

Exact failed geometry is retained in `browser-font32.json`; fresh zero-mutation Analytics reproduction is in `overflow.json` and `analytics390-font32-overflow.png`. The default-font16 complete replay passed all three surfaces. Font32 native popup measured720px and its 320px document variant fit; those facts do not waive the open dashboard/overlay defects.

## Checks and limitations

- Independent frozen production build passed; provenance is in `source-metadata.json` and the build log.
- Node24.20.0 focused tests: `npm exec -- vitest run src/lib/i18n src/testing/frontend-i18n.integration.test.tsx src/styles/tokens.test.ts src/features/notes/components/note-editor.locale.test.tsx src/features/sync/components/drive-backup-panel.test.tsx` — 49 tests/6 files passed, log `i7-focused-tests.log`.
- Browser scripts: `browser.mjs` at `REVIEW_FONT=16` passed; `REVIEW_FONT=32` retained the open overflow failures. `palette.mjs` and `tokens.mjs` passed. Each uses its own disposable profile and this isolated package with no user credentials or remote writes.
- Earlier harness attempts are retained with `initial-*` names: selector ambiguity, transient async DOM replacement, Notes readiness, expected responsive breakpoint changes, and transition-time color sampling. They are not accepted proof.
- English is the currently supported message language; German/Arabic browser preferences format values and synthetic mixed-direction content. No installed full-language translation is claimed.
- LeetCode is an explicitly labeled synthetic host fixture. The original anonymous live-host403 and required separate human installed-extension happy-path/edge-case smoke remain limitations; this is automated/agent evidence, not human smoke.
