# Chromium endpoint readiness: independent review

SPEC accepted followed by QUALITY accepted. Implementer: /root. Independent reviewer: /root/final_independent. Source SHA256 and actual raw proof digest are in endpoint-independent-review.json.

The second hosted run failed an immediate read of Chromium's DevToolsActivePort after the pipe connection was established. Exact diff inspection confirms the fixture now waits for the genuine file under the unchanged 12-second expectation deadline. Only missing or incomplete/invalid content is retried. It requires a valid port in 1–65535 and a complete browser UUID path, rejects a disconnected browser or unexpected IO, and retains existing context/profile cleanup. Launch options, app-startup timer placement, all product/runtime limits and fixture origins are unchanged. Browser launch remains explicitly excluded from the representative app-startup timing.

I inspected the actual 1.65.1 Playwright matcher implementation: poll callbacks run outside the matcher's retry catch, so unexpected callback errors propagate. The actual pinned Chrome diagnostic passes all three controls with no skips or retries. It injects only endpoint-file reads while launching real disposable Chromium, passes ENOENT, a partial file, port 0, port 65536 and a partial UUID before reading the genuine endpoint. A real WebSocket Browser.getVersion then matches the loaded Chrome/159.0.8154.6. EACCES fails after one read and removes the profile; a genuinely closed Chromium fails before any endpoint read and removes the profile. I read the diagnostic source, raw attachments and report and independently matched its fixture bytes to maintained source.

This confirms fixture readiness and fail-closed cleanup. The prior failed hosted report remains retained. Complete hosted matrix/control closure for fix 26 remains required; no ledger or maintained source was edited by this reviewer.

Reviewed committed source: 2eba9ab123410e15405bb919293004b9b6306a2c. Read-only git-show confirms exactly the accepted fixture change and identical inspected/tested digest.
