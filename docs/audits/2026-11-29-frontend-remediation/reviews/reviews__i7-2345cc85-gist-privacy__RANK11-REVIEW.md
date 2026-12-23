# Independent Analytics metric sizing review

Accepted: `analytics-metric-sizing` (rank 11), all three exact pairs: `responsive-units/dashboard`, `subgrid/dashboard`, `text-resizing/dashboard`.

Reviewer: `/root/gist_privacy`, independent of the implementation. Actual immutable packaged source reviewed: `4e5e041c17a3d6b59edc6db27fce9544354da4a7` (the metric sizing/wrapping source from `d6a8c594` + `2345cc85` is unchanged). Package provenance and all 92 file hashes are in `browser-package-metadata.json`; the supplied source/locked physical dependency/build provenance is retained beside `work/review-4e5e041c-source/`. No mutable root build was used. Original audit artifacts are unchanged.

The exact baseline criteria and original text200 screenshot were inspected. The independent browser probe `analytics-layout.mjs` verifies the actual packaged Analytics summary at Chrome default fonts 16px and 32px and viewport widths 2560,1280,390,320: **8 baseline plus 8 unusually-long-copy states passed**. Long heading/caption content is a transient synthetic DOM probe only; no source or stored user data is changed.

- Computed title/value/caption sizes scale with the browser preference (14/32/16px→28/64/32px); the root respects the preference.
- All four cards participate in actual supported CSS subgrid rows. In each multi-card row, card heights, label tracks and caption tracks align; metric value centers share their track. No JavaScript height equalization is used.
- Long heading/caption content expands the appropriate shared tracks and the same-row cards grow with it. At both narrow widths, content wraps inside each card; child bounds/scroll widths remain contained and the label, value and caption boxes do not overlap.
- Actual geometry, computed grid tracks, content and all assertions are retained in `analytics-layout.json`/`.log`. Normal and long-copy captures are `analytics-baseline-font*-width*.png` and `analytics-layout-font*-width*.png`; normal390px/font32 and long-copy2560px/font32 captures were independently viewed. Capture uses document-coordinate CDP clips at scroll0 so sticky chrome does not cover the card proof.

Command: Node 24.20.0/RTK PATH + `REVIEW_DIST=<immutable 4e5 package> REVIEW_SHA=4e5e041c17a3d6b59edc6db27fce9544354da4a7 node analytics-layout.mjs` — passed. Each font uses a separate disposable Chrome profile. No credentials, live provider calls or remote writes were used.

This acceptance is scoped to the audited summary metrics. A separate loaded Performance hero page overflow and the narrow overlay header remain open under rank 55; their exact fresh reproductions are in `fresh-overflows.json` and have been sent to the implementer. The initial probe erroneously asserted the actual box height must equal the CSS min-height in a spanning subgrid; that extra non-criterion assertion was removed, while the required content growth/no-overlap/relative sizing checks remain. Its logs are preserved with `initial-*` names. Earlier element-scroll screenshots are preserved with `element-scroll-capture-*` names; final document clips avoid sticky capture obstruction.

Chrome 158.0.8127.88 is the project’s requested packaged MV3 target. Firefox/Safari layout was not run for this Chrome extension review; no cross-browser result is claimed. Mandatory human installed-extension happy-path/edge-case smoke, keyboard/screen-reader review and realtime visual proof remain separate review gates, not N/A and not replaced by agent screenshots.
