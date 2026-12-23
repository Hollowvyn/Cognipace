# Independent Tracks, dashboard and native popup review

Reviewer: `/root/audit_plan_review`, independent of the root/high_ui implementers of these fixes. Reviewed tip:3cdf9e21577e7281691c54eb0aaa64ce47ee1bd8, built from a separate git archive with explicit GITHUB_SHA and Node24.20.0. Exact affected rule/surface rows are in `reviewer-tdp-pairs.csv`.

## SPEC

Accepted 22 complete fix IDs covering34 original finding pairs: ranks9,12,16,27,30,32,37,40,42,43,44,50,52,70,79,81,83,84,89,90,96,97. Read the original prioritized remedies, coverage assessments and relevant rule corpus criteria; compared committed source with baseline evidence.

Source groups: popup b61a0ac7/3a970b35 plus cb810732 pending-action focus and3cdf9e21 active-track reflow correction; Tracks8105ab3e/6fe111b3/914f666a/0147870e/bfdcabf2; dashboard460a7a16, settings bb61ecb7, input boundaries3bcac173, compact actions/queue/padding ea56ffb2, nested Settings80cfb36e, pending-heading ownership cc66860c, checkbox hit label b9dff6ac, type imports b9fa102c/fd7bb43a/3a5fae5c.

Additional accepted portions are explicit in the CSV: rank21 Tracks/Import and tab interaction; rank80 popup half; rank38 overlay print half. Rank21 Analytics and rank80 dashboard were implemented by this reviewer, so they require another independent agent and are not accepted here. Rank31 remains pending distinct editor-record title uniqueness; rank38 dashboard remains pending digital navigation-anchor print cleanup. No finding is closed solely by the shared fix ID when an affected portion remains.

## QUALITY

Browser evidence: Chrome158.0.8127.88, packaged MV3, fresh disposable profiles. `reviewer-td-browser.json`12/12, `reviewer-popup-browser.json`9/9 and `reviewer-d-extra-browser.json`7/7 checks passed at the reviewed tip. The native toolbar was opened via chrome.action.openPopup and driven through its actual target using trusted keyboard/pointer CDP events, not only a popup HTML tab. Chrome profile default_font_size32 was confirmed as a32px root font; long German track title/description are complete, unclamped, and metric tiles stack or align. The active-track popup also fits320CSSpx at real4x zoom without horizontal overflow. Native mode changes now retain the same focused node in both directions, with initial loading/error/retry and persistent polite atomic Shuffle feedback separately exercised.

Tracks preview:300 supported rows reachable through12 keyboard-operated pages with25 mounted rows maximum, correct logical positions/set sizes, deferred closed group and retained list focus.19 active track tabs support one roving stop, arrows/Home/End and linked panels; reduced-motion chevron uses instant scrolling. Menu geometry remains inside the resized viewport; Escape restores its trigger. A blocked sessionStorage getter preserves2 selected rows in memory and explains recovery. Label hit areas are44×44 around16×16 native checkbox glyphs; `reviewer-record-titles.json` additionally proves edge clicks select/deselect.

Dashboard: loaded Settings now has one H1; primary routes have matching titles/headings and focus. `reviewer-cold-focus.json` verifies pending H1 replacement transfers owned focus to loaded Two Sum and preserves Library focus when the user moves it. Native view-transition API invocation is recorded only with supported/non-reduced settings. Numeric Escape dismissal retains focus and a persistent error description. Library border contrast is5.53:1 light and8.80:1 dark, resting and focused. Lengthened queue titles wrap at360px. Both metric surfaces use the panel-padding token without important overrides.

`reviewer-nu-validation.json`: exact integrity-matched baseline Nu26.11.28 validates rendered Tracks, Import and actual active native popup with0errors. Analytics is deliberately absent from this reviewer's acceptance. PDF/raster print evidence shows readable note content and no permanent navigation, with the residual digital anchors explicitly left pending.

Node24.20.0 focused validation:11files199tests PASS in the frozen source; exact command/output in `reviewer-tdp-focused-3cdf9e21.log`. Type-import positive and intentional negative controls are described in `reviewer-type-import-gate.md`. Dashboard mock negative control in a separate throwaway source copy injected reviewer.unexpected: the selected test failed at dispatch AND afterEach, proving unknown calls cannot silently receive UserSettings.1 intentional failure/78 unrelated tests skipped; this is not a failed production test. First setup attempt lacked generated WXT types; npx wxt prepare in that throwaway copy resolved the harness precondition. No maintained source or original audit artifact was changed.

## Limitations and retained objections

The a2e6ae41 packaged worker crashed before registration because a DOM character-reference decoder was selected. `reviewer-worker-startup-blocker.json` retains the source-mapped failure. Root's d1e34c35 correction was independently confirmed with genuine app.getShellData before data-dependent flows resumed. Original32/37/42/70/27 counterexamples are preserved in d1e34c35-suffixed artifacts; original83 positive-lint failure is documented, then rechecked after the self-contained correction.

Browser exception/failure injection and generated PDFs are automated agent evidence. No human realtime smoke, screen reader hearing check, or live authenticated LeetCode claim is made. The15 original unverified audit rows remain separate and unchanged. Root still owns the final full matrix, store/package checks, independent reconciliation and PR gates.
