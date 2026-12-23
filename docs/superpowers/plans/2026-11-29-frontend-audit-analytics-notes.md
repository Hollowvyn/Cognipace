# Analytics and Notes remediation phases

This executes the accepted master remediation design and the coordinator's
accepted bounded design. Original audit artifacts remain unchanged.

## Ownership and design

Analytics owns its components/charts and `src/styles/analytics.css`. Notes owns
its new preview contracts, API client, pure background parser and isolated DOM
renderer. The coordinator integrates shared runtime protocol/policy/handlers and
package metadata. No schema, persisted content, network destination or Chrome
grant changes are needed.

- [ ] Ranks 11/80: let summary cards grow using shared subgrid rows and relative
  minimum height; move the fixed legend gradient into owned CSS. Verify real
  200% browser text and unchanged normal/narrow layouts.
- [ ] Ranks 17/24/85: parse the complete CommonMark document in the trusted
  background thread with the existing unified/remark stack. Return a bounded,
  validated flat token stream. A dedicated preview DOM writer creates only
  allowed elements/attributes, never innerHTML, in batches of at most 128 tokens
  and 8 KiB text, yielding between batches. Split text only at Unicode codepoint
  boundaries. Preserve whitespace, references, fences, lists and copyable code.
  Images remain alt text; raw HTML/media stay inert; empty HTTPS/mail links gain
  destination text; HTTP destinations render as clearly labelled insecure text.
  Bound input to 1 MiB, output to 4 MiB/100,000 tokens and nesting to 64. Keep
  saved Markdown intact and provide truthful pending/retry/oversize guidance.
  Cancel stale requests, batches and detached writes.
- [ ] Rank 33: retain ten card shells and lazily import each card when it
  approaches the viewport. Keep activated cards mounted. Use a per-card error
  fallback with an explicit reload action.
- [ ] Ranks 39/92: return ordinary wheel/pinch/touch scrolling to the browser,
  preserve mouse box/Shift-drag and keyboard point inspection, and expose four
  clamped named pan buttons with a persistent polite viewport announcement.
- [ ] Rank 82: separate measurement descriptions from short HTML lists of
  controls/scope facts without losing model/provenance explanations.
- [ ] Rank 21 cross-listed HTML: reproduce the saved Nu errors, correct owned
  chart semantics, and coordinate narrowly scoped shared-chart corrections.
  Preserve data geometry, colors and accessible descriptions.

## Validation and handoff

Write meaningful parser/renderer/cancellation/link and lazy/gesture/control tests
before implementation. Run the focused paths with Node 24.20.0:

```sh
npm run test -- src/features/notes/components/note-markdown-preview.test.tsx src/features/notes/components/note-preview-renderer.test.ts src/features/notes/server/note-markdown-parser.test.ts src/features/notes/api/notes-preview-contracts.test.ts
npm run test -- src/features/analytics/components
```

The coordinator commits focused changes and runs the canonical full matrix. Use
its production package snapshot to measure the same 60k Notes draft with 4x CPU,
prove input can run between chunks, check wheel/pinch and keyboard pan in Chrome,
measure summary-card text reflow, and verify deferred modules/retained shells.
Different agents independently confirm every affected rule/surface pair. Human
installed-extension happy/edge smoke and visual proof remain a separate PR gate.
