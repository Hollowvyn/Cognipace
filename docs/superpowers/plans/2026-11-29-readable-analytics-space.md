# Readable Analytics space at enlarged text

Independent production review of `4e5e041c` found a 60px Retention SVG with a
6px inner plot: subtracting measured reference/preview copy from the fixed body
squeezes the chart. Gist also reproduced a 390px document growing to 427px at
default font32 because the Performance hero's implicit min-content track cannot
shrink. These are corrections to audit ranks 55 and 82, with deferred-layout
proof retained for rank 33. Preserve the original failing geometry and screenshots.

## Accepted bounded design

`/root/audit_plan_review` independently inspected the actual geometry, code and
design rules and accepted this concrete plan before implementation:

1. Retention overview gets an independent 240px SVG (186px inner plot), without
   `overviewCopy` measurements or height feedback. Body/content grow naturally;
   preview uses a 3.5rem minimum and wraps without fixed-height clipping.
2. Reserve 46rem desktop / 56rem stacked for the Retention wrapper, placeholder,
   overview and error. Keep the outer reservation through mode changes while
   details/selection retain existing paging geometry. This is a documented
   exception to the ordinary fixed card shell, preserving readable plot space.
3. Give DeferredAnalyticsCard an optional className used only for that reservation.
   Preserve offscreen module deferral and all controller/domain behavior.
4. Shared hero children can shrink and wrap at enlarged text. Retain copy, font
   sizes, controls and the full cohort; do not add internal vertical scrolling.
5. Run a failing meaningful plot regression, then card/screen/architecture tests,
   TypeScript and lint. Build the exact commit; High independently checks normal
   and font32, desktop/390px, readable axes/points and all controls, observer
   convergence and activation/mode/error layout stability. Gist checks all
   remaining typography pairs. Reopen rank33 if the reservation fails.

Agent rendered/validator proof remains separate from the required human
installed-extension happy-path and edge-case smoke with screenshots or recording.

## Measured enlarged-text controls and axes

The independent `d982dc39` replay confirms the 240px SVG/186px plot floor and
observer convergence, but inner pan/zoom rows overflow the 196px content at
font32/390px and a fixed 44px Y-axis clips the 65.52px 100-percent label.
The prior plan deliberately kept a shorter Details/Selection card inside the
stable wrapper; an independently accepted consistency amendment now gives every
mode the same minimum while retaining bounded paging rules/caps and controller
state. Constrain and wrap the inner groups without shrinking their targets.

High's transient style probes (explicitly not immutable-package acceptance)
compare 96rem and 80rem below 12rem of relative content width. At font32/390px,
80rem reserves 2560px versus 2290.78px natural content; placeholder, overview,
details, selection and error have the same stable bounds. Font16 keeps 56rem.
Use the measured 80rem tier and independently replay the actual final package.

Use Recharts 3's supported `YAxis width="auto"` for the existing ordinary ticks.
Current [primary migration guidance](https://github.com/recharts/recharts/wiki/3.0-migration-guide)
and installed 3.10.1 YAxis/CartesianAxis source confirm rendered tick measurement
uses computed font size. Context7 retrieved the primary sources before this
change. This avoids manual font heuristics and changes no map domain or data.
High independently accepted this exact continuation before implementation;
final SVG text bounds, wrapping controls and activation/error/mode geometry must
still pass at fonts16/32 and narrow/desktop sizes.

## Match measured and rendered tick fonts

The immutable `a0d883e3` replay passed plot height, all controls, mode/error
reservation and observer convergence, but its enlarged final `100d` tick
extended 1.6484375px beyond the SVG. Installed Recharts 3.10.1 measures ticks
in a body-level `recharts_measurement_span`, which inherits system-ui instead
of the chart's scoped Analytics Nunito Sans. The same 24px text measures
53.90625px and 57.203125px respectively; half their difference exactly
explains the clipping. Current primary Recharts documentation and installed
measurement source were inspected before the correction.

High's measurement-span-only style probe eliminates the clipping at both
1280px and 390px. Gist independently accepted sharing the existing lazy
Analytics font-stack rule with that vendor measurement node. Keep tick sizes,
values, domains, margins and all controls unchanged. Use an exact ID attribute
selector without weakening CSS lint rules. Final acceptance still requires
the corrected immutable package's rendered bounds, all-ten-card markup and
the retained mode/error/convergence checks.

## Explicit return from inspection restores map focus

A meaningful coincident-candidate regression found that Return to map removes
its focused dialog button and leaves focus on the document body. Gist
independently accepted using the controller's existing post-mount focus
request only for explicit disappearing Return-to-map actions. Add an optional
false-by-default restoreFocus argument; both the single-memory footer and
coincident-candidate button opt in. Filters and overview-to-Details callers
retain their current focus behavior. Preserve the pinned candidates and
viewport. The regression must prove single/coincident focus return and
reopening, and the independent packaged replay must check the same behavior.
