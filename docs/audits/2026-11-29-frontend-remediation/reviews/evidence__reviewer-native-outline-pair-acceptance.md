# Independent native popup, outline and cross-listed pair confirmation

Reviewer: `/root/audit_plan_review`. The product changes reviewed here were authored by root/high_ui/gist_privacy. This reviewer authored the Notes parser/rendering feature and the maintained Q test harness, but did not author the subsequent heading-offset, Settings nesting, native popup sizing, Tracks tab, or popup static-style corrections. Q gate acceptance and the Analytics portions remain assigned to other reviewers.

## SPEC

Accepted four complete fix IDs after the latest counterexamples were corrected: rank12 `popup-text-layout` (three popup pairs), rank27 `popup-fixed-width` (three popup pairs), rank25 `overlay-heading-outline` (three overlay pairs), and rank32 `dashboard-heading-outline` (two dashboard pairs). All eleven original pairs are listed separately in `reviewer-native-outline-pair-acceptance.csv`.

The original audit prioritized remedies, coverage assessments, baseline browser evidence and saved rule corpus were consulted. The criteria require unclipped enlarged text and aligned card tracks; no horizontal overflow at320CSSpx; one page H1 with logically nested sections; and the named complementary overlay nested beneath the host page heading. The accepted changes preserve these outcomes in the rendered extension.

Exact final package SHA: `b8ca34211cc9ca4d12cb05f0a59a3b1101808d1b`, archived and built independently with Node24.20.0, physical equal-lock `npm ci --ignore-scripts --prefer-offline --no-audit --no-fund`, and pinned GITHUB_SHA. Build command output: `review-b8ca3421-package-build.log`. Package: `work/review-b8ca3421-source/dist/chrome-mv3`; it will not be rebuilt in place.

Rank21 Tracks/Import remains independently accepted at actual reviewed SHA `3cdf9e21577e7281691c54eb0aaa64ce47ee1bd8`: roving tab stop, arrows/Home/End, reciprocal IDs/hidden panels, keyboard access to active panel, and Nu validation of Tracks/Import with zero errors. This is the four-pair Tracks/Import portion only. The additional Analytics HTML root causes were authored by this reviewer and independently accepted by `/root/high_ui` at4e5e041c; combine that separate review to close the whole rank21 ID.

Rank80 popup `embedded-or-inline-css/popup` is independently accepted at3cdf9e21 and reconfirmed atb8ca3421. Its Analytics/dashboard pair was authored by this reviewer and independently accepted by high_ui at4e5e041c; this report does not self-approve it.

## QUALITY

`reviewer-final-ui-pairs-b8ca3421.json` records eleven passing independent checks with actual Chrome158.0.8127.88 and a disposable profile. The packaged service worker answered `app.getShellData`; synthetic Markdown was persisted through its owning Notes runtime service. Loaded dashboard Notes has H1 Two Sum and source Markdown H1 rendered as H2. Expanded overlay Solve, AI and Notes each has the visible named H2 Two Sum followed by H3 section headings; source Markdown H1 renders as H4 inside Notes. Hidden tab panels are excluded from the visible outline. The host page retains its own H1. The saved parser input is unchanged.

Loaded Settings has exactly one H1 Settings; Data Management is H2; Export backup, GitHub Sync, Import content, Clear local data and Erase installation data are siblings at H3; template/full-backup subheadings are H4. This directly replays the previously failing ImportH2 case corrected byb8ca3421. Earlier primary-route/editor/Submission-history heading checks and source inspection are retained in `reviewer-tdp-review.md`, `reviewer-tdp-pairs.csv`, and the frozenfc5 loaded-route outlines.

The actual native Chrome action target at32px root font is720px wide with720px scrollWidth. A long German track title is180px tall with180px scrollHeight and no line clamp. Both metric values share Y230 through subgrid. The Continue track action receives focus, scrolls into view, and fits entirely inside the720×498 native viewport. Its body has no style attribute. Viewed screenshots: `reviewer-native-font32-b8ca3421.png` and `reviewer-outline-notes-b8ca3421.png`.

Independent pinned Linux Chrome evidence at exactfc5a1bf6 also covers cold16px actual native width375/scrollWidth375, cold32px native735/735 (Linux scrollbar included), the full long title, and the focused final action. A separate320CSSpx popup document at32px font has320px scrollWidth and keyboard-reachable Continue track, Open Tracks and Start freestyle controls, with all final focused bounds inside the viewport. That document evidence is explicitly distinct from native action evidence. Artifacts: `test-results/packaged-linux/run-1796001879092` and `run-1796003100718`; extracted measurements in `reviewer-outlines-native-reminder-fc5a1bf6.json`. The previous127px native auto-size counterexample and overflow reproduction are preserved; b0061c1 corrects the100vw sizing cycle with100percent max width.

Rank21 Tracks/Import and rank80 popup detailed behavior/source evidence is retained in `reviewer-tdp-review.md`, including199 focused tests/11files,12 Tracks/dashboard checks,9 native popup checks,7 supplementary dashboard checks, and actual rendered Nu Tracks/Import/native validation with zero errors. Those earlier exact-SHA reviews remain valid for unchanged semantic behavior; this report records the later outline/native-size corrections separately.

## Explicit boundaries

Rank91 product icon points to the packaged icon-128.png; the exact actual notification payload decoded128×128 with7676 visible pixels, and a fully transparent replacement failed the same maintained gate. This reviewer authored that asset gate. Therefore rank91 as a whole requires a fresh independent reviewer of the gate and its positive/negative evidence; it is not approved here.

Rank13/34 actual final-mapping startup closure now excludes all configured forbidden management/Analytics/backup/FSRS roots atb8ca3421. Raw initial JS is785239B dashboard and651238B popup; safe mappings/digest evidence is in `b8ca3421-startup-preflight/`. Actual toolbar retiming and observed network closure are still being collected before rank34 quality acceptance.

These are agent/browser checks with synthetic LeetCode data and HTTP blocked except controlled fixtures. They are not live authenticated LeetCode or human screen-reader/realtime smoke evidence. The separate human happy-path/edge-case screenshot or recording gate remains. The fifteen original unverified audit rows are unchanged and excluded from these finding counts.
