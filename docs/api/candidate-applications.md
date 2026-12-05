# Candidate application tracking

The owner opens **Applications** under **My profile**. A published job experience enters the private history when a final submission or completion becomes available under the matching, employer-specific sharing permission. Saved jobs, drafts and enrollments without shared evidence do not enter the history.

| Method and path under `/api/v2` | Contract |
| --- | --- |
| `GET /me/applications` | The authenticated Student's history. Returns `items` and an optional `nextBefore` cursor. Pages contain up to 20 enrollments ordered by descending reference. |
| `GET /enterprises/{id}/analytics/participants/{reference}/review` | Reads `reviewStartedAt` and `reviewedAt` for an enrollment with current sharing to the owning tenant. |
| `PUT /enterprises/{id}/analytics/participants/{reference}/review` | Saves explicit `stage` of `REVIEWING` and then `REVIEWED`. Repeating a recorded step preserves its timestamp. Skipping the first step returns 409. |

The Student response includes the pinned title, company, version, first shared timestamp, current sharing status, recorded review timestamps and the delivered invitation timestamp when available. The candidate retains their own history after revocation. The employer must remain an active member of the owning tenant with effective consent for the targeted evidence. Individual participant review remains scoped to a single enrollment. The public candidate profile contains no application history.

Flyway V38 adds the two HR events with their actor and timestamp. The invitation milestone comes from V34 delivery. This tracker does not create an invitation or infer any hiring result.
