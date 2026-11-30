# Optional installed-extension follow-up checklist

Status: the human-proof requirement was explicitly waived by the task owner on
2026-11-30 for this remediation. No human test or screenshot is claimed. This
checklist is retained as optional follow-up and does not block review or merge;
see [review gates](review-gates.md). Unchecked boxes record work not performed.

If used, record source revision, package SHA-256, Chrome version, OS, zoom and
assistive technology with the observations. Use disposable synthetic data for
destructive or fault-injection cases.

- [ ] Dashboard happy path: visit Overview, Tracks, Library, Analytics and
      Settings by keyboard. Verify named page headings, logical focus on route
      changes, Library search/results/pagination, Track tabs and all five nav
      links. Open Library bulk/edit/delete and Track editors; Tab/Shift-Tab stay
      in the dialog, Escape/cancel return focus, and pending saves remain guarded.
- [ ] Dashboard edge path: repeat at 400% Chrome zoom and 32px browser default
      text, including 320/390px layouts. Reach every dialog action, Other tracks
      action, Settings Details help dialog, native reminder time/picker, target time,
      Reset and Save. Verify text/values remain readable, input errors focus the
      first invalid field, and forced-colors focus is visible.
      Resolve axe's incomplete color-contrast checks on the Settings labels
      `easy-target-minutes`, `medium-target-minutes` and `hard-target-minutes`;
      their floating-label overlap prevents the engine from determining the
      background, so record actual rendered contrast and readability.
      Change Rows per page through the native options menu, use Previous/Next
      by keyboard and pointer, and check the full range announcement. Read long
      help beyond six seconds; confirm full scrolling, Close/Escape focus return
      and outside-focus dismissal without moving focus back.
- [ ] Analytics: activate all ten cards. Verify matched summary rows, full values
      and methods, readable Retention axes/points and wrapping pan/zoom controls.
      Ordinary wheel/pinch affect the page/browser; explicit map controls and
      keyboard pan announce the viewport. Details, selection, error/reload and
      return-to-map preserve their intended context without losing controls.
- [ ] Overlay happy path on a normal authenticated LeetCode session: injection
      preserves host focus/editor; use collapsed, docked, restored and expanded
      Solve/AI/Notes by keyboard. Verify named panels, mode focus handoff, timer,
      rating labels/contrast, dock position, help and settings destinations.
- [ ] Overlay edge path: repeat fresh and previously reviewed problems at 400%
      zoom/32px text. Reach final Submit/Update/Retry actions; verify the clock,
      submission status, help, AI and Notes remain contained. Test reduced motion,
      forced colors, host focus reveal and missing/deferred-module reload recovery.
- [ ] Notes: save/reopen/reload a note, inspect Preview and submission history.
      Try the original 220-item/20,791-character synthetic draft, empty-label and
      HTTP/HTTPS links, mixed Arabic/Hebrew text and code. Source Markdown remains
      intact; headings nest under the owning page/panel. A failed save preserves
      the draft and Retry reaches durable Saved. Save a review and confirm exactly
      one attempt in the dashboard after reload.
- [ ] Actual toolbar: inspect recommendation, active-track, freestyle and extra
      practice states. Read the full long title at 200% text, reach the last
      Continue action, confirm mode focus, progress and polite shuffle output.
      Induce a controlled read failure, use Retry and follow the intended target.
- [ ] Gist privacy: in a synthetic installation connect an existing private Gist
      without uploading. First upload identifies the destination/full archive and
      needs explicit confirmation. Public/unknown/changed visibility blocks writes;
      local-dirty and remote-changed safeguards still require their own decisions.
      Automatic Gist handling must not claim a verified complete remote backup.
- [ ] Local erasure: distinguish recoverable active reset from confirmed Erase
      installation data. Keep dashboard/overlay views open, inspect toolbar state
      before/after, then confirm erasure with synthetic records/keys/recoveries.
      Test a missed notification, interrupted worker/retry and late retry after
      fresh data exists. Private views/caches disappear; host editor/Web Storage
      remain; interrupted erasure fences writes and resumes safely. Confirm the
      actual notification icon is visible when local due reminders are enabled.
- [ ] Safe failures: an unknown problem route offers Back to Library without
      creation. Synthetic corrupt replacement metadata preserves original roots
      and shows controlled Settings recovery guidance. Private error messages,
      credentials, causes and stack traces do not appear on any surface.
- [ ] Assistive technology: run the relevant happy/edge flows with the two
      supported browser/OS/screen-reader combinations required by the original
      audit criterion. Record actual combinations, announcements, reading order,
      focus return and every axe incomplete check; attach screenshots or a
      recording and written observations.
- [ ] Live links: verify real LeetCode destinations and the shipped catalog from
      an authorized session. The original anonymous 403 and synthetic-host tests
      do not establish that real links work or are broken.

If this optional checklist is performed, attach proof for each completed group,
including the failing edge, recovery and
resulting persisted state where applicable. Follow [Testing](../../testing.md)
and the [packaged harness checklist](../../../tests/e2e/README.md) for detailed
reproductions and the separate pre-existing Notes/archive smoke expectations.
The fifteen original unverified audit rows remain listed separately in
[baseline/unverified.csv](baseline/unverified.csv).
