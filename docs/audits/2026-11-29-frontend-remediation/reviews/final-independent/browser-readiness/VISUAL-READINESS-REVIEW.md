# Native visual readiness: independent review

SPEC accepted followed by QUALITY accepted for maintained visual source c711dd0dc2646d577cf7b828df1f2ab823325ebd73de6cbba8281e9b19447fee. Implementer: /root. Independent reviewer: /root/final_independent.

I viewed the second hosted expected/actual/diff at original dimensions: the 170 differing pixels are the faded Start study mode label, with unchanged content and geometry. The exact maintained diff retains the same expected enabled action/node, waits for its actual unfinished animations to finish, waits for fonts and two actual animation frames, reasserts same connected/enabled node and records raw animation/opacity/color state. It injects no CSS, forces no opacity, filters no colors and changes no screenshot threshold, timeout or expected PNG.

The full pinned Linux run passes all four visual cases and all 52 unchanged expected PNGs. I independently compared all 52 replay baseline files to committed Git blobs: zero mismatches. All 16 actual native action attachments end on the same connected enabled node with opacity 1 and zero unfinished animations. Maintained source bytes exactly match the main tested replay.

Because those normal before-states were already settled, I required an actual waiting control. The ignored diagnostic adds only a real finite 600 ms opacity animation on the same enabled native Start study mode action plus before-state assertions, then uses the unchanged readiness barrier and original 13 narrow PNG comparisons. Its raw attachment proves before opacity 0.35, one running animation/currentTime 0, sameAction/enabled true; after opacity 1, zero unfinished animations and the same enabled action. It passes all original narrow comparisons. I inspected the diagnostic diff and independently verified the barrier block is unchanged.

The actual visual positive-to-negative control also passes: the unmodified 13-image case is accepted and the deliberate magenta Library dialog is rejected by VISUAL_GATE:library-bulk-dialog. Raw reports, source digests, baseline comparison and observed animation states are in visual-independent-review.json. Independent focused ESLint and Prettier pass.

Prior failed evidence remains retained. Fix 26 still requires the complete three hosted matrix/control waves; human installed-extension smoke remains separate. This reviewer changed no maintained source, PNG or ledger.

Reviewed committed source: 3df84d484879735a00eb8e05ef00454c917381ef. Read-only git-show confirms exactly the accepted visual fixture change and identical inspected/tested digest.
