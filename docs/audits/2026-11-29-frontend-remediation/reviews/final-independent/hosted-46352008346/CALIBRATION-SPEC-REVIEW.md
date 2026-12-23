# Native runtime calibration: independent source review

SPEC accepted; calibration record and source quality accepted. Full runtime behavior acceptance remains held pending the next complete three hosted matrix executions and all six actual positive-to-negative controls. Implementer: /root/audit_plan_review. Independent reviewer: /root/final_independent.

I independently decoded the three original hosted raw result files, verified each stored results.json SHA256, compared all 27 versioned raw startup/interaction observations and observed request paths/origins exactly, and matched all reported 94-file package manifests to the frozen independently reviewed 3a2e2a46 product. There are nine fresh profiles per surface across three independent non-emulated linux-x64 VMs. No observations are discarded. The original 20-pass/1-zoom-failure result and skipped controls are explicitly retained in the record.

The observed worst startup is 433.39789799999926 ms and worst representative interaction is 41.89999999999418 ms. The manually chosen 1000 ms startup / 100 ms interaction caps retain approximately 2.3× or more worst observed headroom while tightening the previous 3000/200 ms dashboard and 2000/200 ms popup/overlay caps. The actual interactions are Library navigation and focused heading, native Shuffle changing the title, and collapsed overlay timer toggle. This is not an all-interaction performance claim.

Exact diff inspection confirms that static JavaScript/CSS/font caps, initial-resource deny patterns, runtime timers, test assertions, sample count and timeouts are unchanged. Limits cannot auto-update. The record binds the tested merge, workflow head, run/attempt, artifact IDs/URLs/digests, pinned toolchain/container and package. The three-file change documents manual review and requires the next three hosted matrix executions plus all six actual controls. Author preflight and all 11 actual selfchecks pass under the tighter limits.

Exact comparison results and calibration-file SHA256 are recorded in calibration-independent-source-review.json. Fix 26 remains held until the required fresh hosted behavior/control evidence is inspected. This reviewer changed no maintained source, budget or ledger.

Reviewed committed source: 0b289db190f6337183cc03839fd0b41bc3bf806b. Read-only git-show inspection confirms exactly the three accepted files and identical source/record digests. Fix 26 behavior acceptance remains pending the next hosted run.
