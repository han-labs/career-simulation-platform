# Enterprise participation analytics

The current handoff calls this UC-10 View analytics. The repository catalogue
calls it [UC-13 View analytics](../requirements/use-cases/UC-13-view-analytics.md).

Open `/enterprise/analytics` directly or choose **View analytics** from the
enterprise workspace. The dashboard resolves the signed-in account's enterprise.
All three endpoints require an active representative of the target enterprise. Publishing
permission is independent.

| Core V2 endpoint | Response |
| --- | --- |
| `GET /api/v2/enterprises/{id}/analytics` | Owned published program options, enrollment counts, detail state, and per-version task counts |
| `GET /api/v2/enterprises/{id}/analytics/participants` | Consent-scoped candidate rows for an owned published program, task progress, and allowed CV/invitation actions |
| `GET /api/v2/enterprises/{id}/analytics/evidence` | Consented completion reference, program title, version and completion timestamp, optional invitation delivery/response state, plus a cursor when more data is available |

All endpoints accept `from`, `to`, and `status`. The summary and evidence endpoints
accept an optional `scenarioId`. Dates are inclusive registration dates in
`Asia/Ho_Chi_Minh`. Valid statuses are
`ENROLLED`, `IN_PROGRESS`, and `COMPLETED`. Evidence additionally accepts
`before` and `limit` (default 20, maximum 50).

- Published versions contribute independently. Counts use enrollments, with
  `started_at` for starts and `COMPLETED` for completions. The rate is completed
  enrollments divided by selected enrollments.
- Zero enrollments return `EMPTY`. A selected segment with fewer than five
  distinct learners returns `INSUFFICIENT`, keeping totals and withholding the
  rate and task detail. The initial threshold comes from the handoff proposal.
- Task buckets are no submission, draft, and final submission. Final submission
  is distinct from self-review and overall completion.
- Evidence is loaded on demand. The database checks the active learner and
  effective `COMPLETION_SHARE` for the owning enterprise on every page read.
  An empty result is identical for absent, expired, or revoked sharing. The
  legacy shared completion read also scopes its result to the receiving enterprise.

Open `/enterprise/analytics/:scenarioId` from the published experience list.
The participant endpoint requires `scenarioId`, accepts the same date and
status filters, and returns 20 rows per zero-based page with `hasNext`.
`sort` accepts `RECENT`, `OLDEST`, `NAME`, and `PROGRESS`. Stable enrollment
IDs break sort ties. Name sorting uses only names visible to the recipient.
Optional `q` searches the shared display name or exact visible participant
reference, with or without `#`. The workspace lists owned published jobs in
pages of 10 and participants in pages of 20.

- An individual row requires an active Student who shared a completion or a
  final submission with the requesting enterprise. Unshared participation
  remains in aggregate counts.
- `PROFILE_SHARE` controls the display name. `SUBMISSION_SHARE` controls
  finalized required-task counts and the action for a ready enrollment CV.
  Download rechecks authorization through the existing submission CV API.
  The projection includes no email, grade, answer key, or file storage ID.
- Quick invitation requires an authorized completion and current recruitment
  contact consent. The existing preview and confirm steps still apply.

For the quick invitation action, see the [UC-14 contract](enterprise-recruitment.md). A shared completion lets the representative open the review flow. Confirm and delivery also check recruitment-contact consent for that same enterprise.

## Restricted attempts

The scenario editor exposes Open-book and Closed-book. Draft metadata stores the selection in `researchAllowed`. Published versions keep their original policy. Existing versions and new drafts default to Open-book. Closed-book removes external resource links, keeps provided attachments, and uses fullscreen where supported. Tab or fullscreen exits pause editing and preserve the draft.

On either attempt route, JobVibe removes the Career Agent from the page and disconnects its local chat stream. Candidates can reopen their conversation after leaving the attempt.

- `POST /api/v2/enrollments/{id}/integrity-events` accepts the candidate's `taskId`, UUID `requestId` and `kind` (`TAB_HIDDEN` or `FULLSCREEN_EXIT`). An identical request ID is idempotent within the enrollment. The server retains up to 200 events per enrollment.
- `GET /api/v2/enterprises/{id}/analytics/participants/{enrollment}/integrity-events?scenarioId=…` returns up to 25 recent events with kind, task position and server receipt time. The same enrollment visibility and current sharing grants apply as in the participant table.
- An interruption is a browser signal for HR review. It does not change the submission status or score.

The legacy participation-summary response and scenario authoring contracts remain
available. Invitation status uses the tables introduced by Flyway V34.

For UAT, use an authorized Enterprise account and a synthetic programme. A six
learner selection with two not started, two in progress and two complete should
show 6 enrollments, 4 started, 2 completed and 33.3%. Check filtering across two
published versions, a future date with no activity, and current consent after
refreshing evidence. Use a second Enterprise to check data isolation and a
Student to check route/API access.
