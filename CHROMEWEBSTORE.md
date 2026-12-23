# Chrome Web Store Listing for CogniPace

Last updated November 28, 2026.

Use this file to complete the Chrome Web Store Developer Dashboard. See the
[Store runbook](docs/chrome-web-store.md) for release steps.

## Store Listing

| Field             | Value                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------ |
| Extension name    | CogniPace                                                                                        |
| Category          | Productivity                                                                                     |
| Primary language  | English                                                                                          |
| Short description | Local-first LeetCode review and study pacing.                                                    |
| Single purpose    | Help users practice and review LeetCode problems with spaced repetition and guided study tracks. |

### Detailed description

CogniPace helps you decide what LeetCode problem to review today and what to
study next. Open the popup to see what is due. On a supported LeetCode problem
page, start a practice session, capture the result and rate how well you
recalled the solution. Follow an ordered study track and review your progress
from the dashboard.

Keep problem notes and revisit saved submission history in the dashboard. Your
study data is stored in Chrome, and you can export and restore full backups.
Builds with Google Drive backup can save and verify backups in your connected
Drive. Legacy GitHub Gist recovery is also available. Manual Gist uploads are
best effort and remain unverified.

You can optionally connect your own AI provider for requested hints and
feedback on completed submissions. Supported providers include OpenAI,
Anthropic, Google Gemini, and OpenRouter.

CogniPace is independently developed and has no affiliation with or endorsement
from LeetCode. [Get support or report an issue](https://github.com/Hollowvyn/CogniPace/issues).

## Graphics and Assets

| Asset                | Dimensions | Repository file                                                                              |
| -------------------- | ---------- | -------------------------------------------------------------------------------------------- |
| Store icon           | 128 × 128  | [Production icon](public/icon-128.png)                                                       |
| Popup screenshot     | 1280 × 800 | [Due reviews and next practice](store-assets/chrome-web-store/screenshot-popup-1280x800.png) |
| Dashboard screenshot | 1280 × 800 | [Study dashboard](store-assets/chrome-web-store/screenshot-dashboard-1280x800.png)           |
| Overlay screenshot   | 1280 × 800 | [On-page practice](store-assets/chrome-web-store/screenshot-overlay-1280x800.png)            |
| Small promo tile     | 440 × 280  | [Promotional tile](store-assets/chrome-web-store/promo-small-440x280.png)                    |

Before submission, check that each screenshot matches the packaged version and
contains only test data. Refresh the affected screenshot when the visible
popup, dashboard, or overlay changes.

## Permissions Justification

Use the generated manifest from the exact release ZIP to select the applicable
rows. The default build includes the Gist raw-file host. The Drive-enabled
build also declares the optional Chrome identity and Google API grants and the
Drive OAuth scope. The two LeetCode hosts cover both the host grants and the
content scripts scoped to `/problems/*`.

| Permission or host                            | Manifest field              | Justification                                                                                                                                                    |
| --------------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `storage`                                     | `permissions`               | Saves study settings, sync state, and user-supplied GitHub and AI-provider credentials in the local Chrome profile.                                              |
| `alarms`                                      | `permissions`               | Schedules enabled review reminders and background backup or sync work for connected services.                                                                    |
| `notifications`                               | `permissions`               | Shows due-review reminders when the user enables them.                                                                                                           |
| `unlimitedStorage`                            | `permissions`               | Lets the local database keep growing study history, saved submissions, notes, and recovery snapshots beyond Chrome's default storage quota.                      |
| `https://leetcode.com/*`                      | `host_permissions`          | Supports the practice overlay and reads the active problem and submission context on LeetCode problem pages.                                                     |
| `https://www.leetcode.com/*`                  | `host_permissions`          | Supports the same overlay and capture workflow when the user visits LeetCode through its www hostname.                                                           |
| `https://api.github.com/*`                    | `host_permissions`          | Validates the user's GitHub token and accesses the connected Gist for optional sync and recovery.                                                                |
| `https://api.openai.com/*`                    | `host_permissions`          | Tests the user's OpenAI connection and handles requested hints and enabled assessments when OpenAI is the selected provider.                                     |
| `https://api.anthropic.com/*`                 | `host_permissions`          | Tests the user's Anthropic connection and handles requested hints and enabled assessments when Anthropic is the selected provider.                               |
| `https://generativelanguage.googleapis.com/*` | `host_permissions`          | Tests the user's Gemini connection and handles requested hints and enabled assessments when Gemini is the selected provider.                                     |
| `https://openrouter.ai/*`                     | `host_permissions`          | Tests the user's OpenRouter connection and routes requested hints and enabled assessments through OpenRouter to the serving model provider when selected.        |
| `https://gist.githubusercontent.com/*`        | `optional_host_permissions` | Downloads the complete contents of a selected legacy Gist backup when GitHub's API returns a truncated file and the user grants raw-file access during recovery. |
| `identity`                                    | `optional_permissions`      | Uses Chrome to request Google sign-in and Drive consent when a user chooses to connect Drive in a Drive-enabled build.                                           |
| `https://www.googleapis.com/*`                | `optional_host_permissions` | Lists, saves, reads back, verifies, restores, and prunes CogniPace-created backup files in Drive after the user connects it in a Drive-enabled build.            |
| `https://www.googleapis.com/auth/drive.file`  | `oauth2.scopes`             | Limits the Drive API grant to app-specific files. CogniPace uses it to manage the backup folder and backup versions it creates.                                  |

## Remote Code

**Uses remote code** No. The release ZIP contains all executable JavaScript
and WebAssembly. Requests to the listed hosts exchange data for the
user-facing functions above.

## Privacy and Data Use

Declare these categories, including data processed on the device.

| Category                            | Data and purpose                                                                                                                                  | Off-device handling                                                                                                                              |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Personally identifiable information | GitHub login returned by optional token validation and an opaque Google account identifier used locally to detect a Drive account change.         | GitHub returns the login. Google handles Drive sign-in and authorization.                                                                        |
| Authentication information          | User-supplied GitHub tokens and selected-provider API keys. Chrome manages temporary Drive access tokens.                                         | Credentials are sent to the service they authorize. GitHub tokens and AI-provider keys are excluded from backups.                                |
| Web history                         | Saved or practiced LeetCode problem URLs and slugs.                                                                                               | Optional backups include stored practice context. AI features send relevant problem identifiers to the selected provider.                        |
| User activity                       | Practice timing, recall ratings, review actions, page navigation, and submission outcomes used to support the study workflow.                     | Optional backups include stored study activity. Enabled assessment may send submission outcomes and timing diagnostics to the selected provider. |
| Website content                     | Problem statements, metadata, editor and submitted code, available diagnostics, user-entered notes and reflections, and saved assessment content. | Optional backups include persisted archive content. AI requests send code and problem context as described below.                                |

Core study data stays in the user's Chrome profile. Optional transfers go to
the services the user selects. Drive backups are private files in the connected
account. CogniPace creates new Gists as private. Connecting creates only a
nonpersonal marker; the first study-data upload requires a separate explicit
confirmation bound to that Gist. Existing Gists must be verified private before
any upload; public or unknown visibility blocks the write. Existing Gists retain their
GitHub visibility. Explicit hint requests send current editor code, language,
problem context, and up to two earlier hints and code snapshots. Enabled
assessments send completed-submission code, problem context, and bounded
diagnostics. OpenRouter forwards AI input to its serving provider. Explicit
connection tests send a small verification request. CogniPace operates no
hosted application backend, analytics, or advertising service.

Settings distinguishes recoverable **Clear local data** from confirmed **Erase
installation data**. Reset retains recovery and connection information. Erasure
removes prior local generations, credentials, sync metadata and extension drafts,
then restarts the extension with a fresh starter dataset. A nonpersonal completion
epoch prevents stale pages and duplicate retries from restoring erased content.
Remote Gists, Drive backups and downloaded files remain; users manage those
copies separately. Local erasure does not promise physical disk overwriting.

### Data use certification

- Data is used for the extension's study, practice, backup, recovery, and
  optional AI functions.
- CogniPace does not sell data, use it for unrelated purposes, or use it for
  creditworthiness or lending.

### Privacy policy

[Public CogniPace privacy policy](https://github.com/Hollowvyn/CogniPace/blob/main/PRIVACY.md).
Update the [repository policy](PRIVACY.md) whenever data handling changes and
verify the public copy before submission.

## Distribution and Publisher

| Field      | Value                                                                                     |
| ---------- | ----------------------------------------------------------------------------------------- |
| Visibility | Private for approved trusted testers                                                      |
| Store item | `nmgecfcafchohlpjkjjbgjijhedbbooi`                                                        |
| Regions    | Verify existing selections in the Developer Dashboard.                                    |
| Publisher  | Verify the publisher name and contact email in the Developer Dashboard before submission. |
| Support    | [CogniPace Issues](https://github.com/Hollowvyn/CogniPace/issues)                         |

## Reviewer Instructions

1. Install the private item with the authorized reviewer account. Open the
   popup and verify that the starter catalog loads locally without setup.
   With an active track and an upcoming problem, choose **Continue track**
   under **Up Next** to open that problem on LeetCode.
2. Open the dashboard from the popup. Check Overview, Library, Tracks,
   Analytics, and Settings.
3. Open [Two Sum](https://leetcode.com/problems/two-sum/) with a LeetCode account
   that can access the problem. Confirm the overlay appears and starts a local
   practice session. Open the problem details in the dashboard to review notes
   and available submission history.
4. For a Drive-enabled build, open Settings > Data Management and choose
   Connect Google Drive using an approved test account. Verify that the
   extension requests access for its backups and reports a verified backup
   after reading the file back. Use a test account and test data for restore.
5. To test optional Gist recovery, connect a reviewer-supplied GitHub token
   with Gist access and select a test backup. A truncated legacy file may prompt
   for separate raw-file access.
6. To test optional AI assessment, save and test a reviewer-supplied provider
   key, then enable assessment and submit a solution. To test hints separately,
   use Solve Help on the LeetCode overlay. Hint requests send the current editor
   code even while automatic assessment is disabled. Each request reads the
   editor again, up to three successful hints per overlay session.
7. With disposable study data, follow the happy-path and edge-case
   [installation erasure smoke checklist](docs/testing.md#installation-erasure-human-smoke).
   Keep the dashboard, native toolbar popup and overlay open during erasure;
   verify their old data disappears and restored pages cannot resave it. Attach
   screenshots or a screen recording before review. Also refresh the affected
   store screenshots for the first-upload confirmation and erasure controls.

OpenRouter suggests `openrouter/free` and accepts a custom model. To check the
saved model, save and test it while assessment is off, then reopen Settings
and confirm the selected model. Free routing may vary in availability.

## Version History

| Version    | Date       | Changes                                                         | Status                                                                |
| ---------- | ---------- | --------------------------------------------------------------- | --------------------------------------------------------------------- |
| Next draft | 2026-11-28 | Notes and submission archive, v7 backups, optional Drive backup | Draft listing. Confirm the final version and status in the dashboard. |
| 2.3.1      | 2026-10-31 | Improved assessment recovery across providers                   | GitHub release. Store status requires confirmation in the dashboard.  |

Record the exact version, submission date, and Store status from the dashboard
for each submission. Record any review feedback and the corresponding fix here.
