# Independent Library, forms and privacy review

Reviewer: `/root/audit_plan_review`, independent of every implementer below.
Browser proof used the immutable exact-SHA package
`work/review-a29e8094-source/dist/chrome-mv3`, built from
`a29e80948f7b68c0a9995034bc88618af57d79dc` with Node 24.20.0.

## Spec compliance

Approved fix IDs and actual implementation commits:

| Fix                               | Commit                                                                                                                               | Rule/surface pairs                                                              |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| library-dialog-focus, correction  | `f176621973a4b6f5299b21fff41e71fe034080bf` + `2856bdcc233394e7a9d6943bfc2e1581bf6ec517`                                              | focus-not-obscured, focus-order, interstitials, modal-accessibility / dashboard |
| privacy-policy-discovery          | `1890580e710f9c339ce83a83324a6bbc12d31fb7`                                                                                           | privacy-policy / dashboard, overlay, popup                                      |
| backup-file-keyboard-stop         | `1890580e710f9c339ce83a83324a6bbc12d31fb7`                                                                                           | file-upload-accessibility / dashboard                                           |
| settings-credential-visibility    | `afb1176f8a45f04986474e02919541ee3f7b2510` + `1890580e710f9c339ce83a83324a6bbc12d31fb7`                                              | password-field-security / dashboard                                             |
| problem-editor-combobox           | `14d68d9c41ef25542b48dd99a858e5d0749bf83c`                                                                                           | aria-allowed-attr, focus-not-obscured / dashboard                               |
| problem-editor-validation         | `14d68d9c41ef25542b48dd99a858e5d0749bf83c`                                                                                           | form-validation / dashboard                                                     |
| library-result-announcement       | `1bb911022fc5815f7bec734f708adb0918f6c4ad`                                                                                           | aria-live-regions / dashboard                                                   |
| dashboard-aria-targets            | `14d68d9c41ef25542b48dd99a858e5d0749bf83c` + `1bb911022fc5815f7bec734f708adb0918f6c4ad` + `6d680df7eaed4e768afc1f3d9154a95b187066ff` | accordion-accessibility, aria-valid-attr-value, unique-id / dashboard           |
| dashboard-table-names             | `1bb911022fc5815f7bec734f708adb0918f6c4ad`                                                                                           | accessible-tables, table-duplicate-name / dashboard                             |
| library-filter-on-every-keystroke | `1bb911022fc5815f7bec734f708adb0918f6c4ad`                                                                                           | debounce-throttle / dashboard                                                   |
| library-search-landmark           | `1bb911022fc5815f7bec734f708adb0918f6c4ad`                                                                                           | search-input / dashboard                                                        |
| table-pagination-semantics        | `1bb911022fc5815f7bec734f708adb0918f6c4ad`                                                                                           | pagination-accessibility / dashboard                                            |
| track-collection-list             | `6d680df7eaed4e768afc1f3d9154a95b187066ff`                                                                                           | semantic-lists / dashboard                                                      |

The Library correction clears the earlier review blocker: successful bulk update
now focuses the current Library heading after clearing selection removes its
launcher. Independent re-run of the complete earlier high/dialog browser probe
passed 18 checks with zero errors, including delete confirmation, Cancel/Escape,
focus cycling, inertness, short Track dialogs and all reset-confirmation actions.
See `reviewer-wave2-corrected-browser.json`.

The P/L package probe passed 18 checks with zero errors:

- Actual overlay Settings and native toolbar Settings commands opened the
  policy-bearing Settings destination. General Settings, AI and Gist controls
  expose the existing product policy. The GitHub content API confirmed that
  policy exists at the canonical repository URL. Drive's optional flow received
  source review; its policy link accompanies configured backup controls.
- AI and Gist draft keys can be shown/hidden by keyboard with pressed state.
  Changing to a different provider clears and masks the AI draft. No real or
  stored credential was exposed, saved or sent to a provider.
- The native file input is display:none/tabindex=-1 with JSON accept hints.
  Keyboard activation of the single visible chooser opened Chrome's file
  chooser. Empty selection was used; no backup import was performed.
- Create, Library edit and Tracks edit use valid combobox roles and existing
  relationships. Opening Topics/Companies, navigating and tabbing removes the
  suggestion list before later controls receive focus. SAVE remained
  pointer-hittable at actual 400% zoom / 320 x 200 CSS pixels on all three paths.
- Empty-form submit focuses the invalid slug field; entering a valid slug clears
  its error. Next submit focuses the invalid title; correction clears that error.
- Result announcements persist across nonempty, one-result and empty states.
  Library/Track searches expose named landmarks. Tables and pagination have
  specific names and the pager announces a changing row range.
- Every scanned ID relationship resolved, with no duplicate IDs, across all
  editor paths, open/closed previews and collapsed/reopened Track collection.
  Collection articles have actual UL/LI ancestry.
- A disposable import added 600 synthetic problems. At 6x CPU, native typing
  retained the immediate input and settled to one correct row/announcement.
  Recorded keyboard event durations were at most 40ms in this run; the unit
  scheduling test also establishes that filtering uses the settled search.

All three recorded root causes of `focus-not-obscured/dashboard` have now been
independently checked: Library containment/restoration, combobox dismissal and
short dashboard dialogs. This is one distinct finding, not three findings.

## Implementation quality

Approved for the listed exact commits. Feature ownership, background data access
and runtime boundaries are preserved. Debouncing does not delay the controlled
search input. Modal cleanup restores inertness and overflow. Stored secrets stay
out of rendered editable values; reveal controls apply only to current drafts.
No new Chrome grants or data destinations were introduced.

The original coverage assessments for these IDs were read in full, including
related-fix links. No additional unrelated root causes were hidden by these
approvals. This does not approve the separate Track tab HTML or Analytics SVG
findings being handled in other phases.

## Validation

Commands used Node 24.20.0 with the prefix:

```sh
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/usr/local/bin:/usr/bin:/bin:/opt/homebrew/bin
```

- `node test-results/frontend-remediation-2026-11-29/work/reviewer-wave2-corrected-browser.mjs`
  passed 18 checks, zero errors.
- `node test-results/frontend-remediation-2026-11-29/work/reviewer-pl-browser.mjs`
  passed 18 checks, zero errors. Results: `reviewer-pl-browser.json` and adjacent
  `reviewer-form-save-*-4x.png` screenshots.
- `npm run test -- src/features/problems/components/library/problem-dialog-focus.test.tsx src/features/problems/components/form/problem-form.test.tsx src/features/problems/components/form/problem-label-input.test.tsx src/features/problems/components/library/problem-library-screen.test.tsx src/features/problems/components/library/use-problem-library-table.test.tsx src/features/tracks/components/track-form.test.tsx src/features/tracks/components/track-problem-table.test.tsx src/features/tracks/components/tracks-screen.test.tsx src/features/backup/components/data-management-screen.test.tsx src/features/settings/components/sections/ai-assessment-section.test.tsx`
  in the current root passed 185 tests and failed one unrelated in-progress menu
  timing test: TrackForm, "keeps an open Change menu within the modal after the
  viewport shrinks", NaN `menu.style.top` at line 779. The only relevant working
  source difference was the subsequent rank96 rAF/menu change.
- `npm run test -- src/features/tracks/components/track-form.test.tsx` from the
  frozen exact-SHA source passed all 30 tests, establishing that the reviewed
  L9 implementation does not have that later timing failure. The coordinator
  was notified and retained ownership of its correction.
- `rtk proxy gh api repos/Hollowvyn/CogniPace/contents/PRIVACY.md --jq .html_url`
  confirmed the linked policy resolves to the canonical repository document.

No shared build/install/Git changes were made by this reviewer. Only new review
scripts/evidence were written. All browser profiles/data were disposable and
LeetCode was synthetic. Full matrix checks, real-host integration, screen-reader
speech, optional Drive runtime and the required human smoke remain the
coordinator's final accounting responsibilities; none are claimed here.
