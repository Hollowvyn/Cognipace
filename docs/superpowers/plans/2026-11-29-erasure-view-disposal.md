# Erasure view disposal after a missed runtime event

Scope: the existing `local-data-erasure` remedy, including disposal of active
dashboard, native popup and overlay state. Preserve host Web Storage and editor
content. Do not add permissions, network behavior, storage formats or sync.

The independent review is exercising rejected overlay notification delivery.
The current boundary relies on that notification and extension reload. WXT only
checks invalidation when its context helpers are used; reload alone is not an
acknowledgement that an old overlay DOM was removed.

Independent design review rejected direct content-script observation of the
local marker/epoch: the secret store restricts that entire area to trusted
contexts. Keep that restriction. Do not expose it to content scripts or add a
second public storage area.

Revised proposal, pending independent acceptance: activate WXT's existing
context invalidation with one context-owned 250ms local validity check and
visibility, focus and pageshow checks. Reading context validity does not wake
the worker or perform IPC. WXT already removes the shadow UI and invokes its
React unmount callback when the context invalidates. Cancel and clear the query
client owned by a provider when that provider is torn down. Check validity again
before mounting an asynchronously prepared shadow UI. Keep all listeners and
timers owned by the content-script context.

The foreground target is approximately 350ms after completion, including the
existing 100ms extension-reload delay. Hidden-page timers can throttle; perform
a local validity check immediately when a page becomes visible or focused.
This is a completion/reload disposal guarantee, not a claim to observe pending
erasure from a restricted storage area. Preserve existing pending-erasure
fences, explicit recovery and trusted runtime notifications. Do not reload host
tabs, touch host Web Storage, or add background keepalive.

Implementation owner: `/root/gist_privacy`, after independent acceptance by
`/root/high_ui`. Paths: a small app-owned overlay lifecycle helper and tests,
`src/app/providers/app-providers.tsx` and its teardown test. Coordinate content
entry wiring with the module-build owner so the same file has one editor.
Background storage formats and sender policy stay fixed.

First reproduce the missed-event case on an immutable package. Add regressions
for invalidation, provider cache disposal, host-storage preservation and owned
listener/timer cleanup. Confirm the
tests fail before implementation, then run focused tests, types and lint.
Independently repeat the packaged fault with synthetic data: block the runtime
notification, complete erasure, inspect private DOM/cache disposal, and confirm
fresh data after reload. Separately retain interruption/recovery tests. Re-review the final module build
because it changes content-script startup. Human smoke remains a separate gate.
