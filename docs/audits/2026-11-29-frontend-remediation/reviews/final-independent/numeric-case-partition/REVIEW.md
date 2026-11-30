# Numeric inventory case boundaries: independent review

SPEC accepted followed by QUALITY accepted for the exact source digest recorded in independent-review.json. Implementer: /root/audit_plan_review. Independent reviewer: /root/final_independent.

The full static correctness inventory now uses one sequential named case per eligible production source. I independently compared committed original source and the maintained diff: Program initialization, the complete visitor and all helper functions plus both original control tests are byte-identical. The source-selection predicates are unchanged; parameter collection enumerates identities only and performs no semantic queries. Every visit/type query remains inside its measured callback, with the existing full Program and checker and no prewarming or concurrency.

Independent comparison of both raw paired experiment records confirms identical Program sources, source paths/order, per-file node counts, all 21 finding fingerprints and zero control diagnostics. Excluding the documented virtual control, all 197 production paths and 191,793 nodes remain covered. The actual maintained V8 report passes all 199 cases; all 197 production labels are full, unique, and exactly match the inventory in order. Production cases take about 3,385 ms total with a 282 ms maximum locally. No aggregate cost reduction is claimed.

The actual late-source Vitest positive fixture passes 200 cases. Its negative changes only the ignored CompilerHost fixture, preserves valid syntax/types and fails exactly the named problem-row-actions.tsx case on the unformatted numeric JSX child 123456; the other 199 cases pass. I inspected the raw actual failure and the source. No maintained production source or validation configuration is mutated for the control. TypeScript, focused lint and formatting pass.

The per-case limit remains 5 seconds, while the theoretical inventory-wide allowance increases from one 5-second case to 197 such cases (985 seconds). This is an explicit test-design change to static correctness case boundaries, not an unchanged overall timeout or a speed improvement. All original numeric/canonical/uncertainty criteria remain active. Fix 56 still requires a complete green hosted Check with unchanged coverage floors and mutation controls. This reviewer edited no maintained source or ledger.

Reviewed committed source: 04361d9f9cd968e4554075c47527b62a73baf9a4. Read-only git-show confirms exactly the accepted source and phase plan, with identical inspected source bytes.
