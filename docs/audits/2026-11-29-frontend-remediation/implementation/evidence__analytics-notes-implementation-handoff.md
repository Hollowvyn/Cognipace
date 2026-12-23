# Analytics and Notes implementation handoff

Implementer: `/root/audit_plan_review`. Source frozen after focused validation on 2026-11-29. Root owns staging, commits, builds and ledger; an independent agent must review these changes. This is author evidence, not independent acceptance.

## Focused commit groups and exact paths

Already committed by root: `d6a8c594` covers rank11 `analytics-metric-sizing` and rank80 dashboard half (`src/styles/analytics.css`, `src/features/analytics/components/practice-ratings-view.tsx`). Rank80 popup half is separate root work. Rank11 package default-font200 proof remains required.

Rank33 `eager-offscreen-analytics`:

- `src/features/analytics/components/analytics-screen.tsx`
- `src/features/analytics/components/analytics-screen.test.tsx`
- NEW `src/features/analytics/components/deferred-analytics-card.tsx`
- NEW `src/features/analytics/components/deferred-analytics-card.test.tsx`
- `src/styles/analytics.css`: ONLY `.cp-analytics-deferred-error { grid-template-rows: auto 1fr auto; }` hunk for this group.

Ranks39 `retention-map-wheel`,82 `analytics-instruction-density`,92 `retention-map-pan` share the map controls and documentation:

- `src/features/analytics/components/retention-map-chart.tsx`
- NEW `src/features/analytics/components/retention-map-controls.tsx`
- NEW `src/features/analytics/components/retention-map-controls.test.tsx`
- `src/features/analytics/components/cards/retention-card.tsx`
- `src/features/analytics/components/cards/retention-card.test.tsx`
- `src/features/analytics/components/workload-views.tsx`
- `src/features/analytics/components/workload-views.test.tsx`
- `src/styles/analytics.css`: retention overview auto-footer, controls flex/wrap, touch-action:auto hunks.
- `design.md`: ONLY retention interaction paragraph beginning “Primary drag draws a box”; preserve concurrent root/high_ui typography edits.

Rank21 `track-group-tabs` supplemental Analytics HTML causes (original Tracks/Import fixes separately owned):

- `src/features/analytics/components/cards/time-target-card.tsx` (named timing coverage gets role=group)
- `src/components/ui/chart.tsx` (dynamic portal to head, theme selector scoped via :is, narrow vendor adapter hookup)
- NEW `src/components/ui/chart-vendor-markup.ts`
- NEW `src/components/ui/chart-vendor-markup.test.tsx`

Notes ranks17 `synchronous-note-preview`,24 `note-link-names`,85 `http-links-in-notes` are committed by root at `9f12521a`. Parent integrates shared pure handler/schema/policy. Whole CommonMark parsing stays in trusted background, no grants/network/DB; bounded strict tokens render incrementally with cancellation, no innerHTML. Metadata max2048 UTF8 bytes, class max128; input1MiB/output4MiB/tokens100k/depth64. Saved Markdown unchanged. Exact60k draft CPU/browser pending.

## Validation and red/green evidence

Node24.20.0 via explicit PATH. All commands use `rtk proxy`.

- `npm run test -- src/features/analytics/components` —35files299tests PASS before shared facade correction.
- `npm run test -- src/components/ui/chart-vendor-markup.test.tsx src/components/ui/chart.test.tsx src/features/analytics/components` —37files308tests PASS after shared facade correction.
- `npx eslint` over the 15 touched Analytics/shared TS/TSX paths listed above —PASS.
- `npx prettier --write` on all touched owned TS/TSX/CSS/Markdown —PASS.
- Lazy lifecycle/recovery2tests observed2red before wrapper implementation, then green.
- Wheel/touch passthrough2tests observed2red against old event handling, then green.
- Pan controls1test observed red before component implementation, then green; boundary clamps, reset, named controls, polite viewport text.
- Description separation2tests observed2red before markup change, then green.
- Shared facade3initialtests observed3red (static/dynamic invalid attrs and body style); added actual vendor chart wiring case;4tests now green plus existing5 chart tests. Fixture vendor text class corrected to match actual `.recharts-text` used by Recharts3.10.1; no scope broadening.
- Notes metadata new oversize href/emoji-title expectations observed2red; parser/contracts/renderer/UI17tests now PASS. Original full42 Notes tests previously PASS; concurrent I-catalog introduced one ReadError `message` shadowing error, high_ui corrected aliases and root tsc passes. Root's integrated Notes52tests previously PASS; rerun final combined matrix at committed tip.

## Remaining verification

Independent source and actual packaged browser proof on each affected rule/surface pair; real Chrome default font doubled; ten shells remain464px before module activation and scroll activation retains state; page wheel/pinch and keyboard pan/reset; exact60k Markdown responsiveness on dashboard + synthetic-fixture overlay; complete Nu DOM snapshots (including loaded lower charts), final build/store checks and separate human smoke. Original baseline Nu failure remains immutable. Adapter is against installed Recharts3.10.1; no vendor waiver. Browser proof is not yet claimed by this handoff.
