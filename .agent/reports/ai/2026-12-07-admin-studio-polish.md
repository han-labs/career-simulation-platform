# Admin Studio refinement — 2026-12-07

- Integration base `bd6f0b1` on `feature/admin-studio-polish`.
- The [UC-07 and UC-08 plan](../../plans/UC-07-08-admin-studio-polish.md) records scope and ownership. Person 3 and the project lead handle human review.
- Codex assisted with compact KB and Agent layouts, keyboard-accessible tabs, versioned document actions, and model key handling. The KB presentation was reviewed independently before integration.
- KB archive follows the existing revision and provenance rules. The model probe uses a fixed test message and returns connection metadata. Configuration Preview is still required for exact-version publication.

## Verification

- Frontend lint, 514 tests and the production build passed with Core and Agent Platform enabled.
- Maven verify passed with 588 tests passed and 7 skipped.
- PowerShell 5.1 setup and Compose config passed. The isolated gateway started on a fresh V40 database and returned HTTP 200.
- Chromium and WebKit through the gateway checked Admin navigation, KB tabs by keyboard, archive and restore, a model test against a synthetic wire fixture, write-only persistence, and the Publish guard at 1440, 390, and 320 CSS pixels.
- The KB document inspector, icon labels, and Batch tab also passed synthetic browser checks in Chromium and WebKit. These checks used fixture responses for document contents.
- Earlier checks exposed an audit field allowlist mismatch and a backend gateway test started before the frontend bundle existed. The accepted audit field and build order were corrected. The multi-step frontend test was split into version-readiness and role-publication cases to keep both scenarios under the default timeout.

## Remaining review

Human acceptance, a real provider test with an authorized key, and the product scope for Jobi are pending.
