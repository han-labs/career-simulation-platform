# JobVibe — Lessons Learned

> **Single centralized file** for the whole repository (Coordinator, DEV1, DEV2). Last updated: **2026-12-21**.
> **Rule:** Keep entries concise and symptom-first. Fold repeats into the matching entry rather than adding duplicate files or long narratives.

---

## 1. Local Runtime & Data

- **Old UI returns after a restart.** Check `git status -sb` for the active checkout and `docker compose ls` for the checkout owning `careersimfresh`. Run `.\scripts\JobVibe.ps1 Start` from the intended checkout (`restart` reuses old images; `backend/target` is temporary build output). Verify `/api/health` and a visible feature. [Local Docker runbook](../docs/deployment/local-compose.md)
- **Demo login works on one port, or quizzes/uploads disappear.** Verify the gateway, Compose project, PostgreSQL volume, private asset volume, and demo seed source before changing auth/data. Reuse the canonical private `.env` and stable JWT signing key when switching checkouts; preview stacks have independent DBs. [Startup verification](reports/jobvibe-local-startup.vi.md)
- **Startup fails near authentication.** Read the deepest backend exception and confirm PostgreSQL/Flyway readiness first. A missing JWT signing key previously halted startup when Google OAuth was enabled. [Startup incident](reports/compose-startup-2026-10-24.md)
- **PostgreSQL 17 `pg_dump` import silently rolls back or breaks singletons.** `pg_dump` PG 17.10 emits `\restrict`/`\unrestrict` meta-commands and single-transaction wrappers that fail clean imports; `TRUNCATE ... CASCADE` also wipes singleton rows (`agent_voice_selection`, `agent_tts_selection`). Strip PG17 restrict lines before restore and make singleton DAOs self-healing (`INSERT ... ON CONFLICT DO NOTHING`).
- **Docker backend builds stall or fail on transient Maven Central TLS drops.** Keep `# syntax=docker/dockerfile:1` with `RUN --mount=type=cache,target=/root/.m2 mvn -B -DskipTests -Djacoco.skip=true package` in `backend/Dockerfile` so downloaded artifacts persist across rebuilds and JaCoCo does not run during image packaging.

## 2. Cloud Deployment, AI Providers & Security

- **Cloud region geo-blocking breaks free/live AI keys (`400`/`403`).** Azure `East Asia` (Hong Kong) IPs were rejected by Gemini, Groq, and OpenAI despite valid keys. Always verify AI provider region eligibility (e.g., Azure `Japan East` — Tokyo) before provisioning a VM.
- **Groq Whisper STT fails intermittently with `503` in Docker/Java 17.** JDK 17 `HttpClient` defaults to `HTTP/2`; Cloudflare (`api.groq.com`) closes idle HTTP/2 sockets with `GOAWAY`/reset, triggering silent `503`s if timeouts are tight and errors are swallowed. Force `HttpClient.Version.HTTP_1_1` for voice multipart calls, set explicit `User-Agent`, bump timeouts (`10s` connect / `25s` request), retry once on transport errors only, and log safe `WARN` metadata without secrets/bodies (`b4dbc2c`).
- **Vercel custom domain & API proxy hygiene.** Keep `frontend/vercel.json` rewrites pointing to the active HTTPS backend and set `CORS_ALLOWED_ORIGINS` on the VM to include both apex/www (`https://jobvibe.cv`, `https://www.jobvibe.cv`) and the backup Vercel domain. Run `scripts/Check-NoSecrets.ps1` before every push.

## 3. Git, Migrations & Tests

- **Multiple PRs touch shared files.** Fetch the base branch, preserve unrelated worktree edits, resolve shared routes/i18n/logs carefully, and run `git merge-tree` to preview conflicts before merging.
- **Flyway reports duplicate/unexpected version.** Check migration inventory on the current base and run `.\mvnw.cmd clean verify` after switching branches to flush stale `target` files. Never edit or renumber shared/applied migrations (`V1–V55` frozen pre-defense). [Migration collision](reports/package-a-migration-numbering-verification.vi.md)
- **Smoke tests fail intermittently.** Identify the failing layer before editing code. Pace synthetic browser traffic to respect gateway `429` limits. On Windows, run `npm run check` (`VITEST_MAX_WORKERS=2`) and `mvnw verify` (Testcontainers PG17) sequentially rather than in parallel to avoid transient CPU timeouts. [Browser smoke evidence](reports/candidate-application-tracking-verification.md)
- **PostgreSQL 17 strict SQL & immutability triggers catch unit-only blind spots.** Always run full PG17 Testcontainers ITs before merging: composite PKs (`submitted_deliverable`), `GROUP BY` completeness (`v.id`), pre-V48 upgrade guards (`to_regclass('public.company_profile')`), and `agent_execution` `TERMINAL_EXECUTION_IMMUTABLE` triggers (insert `tool_steps_and_sources` at `INSERT` time) only surface on real Postgres.
- **Keep backend SQL/FE tool allowlists synchronized.** Adding new agent tools (`profile.me`, `jobs.recommend`) requires updating BOTH `frontend/.../agentConfiguration.js` (`agentTools`) AND `AgentUsageDao.java` (`NATIVE_TOOL_ALLOWLIST`) so tools appear in Admin Studio and do not log as `UNKNOWN`.

## 4. Product Verification & Multi-Agent Workflow

- **Private feature looks right on its main screen.** Always test direct API endpoints and shared links as owner, another user, guest, and employer — plus after consent revocation. For PWA updates, verify Cache Storage never caches downloaded private assets. [Application privacy](reports/candidate-application-tracking-verification.md)
- **UI messages can mask unfinished backend wiring.** Never trust toast/UI text alone — audit the full call chain down to the service/DAO. Pre-defense source audit caught `saveFeedback()` skipping email dispatch, `StudentAgentChat` showing success via `setError(...)`, and `FILE` deliverables passing only `fileName` to AI.
- **Do not overinterpret signals.** A KB source match checks retrieval only, not answer quality; tab/fullscreen/blur events provide HR integrity context and must never auto-alter scores. Always separate candidate body text from task titles/prompts before heuristic or AI rubric evaluation so non-answers (`"i dont know"`) never inherit rubric keywords, and gate practiced skill badges against non-answers, failed/rejected attempts, and repeat farming. [Attempt integrity](reports/ai/2026-12-05-simulation-integrity.md)
- **Keep long multi-agent sessions sharp.** Persist durable plans, PO decisions, and lessons in `.agent/` files (and external roadmaps when outside repo scope) so `/compact` stays 100% lossless across sprints.
