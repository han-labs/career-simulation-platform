# TASK-21 (DEV1 — Backend): Wave 8 Round 4 — Flexible AI Usage Ranges/Sorting, 6-Tool Audit Allowlist & Natural Jobi Tone

- **Owner:** DEV1 (`backend/**`)
- **Branch:** `jobvibe_dev1_initialization` (sync from `jobvibe_refactor_plan` first via `git merge jobvibe_refactor_plan`)
- **Schema Rule:** **ZERO Flyway migrations** (`V1–V55` frozen).
- **Backward Compatibility:** Do NOT break any existing endpoint signature or existing test constructors. All new query params and overloaded methods are additive.

---

## Scope & Exact Requirements

### 1. Fix Native Tool Allowlist in `AgentUsageDao.java` (Critical Bug Found)
- In `backend/src/main/java/edu/hcmute/careersim/guidance/agent/dao/AgentUsageDao.java` (lines ~145 and ~234):
  - Expand the SQL allowlist from 4 tools to all 6 active Jobi domain tools:
    `('kb.search','assessment.lookup','simulation.explore','simulation.myEvidence','profile.me','jobs.recommend')`
  - Without this fix, `profile.me` and `jobs.recommend` native calls get masked as `'UNKNOWN'` in execution audit rows and aggregate tool counts.

### 2. Flexible Historical Time Ranges (`24h | 7d | 30d | 1y | all` + Custom `from`/`to`)
- **A. `GET /v2/admin/ai-regions` (`AdminAiFeatureRegionController`, `AdminAiFeatureRegionService`, `AdminAiFeatureRegionServiceImpl`, `AdminAiFeatureRegionDao`):**
  - Keep `range` (`defaultValue = "7d"`), now accepting:
    - `24h` (last 24 hours)
    - `7d` (last 7 days)
    - `30d` (last 30 days)
    - `1y` and alias `366d` (last 365/366 days)
    - `all` (unbounded historical window — e.g. `since = Instant.EPOCH` or SQL omitting lower-bound filter so ALL historical records across all years are included!)
  - Add optional query parameters `@RequestParam(required = false) Instant from` and `@RequestParam(required = false) Instant to`:
    - If either `from` or `to` is supplied without the other, or `!to.isAfter(from)`, or span `> 3660 days`, fail with `400 INVALID_INPUT` (`CoreValues.invalid(...)`).
    - When both `from` and `to` are supplied, query region stats and enterprise usage over `[from, to)` (`created_at >= from AND created_at < to`, and similarly `started_at >= from AND started_at < to` for agent_execution rows merged into `JOBI_AGENT`), and return `range = "custom"`.
    - Keep `AdminAiFeatureRegionService.listRegions(long actor, String range)` intact and add a `default RegionListResponse listRegions(long actor, String range, Instant from, Instant to)` overload.

- **B. `GET /v2/admin/agent-usage?view=dashboard` & `?(!view)` (`AgentUsageController`, `AgentUsageContracts`, `AgentUsageQuery`, `AgentUsageDao`):**
  - Relax the `366`-day ceiling in `AgentUsageQuery.dashboard(...)` and `query(...)` to **`3660` days** (10 years) so `1y`, `all`, and custom multi-year historical windows work cleanly. (Preserve validation that `from != null`, `to != null`, `to.isAfter(from)`, `limit` in `1..50`).
  - Auto-select trend `bucketUnit` cleanly:
    - span `<= 48 hours` → `"hour"`
    - span `<= 180 days` → `"day"`
    - span `> 180 days` → `"month"` (using `date_trunc('month', e.started_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'` in `AgentUsageDao.trend(...)` — unit still strictly service-chosen, never interpolated from request).
  - Add optional `@RequestParam(required = false) String sort` on `/v2/admin/agent-usage?view=dashboard`:
    - Allowed values (case-insensitive or exact lowercase): `newest` (default when null/blank), `oldest`, `latency_desc`, `cost_desc`.
    - Reject any unknown `sort` value with `400 INVALID_INPUT` (`CoreValues.invalid("Invalid usage sort option.")`).
    - Add `String sort` to `AgentUsageContracts.Filter`, AND provide a convenience 9-arg constructor delegating `sort = "newest"` so all existing callers/tests compile unchanged!
    - Implement deterministic ordering and cursor pagination in `AgentUsageDao.recent(...)` & `AgentUsageQuery.dashboard(...)`:
      - `newest`: `ORDER BY e.started_at DESC, e.id DESC` with existing keyset cursor (`startedAt|id`).
      - `oldest`: `ORDER BY e.started_at ASC, e.id ASC` with keyset cursor `(e.started_at, e.id) > (?, ?::uuid)`.
      - `latency_desc`: `ORDER BY COALESCE(e.latency_ms, -1) DESC, e.started_at DESC, e.id DESC` with keyset cursor `(COALESCE(e.latency_ms, -1), e.started_at, e.id) < (?, ?, ?::uuid)` (encode metric in Base64 cursor when non-default sort, validate strictly).
      - `cost_desc`: `ORDER BY COALESCE(e.estimated_cost, -1) DESC, e.started_at DESC, e.id DESC` with keyset cursor `(COALESCE(e.estimated_cost, -1), e.started_at, e.id) < (?, ?, ?::uuid)`.
      - Note: ensure invalid/tampered cursors still throw `400 Invalid usage cursor.` (keep all existing cursor security tests green!).

### 3. Natural, Warm, Versatile Jobi Prompt Policy (`student-actions-v7.txt`)
- Refine `backend/src/main/resources/guidance/prompts/student-actions-v7.txt`:
  - Make Jobi sound warm, genuinely helpful, and conversational (like a thoughtful IT career mentor — never stiff, never robotic "Hệ thống chưa ghi nhận..." phrasing when a helpful contextual pivot + catalog/profile tool call is possible).
  - Instruct Jobi to proactively chain multiple read-only tools when a user asks open-ended or multi-faceted questions (e.g., combining `profile.me` + `jobs.recommend` + `simulation.myEvidence` + `assessment.lookup` to give rich personalized guidance), and offer 1–2 concise natural follow-up suggestions when helpful.
  - Keep ALL security/privacy/anti-cheating/grounding/citation/actionLinks/memorySuggestions rules strictly intact (no private email/phone, no secrets, no invented salaries/deadlines/decisions, allowlisted internal `actionLinks` only, verbatim quotes in `citations[]`).

---

## Verification & Handoff Requirements
1. Run `.\mvnw.cmd spotless:apply` and targeted unit + PG17 integration tests covering:
   - `AdminAiFeatureRegion*Test` (including `range=all`, `range=1y`, custom `from`/`to`, invalid custom range → 400)
   - `AgentUsage*Test` (including `>366d` span returning `"month"` buckets, `sort=oldest|latency_desc|cost_desc`, invalid `sort` → 400, cursor pagination, and `profile.me`/`jobs.recommend` not masked as `UNKNOWN`)
   - Prompt policy / Student Agent tests.
2. Commit cleanly on `jobvibe_dev1_initialization`.
3. Write handoff to `.agent/coord/handoffs/TASK-21-dev1.md` and ping Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) with `[REVIEW_READY]`.
