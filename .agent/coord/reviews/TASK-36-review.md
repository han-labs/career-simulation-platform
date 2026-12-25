# Cross-Review Report — TASK-36 (DEV1 Backend Pre-Defense Polish)

- **Reviewer:** DEV2
- **Target Branch / Commits Reviewed:** `e0562ba..65990ed` (`0ee6ff1` code, `65990ed` handoff)
- **Handoff Reviewed:** `65990ed:.agent/coord/handoffs/TASK-36-dev1.md`
- **Verdict:** **PASS** (đồng bộ hợp đồng FE/BE chặt chẽ cho `targetRole`, matcher `<= 28%` 0-skill cap & tier `EXPLORING`, word boundaries/URL masking khớp `HighlightedSnippet.jsx`, xóa sạch header feedback rỗng, `0` Flyway/resource/frontend modification)

---

## 1. Phạm vi & Zero-Migration Compliance
- **Files Changed trong `0ee6ff1` (`19` files strictly trong `backend/**`):**
  - Main (`14` files): `EnterpriseTalentDiscoveryDao.java`, `TalentDiscoveryMatcher.java`, `EnterpriseEmailServiceImpl.java`, `StudentEvidenceTools.java`, `RecommendationEvidenceDao.java`, `ApplicationEvaluationAiAdapter.java`, `ApplicationEvaluationDao.java`, `ApplicationTrackingDao.java`, `CompletionDao.java`, `EnrollmentDao.java`, `RecruitmentDao.java`, `ScenarioAnalyticsDao.java`, `ApplicationEvaluationServiceImpl.java`, `CompletionServiceImpl.java`.
  - Tests (`5` files): `TalentDiscoveryMatcherTest.java`, `EnterpriseEmailServiceImplTest.java`, `DaoSqlTargetRoleAndCompletionDaoTest.java`, `CompletionTitlePrecedenceTest.java`, `Task36PreDefenseFixesIntegrationTest.java`.
- **Handoff trong `65990ed`:** `.agent/coord/handoffs/TASK-36-dev1.md`.
- **Flyway & Scope Compliance:**
  - `git diff --name-only e0562ba..65990ed -- "backend/src/main/resources/**"` rỗng (**0** file SQL migration thêm/sửa; `V1–V55` giữ nguyên bất biến; `git diff --name-only ... -- "*migration*"` chỉ có file test `Task36PreDefenseFixesIntegrationTest.java`).
  - `git diff --name-only e0562ba..65990ed -- "frontend/**"` rỗng (**0** xung đột với phạm vi FE).

---

## 2. Kiểm tra FE/BE Contract Alignment & Kỹ thuật
1. **Thứ tự ưu tiên `targetRole` (`COALESCE(NULLIF(BTRIM(v.target_role), ''), v.title)`):**
   - Áp dụng nhất quán qua 8 DAO/Tool (`ApplicationEvaluationDao`, `ApplicationTrackingDao`, `EnrollmentDao`, `RecruitmentDao`, `ScenarioAnalyticsDao`, `EnterpriseTalentDiscoveryDao`, `RecommendationEvidenceDao`, `StudentEvidenceTools`) cùng `CompletionServiceImpl` (khi cấp snapshot/snippet) và `CompletionDao.read` (LEFT JOIN `scenario_version` ghi đè `certificateSnapshot.scenarioTitle` khi đọc dữ liệu cũ).
   - Các projection có chọn `target_role` (`ScenarioAnalyticsDao.programs`, `EnterpriseTalentDiscoveryDao`, `RecommendationEvidenceDao`) vẫn giữ nguyên cột `target_role` và trường authoring gốc, khớp hoàn toàn logic hiển thị `targetRole || title` bên FE (`TASK-37`).
   - `RecruitmentDao.unifiedInboxNotifications` khớp cả `lower(btrim(COALESCE(v2.target_role, '')))` lẫn `lower(btrim(v2.title))` với `n.job_title`, đảm bảo lời mời phát đi từ Talent Discovery luôn resolve được `scenario_slug`.
2. **Hardening `TalentDiscoveryMatcher` & Đồng bộ FE 4-Pillar ATS / Highlighting:**
   - **Cap 0-skill & Tier `EXPLORING`:** Khi `!required.isEmpty()` và `matched.isEmpty() && niceToHaveMatched.isEmpty()`, khóa `skillScore <= 8` và phân bổ `capDimensionsToBudget(..., 28)` đảm bảo `matchPercent <= 28`; khi chỉ khớp nice-to-have (`!required.isEmpty() && matched.isEmpty()`), khóa `skillScore <= 12` và budget `45` (`matchPercent <= 45`). Biến `eligibleForPositiveFitTier = required.isEmpty() || !matched.isEmpty()` ép mọi hồ sơ thiếu 100% kỹ năng bắt buộc giữ nguyên tier `EXPLORING`.
   - **Bất biến 4 trụ cột FE/BE:** `capDimensionsToBudget` dùng largest-remainder scaling giữ nguyên đẳng thức tổng số nguyên `skillScore + contextScore + qualificationScore + distinctionsScore == matchPercent` (`readinessScore = qualificationScore + distinctionsScore`), đồng bộ chính xác với `TalentMatchDetailsDialog.jsx` (`qualificationMax == 15 > 0` → `4-Pillar ATS Breakdown`) và `FIT_TIER_CONFIG` (`STRONG_MATCH` / `GOOD_FIT` / `EXPLORING`).
   - **Word Boundary, Mask URL/Địa danh, Dedup Sub-Token & Snippet Slicing:**
     - `maskUrlSpansWithSpaces` + `isWordBoundaryOk` ngăn `"Git"` khớp `"github.com"` và `"CI"`/`"Chi"` khớp `"Ho Chi Minh City"`, đồng thời bảo toàn `.NET` / `Node.js` (`allowAdjacentDot` bật khi từ khóa chứa `.`).
     - `HIGHLIGHTABLE_LEXICAL_TERMS` loại bỏ stopwords địa danh/boilerplate khỏi `<mark>` highlight; `deduplicateSubTokenTerms` bỏ pill `"Spring"`/`"Boot"` hoặc `"REST"`/`"API"` khi `"Spring Boot"` / `"REST API"` đã khớp.
     - `LEADING_LIST_MARKER` trên cả `TalentDiscoveryMatcher` lẫn `ApplicationEvaluationAiAdapter` giữ nguyên `"3rd/4th-year"` và `".NET"`; chuỗi tiền tố `"…"` khi cắt đoạn dài `extractSnippetCleanly` tương thích hoàn toàn với regex Unicode `(?<![A-Za-z0-9\p{L}])...` bên `HighlightedSnippet.jsx`.
3. **Stripped Empty Feedback Headers (`EnterpriseEmailServiceImpl` & `ApplicationEvaluationServiceImpl`):**
   - `EnterpriseEmailServiceImpl.renderVariables` bỏ câu filler `"Thank you for completing the JobVibe application workflow."`, xóa sạch `"Constructive Feedback:"` / `"HR Feedback:"` / `"Feedback:"` kèm `{{feedback}}` (cả 1 dòng lẫn xuống dòng) khi `feedback` rỗng/whitespace, dọn dòng trắng thừa và thu gọn `\n{3,}` → `\n\n`, vẫn giữ nguyên tiêu đề khi HR có nhập nhận xét.
   - `ApplicationEvaluationServiceImpl` (`saveFeedback`, `decideSingleInternal`) xử lý `.strip()` an toàn null mà không làm yếu `@NotBlank` trên controller DTO.

---

## 3. Phát hiện (Findings)
- **P0 / P1 / P2:** Không có lỗi chặn (0 regression contract FE/BE, 0 suy yếu validation, 0 migration thay đổi).
- **Ghi nhận không chặn (P3):**
  1. `BLANK_FEEDBACK_HEADER_LINE` xử lý các tiêu đề tiếng Anh chuẩn (`Constructive Feedback:`, `HR Feedback:`, `Feedback:`); nếu HR tự tạo custom email template có tiêu đề tiếng Việt hoặc wording khác quanh `{{feedback}}`, dòng tiêu đề tùy biến đó sẽ không tự bị gỡ (không ảnh hưởng toàn bộ template mặc định của hệ thống).
  2. Các integration test chạy PostgreSQL thật (`Task36PreDefenseFixesIntegrationTest`, `Wave8PackBTalentDiscoveryIntegrationTest`, `CorePackageAIntegrationTest`) và full `.\mvnw.cmd verify` cần được chạy trên môi trường có Docker daemon / CI trước khi đóng gói bảo vệ.

---

## 4. Trạng thái kiểm chứng của Reviewer
- **Đã trực tiếp kiểm tra (`PASS`):**
  - Toàn bộ diff `git diff e0562ba..0ee6ff1` (`14` main files + `5` test files) và handoff `65990ed:.agent/coord/handoffs/TASK-36-dev1.md`.
  - Đối chiếu trực tiếp contract FE tại `TalentMatchDetailsDialog.jsx`, `TalentDiscoveryView.jsx`, `talentMatchPresentation.js`, `HighlightedSnippet.jsx`, `EvidenceEvaluationDrawer.jsx`.
  - `git diff --name-only e0562ba..65990ed -- "backend/src/main/resources/**"` (`0` migration/resource changes) và `frontend/**` (`0` conflicts).
  - `.\scripts\Check-NoSecrets.ps1`: **PASS** (`zero real secrets or .env files found across 1424 files`).
- **Chưa chạy lại tại local DEV2 (`NOT_RUN`):**
  - Không checkout/chạy Maven trên `dev2_initialization_ready` (`0ee6ff1` thuộc nhánh DEV1 chưa merge vào nhánh DEV2; giữ tách biệt worktree).
- **Kết quả do DEV1 báo cáo trong `TASK-36-dev1.md` (`65990ed`):**
  - `spotless:check`: **PASS** (`531 files clean`).
  - Targeted Unit/Contract/ArchUnit Suite (`24` classes): **PASS** (`Tests run: 98, Failures: 0, Errors: 0, Skipped: 0`).
  - `Task36PreDefenseFixesIntegrationTest`, `Wave8PackBTalentDiscoveryIntegrationTest`, `CorePackageAIntegrationTest`, `.\mvnw.cmd verify`: **`NOT_RUN / BLOCKED`** (Docker Desktop daemon không chạy ở máy DEV1).
