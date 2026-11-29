# AI assistance — Candidate and company profiles

Date: 2026-11-29. Owner and human reviewer: Hân. Human sign-off is pending.

Codex implemented the candidate/company profile flow in the isolated feature worktree. Hân approved opt-in, read-only public links, per-CV profile visibility and pre-start selection of the attached CV. Existing CareerSim UI rules, Core identity, published catalogue, storage and consent contracts guided the implementation. LinkedIn and TopCV supplied layout and information-architecture references.

Changes span Identity, Enterprise, Simulation and private asset adapters; React profile screens and shared navigation; additive Flyway V35; role, file, sharing and frontend regression tests. Existing profile share permissions and submission consent remain independent. No external AI service is used by this feature.

A focused PostgreSQL run exposed a Spring cycle between storage and a submission authorizer. Extracted a separate internal file reader to keep association authorization and byte reading distinct. Translated new labels found by the existing i18n coverage test. See the feature report for actual verification and pending acceptance.
