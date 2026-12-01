# Enterprise recruitment invitations

Team Lead authorized original UC-11 on 2026-11-26. It maps to **UC-14** in
the repository. This is an additional slice alongside UC-13 Analytics.

| Endpoint under /api/v2 | Contract |
| --- | --- |
| POST /enterprise/recruitment/previews | `references` (decimal strings) for a selected set, or `limit` for the full Analytics filter. Query fields match Analytics. Limit defaults to 20 and is capped at 20. |
| POST /enterprise/recruitment/previews/{id}/send | `title`, `body`, `nextStep`. Length limits are 160, 3000, and 1000. Uses the frozen preview and returns saved IDs and skipped count. |
| POST /enterprise/recruitment/invitations/{id}/retry | Retry delivery on the same record if both consents remain effective. |
| GET/PUT /completions/{id}/recruitment-consent | Student owns the completion. PUT accepts `purpose` and `enabled`. Backend resolves the enterprise. `PROFILE_SHARE` and `SUBMISSION_SHARE` can be managed separately from invitation permissions. |
| GET /me/recruitment/invitations | Owner-scoped inbox with cursor `before`. |
| PUT /me/recruitment/invitations/{id}/response | Owner accepts or declines. Identical repeats are safe. Opposite responses conflict. |

An active representative can only send for their own enterprise. A candidate must
have a published completion, `COMPLETION_SHARE` and `RECRUITMENT_CONTACT` for
that enterprise. The backend scopes the read to the Analytics filter and participant
authorization before any preview is returned. It selects each learner's latest
eligible completion and orders by completion date then descending completion ID
before applying the limit. An already invited latest reference is excluded from
automatic selection. Preview returns completion reference, programme and version,
with a bounded count of eligible completions outside that batch. For explicitly
selected references the skipped count includes deduplication and unavailable rows.

The participant table can select eligible rows or preview up to 20 recipients
matching the current program, date and enrollment-status filters. Name search
uses explicit row selection so the preview cannot include unnamed search matches.
Editable message templates are available in the compose dialog.

A preview is bound to the representative and enterprise and can be confirmed
for 30 minutes. A saved preview replays its original set and result. Send checks
consent under the learner row lock and preserves the confirmed selection even if
someone loses authorization. Delivery rechecks membership and consent in a
separate transaction. PostgreSQL uniquely identifies an invitation by enterprise,
learner and completion. A failed handoff retains its invite ID. The inbox only
shows delivered records and omits the next step until acceptance. Analytics
returns delivery and response as separate fields beside authorized evidence.

New storage is in Flyway V34. The preview stores IDs only and the invitation
stores its draft and delivery/response fields. There is no external delivery.
Expired previews cannot start a send. A recurring cleanup/retention policy for
preview and invitation records is deferred pending review.
