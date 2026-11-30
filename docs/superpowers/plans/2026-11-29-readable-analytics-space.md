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
