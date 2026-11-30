# Published path normalization

Public copies replace personal machine paths with task-specific display variables.
Set these variables to your own checkout and Node24.20.0 installation before
running the portable shell examples:

```sh
export COGNIPACE_AUDIT_CHECKOUT='/absolute/path/to/cognipace-v2'
export COGNIPACE_AUDIT_NODE24_BIN='/absolute/path/to/node-v24.20.0/bin'
cd "$COGNIPACE_AUDIT_CHECKOUT"
rtk proxy env PATH="$COGNIPACE_AUDIT_NODE24_BIN:/opt/homebrew/bin:/usr/bin:/bin" node --version
```

Shell examples quote expandable variables. Inline paths and JSON path strings
use literal `${COGNIPACE_AUDIT_CHECKOUT}` and `${COGNIPACE_AUDIT_NODE24_BIN}`
display variables; JSON consumers do not automatically expand them.

Only machine path prefixes and their shell quoting are normalized. Findings,
criteria, commands, assertions, measurements, result values and acceptance
decisions retain their meaning. Formatting may also be normalized.

Original raw reports, logs, source-hash records, audit directory, portable ZIP and
working ledger are unchanged. Original SHA-256 fields refer to those raw sources;
published SHA-256 fields in the [evidence index](evidence-index.json) refer to the
current curated copies. Package/log hashes embedded inside reports continue to
identify their original artifacts and are not recomputed as publication hashes.
The original audit integrity record remains distinct from public-copy hashes.

The two personal paths in baseline public excerpts receive the same documented
normalization; all five baseline core files have separate original/published hash
records. The [baseline scope note](baseline/README.md) describes the omitted ZIP
members. No original audit file or raw evidence record was edited.

Earlier branch commits may retain these noncredential provenance paths. This
normalization applies to current public copies and does not rewrite Git history.
Raw profiles, private maps, data exports and recursive copied source remain
excluded from publication.

Git's LF normalization is a separate publication-formatting step. All public
CSV copies use LF in the committed packet; every parsed row remains identical.
Raw source CSVs and their recorded hashes remain unchanged.
