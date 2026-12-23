# TASK-25 (DEV1 — Backend) Handoff Report

## 1. Task ID & Trạng thái
- **Task:** `TASK-25` — Wave 8 Gói B Round 2 UAT Polish (Active/Unexpired `openJobs`, `1500`-char Template Invite, Bidirectional Synonym Search, Transparent `ScoreBreakdown`)
- **Branch:** `jobvibe_dev1_initialization` (merged `feature/wave8-pack-b-kanban-talent-discovery@76391a6`)
- **Code Commit SHA:** `510ef84` (`7 files changed`, strictly within `backend/**`, `0` Flyway migrations)
- **Trạng thái:** `DONE (Unit / MockMvc Controller / ArchUnit / Spotless / PG17 Integration Verified — Ready for Review)`

---

## 2. Nội dung đã làm

1. **Active & Unexpired `openJobs` + Guard `409 CONFLICT` (`EnterpriseTalentDiscoveryContracts.java`, `EnterpriseTalentDiscoveryDao.java`, `EnterpriseTalentDiscoveryServiceImpl.java`):**
   - Bổ sung record `OpenJobOption(scenarioId, title, targetRole, careerTrack, applicationDeadline, requiredSkillCount)` và field `List<OpenJobOption> openJobs` vào `DiscoveryResponse` (giữ backward-compatible 8-arg constructor delegate `openJobs = List.of()`).
   - Nâng giới hạn `InviteRequest.message` từ `@Size(max = 500)` lên `@Size(max = 1500)` cả ở DTO validation lẫn `EnterpriseTalentDiscoveryServiceImpl.invite(...)` để vừa trọn bộ mẫu email tuyển dụng từ `/v2/enterprise/email-templates`.
   - Thêm `EnterpriseTalentDiscoveryDao.findOpenPublishedScenarios(enterpriseId)` truy vấn các scenario thuộc doanh nghiệp thỏa mãn đồng thời `s.availability_status = 'AVAILABLE'`, `v.status = 'PUBLISHED'` và `(v.application_deadline IS NULL OR v.application_deadline >= CURRENT_TIMESTAMP)`, sắp theo `s.updated_at DESC, s.id DESC`, đồng thời batch-load `task_skill` (1 JDBC query, tránh N+1) để tính `requiredSkillCount` đồng bộ 100% với `TalentDiscoveryMatcher.extractRequiredSkills(...)`.
   - Trên cả `GET /v2/enterprise/talent-discovery?scenarioId=...` (JD Match) và `POST /v2/enterprise/talent-discovery/{publicKey}/invite`, khi `scenarioId` thuộc doanh nghiệp nhưng đã đóng (`ARCHIVED`/`SUSPENDED`), chưa publish (`DRAFT`), hoặc hết hạn (`application_deadline < now`), trả `409 CONFLICT` với thông báo thống nhất `"This job post is closed or past its application deadline."`. Giữ backward-compatible 11-arg constructor trên `ScenarioSummaryRow`.

2. **Bidirectional Synonym-Aware Free Search (`TalentDiscoveryMatcher.java`):**
   - Mở rộng `SKILL_SYNONYMS` (và `IT_STACK_KEYWORDS`) theo nhóm đồng nghĩa 2 chiều cho toàn bộ stack phổ biến (`be`/`backend`/`back-end`, `fe`/`frontend`/`front-end`, `fullstack`/`full-stack`, `nextjs`/`next.js`, `vue`/`vuejs`/`nuxt`, `dotnet`/`.net`/`c#`/`asp.net`, `ml`/`machine learning`, `nlp`/`natural language processing`, `devops`/`ci/cd`, `aws`/`amazon web services`, `gcp`/`google cloud`, `azure`/`microsoft azure`, `mongodb`/`mongo`, `redis`, `graphql`/`gql`, `flutter`/`dart`, `android`/`kotlin`, `swift`/`ios`, `postgresql`/`postgres`/`pg`/`pgsql`, `react`/`reactjs`/`react.js`, `typescript`/`ts`, `javascript`/`js`/`es6`, `node.js`/`nodejs`/`express`/`nestjs`, `docker`/`container`, `kubernetes`/`k8s`/`helm`, `qa automation`/`qa`/`playwright`, `llm`/`genai`/`ai`, `rag`/`vector`/`pgvector`, `cybersecurity`/`owasp`/`soc`/`siem`, `figma`/`ui/ux`) cùng liên kết một chiều mở rộng stack (`sql -> postgresql/mysql/tsql`, `java -> spring boot`, `python -> fastapi/django/flask`).
   - Nâng cấp `matchesQuery(...)` kiểm tra cả cụm query và từng token qua `containsWholeTerm(...)` theo ranh giới chữ/số kết hợp mở rộng `SKILL_SYNONYMS`: tìm `"postgres"`/`"k8s"`/`"reactjs"`/`"genai"`/`"be"`/`"dotnet"` ra đúng hồ sơ `"PostgreSQL"`/`"Kubernetes"`/`"React"`/`"LLM"`/`"Backend"`/`"C#"`, trong khi tìm `"java"` tuyệt đối không match nhầm `"JavaScript"`.

3. **Transparent `ScoreBreakdown` (`EnterpriseTalentDiscoveryContracts.java`, `TalentDiscoveryMatcher.java`):**
   - Bổ sung record `ScoreBreakdown(skillScore, skillMax, contextScore, contextMax, readinessScore, readinessMax)` và field nullable `breakdown` vào `MatchSummary` (giữ backward-compatible 5-arg constructor delegate `breakdown = null`).
   - `TalentDiscoveryMatcher.evaluateMatch(...)` điền `breakdown` cụ thể (`65/20/15` khi JD có kỹ năng yêu cầu, `0/55/45` khi JD chưa khai báo kỹ năng yêu cầu) và tính `matchPercent = Math.max(0, Math.min(100, skillScore + contextScore + readinessScore))`, bảo đảm tổng 3 thành phần luôn khớp chính xác `100%` với `matchPercent`.

---

## 3. File thay đổi
Tổng **7 files** strictly trong `backend/**` (`0` file `frontend/**`, `0` Flyway migration mới):

- `backend/src/main/java/edu/hcmute/careersim/enterprise/dto/EnterpriseTalentDiscoveryContracts.java`
- `backend/src/main/java/edu/hcmute/careersim/enterprise/dao/EnterpriseTalentDiscoveryDao.java`
- `backend/src/main/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseTalentDiscoveryServiceImpl.java`
- `backend/src/main/java/edu/hcmute/careersim/enterprise/domain/TalentDiscoveryMatcher.java`
- `backend/src/test/java/edu/hcmute/careersim/enterprise/controller/EnterpriseTalentDiscoveryControllerTest.java`
- `backend/src/test/java/edu/hcmute/careersim/enterprise/service/impl/EnterpriseTalentDiscoveryServiceImplTest.java`
- `backend/src/test/java/edu/hcmute/careersim/system/migration/Wave8PackBTalentDiscoveryIntegrationTest.java`

---

## 4. AC đã đáp ứng
- `openJobs` trong `DiscoveryResponse` chỉ trả job thuộc doanh nghiệp đang `AVAILABLE`, `PUBLISHED` và chưa quá hạn (`application_deadline IS NULL OR >= CURRENT_TIMESTAMP`), kèm `applicationDeadline` và `requiredSkillCount`.
- JD Match (`?scenarioId=...`) và `Invite` đều chặn job đóng hoặc quá hạn bằng `409 CONFLICT` (`403 FORBIDDEN` vẫn giữ nguyên cho job doanh nghiệp khác).
- `InviteRequest.message` chấp nhận tối đa `1500` ký tự và validation `422 VALIDATION_ERROR` khi vượt `1500`.
- Free search `q` hỗ trợ synonym 2 chiều (`postgres`, `k8s`, `reactjs`, `genai`, `be`, v.v.) và giữ nguyên an toàn whole-term (`java` không match `JavaScript`).
- `MatchSummary.breakdown` trả minh bạch 3 trụ cột điểm với tổng luôn bằng `matchPercent`.
- Giữ toàn bộ constructor cũ (8-arg `DiscoveryResponse`, 5-arg `MatchSummary`, 11-arg `ScenarioSummaryRow`), không thêm Flyway migration nào (`V1–V55` nguyên vẹn).

---

## 5. Lệnh & bài test đã chạy (Post-Final-Edit `@ 510ef84`)
1. **Secret Hygiene Scan:**
   `.\scripts\Check-NoSecrets.ps1`
2. **Spotless Apply & Check + Targeted Unit/Controller/ArchUnit/PG17 Suite (`task-5885`):**
   `cd backend; .\mvnw.cmd spotless:apply; .\mvnw.cmd -o spotless:check test "-Dtest=Wave8PackBTalentDiscoveryIntegrationTest,EnterpriseTalentDiscoveryServiceImplTest,EnterpriseTalentDiscoveryControllerTest,LayerDependencyTest,CandidateProfilePublicCvControllerTest,RecruitmentServiceInboxTest"`

---

## 6. Kết quả & evidence (gồm browser user-test)
- **Check-NoSecrets (`task-5885`):** `PASS` — zero real secrets or `.env` files found across `1384` files.
- **Spotless (`spotless:check`):** `PASS` — keeping `522` files clean (`0` changes needed).
- **Targeted + PG17 Integration Suite (`task-5885`):** `21 run, 0 failures, 0 errors, 0 skipped` (`BUILD SUCCESS`, Docker `27.5.1` / PostgreSQL `17.10` Testcontainers):
  - `EnterpriseTalentDiscoveryControllerTest`: `1/1` PASS (`openJobs`, `match.breakdown`, `1200`-char invite `200 OK`, `1501`-char invite `422 VALIDATION_ERROR`)
  - `EnterpriseTalentDiscoveryServiceImplTest`: `5/5` PASS (`openJobs`, closed & expired `409` on JD Match & Invite, `1200`-char invite OK / `1501`-char `DOMAIN_VALIDATION`, whole-term & bidirectional synonym free search `"postgres"`/`"k8s"`/`"reactjs"`/`"genai"`/`"be"` vs `"java"`/`"JavaScript"`, `MatchSummary.breakdown` exact sum)
  - `CandidateProfilePublicCvControllerTest`: `1/1` PASS
  - `RecruitmentServiceInboxTest`: `3/3` PASS
  - `Wave8PackBTalentDiscoveryIntegrationTest`: `1/1` PASS trên PostgreSQL `17.10` (thử thật `openJobs` loại expired/archived/foreign, synonym `q=postgres`, `match.breakdown`, 409 cho expired & archived ở cả JD Match & Invite, 900-char template invite sync Inbox)
  - `LayerDependencyTest`: `10/10` PASS
- **Browser User-Test:** `NOT_RUN` (frontend `TASK-26` triển khai song song bởi DEV2; kiểm thử full-stack thực hiện sau khi Coordinator gộp PR).

---

## 7. Phần chưa chạy (nếu có)
- Toàn bộ suite `.\mvnw.cmd verify` / non-Docker full regression (`~543` tests) và các Wave ITs khác chưa chạy lại riêng ở lượt `TASK-25` (sẽ chạy khi Coordinator gộp `TASK-25` + `TASK-26`).

---

## 8. Known issues / rủi ro (Ghi chú phản biện Schema)
- **Khớp schema thực tế `V1–V55` thay cho pseudo-SQL trong spec:** Spec `TASK-25` đề cập `s.status = 'PUBLISHED' AND (s.availability IS NULL OR s.availability = 'AVAILABLE')`, nhưng trên schema V17/V45 thực tế của dự án, bảng `public.scenario` dùng `s.availability_status` (`'AVAILABLE'|'ARCHIVED'|'SUSPENDED'`) và bảng `public.scenario_version` lưu `v.status` (`'DRAFT'|'PUBLISHED'`) cùng `v.application_deadline`. DAO đã ánh xạ chính xác sang `s.availability_status = 'AVAILABLE' AND v.status = 'PUBLISHED' AND (v.application_deadline IS NULL OR v.application_deadline >= CURRENT_TIMESTAMP)`.
- **Phạm vi `"ai"` trong nhóm đồng nghĩa `"llm"`:** Nhóm đồng nghĩa `llm` gồm `"ai"` giúp tìm `"genai"` khớp cả ứng viên ghi nổi bật `"AI"`, đồng thời dùng `containsWholeTerm` nên `"ai"` không match nhầm từ thông thường (`email`, `main`).

---

## 9. Ảnh hưởng module liên quan
- `TASK-26` (Frontend / DEV2): sử dụng `data.openJobs` cho Searchable Job Picker (chỉ job mở còn hạn), `match.breakdown` (`skillScore/skillMax`, `contextScore/contextMax`, `readinessScore/readinessMax`) trên thẻ JD Match, và gửi body template tới `1500` ký tự trong dialog `Invite`.

---

## 10. Đề xuất tiếp theo
1. Coordinator (`65251c69-3dfe-424e-b594-41455585e437`) / DEV2 cross-review `TASK-25` (`510ef84` + handoff commit), sau đó ghép cùng `TASK-26` lên `feature/wave8-pack-b-kanban-talent-discovery` để chạy full-stack Playwright E2E và CI trước khi merge vào `main`.
