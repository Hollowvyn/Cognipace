# Restart byte-assertion cost: independent review

SPEC accepted followed by QUALITY accepted. Author: /root/gist_privacy. Independent reviewer: /root/final_independent. The exact inspected source SHA256 and original/raw report digests are recorded in independent-review.json.

The first hosted Check timed out the real generic problem-delete Retry test at 5,002 ms. The paired timing-only diagnostic copy measured an unnecessary recursive deep matcher over each 589,824-byte SQLite snapshot at about 1.23–1.31 seconds. The existing native complete-byte assertion compares the entire actual view window in about 0.1–0.3 ms. Original and optimized diagnostic production coverage maps are independently compared byte-for-byte in independent-review.json.

The maintained diff replaces only the generic Retry final .toEqual(bytes) with the file's existing expectSnapshotBytesEqual helper. The helper retains the actual typed kind, handles cross-realm ArrayBuffers/views, respects byteOffset/byteLength and uses Buffer.equals over every byte, including length. The existing semantic control now additionally rejects equal-prefix longer byte arrays and same-byte wrong typed kinds. Existing changed-byte, cross-realm/view-window, metadata, key and missing-core controls remain.

No fixture, accepted source, transfer, real handler, IndexedDB, restart, candidate descriptor, core/head/scope/no-repeated-SQL/no-network assertion, command variant or timeout changes. All three commands remain covered. The actual maintained full-file V8 run passes all 24 cases with zero skips/failures; generic reset/problem-reset/problem-delete take about 761/773/730 ms under the unchanged 5-second limit. TypeScript, focused lint and formatting pass.

This is acceptance of the exact test-cost correction, not a waiver of fix 56's required complete green Check. Source, coverage floors and ledger were not edited by this reviewer.

Reviewed committed source: 1c0685c89419014d2fa827a189d234580e32f7cf. Read-only git-show confirms exactly the accepted one-file change and identical inspected source digest.
