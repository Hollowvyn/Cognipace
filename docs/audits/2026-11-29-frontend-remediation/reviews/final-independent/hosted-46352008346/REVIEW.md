# First hosted run: independent review

Run: https://github.com/Hollowvyn/Cognipace/actions/runs/46352008346

PR: https://github.com/Hollowvyn/Cognipace/pull/224 (draft). Head f0c8e60e4ddc41ea249ff598a3f75bf456b92d73; tested merge ab6af2389114f4cfb4eb95b81d59a690c9ee934d. The merge parents are the original cd12f10f main baseline and the remediation head.

Each of the three packaged matrix jobs passed 20 cases and failed the same one case: the immediate innerWidth read after actual chrome.tabs.setZoom(tab.id, 4) returned 1280 before the browser rendered the zoom. All remaining original keyboard and 200px bounds checks were not reached in that case. Actual gate controls were skipped by the failed positive suite; no control success is inferred.

The proposed one-file readiness correction is SPEC accepted: preserve actual 1280×800 viewport and tabs.setZoom(4), explicitly confirm factor 4, poll actual rendered innerWidth/innerHeight = 320/200 under the unchanged 12-second expectation timeout, then retain the original focused-action and y-bound assertions. No product behavior, criteria, threshold or tolerance change is approved.

| Surface   | Fresh profiles over 3 VMs | Startup ms range | Interaction ms range | Startup / interaction caps |
| --------- | ------------------------: | ---------------: | -------------------: | -------------------------: |
| dashboard |                         9 |    243.77–352.39 |          35.10–41.90 |                 3000 / 200 |
| popup     |                         9 |    329.98–400.05 |            4.00–4.60 |                 2000 / 200 |
| overlay   |                         9 |    363.29–433.40 |            1.20–1.90 |                 2000 / 200 |

All 27 observations are non-emulated linux-x64, Node v24.20.0, Chrome/159.0.8154.6 revision 1255. For every observation, independently recomputing the 94 reported package paths, lengths and SHA256 digests against immutable product 3a2e2a4690c3dc2efa81c186147550a75c3925cc produced zero mismatches. Initial resources remain the approved deferred graph with zero initial fonts. All four visual cases passed on every VM. No runtime cap, pixel tolerance or assertion change was needed for these measurements.

Decision: preserve the failed run. Do not close fix 26 until a complete exact-source packaged run and actual startup positive-to-negative control pass. Fix 56 remains held while the separate Check job runs. The local decision remains 96 accepted fixes / 211 distinct findings; the original 15 unverified assessments remain separate.

Evidence: independent-extraction.json and the three full decoded attachment files in this directory. Source is read-only.
