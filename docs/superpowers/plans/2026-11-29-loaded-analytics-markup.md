# Loaded Analytics semantic markup correction

The independent all-ten-cards browser review at `fc5a1bf6` reported 17 real
Nu errors. Named chart divs lack semantic roles, the SVG `plaintext` presentation
attribute is invalid, Recharts forwards three invalid line-path attributes, and
the viewport announcement paragraph lacks a naming-compatible role. The frozen
HTML and unfiltered diagnostics remain under the separate remediation evidence.

## Independently accepted phase

Before implementation, `/root/high_ui` inspected the actual diagnostics and
accepted this narrow corrective design against the audit's valid-HTML criteria:

1. Named ChartContainer wrappers default to `group`, preserving explicit caller
   roles and nested inspection controls. A wrapper image role would flatten
   those controls and is inappropriate.
2. Extend the existing vendor compatibility observer only for `name`, `height`
   and `width` on `path.recharts-line-curve`. Preserve actual drawing geometry,
   styles, clip paths, events and ARIA; test real vendor output and reapplication.
3. Give the existing named polite viewport announcement `status` and atomic
   updates, retaining the full visible/announced viewport text.
4. Remove `unicodeBidi` from SVG descriptions and use scoped CSS for visible
   axis text, retaining mixed-direction isolation without invalid attributes.

Run meaningful failing semantic/vendor regressions before correction, then the
focused chart and pan tests, TypeScript, lint and CSS lint. Build a new immutable
production package and have the independent reviewer rerun the all-loaded Nu
flow and chart interactions without filtering diagnostics. Full integration and
separate human installed-extension smoke remain required.
