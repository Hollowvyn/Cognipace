# Chrome Web Store Release Runbook

[CHROMEWEBSTORE.md](../CHROMEWEBSTORE.md) contains the listing, permissions,
privacy disclosures, assets, and reviewer instructions. See the
[release guide](release.md) for release cadence and Drive-enabled builds.

## Private Distribution

1. In the Chrome Web Store Developer Dashboard, open the existing CogniPace
   item and upload the exact `cognipace-{version}-chrome-mv3.zip` asset from
   the GitHub Release.
2. Complete Listing and Privacy fields using [CHROMEWEBSTORE.md](../CHROMEWEBSTORE.md)
   and [PRIVACY.md](../PRIVACY.md).
3. Set Distribution visibility to **Private**.
4. Add the approved trusted-tester Google accounts or Google Group.
5. Leave distribution regions at the maintainer-approved defaults unless a
   specific restriction is required.
6. Submit the item for review.
7. Do not switch the item to Unlisted or Public without a separately approved
   release decision.

## First Installation and Backup Boundary

An unpacked development copy normally has a different extension ID and
separate local storage.

1. Export a backup from the unpacked copy if its local data matters.
2. Disable the unpacked copy so two content scripts do not render on the same
   LeetCode page.
3. Install the private Store item using an approved tester account.
4. Restore the backup into the Store copy when desired.
5. Re-enter the GitHub token and AI-provider keys because backups exclude
   credentials.

## Manual Update

1. Merge normal release-triggering work and review the Release Please pull
   request.
2. Merge the Release Please pull request.
3. Confirm the GitHub Release contains the exact
   `cognipace-{version}-chrome-mv3.zip` asset.
4. Upload that exact asset as the Store item's new package.
5. Submit the new version for review and publish it after approval.
6. Do not rebuild or substitute a local ZIP.

## Failure and Rollback

- If repository validation, ZIP creation, or GitHub asset upload fails, do not
  submit that version.
- If Store review rejects the version, fix the cause through a normal pull
  request and release a higher version. Do not mutate the tagged asset.
- If a release requests new permissions, stop publication until the permission
  change and Store disclosures receive explicit human approval.
- If a tester cannot install the private item, verify the signed-in Google
  account and trusted-tester or Google Group membership before changing code.
- The Store cannot roll an item back to a lower version. Recover by releasing a
  higher patch version that restores the last known-good behavior.

## Deferred WXT API v2 Automation

After the first private publication and a later manual update succeed, design a
separate automation phase around WXT's built-in Chrome Web Store support:

1. Keep the existing Store item and visibility.
2. Use Chrome Web Store API v2 with a publisher-linked service account.
3. Store `CHROME_EXTENSION_ID`, `CHROME_PUBLISHER_ID`,
   `CHROME_SERVICE_ACCOUNT_CLIENT_EMAIL`, and
   `CHROME_SERVICE_ACCOUNT_PRIVATE_KEY` in GitHub Actions secrets.
4. Validate authentication with `wxt submit --dry-run`.
5. Submit the already validated release ZIP with `wxt submit --chrome-zip`
   followed by the exact downloaded GitHub Release asset path.
6. Use `DEFAULT_PUBLISH` only when updates should publish automatically after
   review approval; use `STAGED_PUBLISH` when a maintainer must release an
   approved version manually.
7. Do not commit `.env.submit` or create a custom Store API client unless an
   evidenced WXT limitation requires one.
