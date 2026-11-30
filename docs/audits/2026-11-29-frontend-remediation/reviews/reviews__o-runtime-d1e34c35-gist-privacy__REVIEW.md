# Independent packaged-runtime followup

Reviewer `/root/gist_privacy` checked frozen SHA **d1e34c3525370a78606ad990975f7569690e1a64** after the Notes entity-decoder fix. Source was exported with git archive into this directory, linked to the existing installed dependencies, and independently built using Node24.20.0 with GITHUB_SHA set to the full reviewed SHA. Chrome158.0.8127.88 loaded only this frozen package in a fresh disposable profile, with synthetic locally fulfilled LeetCode HTML/GraphQL responses. No real credentials, user data, remote writes or live signed-in LeetCode activity were used.

All five runtime assertions pass in `evidence/preview-d1e34c35.json`:

1. No service-worker Runtime.exceptionThrown event.
2. The actual overlay context and an independent read-only practice.getDetails request obtain a valid generation for Two Sum.
3. The actual overlay issues practice.previewReview and receives status=ready.
4. A separate read-only preview request using that generation receives status=ready with matching identity.
5. All four visible ratings show actual short dates (Dec7/8d, Dec2/3d, Dec1/2d, Nov30/1d), with complete expanded dates in aria-describedby and visible text in their accessible names.

This independently resolves the packaged startup regression recorded at2fb6a7c8. The previous worker exception and pending requests remain preserved in the prior review; they are not treated as a queue/erasure failure. `evidence/preview-d1e34c35.png` shows the resulting Solve screen. The instrumented runtime requests, responses, worker events, generation and visible strings are saved in the JSON trace.

Combined O-wave accounting remains **11 independently accepted fix IDs /22 exact finding pairs**: ranks20,25,35,36,46,48,49,59,74,78,88. Most original criteria were checked at cf7adba160038ad532d3818cfb126e073c1d2ce7; the accepted bounds/contrast corrections and rank74 regression were replayed at2fb6a7c8f8362c4564fe804126ee38569fb60683; packaged context and ready-date integration now pass atd1e34c3525370a78606ad990975f7569690e1a64. The complete per-fix/pair table is in the first review, and the correction-state measurements are in the second review.

**Rank98 /memory-leaks/overlay remains held** for a reviewer independent of its saved-only caller hunk's implementer. This reviewer independently inspected the bounded cache service but wrote the caller acknowledgement, so cannot approve that integration. None of the15 baseline unverified rows is counted here.

Validation executed:

```text
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin GITHUB_SHA=d1e34c3525370a78606ad990975f7569690e1a64 npm run build
rtk proxy env PATH=/Users/tobiolutimehin/.nvm/versions/node/v24.20.0/bin:/opt/homebrew/bin:/usr/bin:/bin REVIEW_LABEL=d1e34c35 node preview-diagnostic.mjs
```

The production build passed; the existing large-chunk warning is retained in `evidence/build.log`. The independent O tests already passed87/7files atcf7 and27/3files at2fb. No additional unit test run was needed for this unchanged O-source runtime followup. Root owns final `npm run check`, `npm run zip`, `npm run store:check`, final branch-tip reconciliation and the separate human installed-extension happy-path/edge-case smoke with screenshot/screen-recording proof. Fixture browser evidence is not human or signed-in live-host smoke.
