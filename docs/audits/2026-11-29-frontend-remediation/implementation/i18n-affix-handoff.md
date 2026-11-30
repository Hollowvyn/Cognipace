# I catalog affix correction

Fix IDs: translation-message-catalog; locale-value-formatters where numeric units changed. Independent reviewer: /root/gist_privacy; objections at87b.

The Notes display-mode name is now a complete named message. A fake translated catalog reorders the label to “Display mode for Problem notes” on dashboard and overlay; this failed for the old suffix concatenation. Drive byte counts use the existing complete plural message with the raw numeric count. Actual component regressions assert 1 byte,999 bytes and German1,5KiB for1536 bytes; existing compact KiB/MiB presentation is preserved.

The same-class inventory (`catalog-affix-inventory.json`) also identified Library stability days, a numeric-range join separator, and the overlay heading prefix. These now use complete named messages and numeric plural forms. Remaining whitespace-bearing definitions are standalone headings/units or complete conditional clauses supplied to parent named placeholders (such as fallback/in-progress qualifiers, provenance sentences and parser security annotations); no binary concatenation of a catalog affix remains. The new production guard rejects binary + expressions containing catalog calls.

104/104 tests passed in9 relevant files (`i18n-affix-followup.json`, `.log`). Focused ESLint passes (`i18n-affix-lint.log`); whole-tree type checking passes (`i18n-affix-types.log`); these twelve paths were formatted. No build/install/staging/commit or remote integration was performed by this implementer.

Paths for the focused Conventional Commit:

- `src/lib/i18n/messages.ts`
- `src/lib/i18n/catalog-consumption.test.ts`
- `src/features/notes/components/note-editor.tsx`
- `src/features/notes/components/note-editor.locale.test.tsx`
- `src/features/sync/components/drive-backup-panel.tsx`
- `src/features/sync/components/drive-backup-panel.test.tsx`
- `src/features/problems/components/problem-row/problem-row-details.tsx`
- `src/features/analytics/components/cards/backlog-card.tsx`
- `src/features/analytics/components/cards/upcoming-card.tsx`
- `src/features/overlay-session/components/modes/expanded/overlay-header.tsx`

The retained pan direction identifiers (left/right/up/down) now also use explicit catalog labels before entering the named pan-action message. This preserves the English names and all chart-coordinate/action semantics. Controls plus catalog guard regressions pass in `i18n-direction-controls.log`.

- `src/lib/i18n/enum-labels.ts`
- `src/features/analytics/components/retention-map-controls.tsx`
