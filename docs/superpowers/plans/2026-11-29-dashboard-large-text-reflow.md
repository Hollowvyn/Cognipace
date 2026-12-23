# Dashboard large text reflow follow-up

This phase completes the dashboard pair for audit fix 55,
`compact-small-type`. It preserves the accepted 1rem reading text, .75rem
minimum labels, and 2.75rem pointer targets while making the remaining
controls usable with Chrome's default font set to 32px at 390px and 320px.

Independent reviewer `gist_privacy` accepted the five-file plan and the
measured caller refinements before implementation. The original red cases
are recorded under
`test-results/frontend-remediation-2026-11-29/reviews/i7-d982dc39-gist-privacy/dashboard-font32-inventory.json`.
The subsequent native-field diagnostic is
`reviews/notes-analytics-high-ui/d982dc39/dashboard55-diagnostic.json` under
the same remediation directory.

## Accepted changes

1. Start-align the existing navigation scroller. Allow the dashboard header
   to wrap and give its navigation wrapper a 12rem flex basis. At 390px with
   enlarged text, the brand previously left a 65px scroller for 88px targets.
   The navigation now gets a separate row when needed; the large-screen
   sidebar retains its existing layout. Reveal each focused link with nearest
   scrolling because Chrome can leave a partially visible focused link clipped.
2. Bound and wrap the All tracks heading and action row. Text actions may
   grow vertically while icon actions retain their minimum targets.
3. Constrain the Settings preferences Surface and row grids with zero-minimum
   tracks. Wrap labels and Details launchers, stack the narrow retention
   range/output, wrap timing target fields, and bound single Save/Reset
   actions. Keep values, validation and mutation behavior unchanged.
4. Below the existing small breakpoint, reduce the preferences fieldset
   inset to .25rem. Give the native time input .25rem horizontal padding.
   The 320px/32px-font layout otherwise offered 142px for approximately
   202px of native editable fields, picker and padding. The accepted inset
   supplies 190px with an approximately 186px native minimum, preserving the
   editable segments and picker together.
5. Keep the Details panel inside its label row horizontally and the larger
   available space above or below it vertically. Long text scrolls in a
   named nonmodal help dialog, focused once on explicit open, with an explicit
   Close action. Escape and Close return to the launcher. Outside focus/click
   dismissal preserves the newly chosen target. Suspend the existing
   six-second idle deadline while the reader focuses or hovers the owned
   launcher or dialog. Preserve actual ownership across Close/reopen and make
   the closing panel inert so its fading controls cannot receive focus.

The help panel uses flow-capable ancestors. Its focusable content uses dialog
semantics because [the W3C tooltip pattern](https://www.w3.org/WAI/ARIA/apg/patterns/tooltip/)
keeps focus outside a tooltip. No focus trap is introduced.

## Ownership and validation

The phase changes nine production TSX files in dashboard navigation,
OtherTracksAccordion and Settings, plus focused SettingsRow interaction
tests. It does not change shared surface CSS, typography, catalog messages,
the Analytics layout or overlay behavior.

Focused tests cover keyboard entry, Close/Escape return, outside focus, and
the focused/hovered idle deadline. Existing Settings and TrackActions tests
cover values, validation and mutations. The implementation probe uses
transient layout styles on immutable source d982dc39 and is preliminary
layout evidence, not independent packaged approval.

After the focused checks, root commits this phase and produces one combined
immutable package. Independent review must confirm all five navigation
targets by pointer and keyboard, all Track actions, native time segments and
picker, numeric/range/Save/Reset controls, and the complete scrollable help
flow at both recorded widths. Run Nu/axe against the open help dialog as part
of that replay. Root runs the repository's final validation matrix.

The human engineer must separately run the happy-path and edge-case smoke
checklist and attach screenshots or a recording before review or merge.

## Final route leaf continuation

The immutable `a0d883e3` replay independently accepts the overlay and popup
typography pairs, navigation, native time/picker and help ownership. Three
dashboard causes remain at 320px/font32: Library and ActiveTrack auto grid
columns allocate 288px inside 208px cards, while Settings provider spans keep
a 216px minimum inside 108px labels. An outer-column-only transient probe
also proves Track summary text remains zero-width inside the nested two-card
and ring/text grids.

Gist independently accepted this bounded continuation before implementation:

- Give the Library and ActiveTrack Surface owners an explicit `minmax(0,1fr)`
  column while preserving the tables' own horizontal scrollers.
- Give ActiveTrack a named inline-size container. Below 32rem of its owned
  width, stack the two summaries and place each ring/icon above its text.
  Keep these conditions in the owning component's named Tailwind container
  variants; shared surface styles retain their generic surface contracts.
- Remove ellipsis from counts, date, status and Next values and allow ordinary
  anywhere wrapping. Preserve font sizes, values, targets and cohort data.
- Bound the provider span's existing 6.75rem minimum with `min(6.75rem,100%)`
  and allow long provider labels to wrap.

Exact owners are `problem-library-screen.tsx`, `active-track-workspace.tsx`,
`settings-controls.tsx` and `surfaces.css`. Run focused Library, Tracks,
TrackActions and Settings tests, types, lint, CSS lint and formatting. The
independent corrected-package replay must include target-present/absent
Tracks, a long Next title, actual nonzero summary text widths, bounded table
scrollers and provider labels at fonts16/32 and widths320/390/1280. Retain
the actual failing and transient probes; only immutable package evidence can
close the dashboard pair.

## Final static reading leaves

The immutable 42459 replay has no document/action overflow in all fifteen
font32 route samples, but the Progress label still exceeds its 92px text
column and shared TablePagination retains a 224px status minimum inside
142px of padded content. Gist independently accepted applying anywhere
wrapping to both summary text owners and bounding/wrapping the pager's nav,
page-size label/native select, preferred status minimum and icon group. Keep
actual 88px enlarged targets, all text/values/fonts, and each table's own
horizontal scroller. Exact owners are active-track-workspace.tsx and
table-pagination.tsx. The final immutable replay must inspect static leaf
rectangles and status content plus actual native select, pagination clicks
and focus, not merely document width.

## Preserve the existing styling boundary

The final full architecture check rejected the first implementation's three
Track product-class selectors in shared surfaces.css. This is a real ownership
regression; the existing assertion remains unchanged. Q independently accepted
removing that13-line block and expressing the same behavior in the owning
ActiveTrackWorkspace component: @container/track-workspace on its Surface and
@max-[32rem]/track-workspace:grid-cols-1 on the summary grid and both panels.
Semantic class attributes, base columns, fonts, ARIA and targets stay intact.

Context7 retrieved current primary Tailwind container guidance because4.3.0
is not separately indexed. The installed4.3.0 compiler independently confirms
the exact named inline-size container and strict width<32rem query, with one
minmax(0,1fr) column after the base grid rules. Proof is retained in
evidence/track-owned-container-compile.css. Run all18 architecture cases and
Tracks tests, then validate final emitted CSS and actual narrow geometry.
No global-selector exception, assertion or threshold change is accepted.
