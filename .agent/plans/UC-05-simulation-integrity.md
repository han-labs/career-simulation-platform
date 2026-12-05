# UC-05 simulation integrity

Status: workflow implemented for the approved policy.
Date: 2026-12-05
Owner/review: coordinate UC-05 and UC-06 with Person 2 and review the enterprise authoring integration with its maintainer.

## Scope and acceptance

- Use [UC-05 / US-05 and US-06](../../docs/requirements/use-cases/UC-05-complete-simulation.md) for the task flow and [team assignments](../../docs/TEAM_ASSIGNMENTS.md) for review. The December 4 request adds integrity controls without changing task evaluation or catalogue IDs.
- Hide and close the Student Agent popup on a simulation attempt route. Leave the standard entry points available on catalogue, public detail and results pages.
- HR selects Open-book or Closed-book on the scenario draft. Publication pins the policy to the version. Historical scenarios default to open research. The candidate sees the restriction before starting. Provided attachments stay available.
- In a restricted attempt, enter fullscreen where supported. Leaving the tab or exiting fullscreen pauses editing and preserves the draft. The candidate explicitly resumes. Browsers without fullscreen use tab visibility. Interruptions do not change scores or submission status.

## Integration and evidence

- `AppShell` knows the active route and owns the popup open state. `StudentAgentLauncher` unmounts the chat during an attempt, which disconnects its local stream. The persisted conversation remains available when reopened outside the attempt. Cover both direct links and navigation into and out of an attempt.
- Keep the policy in simulation authoring and enrollment metadata. The backend accepts two event types, verifies candidate and task ownership, and deduplicates by request ID. Retain the most recent 200 events per enrollment. Show the most recent 25 to existing authorized participant reviewers. The frontend signal alone is not proof of misconduct.
- Preserve permitted references, artifact upload, review and results. Verify supported desktop fullscreen and behavior when unavailable on mobile or in a PWA. Browsers allow Exit Fullscreen and can report page visibility. A website cannot control other tabs, applications or devices.
- A reload can resend queued events with the same IDs. The browser stores pending event metadata alongside existing scoped drafts. The Student Agent UI is suppressed on the attempt route.
- Verify that entering an attempt from an open conversation removes the chat, direct attempt links do not fetch the Agent listing, and results restore the launcher without reopening the popup. See the [verification log](../reports/ai/2026-12-05-simulation-integrity.md) for results.
