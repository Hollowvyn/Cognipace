# Assessment output recovery

Approved on 2026-11-28 after reproducing the Group Anagrams overlay error
through the installed SDK with simulated provider replies. A single JSON
fence, a missing optional Consider note, and a token cutoff all reached the
same error. The original live provider reply is unavailable.

The first request retains native structured output and the existing report
schema. The AI adapter may unwrap one complete Markdown JSON fence for
assessment replies. The assessment service may supply `null` for the omitted
optional Consider note. The resulting report must still pass strict Zod
validation and the existing score-consistency rules.

Use one corrective request for a reply that was truncated, contained malformed
JSON, or failed validation. Give it fixed instructions to return a concise,
complete report. It shares the existing single retry slot with temporary
provider errors and stays under the existing deadline and token ceiling. Both
attempts use the saved provider and model and the same captured submission.
The failed response stays local. Refusal, quota, authentication, billing and
cancellation keep their controlled outcomes.

After recovery is exhausted, distinguish cutoff, unreadable JSON and an
invalid report in the AI tab. Offer Retry for the pinned submission and
Settings when choosing a different model can help. Keep assessment separate
from saving reviews. Hints, connection tests and on-demand code generation
keep their existing policies.
