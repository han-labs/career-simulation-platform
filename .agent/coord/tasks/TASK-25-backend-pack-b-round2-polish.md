# TASK-25 (DEV1 — Backend): Wave 8 Gói B Round 2 — Active/Unexpired Jobs Only, Synonym-Aware Free Search, Transparent Match Breakdown & Template-Ready Invites

- **Owner:** DEV1 (`backend/**`)
- **Base Branch to Merge First:** `feature/wave8-pack-b-kanban-talent-discovery` (`git merge feature/wave8-pack-b-kanban-talent-discovery` on `jobvibe_dev1_initialization` first!)
- **Schema Rule:** **ZERO Flyway migrations** (`V1–V55` frozen).
- **Backward Compatibility:** Keep all existing constructor signatures via overloads so no existing tests break.

---

## Scope & Exact Requirements

### 1. Only Active & Unexpired Jobs in Talent Discovery & Invite
- **`EnterpriseTalentDiscoveryContracts.java`:**
  - Add `OpenJobOption(String scenarioId, String title, String targetRole, String careerTrack, Instant applicationDeadline, int requiredSkillCount)`.
  - Add `List<OpenJobOption> openJobs` to `DiscoveryResponse` (provide backward-compatible 8-arg constructor delegating `openJobs = List.of()`).
  - Increase `InviteRequest.message` max length from `500` to `1500` (`@Size(max = 1500)`) so HR can send full interpolated templates from `GET /v2/enterprise/email-templates`.
- **`EnterpriseTalentDiscoveryDao.java` & `EnterpriseTalentDiscoveryServiceImpl.java`:**
  - Query enterprise's own **open & unexpired** published jobs (`s.enterprise_id = ? AND s.status = 'PUBLISHED' AND (s.availability IS NULL OR s.availability = 'AVAILABLE') AND (v.application_deadline IS NULL OR v.application_deadline >= CURRENT_TIMESTAMP)`), ordered by `s.updated_at DESC, s.id DESC`, returning `openJobs` in `DiscoveryResponse`!
  - In `GET /v2/enterprise/talent-discovery?scenarioId=...` AND `POST /v2/enterprise/talent-discovery/{publicKey}/invite`:
    - Verify the selected `scenarioId` is owned by the enterprise, is `PUBLISHED` & `AVAILABLE`, AND is **NOT past `application_deadline`** (if closed or expired, throw `409 CONFLICT` `"This job post is closed or past its application deadline."`).

### 2. Smarter Synonym-Aware Free Search (`TalentDiscoveryMatcher.java`)
- Expand `SKILL_SYNONYMS` cleanly to cover common IT stacks & aliases (`be`/`backend`, `fe`/`frontend`, `fullstack`/`full-stack`, `nextjs`/`next.js`, `vue`/`vuejs`, `dotnet`/`.net`/`c#`, `ml`/`machine learning`, `nlp`, `devops`, `azure`, `gcp`, `aws`, `mongodb`/`mongo`, `redis`, `graphql`, `flutter`, `android`, `kotlin`, `swift`, `ios`, `java`, `spring boot`, `postgresql`/`postgres`/`sql`, `python`, `fastapi`, `react`/`reactjs`, `typescript`/`ts`, `javascript`/`js`, `node.js`/`nodejs`, `docker`, `kubernetes`/`k8s`, `ci/cd`, `rest api`, `qa automation`, `playwright`, `llm`, `rag`, `cybersecurity`, `figma`).
- Upgrade `TalentDiscoveryMatcher.matchesQuery(...)` so each search token matches BOTH direct text AND expanded bidirectional `SKILL_SYNONYMS` (using whole-term matching for short aliases like `js`/`ts`/`py`/`ai`/`qa`/`be`/`fe` so `java` still NEVER falsely matches `javascript`!).
  - Example: searching `"postgres"` or `"k8s"` or `"reactjs"` or `"genai"` in the main search input now finds candidates with `"PostgreSQL"`, `"Kubernetes"`, `"React"`, `"LLM"`!

### 3. Transparent Match Breakdown (`MatchSummary`)
- Add optional `ScoreBreakdown(int skillScore, int skillMax, int contextScore, int contextMax, int readinessScore, int readinessMax)` to `EnterpriseTalentDiscoveryContracts.java` and include nullable `ScoreBreakdown breakdown` on `MatchSummary` (with backward-compatible 5-arg constructor delegating `breakdown = null`).
- Populate `breakdown` in `TalentDiscoveryMatcher.evaluateMatch(...)` reflecting the exact integer points contributed by:
  - **Skills** (`0..65`: required skill coverage `60` + verified Job Explore bonus `5`)
  - **Role & Context** (`0..20`: headline/major/projects alignment with target role & track)
  - **Readiness** (`0..15`: shared CV `8` + verified Job Explore activity `7`)
  (Or `0/0`, `55`, `45` when a JD has no explicit required skills.)

---

## Verification & Handoff Requirements
1. Run `.\mvnw.cmd spotless:apply spotless:check`.
2. Add/update unit & PG17 integration tests verifying:
   - Expired (`application_deadline < now`) & archived jobs are excluded from `openJobs` and rejected with `409` on JD Match & Invite.
   - Synonym-aware free search (`"postgres"` finds `"PostgreSQL"`, `"k8s"` finds `"Kubernetes"`, `"java"` still does NOT match `"JavaScript"`).
   - `MatchSummary.breakdown` sums consistently with `matchPercent` and Invite accepts template messages up to `1500` chars.
3. Run targeted unit + PG17 ITs (`Wave8PackBTalentDiscoveryIntegrationTest`, `EnterpriseTalentDiscoveryServiceImplTest`, `EnterpriseTalentDiscoveryControllerTest`, `LayerDependencyTest`), commit cleanly on `jobvibe_dev1_initialization`, write `.agent/coord/handoffs/TASK-25-dev1.md`, and ping Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) with `[REVIEW_READY]`.
