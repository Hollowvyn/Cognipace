# Independent final product review at a0d883e3

Reviewed source and packaged extension: `a0d883e3023ff6399544db5432cbda93ca4ecbfb`.
Reviewer: independent `/root/gist_privacy` for the I/typography authors' changes.
This reviewer did not implement these I/layout fixes. Earlier P62/P63/erasure
implementation is excluded from this reviewer's approvals.

The original audit is unchanged. All files here are new evidence. The source is
an exact Git archive with physical dependencies from its unchanged lockfile.
`source-metadata.json` and `browser-package-metadata.json` record provenance,
Node 24.20.0, the pinned `GITHUB_SHA`, source comparison, and 94 build artifacts.
`npm-ci.log` and `build.log` are successful locked-install and production-build
logs. The production package was shared read-only with High and Q.

## Accepted behavior

- `font-size/overlay` and `font-size/popup` pass at this SHA. Actual native toolbar
  windows measure 360px at the default 16px browser font and 720px at 32px, with
  equal surface/document widths. A separate constrained 320px popup also has no
  accidental content overflow at either font. Reading copy measures 16/32px;
  meaningful small labels measure 12/24px. Main evidence is
  `browser-font16.json`, `browser-font32.json`, their logs and screenshots.
- Fresh overlay Solve, AI, Notes, collapsed, docked, restored collapsed and
  restored expanded states fit the 320px/font32 frame and retain reachable
  actions; keyboard Collapse/Settings/Dock actions pass. `fresh-containment.json`
  records every state. Its dock status announcement is visually hidden and is
  not treated as clipped visible copy. The host page's own unstyled editor can
  exceed 320px; extension frame width/scroll width is checked separately.
- Actual populated Solve status cards use one shrinkable 206px column at
  320px/font32. Both labels and localized dates wrap with 156px client/scroll
  width, normal whitespace, and no ellipsis; text remains 24px. This uses actual
  synthetic saved review data and no transient CSS/content changes. Evidence:
  `populated-submission-cards.json` and its actual screenshot.
- All five dashboard navigation targets can be fully revealed, focused and hit
  at 320px/390px with font32, in en-US and de-DE. Native time hours, minutes and
  AM/PM segments plus picker fit inside the input and remain editable:
  `10:45` -> `11:45` -> `11:46`. Chrome's native format is `h:mm a` in both tested
  locale contexts, accurately recorded rather than claimed as a German native
  format. Picker screenshots show all three editable columns.
- Target retention help is a focused named nonmodal dialog, remains open after
  6.5 seconds while owned, fits the viewport, scrolls to the end by keyboard,
  returns focus with Escape, makes its closing panel inert, skips the fading
  Close button during Tab, and preserves a newly focused outside range input.
  All four locale/width cases pass in `settings-final.json`. Native field,
  picker, and help screenshots were independently viewed.
- Unchanged independent numeric consumer probes pass 9/9 again in the frozen
  source (`independent-i23-consumers.log`). Prior I23/I53 approvals at d982dc39
  remain valid: 9 exact pairs, together with the I4 report's 11 pairs. The main
  flows again check actual 0/1/2 reviews and streak days, localized values,
  mixed Arabic/Hebrew user content and preview text, and selected/hover rating
  contrast in both themes. Minimum settled sampled contrast is 5.4085887284.

## Open dashboard font-size objection

`font-size/dashboard` remains open at this SHA. This is a concrete failed
finding verification, not a waiver and not a new original-audit verdict.

At 320px/font32:

1. Library's `Surface` implicit grid column is 288px inside a 208px card.
   Header, filters, table scroller and pager extend to x345; document width is
   345px. See `route-leaves.json` and Library screenshot.
2. ActiveTrackWorkspace has the same 288px/208px implicit-column defect, with
   clipped actions and summary/table content. Progress/Target nested grids have
   `88px 0px` / `80px 0px` columns, so count/date text has zero client width. A
   transient outer `minmax(0,1fr)` probe fixes the outer column/actions but still
   leaves zero-width summary text; inner responsive layout and ordinary text
   wrapping are necessary. See `active-track-probe.json` and its explicitly
   transient screenshot. This probe does not constitute implementation approval.
3. Settings provider segmented spans retain a 6.75rem/216px minimum inside
   108px labels. They extend to x322 and produce a 322px document. See the exact
   provider span/parent measurements in `route-leaves.json`.

Separately, High's independently observed final Retention X tick clips by
1.6484375px. The accepted cause-only design is to give Recharts' body-level
measurement span the same lazy Analytics font stack as the actual SVG. The
actual tick is 57.203125px wide; the old measurement was 53.90625px, and half the
difference exactly matches clipping. The span-only transient proof eliminates
it without changing text/font sizes/ticks/domains/margins. An immutable corrected
package replay remains necessary; High owns that independent replay.

## Retained harness failures and corrections

- `fresh-containment-first.*`: the initial generic 4-second overlay startup
  wait timed out while concurrent verification ran. The unchanged package passes
  with the same 12-second startup readiness used by the main flow. The failed
  record remains separate.
- `settings-final-first.*`: the first End-scroll assertion sampled after only
  80ms during smooth scrolling (581/969px). Waiting 650ms for settlement passes
  the unchanged implementation; all four locale/width cases are retained.
- The original route inventory and full leaf/summary reproductions remain
  failed evidence until the exact corrected source is independently replayed.

## Commands and limits

In this directory, commands used Node24 through:

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin node browser.mjs
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin REVIEW_FONT=32 node browser.mjs
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin node fresh-containment.mjs
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin node settings-final.mjs
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin node populated-submission-cards.mjs
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin node dashboard-font32-inventory.mjs
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin node route-leaves.mjs
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin node active-track-probe.mjs
```

The full suite, store gate, CI and global mutation gates are parent/Q-owned and
are not substituted with these focused results. This is agent evidence from
disposable packaged Chrome158 and synthetic data. LeetCode host HTML/GraphQL is
a synthetic fixture; authenticated live LeetCode remains unavailable, and the
original anonymous live page returned403. Human installed-extension happy-path
and edge-case smoke/screenshots remain a separate review requirement. The 15
original unverified rows remain separate from all217 distinct findings.
