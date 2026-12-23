# Overlay module boundary: audit14/22 corrective phase

Status: coordinator and independent reviewer `/root/high_ui` accepted the design
before production implementation. This corrects emitted-code
evidence at7c7fbc0e, not a new product feature. The original audit remedies and
user authorization remain the scope. Q gate source is frozen during this phase.

## Problem and source evidence

WXT0.21.3's Vite builder forces individual content and unlisted scripts into
`lib.formats: ['iife']` (`dist/core/builders/vite/index.mjs:78-107`). Its supported
typed `vite:build:extendConfig` hook runs after entry configuration and immediately
before `vite.build` (same file, around214; `types.d.mts:542`). Unlisted script
options expose `globalName`, not an ES-module mode (`types.d.mts:667,970`), so
moving only the expanded panel to an ordinary unlisted entry would not fix this.

The current production content entry contains731,886 bytes, including the rating
UI, preview renderer and a15,478-byte expanded CSS string. Its source lazy import
becomes `Promise.resolve().then(...)` in that same initial file. Evidence is
`test-results/frontend-remediation-2026-11-29/evidence/reviewer-eager-overlay-7c7fbc0e.json`.
Execution is deferred; loading those bytes is not. Rank22's3 overlay pairs and
rank14's relevant overlay byte clauses remain pending.

## Concrete design

Keep all existing feature/component ownership and the existing LeetCode content
entry source. Add a small build adapter in `scripts/overlay-esm-build.ts` and call
it through WXT's supported typed hook in `wxt.config.ts`.

The adapter acts only when `config.mode === 'production'`, the entry group has
exactly one entry, and it is the isolated `content-script` named `leetcode`.
Other entrypoints, the MAIN-world editor bridge, development builds, background,
popup and dashboard are unchanged. Unexpected targeted builder configuration
fails closed instead of silently shipping an IIFE again.

For that one graph, set library format ES and output format ES, clear any forced
dynamic-import inlining, and use these fixed output locations:

- Initial module: `content-scripts/leetcode-module.js`.
- Shared and deferred JavaScript: `content-scripts/overlay-modules/[name]-[hash].js`.
- Classic manifest bootstrap: `content-scripts/leetcode.js`, emitted as an asset
  by the same build's `generateBundle` plugin.
- Existing injected startup CSS: `content-scripts/leetcode.css`.

The manifest continues to register the classic bootstrap, not an ES module. Its
only loading target is the fixed packaged module through
`import(chrome.runtime.getURL(...))`; it then awaits the module's default startup
result. There is no DOM script injection, eval, input-dependent URL, network
service, or new Chrome permission. The ES module remains WXT's existing virtual
isolated-world wrapper, which initializes plugins and constructs the existing
`ContentScriptContext` before calling the feature entry's `main`.

Building the entire overlay graph together preserves a single React instance
between the root and lazy expanded components. Independently bundling only the
expanded component would risk duplicate React and invalid hook calls. The
existing component fallback, pending-focus transfer, cancellation and context
invalidation behavior remain in their owning components. Add an invalid-context
guard before mounting after asynchronous preparation if the existing entry lacks
one; late bootstrap failure must not append recovery UI after invalidation.

The expanded CSS may remain an inline string inside its genuinely deferred
module. It must be absent from the initial static module closure. Moving a style
element without moving its bytes does not satisfy this phase.

## Bootstrap recovery and lifecycle

Successful startup removes any owned stale recovery host. On module fetch,
evaluation or asynchronous entry startup failure, show one small extension-owned
open-shadow recovery panel only while the runtime identity is still valid and
the current URL is a supported problem route. It has a named complementary
region, heading, generic alert text, and a44px keyboard-reachable Reload page
button. It never steals initial host focus, displays raw exceptions, rewrites
host content, or auto-reloads. Use existing catalog messages at build time for
the static recovery copy; do not create an unconsumed second message system.

The explicit reload action clears a browser-cached rejected module import.
Repeated startup/failure must not duplicate the recovery host or listeners.
Failure after extension invalidation or navigation outside supported problem
routes must not append stale DOM. The ordinary expanded-panel retry remains
component-owned after the initial app has started successfully.

## Bounded public resources and store checks

Declare only the initial module and dedicated
`content-scripts/overlay-modules/*.js` resources on the existing
`https://leetcode.com/*` and `https://www.leetcode.com/*` match scopes. As detailed
in the accepted compatibility correction below, JavaScript uses static URLs;
preserve WXT's existing dynamic stylesheet declaration. This changes
packaged asset visibility required by the approved lazy-loading remedy; it adds
no permission, optional permission, host permission, CSP source, service or sync
behavior. Source maps remain private and are not matched by the JavaScript glob.

Review and extend `scripts/validate-store-build.mjs` with focused tests so a
missing module, public worker/map/private artifact, broader WAR resource pattern,
changed host scope, or incorrect per-resource dynamic-URL flag fails the package check. Test
default and Drive-enabled manifests; Drive grants and opt-in behavior remain
separate. Existing artifact hygiene must see all emitted files before it moves
maps privately and records their digests.

## Phase-sized implementation and proof

1. Write red adapter/artifact tests, implement the targeted hook and emitted
   bootstrap, add the bounded production WAR declarations and focused store
   checks. Keep package/CI/coverage changes coordinator-owned.
2. Assert emitted module ownership using the actual bundler output graph:
   expanded-entry, preview-renderer and expanded-CSS modules must exist outside
   the initial entry's recursive static-import closure, with a real dynamic
   edge. The classic loader must parse as a classic script and import only its
   fixed packaged path. Negative controls disable splitting or inline a deferred
   module and must fail these same artifact assertions.
3. Build an immutable exact-source package with Node24.20.0. In disposable Chrome,
   require a real worker/RPC handshake, observe the initial module/static graph,
   and prove expanded JavaScript/CSS bytes are not requested while collapsed.
   Open Solve, then AI/Notes, and confirm the deferred request and working UI.
   Verify keyboard focus after loading, all mode transitions, failed module
   loading plus explicit reload recovery, and no initial host-focus theft.
4. Update Q's explicit initial-module root for its static byte gate and confirm
   runtime resource coverage; do not count the new module as zero startup bytes.
   Re-run the relevant unit, build, store and packaged checks and record exact
   commands. New source/runtime evidence goes only in the remediation directory.
5. Coordinator makes focused Conventional Commits. A different implementer must
   review every affected14/22 pair at the actual commit and resulting package;
   this author cannot self-close them. Human installed-extension smoke and
   screenshots remain a separate required gate.

## Browser compatibility correction: independently accepted

The first actual Chrome158 package loaded the dynamic initial module URL, which
Chrome redirected to its static extension origin. Relative imports of the two
shared chunks then failed WAR authorization. Generic recovery appeared and
preserved host focus. The failing run and diagnostic remain in
`evidence/overlay-esm-development-browser.log` and
`evidence/overlay-esm-development-diagnostic-second.log` under the remediation
directory. Chromium's [dynamic URL launch issue](https://issues.chromium.org/issues/324975819?pli=1)
describes this relative-import case; the [manifest contract](https://developer.chrome.com/docs/extensions/reference/manifest/web-accessible-resources)
requires a dynamic ID whenever the flag is true.

Use `use_dynamic_url: false` only for the two approved JavaScript resource
patterns. Preserve dynamic URLs for the existing stylesheet. Keep the identical
LeetCode origins, fixed initial module path and dedicated hashed JavaScript
directory; permissions, host permissions, CSP and the editor bridge remain
unchanged. This permits the browser's native relative module graph without an
import rewriter, injected script, broad resource pattern or second React copy.
Outside the already allowed LeetCode sites the WAR match still denies access.
Allowed LeetCode pages can address these listed JavaScript resources by the
stable extension ID, giving up per-session identifier protection for those
files; the stylesheet retains that protection.

Update the independent store assertion to require those exact per-resource
flags and retain a negative control for swapping either one. Re-run the real
Chrome network/keyboard flow and fetch/evaluation/startup recovery controls, then
freeze the resulting commit for a different reviewer. The coordinator and
independent reviewer `/root/high_ui` accepted this correction before its
production implementation.
