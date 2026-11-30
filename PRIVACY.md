# CogniPace Privacy Policy

Effective date: November 29, 2026

CogniPace is a local-first Chrome extension for planning and recording deliberate LeetCode practice. This policy explains what information the extension handles, why it handles it, and the optional third-party services a user can choose to connect.

## Summary

- CogniPace does not operate a hosted application backend.
- Core problem, practice, review, track, settings, and analytics data stays in the user's Chrome browser profile.
- CogniPace does not contain developer-operated analytics, advertising, or tracking.
- CogniPace does not sell personal information.
- Google Drive backup, GitHub Gist sync, AI assessments, and requested AI hints are optional.

## Information CogniPace Handles

### Local study data

CogniPace stores its problem catalog, practice records, review schedules, recall ratings, study tracks, settings, derived analytics, backup metadata, and sync status in the extension's local browser storage.

The local learning archive includes problem notes, detected completed submissions, available submitted code, reflections, assessment feedback, generated implementations, and references saved to Notes. Capture starts when the feature is used on a supported problem page. It excludes older submissions and code runs. Full v7 backups, configured Google Drive backups, and explicitly requested manual Gist uploads include the active archive. Treat these files and Gists as private study data.

### LeetCode page and submission data

On supported LeetCode problem pages, CogniPace may read the problem URL and slug, title, difficulty, topic labels, problem statement, editor language, solution code, submission status, runtime, memory result, passed and total test counts, failure diagnostics, and timing needed for the user-facing practice and review workflow. CogniPace does not monitor unrelated websites.

### Google Drive backup data

When the user connects Google Drive, Chrome requests access to files that
CogniPace creates. Chrome manages Google sign-in and temporary access tokens.
CogniPace keeps an opaque account identifier locally so backup jobs can detect an
account change. Full v7 backups go to a private CogniPace Backups folder in the
connected user's Drive. The extension reads back stored files for verification
and uses separate app-created versions for recovery. The data includes the active
study archive and excludes GitHub tokens and AI-provider keys.

CogniPace retains recent verified versions and may remove older versions it
verified. Disconnecting stops future backups from that installation and leaves
the existing files in Drive. Users can manage or delete those files from their
Google account.

### GitHub Gist sync data

If the user enables GitHub Gist sync, CogniPace stores the user-provided GitHub token locally, calls GitHub to validate it, reads the associated GitHub login, and transfers a CogniPace backup envelope to or from a Gist. Creating a Gist sends only a fixed initialization marker. Connecting an existing Gist uploads no study data. The first full archive upload requires confirmation that names the verified private destination and the included data. Every upload checks the current Gist identity and private visibility; public or unknown destinations are blocked, including force push. The user controls visibility and retention in GitHub, and remote copies remain governed by that account and GitHub's policies.

The current Gist adapter cannot verify a complete remote backup. Automatic uploads pause with action-needed guidance; manual uploads are best effort, explicitly unverified, and retain pending local changes. A successful upload response does not prove remote completeness.

### Optional AI assessment data

CogniPace stores the user's selected-provider API key in trusted local extension
storage. The user can choose OpenAI, Anthropic, Google Gemini, or OpenRouter.
Saving or activating a connection does not send a provider request. Explicit
connection testing sends a small structured verification request even while
AI assessment is disabled. Connection testing does not send a
submission's solution code or enable assessment.

When the user explicitly requests an AI hint, CogniPace sends the current
complete editor code and language, problem title, slug, statement, examples and
constraints, and up to two previous hint texts with their code snapshots to the
selected service. Each next hint captures the editor again; hint requests work
independently of automatic assessment enablement. Code snapshots and hints stay
only in the active overlay session and are excluded from the database, backups
and sync. OpenRouter forwards hint input to its serving model provider under
the same provider policies and account privacy settings described below.

When the user enables AI assessment, completed-submission analysis sends the
problem slug, title, difficulty, topics, statement, examples, constraints,
follow-ups, submission status, language/version, runtime, memory result, test
counts, solution code, and bounded failure diagnostics to the selected service.
OpenRouter forwards code and problem context to a model provider. OpenRouter
and the serving provider's terms, data policies, and account privacy settings
govern that processing. The app does not override OpenRouter account privacy
routing settings. See [OpenRouter provider data policies](https://openrouter.ai/docs/guides/privacy/provider-logging).

Provider retention varies by provider policy and settings. Validated feedback
and explicitly generated implementations for verified archived submissions
are stored locally and included in full v7 backups and configured manual Gist
uploads. Prompts and raw provider responses are excluded from these archives and
transfers. Storing an assessment leaves the existing practice review workflow
unchanged. API keys are excluded from backups, sync,
logs, query caches, and returned runtime data.

## How Information Is Used

CogniPace uses this information only to provide the extension's study, practice, review scheduling, backup/restore, optional sync, and optional AI assessment functions. It is not used for advertising, credit decisions, lending, or sale to data brokers.

## Storage, Transfer, and Sharing

Core data is processed locally in the browser. Information leaves the browser only when needed for a user-selected function:

- LeetCode requests support the problem-page and submission workflow and may include browser credentials or session cookies through the authenticated user workflow; these requests are sent only to LeetCode.
- Google Drive requests save, verify and restore the user-enabled study backup.
- GitHub requests validate a user-supplied token and perform optional Gist sync.
- AI-service requests perform user-requested connection tests or enabled code
  analysis or explicitly requested code-aware hints using the user's selected
  provider and API key. OpenRouter forwards analysis and hint input to the
  serving model provider under the applicable policies.

CogniPace does not send this information to a CogniPace-operated server. It does not share information with independent advertisers or analytics providers.
Raw GitHub tokens and AI-provider API keys are kept in local extension storage. They are excluded from CogniPace backup files, Gist sync envelopes, logs, and user-interface status payloads.

## Retention and Deletion

Local information remains in the browser profile until the user changes or clears it, restores another backup, removes the extension and its associated browser data, or the browser removes that data.
The Settings page provides backup export, backup restore, recoverable local-data reset and a separate **Erase installation data** action. Archives have no age-based learning-data eviction. Ordinary replacement retains one prior local core/archive pair for recovery, and temporary technical records may survive until safe cleanup. Clear local data resets active study data to defaults while retaining that recovery copy, stored credentials and connection metadata.

After a separate explicit confirmation, Erase installation data resets to the default catalog and removes previous study records, all local recovery generations, notes, submission code, saved AI, transfer sources, technical receipts, saved GitHub and provider keys, connection metadata and extension-owned drafts. The fresh SQLite database is rebuilt before publication so deleted text is not retained in its free pages. An interrupted erasure remains pending and blocks ordinary writes until Retry erasure completes it. Extension pages and the overlay discard their old session state and reload. A random completion epoch and fresh technical scopes remain to prevent old tabs and commands from restoring erased data; they contain no previous study data or credentials. This is logical deletion from extension storage, not a guarantee to overwrite physical browser files or browser/operating-system backups. Because backups intentionally exclude credentials, GitHub and AI-provider secrets must be re-entered after moving to another extension installation.

Local deletion does not delete downloaded backups or information already sent to an optional third-party service. Manage or delete Drive backups in Google Drive, Gists in GitHub, and provider-side assessment data through the selected AI provider. Chrome-managed identity tokens are cleared when the installed build has the existing Drive identity permission; no remote deletion request is made.

## Security

CogniPace limits its Chrome permissions and remote hosts to the functions described above and does not load remote executable code. No storage or transmission method can guarantee absolute security, so users should protect their browser profile and revoke a GitHub token or AI-provider key if they believe it has been exposed.

## Changes to This Policy

Material changes to CogniPace data handling will be reflected in this policy and in the Chrome Web Store privacy disclosures before the changed behavior is released.

## Contact

For privacy questions or support, open an issue at https://github.com/Hollowvyn/CogniPace/issues.
