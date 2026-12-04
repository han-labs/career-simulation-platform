# Candidate application tracking verification

2026-12-04 · [Feature plan](../plans/feature-candidate-application-tracking.md) · Working changes based on `75771b8`.

- This extension to candidate profiles and employer Analytics adds an owner-only history, the two saved review milestones, and the actual delivered invitation milestone. [API contract](../../docs/api/candidate-applications.md).
- The PostgreSQL regression covers two employers, completion and submission sharing, pending enrollments, read isolation, revoked consent, skipped transitions, idempotent updates and delivered invitations. The frontend tests cover independent disclosure, paging, public-profile isolation and failed HR writes.
- Final gates passed: frontend lint, 487 tests and production build, backend Maven verify with 584 passed and 7 skipped, and Compose configuration validation. Vite still emits its main-bundle size warning.
- On the isolated Docker gateway, Chromium signed in to both accounts, opened two application cards independently at 320–1280 CSS px, advanced one applicant through the two employer steps and verified the other stayed unchanged. The guest view of the shared profile omitted the tracker, and both guest and Enterprise sessions were denied the owner API. WebKit mobile emulation covered Vietnamese, 125% text and portrait/landscape.
- The existing Nginx rate limit interrupted the first burst of scripted login traffic. The browser flow passed after pacing the synthetic requests.
- Flyway V38 adds only the review-event table. The reviewed import schema guard now accepts V38 and the upgrade test still verifies the previously sealed records and checksums. A container build hit a truncated Maven download. The isolated browser runtime used the repository's application artifact built with the local Maven cache and the same JRE image.

Physical-device review and human acceptance remain pending.

Follow-up polish removed the version label from the applicant cards. Chromium and WebKit measured completed and pending markers at 20 × 20 CSS px across widths of 320, 375, 649, 650, 880 and 1150 px. The desktop rails and check icons were centered on those markers.
