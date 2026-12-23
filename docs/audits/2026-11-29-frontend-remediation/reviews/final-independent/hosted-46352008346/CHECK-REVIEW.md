# First hosted Check: independent review

Fix 56 remains held. The actual required Check failed; no coverage or baseline acceptance is inferred from diagnostic percentages.

I inspected the original raw test-results.json and check-failed.log. The report contains 5,215 passed tests, 2 failed tests and 21 expected opt-in skips. Both failures are the unchanged 5-second test timeout:

- src/lib/i18n/numeric-consumption.test.ts: typed-number presentation inventory, 8,709.805957 ms.
- src/extension/background/replacement-restart.test.ts: registered generic Retry for problem-delete, 5,002.200970000005 ms.

No semantic assertion failure is reported for these cases. All three generic Retry command cases must remain represented, and the numeric production inventory and uncertain type-checker paths must remain guarded. Timeout raises, assertion removal, exclusion expansion and moving costly validation outside its measured test solely to bypass the limit are not accepted remedies. Owners are investigating actual scan and fixture cost with independent plan/source/behavior review.

The failed report contains 626 production coverage entries. Diagnostic statements 92.12%, branches 86.61%, functions 92.55% and lines 92.93% do not override the failed report. The required npm run check still needs a complete green run, including the actual coverage policy and source-mutation controls.

Raw report and summary SHA256s, exact failures and counts are recorded in check-independent-failures.json. Prior independent real CLI controls proved that a failed report is rejected even when metrics meet floors. Original failed evidence is preserved, and no maintained source, ledger or gate was changed by this reviewer.
