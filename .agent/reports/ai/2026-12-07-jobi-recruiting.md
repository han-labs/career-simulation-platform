# Jobi recruiting guidance — 2026-12-07

- Base `bd6f0b1` on `feature/admin-studio-polish` with the Admin Studio refinement. The project lead asked for JD explanation, connected job experiences and personal career quiz interpretation under UC-06 and UC-08.
- Codex assisted with the exact Jobs source, Student host policy, Jobi configuration starter, contextual question, bilingual KB source, local run guidance, and regression coverage. Person 2/Person 3 sign-off is pending.
- The existing scenario catalogue owns the published role and its experience. Jobi uses the existing Student-owned result projection and current consent. The create flow uses the existing preview and publication gates.
- The preview site's Jobi draft is saved with an unavailable environment model for manual configuration. No Student role is activated for it. The bilingual KB source has not been embedded or attached.

## Checks

- `npm run check` with the Core and Agent Platform flags enabled passed 518 tests, lint and production build. The 48 Agent Builder and quick action tests also passed after final assertion edits.
- `mvnw.cmd --batch-mode spotless:apply verify` passed 591 tests with 7 skipped. The recruiting integration used a mock model requesting the actual public job and owner-scoped quiz in a single turn. Both source citations were validated and no report was generated.
- `Test-LocalEnvironment.ps1` passed under Windows PowerShell, Compose config validated and the standard Start command seeded four published career quizzes and brought the separate gateway to HTTP 200. PostgreSQL and UI fixtures were isolated from the user's existing 8080 stack.
- Chromium and WebKit verified the saved Jobi draft, inactive publication, the published job page, the editable question on mobile, and hidden chat in an attempt. The browser checks stubbed Student agent assignment and history, while the Admin and Jobs requests used the actual gateway and database.
- Real provider and bilingual response-quality acceptance remain pending. No private data or real keys were sent to a provider.
## Local activation and Admin layout follow-up

- Added an individual model connection check and a labeled remove icon per fallback. Tests cannot alter a saved configuration.
- Jobi v2 passed live Admin Preview for an exact published job, first-party JobVibe help and a supplied synthetic JD. The published guide has 10 English and 9 Vietnamese passages.
- The local Gemini 3.5 Flash-Lite and Gemini 3.1 Flash-Lite connection checks passed at 1,423 ms and 2,075 ms. Two other configured candidates timed out. These timings describe the connection probes only.
- Published the exact previewed version on localhost:8080 and activated Student. Chromium verified the Student launcher, the editable job prompt and a live answer citing the public RIASEC catalogue.
- Frontend checks passed 519 tests, lint and build. Compose validation passed. Docker used the existing 8080 volumes. The local environment now keeps embeddings enabled across restarts.
- Chromium and WebKit verified equal card heights, aligned actions and the editor at 320, 390, 768, 1024 and 1440 CSS pixels. Browser checks exercised fallback Test and the remove icon. The final build passed after the layout refinements.

## Applicant workflow and model connections

- Updated the English and Vietnamese applicant handbook. The public workflow tool supplies current onboarding evidence. The private applications scope exposes only the requesting applicant’s latest shared records. Admin Preview cannot read those records.
- Updated quick actions, applicant labels and conversation policy. Career quizzes remain optional in the application workflow. Chat does not create a plan unless the applicant asks for one.
- Unified the primary and fallback model rows. Managed connections can use independent keys for the same provider and model. Rotation keeps the connection identifier stable and does not expose keys. Runtime fallbacks retain the existing same-provider policy.
- Validated 110 backend tests for evidence, preview, model connections and experience configuration. All 519 frontend tests passed with both feature flags enabled, along with lint and the production build. Compose configuration and V41 upgrade passed.
- Published Jobi v5 for Applicants on the local 8080 stack after exact-version previews for workflow, handbook retrieval, an exact published Job and synthetic JD. The existing Enterprise assignment was preserved. The handbook provides 10 published English passages and 9 updated Vietnamese passages.
- In a new applicant conversation, a live provider answered the introduction, follow-up checklist, personal application timeline and public RIASEC question without creating an unsolicited plan. Workflow, application and quiz sources were validated for their respective turns.
- Chromium and WebKit verified the ordered model panel from 320 to 1440 CSS px, isolated Test results, an empty key-entry form, reordering and removal. The real saved primary and fallback connection probes both returned CONNECTED.
