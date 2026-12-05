# Candidate application tracking

Owner: Hân, Employer Workspace & Profile. Source: direct request for private, expandable application tracking. Existing UC-11/13/14 are context for profile, consent-scoped Analytics and delivered invitations.

- The private Student profile lists published job experiences with a final submission or completion previously made available to the owning employer through its corresponding consent. Show the first moment the evidence was available, the real dates of HR updates and any delivered invitation. Keep the candidate's own history after consent is revoked and indicate that sharing is inactive.
- In an authorized Analytics participant drawer, HR can start review, then mark it reviewed. Identical saves are safe. Later stages require the previous stage. Reading the drawer never changes progress.
- The candidate opens individual timelines with native disclosure controls. Multiple items and pages, empty/error/retry states, keyboard and narrow layouts are supported.
- Use Student-only and enterprise-only API projections. Employer updates require current evidence-sharing permission and owning-tenant membership. Lock the actor/membership and the Student consent owner during the write. Apply V38 as an additive migration. Keep public profile and employer-shared profile DTOs unchanged.
- Use saved transitions and delivered invitations only. Keep final submission, learning completion, sharing and hiring decisions distinct. No job matching, inferred outcomes, email or AI are added.
- Verify with unit/component and PostgreSQL integration tests for scoped history, revoked access, stage ordering and idempotency, plus local normal browser smoke with synthetic records.
